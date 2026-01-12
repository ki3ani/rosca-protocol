"use client";

import { useState, useEffect, useMemo } from "react";
import { useAccount } from "wagmi";
import { use } from "react";
import { parseUnits, formatUnits } from "viem";
import { shortenAddress, formatMNEE } from "@/lib/utils";
import {
  useROSCAInfo,
  useROSCAMembers,
  useCurrentRound,
  useRoundBids,
  useIsMember,
  useHasContributed,
  useUserBid,
  useJoinROSCA,
  useContribute,
  usePlaceBid,
  useApproveMNEE,
  useMNEEAllowance,
  useMNEEBalance,
  useUserReputation,
  useMintMNEE,
} from "@/hooks/useContracts";
import { toast } from "@/lib/toast";
import { Collapsible } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { BidAssistant } from "@/components/ai";
import { ROSCAContext, ROSCAState, RoundState } from "@/lib/ai/types";
import { 
  CircleMeta, 
  loadSeedCircleMeta, 
  getLocalCircleMeta, 
  mergeCircleMeta,
  getCategoryConfig,
} from "@/lib/circleMeta";

// State configuration
const STATE_CONFIG = {
  0: { label: "Pending", color: "bg-amber-500", bgColor: "bg-amber-50", textColor: "text-amber-700", description: "Waiting for members to join" },
  1: { label: "Active", color: "bg-blue-500", bgColor: "bg-blue-50", textColor: "text-blue-700", description: "Circle is running" },
  2: { label: "Completed", color: "bg-emerald-500", bgColor: "bg-emerald-50", textColor: "text-emerald-700", description: "Circle has finished" },
  3: { label: "Cancelled", color: "bg-red-500", bgColor: "bg-red-50", textColor: "text-red-700", description: "Circle was cancelled" },
};

const ROUND_STATE = {
  0: { label: "Contributing", description: "Members are contributing" },
  1: { label: "Bidding", description: "Bidding for payout" },
  2: { label: "Settling", description: "Round is being settled" },
};

export default function ROSCADetailPage({ params }: { params: Promise<{ address: string }> }) {
  const { address: roscaAddress } = use(params);
  const { address: userAddress, isConnected } = useAccount();
  const [bidAmount, setBidAmount] = useState("");
  const [mounted, setMounted] = useState(false);
  const [pendingAction, setPendingAction] = useState<"join" | "contribute" | null>(null);
  const [showMembers, setShowMembers] = useState(false);
  const [showBids, setShowBids] = useState(false);
  
  // Metadata state
  const [circleMeta, setCircleMeta] = useState<CircleMeta | undefined>(undefined);

  useEffect(() => {
    setMounted(true);
    // Load metadata for this circle
    Promise.all([loadSeedCircleMeta(), Promise.resolve(getLocalCircleMeta())]).then(
      ([seed, local]) => {
        const meta = mergeCircleMeta(roscaAddress, seed, local);
        setCircleMeta(meta);
      }
    );
  }, [roscaAddress]);

  // Contract reads
  const { data: roscaInfo, isLoading: infoLoading } = useROSCAInfo(roscaAddress);
  const { data: members, refetch: refetchMembers } = useROSCAMembers(roscaAddress);
  const { data: currentRound } = useCurrentRound(roscaAddress);
  const { data: isMember, refetch: refetchIsMember } = useIsMember(roscaAddress, userAddress);
  const { data: hasContributed, refetch: refetchContributed } = useHasContributed(roscaAddress, userAddress);
  const { data: userBidAmount, refetch: refetchUserBid } = useUserBid(roscaAddress, userAddress);
  const { data: balance, refetch: refetchBalance } = useMNEEBalance(userAddress);
  const { data: allowance, refetch: refetchAllowance } = useMNEEAllowance(userAddress, roscaAddress);
  const { data: reputation } = useUserReputation(userAddress);

  // Parse ROSCA info
  type ROSCAInfoTuple = readonly [number, bigint, bigint, bigint, bigint, bigint, bigint];
  const roscaInfoArray = roscaInfo as ROSCAInfoTuple | undefined;
  const state = roscaInfoArray ? Number(roscaInfoArray[0]) : 0;
  const currentRoundNum = roscaInfoArray ? Number(roscaInfoArray[1]) : 0;
  const totalRounds = roscaInfoArray ? Number(roscaInfoArray[2]) : 0;
  const memberCount = roscaInfoArray ? Number(roscaInfoArray[3]) : 0;
  const maxMembers = roscaInfoArray ? Number(roscaInfoArray[4]) : 0;
  const contributionAmount = roscaInfoArray ? roscaInfoArray[5] : BigInt(0);
  const potentialPot = roscaInfoArray ? roscaInfoArray[6] : BigInt(0);

  // Parse current round info
  type RoundTuple = readonly [number, bigint, bigint, bigint, bigint, bigint, string, bigint, bigint];
  const currentRoundArray = currentRound as RoundTuple | undefined;
  const roundState = currentRoundArray ? Number(currentRoundArray[0]) : 0;
  const biddingDeadline = currentRoundArray ? Number(currentRoundArray[3]) * 1000 : 0;
  const potAmount = currentRoundArray ? currentRoundArray[5] : BigInt(0);

  // Get round bids
  const { data: roundBidsData } = useRoundBids(roscaAddress, currentRoundNum);
  type BidsTuple = readonly [readonly string[], readonly bigint[]];
  const bidsArray = roundBidsData as BidsTuple | undefined;
  const bidders = bidsArray ? [...bidsArray[0]] : [];
  const bidAmounts = bidsArray ? [...bidsArray[1]] : [];

  // Contract writes
  const { join, isPending: isJoining, isSuccess: joinSuccess, hash: joinHash, error: joinError } = useJoinROSCA(roscaAddress);
  const { contribute, isPending: isContributing, isSuccess: contributeSuccess, hash: contributeHash, error: contributeError } = useContribute(roscaAddress);
  const { placeBid, isPending: isBidding, isSuccess: bidSuccess, hash: bidHash, error: bidError } = usePlaceBid(roscaAddress);
  const { approve, isPending: isApproving, isSuccess: approveSuccess, error: approveError } = useApproveMNEE();
  const { mint, isPending: isMinting, isSuccess: mintSuccess, hash: mintHash, error: mintError, isConfigured: isTokenConfigured } = useMintMNEE();

  // Build ROSCA context for AI
  const stateLabels: Record<number, ROSCAState> = { 0: "Pending", 1: "Active", 2: "Completed", 3: "Cancelled" };
  const roundStateLabels: Record<number, RoundState> = { 0: "Contributing", 1: "Bidding", 2: "Settling" };
  
  // Check member data for hasReceivedPayout
  type MemberDataType = { addr: string; collateralDeposited: bigint; hasReceivedPayout: boolean; isActive: boolean };
  const membersArrayForAI = members as readonly MemberDataType[] | undefined;
  const userMemberDataForAI = membersArrayForAI?.find((m) => m.addr.toLowerCase() === userAddress?.toLowerCase());
  
  const roscaContextForAI: ROSCAContext | null = useMemo(() => {
    if (!roscaInfoArray) return null;
    return {
      address: roscaAddress,
      potSize: potAmount || potentialPot,
      contributionAmount,
      currentRound: currentRoundNum,
      totalRounds,
      memberCount,
      maxMembers,
      state: stateLabels[state] || "Pending",
      roundState: roundStateLabels[roundState] || "Contributing",
      hasUserReceivedPayout: userMemberDataForAI?.hasReceivedPayout || false,
      hasUserContributed: hasContributed === true,
      userCurrentBid: userBidAmount || BigInt(0),
      roundDuration: 0, // Not exposed by getROSCAInfo
      gracePeriod: 0,
      biddingDeadline,
      // Include metadata for AI context
      name: circleMeta?.title,
      description: circleMeta?.description,
      category: circleMeta?.category,
      tags: circleMeta?.tags,
    };
  }, [roscaInfoArray, roscaAddress, potAmount, potentialPot, contributionAmount, currentRoundNum, totalRounds, memberCount, maxMembers, state, roundState, userMemberDataForAI, hasContributed, userBidAmount, biddingDeadline, circleMeta]);


  // Handle transaction success/error with toasts
  useEffect(() => {
    if (joinSuccess && joinHash) {
      toast.txSuccess(joinHash, "Successfully joined the circle!");
      refetchIsMember();
      refetchMembers();
    }
  }, [joinSuccess, joinHash, refetchIsMember, refetchMembers]);

  useEffect(() => {
    if (joinError) toast.txError(joinError);
  }, [joinError]);

  useEffect(() => {
    if (contributeSuccess && contributeHash) {
      toast.txSuccess(contributeHash, "Contribution successful!");
      refetchContributed();
    }
  }, [contributeSuccess, contributeHash, refetchContributed]);

  useEffect(() => {
    if (contributeError) toast.txError(contributeError);
  }, [contributeError]);

  useEffect(() => {
    if (bidSuccess && bidHash) {
      toast.txSuccess(bidHash, "Bid placed successfully!");
      refetchUserBid();
    }
  }, [bidSuccess, bidHash, refetchUserBid]);

  useEffect(() => {
    if (bidError) toast.txError(bidError);
  }, [bidError]);

  useEffect(() => {
    if (approveSuccess) {
      refetchAllowance();
      if (pendingAction === "join") {
        join();
        setPendingAction(null);
      } else if (pendingAction === "contribute") {
        contribute();
        setPendingAction(null);
      }
    }
  }, [approveSuccess, refetchAllowance, pendingAction, join, contribute]);

  useEffect(() => {
    if (approveError) toast.txError(approveError);
  }, [approveError]);

  useEffect(() => {
    if (mintSuccess && mintHash) {
      toast.txSuccess(mintHash, "Tokens minted successfully!");
      refetchBalance();
    }
  }, [mintSuccess, mintHash, refetchBalance]);

  useEffect(() => {
    if (mintError) toast.txError(mintError);
  }, [mintError]);

  // Calculate time left
  const timeLeft = biddingDeadline - Date.now();
  const hoursLeft = Math.max(0, Math.floor(timeLeft / (1000 * 60 * 60)));
  const minutesLeft = Math.max(0, Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60)));

  // Calculate collateral
  const rep = reputation !== undefined ? Number(reputation) : 0;
  let collateralRate = 25;
  if (rep > 100) collateralRate = 10;
  else if (rep > 50) collateralRate = 15;
  else if (rep > 20) collateralRate = 20;

  const collateralRequired = (Number(contributionAmount) * maxMembers * collateralRate) / 100;
  const collateralNeeded = BigInt(Math.floor(collateralRequired));

  const hasEnoughBalance = balance !== undefined && balance >= collateralNeeded;
  const hasEnoughAllowance = allowance !== undefined && allowance >= collateralNeeded;

  // Sort bids
  const sortedBids = bidders
    .map((addr, i) => ({ address: addr, amount: bidAmounts[i] }))
    .filter((b) => b.amount > 0n)
    .sort((a, b) => Number(a.amount - b.amount));

  // Check member data
  type MemberData = { addr: string; collateralDeposited: bigint; hasReceivedPayout: boolean; isActive: boolean };
  const membersArray = members as readonly MemberData[] | undefined;
  const userMemberData = membersArray?.find((m) => m.addr.toLowerCase() === userAddress?.toLowerCase());
  const hasReceivedPayout = userMemberData?.hasReceivedPayout || false;

  // Handlers
  const handleJoin = () => {
    toast.loading("Processing...");
    if (hasEnoughAllowance) {
      join();
    } else {
      setPendingAction("join");
      approve(roscaAddress, parseUnits("1000000", 6));
    }
  };

  const handleContribute = () => {
    toast.loading("Processing...");
    if (allowance !== undefined && allowance >= contributionAmount) {
      contribute();
    } else {
      setPendingAction("contribute");
      approve(roscaAddress, parseUnits("1000000", 6));
    }
  };

  const handlePlaceBid = () => {
    const amount = parseFloat(bidAmount);
    if (amount > 0) {
      toast.loading("Placing bid...");
      placeBid(amount);
    }
  };

  const handleMintTokens = () => {
    if (!userAddress) return;
    
    if (!isTokenConfigured) {
      toast.error("Token faucet not available in this environment. Run local demo with: bash demo.sh");
      return;
    }

    toast.loading("Minting tokens...");
    mint(userAddress, 10000);
  };

  // Progress
  const progressPercent = totalRounds > 0 ? (currentRoundNum / totalRounds) * 100 : 0;
  const stateConfig = STATE_CONFIG[state as keyof typeof STATE_CONFIG];

  // Loading state
  if (!mounted || infoLoading) {
    return (
      <div className="max-w-2xl mx-auto px-4">
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4">
      {/* Circle Header with Metadata */}
      {circleMeta?.title && (
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-2">
            {circleMeta.category && (
              <span className={`inline-flex items-center h-6 px-2.5 rounded-full text-xs font-medium bg-${getCategoryConfig(circleMeta.category).color}-100 text-${getCategoryConfig(circleMeta.category).color}-700`}>
                {getCategoryConfig(circleMeta.category).icon} {getCategoryConfig(circleMeta.category).label}
              </span>
            )}
            {circleMeta.tags && circleMeta.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600">
                #{tag}
              </span>
            ))}
          </div>
          <h1 className="text-xl font-bold text-slate-900 mb-1">{circleMeta.title}</h1>
          {circleMeta.description && (
            <p className="text-sm text-slate-600">{circleMeta.description}</p>
          )}
        </div>
      )}

      {/* Status Banner */}
      <div className={`rounded-xl p-5 mb-4 ${stateConfig.bgColor}`}>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3">
            <div className={`w-3 h-3 rounded-full ${stateConfig.color} ${state === 1 ? "animate-pulse" : ""}`} />
            <h1 className={`text-lg font-semibold ${stateConfig.textColor}`}>
              {stateConfig.label} - Round {currentRoundNum} of {totalRounds}
            </h1>
          </div>
          <span className="text-xs font-mono text-slate-500">{shortenAddress(roscaAddress, 4)}</span>
        </div>

        <p className={`text-sm ${stateConfig.textColor} opacity-80 mb-3`}>
          {state === 1 && roundState === 0 && "Contributing phase"}
          {state === 1 && roundState === 1 && `Bidding ends in ${hoursLeft}h ${minutesLeft}m`}
          {state === 0 && `Waiting for ${maxMembers - memberCount} more members`}
          {state === 2 && "This circle has completed"}
          {state === 3 && "This circle was cancelled"}
        </p>

        {/* Progress bar */}
        <div className="bg-white/50 rounded-full h-2 overflow-hidden">
          <div
            className={`h-full ${stateConfig.color} transition-all duration-500`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Primary Action Card */}
      {isConnected && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 mb-4">
          {/* Not a member - show join */}
          {!isMember && state === 0 && memberCount < maxMembers && (
            <>
              <h2 className="text-sm font-semibold text-slate-900 mb-1">Join this Circle</h2>
              <p className="text-sm text-slate-500 mb-4">
                Collateral: <span className="font-medium text-slate-700">${formatMNEE(collateralNeeded)}</span> ({collateralRate}% based on your reputation)
              </p>

              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg mb-4">
                <span className="text-sm text-slate-600">Your Balance</span>
                <span className="text-sm font-medium text-slate-900">${balance ? formatUnits(balance, 6) : "0"} MNEE</span>
              </div>

              {!hasEnoughBalance ? (
                <button
                  onClick={handleMintTokens}
                  disabled={isMinting}
                  className="w-full h-10 rounded-lg bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200 transition-colors disabled:opacity-50 mb-3"
                >
                  {isMinting ? "Minting..." : "Get Test Tokens"}
                </button>
              ) : null}

              <button
                onClick={handleJoin}
                disabled={!hasEnoughBalance || isJoining || isApproving}
                className="w-full h-10 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isApproving ? "Approving..." : isJoining ? "Joining..." : hasEnoughAllowance ? "Join Circle" : "Approve & Join"}
              </button>
            </>
          )}

          {/* Member - show current action */}
          {isMember && state === 1 && (
            <>
              {!hasContributed ? (
                <>
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-2 h-2 rounded-full bg-amber-500" />
                    <h2 className="text-sm font-semibold text-slate-900">Action Required</h2>
                  </div>
                  <p className="text-sm text-slate-600 mb-4">
                    Contribute <span className="font-semibold">${formatMNEE(contributionAmount)}</span> for this round
                  </p>
                  <button
                    onClick={handleContribute}
                    disabled={isContributing || isApproving}
                    className="w-full h-10 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors"
                  >
                    {isApproving ? "Approving..." : isContributing ? "Contributing..." : `Contribute $${formatMNEE(contributionAmount)}`}
                  </button>
                </>
              ) : hasContributed && !hasReceivedPayout && roundState === 1 ? (
                <>
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-2 h-2 rounded-full bg-blue-500" />
                    <h2 className="text-sm font-semibold text-slate-900">Place Your Bid</h2>
                  </div>
                  <p className="text-xs text-slate-500 mb-4">
                    Bid lower to receive payout sooner. The lowest bid wins.
                  </p>

                  <div className="mb-4">
                    <label className="text-xs font-medium text-slate-600 mb-1.5 block">Your Bid (MNEE)</label>
                    <input
                      type="number"
                      value={bidAmount}
                      onChange={(e) => setBidAmount(e.target.value)}
                      placeholder={`Max: ${formatMNEE(potAmount || potentialPot)}`}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                    />
                  </div>

                  {userBidAmount && userBidAmount > 0n && (
                    <div className="p-3 bg-blue-50 rounded-lg mb-4 text-sm">
                      <span className="text-blue-700">Current bid: ${formatMNEE(userBidAmount)}</span>
                    </div>
                  )}

                  <button
                    onClick={handlePlaceBid}
                    disabled={isBidding || !bidAmount}
                    className="w-full h-10 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {isBidding ? "Placing Bid..." : userBidAmount && userBidAmount > 0n ? "Update Bid" : "Place Bid"}
                  </button>

                  {/* AI Bid Assistant */}
                  <div className="mt-4">
                    <BidAssistant
                      roscaContext={roscaContextForAI}
                      onBidSelect={(bidPercent, bidAmountStr) => {
                        setBidAmount(bidAmountStr);
                      }}
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2 mb-2">
                    <svg className="w-5 h-5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <h2 className="text-sm font-semibold text-slate-900">You're All Set</h2>
                  </div>
                  <p className="text-sm text-slate-500">
                    {hasReceivedPayout
                      ? "You've received your payout. Wait for the circle to complete."
                      : roundState === 0
                      ? "You've contributed. Waiting for bidding phase."
                      : "Waiting for round to settle."}
                  </p>
                </>
              )}
            </>
          )}

          {/* Circle is full but not started */}
          {!isMember && state === 0 && memberCount >= maxMembers && (
            <div className="text-center py-4">
              <p className="text-sm text-slate-500">This circle is full</p>
            </div>
          )}

          {/* Completed or cancelled */}
          {(state === 2 || state === 3) && (
            <div className="text-center py-4">
              <p className="text-sm text-slate-500">
                {state === 2 ? "This circle has been completed" : "This circle was cancelled"}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Circle Info */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 mb-4">
        <h2 className="text-sm font-semibold text-slate-900 mb-4">Circle Details</h2>

        <div className="grid grid-cols-2 gap-4 mb-4">
          <div className="p-3 bg-slate-50 rounded-lg">
            <p className="text-xs text-slate-500 mb-1">Pot Size</p>
            <p className="text-lg font-semibold text-slate-900">${formatMNEE(potAmount || potentialPot)}</p>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg">
            <p className="text-xs text-slate-500 mb-1">Contribution</p>
            <p className="text-lg font-semibold text-slate-900">${formatMNEE(contributionAmount)}</p>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg">
            <p className="text-xs text-slate-500 mb-1">Members</p>
            <p className="text-lg font-semibold text-slate-900">{memberCount}/{maxMembers}</p>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg">
            <p className="text-xs text-slate-500 mb-1">Progress</p>
            <p className="text-lg font-semibold text-slate-900">{Math.round(progressPercent)}%</p>
          </div>
        </div>
      </div>

      {/* Members Section */}
      <Collapsible
        title="Members"
        badge={<span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">{memberCount}</span>}
        className="mb-4"
      >
        {membersArray && membersArray.length > 0 ? (
          <div className="space-y-2">
            {membersArray.map((member, idx) => (
              <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${member.isActive ? "bg-emerald-500" : "bg-slate-300"}`} />
                  <span className="text-sm font-mono text-slate-700">
                    {shortenAddress(member.addr, 4)}
                    {member.addr.toLowerCase() === userAddress?.toLowerCase() && (
                      <span className="ml-2 text-xs text-blue-600">(You)</span>
                    )}
                  </span>
                </div>
                {member.hasReceivedPayout && (
                  <span className="text-xs px-2 py-0.5 rounded bg-blue-100 text-blue-700">Paid</span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500 text-center py-4">No members yet</p>
        )}
      </Collapsible>

      {/* Bids Section */}
      {state === 1 && (
        <Collapsible
          title="Current Bids"
          badge={<span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">{sortedBids.length}</span>}
        >
          {sortedBids.length > 0 ? (
            <div className="space-y-2">
              {sortedBids.map((bid, idx) => (
                <div
                  key={idx}
                  className={`flex items-center justify-between p-3 rounded-lg ${
                    idx === 0 ? "bg-emerald-50 border border-emerald-100" : "bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                      idx === 0 ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-600"
                    }`}>
                      {idx + 1}
                    </span>
                    <span className="text-sm font-mono text-slate-700">{shortenAddress(bid.address, 4)}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-medium text-slate-900">${formatMNEE(bid.amount)}</span>
                    {idx === 0 && <span className="block text-xs text-emerald-600">Winning</span>}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500 text-center py-4">No bids yet</p>
          )}
        </Collapsible>
      )}
    </div>
  );
}
