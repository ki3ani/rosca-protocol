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
  0: "bg-amber-500",
  1: "bg-blue-500",
  2: "bg-slate-400",
  3: "bg-red-400",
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

  if (!mounted || infoLoading) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="animate-pulse space-y-6">
          <div className="h-10 bg-slate-100 rounded w-1/2" />
          <div className="h-5 bg-slate-100 rounded w-1/3" />
          <div className="bg-white rounded-lg border border-slate-200 p-6">
            <div className="h-32 bg-slate-100 rounded" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start gap-4 mb-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-2xl font-semibold text-slate-900">
              ${formatMNEE(contributionAmount)}
              <span className="text-base font-normal text-slate-500 ml-1">/round</span>
            </h1>
            <span className={`inline-flex items-center h-6 px-2.5 rounded text-xs font-medium text-white ${stateColors[state as keyof typeof stateColors]}`}>
              {state === 1 && <div className="w-1.5 h-1.5 rounded-full bg-white mr-1.5 animate-pulse" />}
              {stateLabels[state]}
            </span>
          </div>
          <p className="text-sm text-slate-500 font-mono">{shortenAddress(roscaAddress, 8)}</p>
          {isMember && (
            <span className="inline-flex items-center gap-1.5 mt-2 h-6 px-2.5 rounded text-xs font-medium bg-blue-50 text-blue-700">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              You are a member
            </span>
          )}
        </div>
      </div>

      {/* Progress Card */}
      <div className="bg-white rounded-lg border border-slate-200 p-5 mb-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-medium text-slate-900">Round {currentRoundNum} of {totalRounds}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {state === 1 && roundState === 1 && timeLeft > 0 && (
                <span className="flex items-center gap-1">
                  <svg className="w-3.5 h-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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
            <p className="text-lg font-semibold text-slate-900">{Math.round(progressPercent)}%</p>
            <p className="text-xs text-slate-500">Complete</p>
          </div>
        </div>
        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
          <div
            className="bg-slate-900 h-2 rounded-full transition-all duration-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left Column */}
        <div className="space-y-5">
          {/* Pot Info */}
          <div className="bg-white rounded-lg border border-slate-200 p-5">
            <h3 className="text-xs font-medium text-slate-500 mb-1">This Round's Pot</h3>
            <p className="text-2xl font-semibold text-slate-900 mb-1">
              ${formatMNEE(potAmount || potentialPot)}
            </p>
            <p className="text-sm text-slate-500">
              {memberCount} members × ${formatMNEE(contributionAmount)}
            </p>
          </div>

          {/* Join Card (for non-members) */}
          {!isMember && state === 0 && memberCount < maxMembers && isConnected && (
            <div className="bg-white rounded-lg border border-slate-200 p-5">
              <h3 className="text-sm font-medium text-slate-900 mb-2">Join This Circle</h3>
              <p className="text-sm text-slate-500 mb-4">
                Collateral required: <span className="font-medium text-slate-900">${formatMNEE(collateralNeeded)}</span> ({collateralRate}% based on your rep)
              </p>

              <div className="flex justify-between text-sm mb-4 p-3 rounded-lg bg-slate-50">
                <span className="text-slate-500">Your MNEE Balance</span>
                <span className="font-medium text-slate-900">${balance ? formatUnits(balance, 6) : "0"}</span>
              </div>

              {!hasEnoughBalance && (
                <button
                  onClick={handleMintTokens}
                  disabled={isMinting}
                  className="w-full h-9 mb-3 rounded-md border border-slate-200 text-slate-700 text-sm font-medium
                           hover:bg-slate-50 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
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
                    "Get Test Tokens"
                  )}
                </button>
              )}

              <button
                onClick={handleJoin}
                disabled={!hasEnoughBalance || isJoining || isApproving}
                className="w-full h-9 rounded-md bg-slate-900 text-white text-sm font-medium
                         hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed
                         transition-colors flex items-center justify-center gap-2"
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
            <div className="bg-white rounded-lg border border-slate-200 p-5">
              <h3 className="text-sm font-medium text-slate-900 mb-4">Your Status</h3>

              <div className="space-y-2 mb-4">
                <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50">
                  <span className="text-sm text-slate-500">Contributed this round</span>
                  <span className={`inline-flex items-center h-5 px-2 rounded text-xs font-medium ${
                    hasContributed
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-500"
                  }`}>
                    {hasContributed ? "Yes" : "No"}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50">
                  <span className="text-sm text-slate-500">Received payout</span>
                  <span className={`inline-flex items-center h-5 px-2 rounded text-xs font-medium ${
                    hasReceivedPayout
                      ? "bg-blue-50 text-blue-700"
                      : "bg-slate-100 text-slate-500"
                  }`}>
                    {hasReceivedPayout ? "Yes" : "No"}
                  </span>
                </div>
                {userBidAmount !== undefined && userBidAmount > 0n && (
                  <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50">
                    <span className="text-sm text-slate-500">Your bid</span>
                    <span className="text-sm font-medium text-slate-900">${formatMNEE(userBidAmount)}</span>
                  </div>
                )}
              </div>

              {state === 1 && !hasContributed && (
                <button
                  onClick={handleContribute}
                  disabled={isContributing || isApproving}
                  className="w-full h-9 rounded-md bg-slate-900 text-white text-sm font-medium
                           hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                >
                  {isApproving ? "Approving..." : isContributing ? "Contributing..." : `Contribute $${formatMNEE(contributionAmount)}`}
                </button>
              )}
            </div>
          )}

          {/* Bidding (for eligible members) */}
          {isMember && hasContributed && !hasReceivedPayout && state === 1 && roundState === 1 && (
            <div className="bg-white rounded-lg border border-slate-200 p-5">
              <h3 className="text-sm font-medium text-slate-900 mb-1">Place Your Bid</h3>
              <p className="text-xs text-slate-500 mb-4">Bid lower to get payout sooner</p>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-medium text-slate-700 mb-1.5 block">Bid Amount (MNEE)</label>
                  <input
                    type="number"
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                    placeholder={formatMNEE(potAmount || potentialPot)}
                    max={Number(potAmount || potentialPot) / 1e6}
                    min={1}
                    className="w-full h-10 px-3 rounded-md border border-slate-200 bg-white
                             text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400
                             transition-colors"
                  />
                  <p className="text-xs text-slate-500 mt-1.5">
                    Max: ${formatMNEE(potAmount || potentialPot)} (full pot)
                  </p>
                </div>

                {bidAmount && (
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <p className="text-xs text-slate-500 mb-2">If you win with this bid:</p>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs text-slate-500">You receive</p>
                        <p className="text-sm font-medium text-slate-900">${bidAmount}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Others share</p>
                        <p className="text-sm font-medium text-slate-900">
                          ${(Number(potAmount || potentialPot) / 1e6 - parseFloat(bidAmount)).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <button
                  onClick={handlePlaceBid}
                  disabled={isBidding || !bidAmount}
                  className="w-full h-9 rounded-md bg-slate-900 text-white text-sm font-medium
                           hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed
                           transition-colors flex items-center justify-center gap-2"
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
        <div className="space-y-5">
          {/* Current Bids */}
          <div className="bg-white rounded-lg border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-slate-900">Current Bids</h3>
              <span className="text-xs text-slate-500">Lowest bid wins</span>
            </div>

            {sortedBids.length === 0 ? (
              <div className="text-center py-6">
                <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center mx-auto mb-2">
                  <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <p className="text-sm text-slate-500">No bids yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {sortedBids.map((bid, idx) => (
                  <div
                    key={idx}
                    className={`flex justify-between items-center p-3 rounded-lg ${
                      idx === 0
                        ? "bg-emerald-50 border border-emerald-100"
                        : "bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                        idx === 0 ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-600"
                      }`}>
                        {idx + 1}
                      </div>
                      <span className="text-sm font-mono text-slate-700">{shortenAddress(bid.address, 4)}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-medium text-slate-900">${formatMNEE(bid.amount)}</span>
                      {idx === 0 && (
                        <span className="block text-xs text-emerald-600 font-medium">Winning</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Members */}
          <div className="bg-white rounded-lg border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-slate-900">Members</h3>
              <span className="inline-flex items-center h-5 px-2 rounded text-xs font-medium bg-slate-100 text-slate-600">
                {memberCount}/{maxMembers}
              </span>
            </div>

            {membersArray && membersArray.length > 0 ? (
              <div className="space-y-2">
                {membersArray.map((member, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 rounded-lg bg-slate-50">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-2 h-2 rounded-full ${member.isActive ? "bg-emerald-500" : "bg-slate-300"}`} />
                      <div>
                        <p className="text-sm font-mono text-slate-700">
                          {shortenAddress(member.addr, 4)}
                          {member.addr.toLowerCase() === userAddress?.toLowerCase() && (
                            <span className="ml-1.5 text-xs text-blue-600 font-medium">(You)</span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">
                          Collateral: ${formatMNEE(member.collateralDeposited)}
                        </p>
                      </div>
                    </div>
                    {member.hasReceivedPayout && (
                      <span className="inline-flex items-center h-5 px-2 rounded text-xs font-medium bg-blue-50 text-blue-700">
                        Paid
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6">
                <p className="text-sm text-slate-500">No members yet</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
