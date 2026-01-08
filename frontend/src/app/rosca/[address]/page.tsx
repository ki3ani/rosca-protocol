"use client";

import { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { shortenAddress, formatMNEE } from "@/lib/utils";
import { use } from "react";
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
import { parseUnits, formatUnits } from "viem";

const stateLabels = ["Pending", "Active", "Completed", "Cancelled"];
const stateColors = {
  0: { bg: "bg-md-tertiary-container", text: "text-md-on-tertiary-container" },
  1: { bg: "bg-md-primary-container", text: "text-md-on-primary-container" },
  2: { bg: "bg-md-secondary-container", text: "text-md-on-secondary-container" },
  3: { bg: "bg-md-surface-container-high", text: "text-md-on-surface-variant" },
};

export default function ROSCADetailPage({ params }: { params: Promise<{ address: string }> }) {
  const { address: roscaAddress } = use(params);
  const { address: userAddress, isConnected } = useAccount();
  const [bidAmount, setBidAmount] = useState("");
  const [mounted, setMounted] = useState(false);
  const [pendingAction, setPendingAction] = useState<"join" | "contribute" | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Contract reads
  const { data: roscaInfo, isLoading: infoLoading } = useROSCAInfo(roscaAddress);
  const { data: members, refetch: refetchMembers } = useROSCAMembers(roscaAddress);
  const { data: currentRound } = useCurrentRound(roscaAddress);
  const { data: isMember, refetch: refetchIsMember } = useIsMember(roscaAddress, userAddress);
  const { data: hasContributed, refetch: refetchContributed } = useHasContributed(roscaAddress, userAddress);
  const { data: userBidAmount, refetch: refetchUserBid } = useUserBid(roscaAddress, userAddress);
  const { data: balance } = useMNEEBalance(userAddress);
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
  const { join, isPending: isJoining, isSuccess: joinSuccess } = useJoinROSCA(roscaAddress);
  const { contribute, isPending: isContributing, isSuccess: contributeSuccess } = useContribute(roscaAddress);
  const { placeBid, isPending: isBidding, isSuccess: bidSuccess } = usePlaceBid(roscaAddress);
  const { approve, isPending: isApproving, isSuccess: approveSuccess } = useApproveMNEE();
  const { mint, isPending: isMinting, isSuccess: mintSuccess } = useMintMNEE();

  // Refetch on success
  useEffect(() => {
    if (joinSuccess) {
      refetchIsMember();
      refetchMembers();
    }
  }, [joinSuccess, refetchIsMember, refetchMembers]);

  useEffect(() => {
    if (contributeSuccess) {
      refetchContributed();
    }
  }, [contributeSuccess, refetchContributed]);

  useEffect(() => {
    if (bidSuccess) {
      refetchUserBid();
    }
  }, [bidSuccess, refetchUserBid]);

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
    if (mintSuccess) {
      window.location.reload();
    }
  }, [mintSuccess]);

  // Calculate time left for bidding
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
    .filter(b => b.amount > 0n)
    .sort((a, b) => Number(a.amount - b.amount));

  // Check if user has received payout
  type MemberData = { addr: string; collateralDeposited: bigint; hasReceivedPayout: boolean; isActive: boolean };
  const membersArray = members as readonly MemberData[] | undefined;
  const userMemberData = membersArray
    ? membersArray.find((m) => m.addr.toLowerCase() === userAddress?.toLowerCase())
    : null;
  const hasReceivedPayout = userMemberData?.hasReceivedPayout || false;

  const handleJoin = () => {
    if (hasEnoughAllowance) {
      join();
    } else {
      setPendingAction("join");
      approve(roscaAddress, parseUnits("1000000", 6));
    }
  };

  const handleContribute = () => {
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
      placeBid(amount);
    }
  };

  const handleMintTokens = () => {
    if (userAddress) {
      mint(userAddress, 10000);
    }
  };

  // Progress percentage
  const progressPercent = totalRounds > 0 ? (currentRoundNum / totalRounds) * 100 : 0;
  const colors = stateColors[state as keyof typeof stateColors];

  if (!mounted || infoLoading) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="animate-pulse space-y-6">
          <div className="h-12 bg-md-surface-container-high rounded-2xl w-1/2" />
          <div className="h-6 bg-md-surface-container-high rounded-full w-1/3" />
          <div className="card-elevated p-8">
            <div className="h-40 bg-md-surface-container-highest rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto relative">
      {/* Background blur shapes */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="blur-shape blur-shape-primary w-[400px] h-[400px] -top-20 -right-20 opacity-15" />
        <div className="blur-shape blur-shape-tertiary w-[300px] h-[300px] bottom-40 -left-20 opacity-10" />
      </div>

      <div className="relative">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start gap-4 mb-8 animate-fade-in">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-3xl md:text-4xl font-medium text-md-on-background number-display">
                ${formatMNEE(contributionAmount)}<span className="text-xl text-md-on-surface-variant">/round</span>
              </h1>
              <span className={`inline-flex items-center h-8 px-4 rounded-full text-sm font-medium ${colors.bg} ${colors.text}`}>
                {state === 1 && <div className="w-2 h-2 rounded-full bg-current mr-2 animate-pulse" />}
                {stateLabels[state]}
              </span>
            </div>
            <p className="text-md-on-surface-variant font-mono text-sm">{shortenAddress(roscaAddress, 8)}</p>
            {isMember && (
              <span className="inline-flex items-center gap-1.5 mt-3 h-7 px-3 rounded-full text-xs font-medium bg-md-primary-container text-md-on-primary-container">
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                You are a member
              </span>
            )}
          </div>
        </div>

        {/* Progress Card */}
        <div className="card-elevated p-6 mb-6 animate-fade-in" style={{ animationDelay: '100ms' }}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-medium text-md-on-surface">Round {currentRoundNum} of {totalRounds}</h2>
              <p className="text-sm text-md-on-surface-variant">
                {state === 1 && roundState === 1 && timeLeft > 0 && (
                  <span className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-md-tertiary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Bidding ends in {hoursLeft}h {minutesLeft}m
                  </span>
                )}
                {state === 1 && roundState === 0 && "Contributing phase"}
                {state === 0 && `Waiting for ${maxMembers - memberCount} more members`}
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-medium text-md-primary number-display">{Math.round(progressPercent)}%</p>
              <p className="text-xs text-md-on-surface-variant">Complete</p>
            </div>
          </div>
          <div className="w-full bg-md-surface-container-highest rounded-full h-2 overflow-hidden">
            <div
              className="bg-md-primary h-2 rounded-full transition-all duration-700"
              style={{
                width: `${progressPercent}%`,
                transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Column */}
          <div className="space-y-6">
            {/* Pot Info */}
            <div className="card-elevated p-6 animate-fade-in" style={{ animationDelay: '150ms' }}>
              <h3 className="text-sm font-medium text-md-on-surface-variant mb-2">This Round&apos;s Pot</h3>
              <p className="text-4xl font-medium text-md-tertiary number-display mb-2">
                ${formatMNEE(potAmount || potentialPot)}
              </p>
              <p className="text-sm text-md-on-surface-variant">
                {memberCount} members × ${formatMNEE(contributionAmount)}
              </p>
            </div>

            {/* Join Card (for non-members) */}
            {!isMember && state === 0 && memberCount < maxMembers && isConnected && (
              <div className="card-elevated p-6 animate-fade-in" style={{ animationDelay: '200ms' }}>
                <h3 className="text-lg font-medium text-md-on-surface mb-2">Join This Circle</h3>
                <p className="text-sm text-md-on-surface-variant mb-4">
                  Collateral required: <span className="font-medium text-md-tertiary">${formatMNEE(collateralNeeded)}</span> ({collateralRate}% based on your rep)
                </p>

                <div className="flex justify-between text-sm mb-4 p-3 rounded-xl bg-md-surface-container">
                  <span className="text-md-on-surface-variant">Your MNEE Balance</span>
                  <span className="font-medium text-md-on-surface">${balance ? formatUnits(balance, 6) : "0"}</span>
                </div>

                {!hasEnoughBalance && (
                  <button
                    onClick={handleMintTokens}
                    disabled={isMinting}
                    className="w-full h-12 mb-3 rounded-full border border-md-outline text-md-primary font-medium
                             hover:bg-md-primary/8 active:scale-95 transition-all duration-300 flex items-center justify-center gap-2"
                    style={{ transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)' }}
                  >
                    {isMinting ? (
                      <>
                        <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        Minting...
                      </>
                    ) : (
                      "Mint Test Tokens"
                    )}
                  </button>
                )}

                <button
                  onClick={handleJoin}
                  disabled={!hasEnoughBalance || isJoining || isApproving}
                  className="w-full h-12 rounded-full bg-md-primary text-md-on-primary font-medium
                           hover:bg-md-primary/90 hover:shadow-md active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed
                           transition-all duration-300 flex items-center justify-center gap-2"
                  style={{ transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)' }}
                >
                  {isApproving ? (
                    <>
                      <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      Approving...
                    </>
                  ) : isJoining ? (
                    <>
                      <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      Joining...
                    </>
                  ) : hasEnoughAllowance ? (
                    "Join Circle"
                  ) : (
                    "Approve & Join"
                  )}
                </button>
              </div>
            )}

            {/* Your Status (for members) */}
            {isMember && (
              <div className="card-elevated p-6 animate-fade-in" style={{ animationDelay: '200ms' }}>
                <h3 className="text-lg font-medium text-md-on-surface mb-4">Your Status</h3>

                <div className="space-y-3 mb-4">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-md-surface-container">
                    <span className="text-md-on-surface-variant">Contributed this round</span>
                    <span className={`inline-flex items-center h-6 px-3 rounded-full text-xs font-medium ${
                      hasContributed
                        ? "bg-md-primary-container text-md-on-primary-container"
                        : "bg-md-surface-container-high text-md-on-surface-variant"
                    }`}>
                      {hasContributed ? "Yes" : "No"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-xl bg-md-surface-container">
                    <span className="text-md-on-surface-variant">Received payout</span>
                    <span className={`inline-flex items-center h-6 px-3 rounded-full text-xs font-medium ${
                      hasReceivedPayout
                        ? "bg-md-tertiary-container text-md-on-tertiary-container"
                        : "bg-md-surface-container-high text-md-on-surface-variant"
                    }`}>
                      {hasReceivedPayout ? "Yes" : "No"}
                    </span>
                  </div>
                  {userBidAmount !== undefined && userBidAmount > 0n && (
                    <div className="flex items-center justify-between p-3 rounded-xl bg-md-surface-container">
                      <span className="text-md-on-surface-variant">Your bid</span>
                      <span className="font-medium text-md-tertiary">${formatMNEE(userBidAmount)}</span>
                    </div>
                  )}
                </div>

                {state === 1 && !hasContributed && (
                  <button
                    onClick={handleContribute}
                    disabled={isContributing || isApproving}
                    className="w-full h-12 rounded-full bg-md-primary text-md-on-primary font-medium
                             hover:bg-md-primary/90 hover:shadow-md active:scale-95 disabled:opacity-50
                             transition-all duration-300 flex items-center justify-center gap-2"
                    style={{ transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)' }}
                  >
                    {isApproving ? "Approving..." : isContributing ? "Contributing..." : `Contribute $${formatMNEE(contributionAmount)}`}
                  </button>
                )}
              </div>
            )}

            {/* Bidding (for eligible members) */}
            {isMember && hasContributed && !hasReceivedPayout && state === 1 && roundState === 1 && (
              <div className="card-elevated p-6 border-2 border-md-tertiary/30 animate-fade-in" style={{ animationDelay: '250ms' }}>
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-10 h-10 rounded-2xl bg-md-tertiary-container flex items-center justify-center">
                    <svg className="w-5 h-5 text-md-on-tertiary-container" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-lg font-medium text-md-on-surface">Place Your Bid</h3>
                    <p className="text-xs text-md-on-surface-variant">Bid lower to get payout sooner</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-md-on-surface mb-2 block">Bid Amount (MNEE)</label>
                    <input
                      type="number"
                      value={bidAmount}
                      onChange={(e) => setBidAmount(e.target.value)}
                      placeholder={formatMNEE(potAmount || potentialPot)}
                      max={Number(potAmount || potentialPot) / 1e6}
                      min={1}
                      className="w-full h-14 px-4 rounded-2xl bg-md-surface-container-highest border-none
                               text-lg font-medium text-md-on-surface focus:ring-2 focus:ring-md-tertiary
                               focus:bg-md-surface-container-high transition-all duration-200"
                    />
                    <p className="text-xs text-md-on-surface-variant mt-2">
                      Max: ${formatMNEE(potAmount || potentialPot)} (full pot)
                    </p>
                  </div>

                  {bidAmount && (
                    <div className="p-4 rounded-2xl bg-md-tertiary-container/30 border border-md-tertiary/20">
                      <p className="text-sm text-md-on-surface mb-2">If you win with this bid:</p>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs text-md-on-surface-variant">You receive</p>
                          <p className="text-lg font-medium text-md-tertiary">${bidAmount}</p>
                        </div>
                        <div>
                          <p className="text-xs text-md-on-surface-variant">Others share</p>
                          <p className="text-lg font-medium text-md-on-surface">
                            ${(Number(potAmount || potentialPot) / 1e6 - parseFloat(bidAmount)).toFixed(2)}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  <button
                    onClick={handlePlaceBid}
                    disabled={isBidding || !bidAmount}
                    className="w-full h-12 rounded-full bg-md-tertiary text-md-on-tertiary font-medium
                             hover:bg-md-tertiary/90 hover:shadow-md active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed
                             transition-all duration-300 flex items-center justify-center gap-2"
                    style={{ transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)' }}
                  >
                    {isBidding ? (
                      <>
                        <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        Placing Bid...
                      </>
                    ) : userBidAmount && userBidAmount > 0n ? (
                      "Update Bid"
                    ) : (
                      "Place Bid"
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            {/* Current Bids */}
            <div className="card-elevated p-6 animate-fade-in" style={{ animationDelay: '200ms' }}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-md-on-surface">Current Bids</h3>
                <span className="text-xs text-md-on-surface-variant">Lowest bid wins</span>
              </div>

              {sortedBids.length === 0 ? (
                <div className="text-center py-8">
                  <div className="w-12 h-12 rounded-2xl bg-md-surface-container-high flex items-center justify-center mx-auto mb-3">
                    <svg className="w-6 h-6 text-md-on-surface-variant" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <p className="text-md-on-surface-variant">No bids yet</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {sortedBids.map((bid, idx) => (
                    <div
                      key={idx}
                      className={`flex justify-between items-center p-4 rounded-2xl transition-all duration-300 ${
                        idx === 0
                          ? "bg-md-tertiary-container/50 border border-md-tertiary/30"
                          : "bg-md-surface-container"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                          idx === 0 ? "bg-md-tertiary text-md-on-tertiary" : "bg-md-surface-container-high text-md-on-surface-variant"
                        }`}>
                          {idx + 1}
                        </div>
                        <span className="text-sm font-mono text-md-on-surface">{shortenAddress(bid.address, 4)}</span>
                      </div>
                      <div className="text-right">
                        <span className="font-medium text-md-on-surface">${formatMNEE(bid.amount)}</span>
                        {idx === 0 && (
                          <span className="block text-xs text-md-tertiary font-medium">Winning</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Members */}
            <div className="card-elevated p-6 animate-fade-in" style={{ animationDelay: '250ms' }}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-md-on-surface">Members</h3>
                <span className="inline-flex items-center h-6 px-3 rounded-full text-xs font-medium bg-md-secondary-container text-md-on-secondary-container">
                  {memberCount}/{maxMembers}
                </span>
              </div>

              {membersArray && membersArray.length > 0 ? (
                <div className="space-y-2">
                  {membersArray.map((member, idx) => (
                    <div key={idx} className="flex items-center justify-between p-4 rounded-2xl bg-md-surface-container">
                      <div className="flex items-center gap-3">
                        <div className={`w-2 h-2 rounded-full ${member.isActive ? "bg-md-primary" : "bg-md-outline"}`} />
                        <div>
                          <p className="text-sm font-mono text-md-on-surface">
                            {shortenAddress(member.addr, 4)}
                            {member.addr.toLowerCase() === userAddress?.toLowerCase() && (
                              <span className="ml-2 text-xs text-md-primary font-medium">(You)</span>
                            )}
                          </p>
                          <p className="text-xs text-md-on-surface-variant">
                            Collateral: ${formatMNEE(member.collateralDeposited)}
                          </p>
                        </div>
                      </div>
                      {member.hasReceivedPayout && (
                        <span className="inline-flex items-center h-6 px-2 rounded-full text-xs font-medium bg-md-tertiary-container text-md-on-tertiary-container">
                          Paid
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-md-on-surface-variant">No members yet</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
