"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { addresses } from "@/lib/contracts";
import { parseUnits, formatUnits } from "viem";

const stateLabels = ["Pending", "Active", "Completed", "Cancelled"];
const roundStateLabels = ["Contributing", "Bidding", "Grace Period", "Settled"];

export default function ROSCADetailPage({ params }: { params: Promise<{ address: string }> }) {
  const { address: roscaAddress } = use(params);
  const { address: userAddress, isConnected } = useAccount();
  const [bidAmount, setBidAmount] = useState("");
  const [mounted, setMounted] = useState(false);
  const [pendingAction, setPendingAction] = useState<"join" | "contribute" | null>(null);

  // Fix hydration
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
      // After approval, trigger the pending action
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

  if (!mounted || infoLoading) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="animate-pulse space-y-6">
          <div className="h-10 bg-secondary rounded w-1/2" />
          <div className="h-6 bg-secondary rounded w-1/3" />
          <Card><CardContent className="py-8"><div className="h-32 bg-secondary rounded" /></CardContent></Card>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex justify-between items-start mb-8">
        <div>
          <h1 className="text-3xl font-bold">
            ${formatMNEE(contributionAmount)}/round ROSCA
          </h1>
          <p className="text-muted-foreground font-mono text-sm">{shortenAddress(roscaAddress, 8)}</p>
          {isMember && (
            <span className="inline-block mt-2 px-2 py-1 text-xs rounded-full bg-primary/10 text-primary border border-primary">
              You are a member
            </span>
          )}
        </div>
        <span className={`px-3 py-1 text-sm rounded-full text-white ${
          state === 0 ? "bg-yellow-500" : state === 1 ? "bg-green-500" : state === 2 ? "bg-blue-500" : "bg-gray-500"
        }`}>
          {stateLabels[state]}
        </span>
      </div>

      {/* Progress */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Round {currentRoundNum} of {totalRounds}</CardTitle>
          <CardDescription>
            {state === 1 && roundState === 1 && timeLeft > 0 && `Bidding ends in ${hoursLeft}h ${minutesLeft}m`}
            {state === 1 && roundState === 0 && "Contributing phase"}
            {state === 0 && `Waiting for ${maxMembers - memberCount} more members`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="w-full bg-secondary rounded-full h-3">
            <div
              className="bg-primary h-3 rounded-full transition-all"
              style={{ width: `${totalRounds > 0 ? (currentRoundNum / totalRounds) * 100 : 0}%` }}
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column */}
        <div className="space-y-6">
          {/* Pot Info */}
          <Card>
            <CardHeader>
              <CardTitle>This Round&apos;s Pot</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-4xl font-bold mb-2">${formatMNEE(potAmount || potentialPot)}</p>
              <p className="text-sm text-muted-foreground">
                {memberCount} members &times; ${formatMNEE(contributionAmount)}
              </p>
            </CardContent>
          </Card>

          {/* Join Card (for non-members) */}
          {!isMember && state === 0 && memberCount < maxMembers && isConnected && (
            <Card>
              <CardHeader>
                <CardTitle>Join This ROSCA</CardTitle>
                <CardDescription>
                  Collateral required: ${formatMNEE(collateralNeeded)} ({collateralRate}% based on your rep)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Your MNEE Balance</span>
                  <span>${balance ? formatUnits(balance, 6) : "0"}</span>
                </div>
                {!hasEnoughBalance && (
                  <Button variant="outline" className="w-full" onClick={handleMintTokens} disabled={isMinting}>
                    {isMinting ? "Minting..." : "Mint Test Tokens"}
                  </Button>
                )}
                <Button
                  className="w-full"
                  onClick={handleJoin}
                  disabled={!hasEnoughBalance || isJoining || isApproving}
                >
                  {isApproving ? "Approving..." : isJoining ? "Joining..." : hasEnoughAllowance ? "Join ROSCA" : "Approve & Join"}
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Your Status (for members) */}
          {isMember && (
            <Card>
              <CardHeader>
                <CardTitle>Your Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between">
                  <span>Contributed this round</span>
                  <span>{hasContributed ? "Yes" : "No"}</span>
                </div>
                <div className="flex justify-between">
                  <span>Received payout</span>
                  <span>{hasReceivedPayout ? "Yes" : "No"}</span>
                </div>
                {userBidAmount !== undefined && userBidAmount > 0n && (
                  <div className="flex justify-between">
                    <span>Your bid</span>
                    <span>${formatMNEE(userBidAmount)}</span>
                  </div>
                )}

                {state === 1 && !hasContributed && (
                  <Button className="w-full" onClick={handleContribute} disabled={isContributing || isApproving}>
                    {isApproving ? "Approving..." : isContributing ? "Contributing..." : `Contribute $${formatMNEE(contributionAmount)}`}
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          {/* Bidding (for eligible members) */}
          {isMember && hasContributed && !hasReceivedPayout && state === 1 && roundState === 1 && (
            <Card>
              <CardHeader>
                <CardTitle>Place Bid</CardTitle>
                <CardDescription>
                  Bid lower to get payout sooner. Surplus goes to remaining members.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Bid Amount (MNEE)</label>
                  <Input
                    type="number"
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                    placeholder={formatMNEE(potAmount || potentialPot)}
                    max={Number(potAmount || potentialPot) / 1e6}
                    min={1}
                  />
                  <p className="text-xs text-muted-foreground">
                    Max: ${formatMNEE(potAmount || potentialPot)} (full pot)
                  </p>
                </div>

                {bidAmount && (
                  <div className="bg-secondary p-3 rounded-lg text-sm">
                    <p>If you win with this bid:</p>
                    <p>You receive: <strong>${bidAmount}</strong></p>
                    <p>Others share: <strong>${(Number(potAmount || potentialPot) / 1e6 - parseFloat(bidAmount)).toFixed(2)}</strong></p>
                  </div>
                )}

                <Button className="w-full" onClick={handlePlaceBid} disabled={isBidding || !bidAmount}>
                  {isBidding ? "Placing Bid..." : userBidAmount && userBidAmount > 0n ? "Update Bid" : "Place Bid"}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* Current Bids */}
          <Card>
            <CardHeader>
              <CardTitle>Current Bids</CardTitle>
              <CardDescription>Lowest bid wins the pot</CardDescription>
            </CardHeader>
            <CardContent>
              {sortedBids.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">No bids yet</p>
              ) : (
                <div className="space-y-2">
                  {sortedBids.map((bid, idx) => (
                    <div
                      key={idx}
                      className={`flex justify-between items-center p-3 rounded-lg ${
                        idx === 0 ? "bg-primary/10 border border-primary" : "bg-secondary"
                      }`}
                    >
                      <span className="text-sm font-mono">{shortenAddress(bid.address, 4)}</span>
                      <span className="font-medium">
                        ${formatMNEE(bid.amount)}
                        {idx === 0 && <span className="text-xs ml-2 text-primary">Winning</span>}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Members */}
          <Card>
            <CardHeader>
              <CardTitle>Members ({memberCount}/{maxMembers})</CardTitle>
            </CardHeader>
            <CardContent>
              {membersArray && membersArray.length > 0 ? (
                <div className="space-y-2">
                  {membersArray.map((member, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 bg-secondary rounded-lg">
                      <div className="flex items-center gap-3">
                        <span className={`w-2 h-2 rounded-full ${member.isActive ? "bg-green-500" : "bg-gray-500"}`} />
                        <div>
                          <p className="text-sm font-mono">{shortenAddress(member.addr, 4)}</p>
                          <p className="text-xs text-muted-foreground">
                            Collateral: ${formatMNEE(member.collateralDeposited)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right text-xs">
                        {member.hasReceivedPayout && <p className="text-green-600">Received Payout</p>}
                        {member.addr.toLowerCase() === userAddress?.toLowerCase() && <p className="text-primary">You</p>}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-4">No members yet</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
