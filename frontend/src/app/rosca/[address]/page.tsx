"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccount } from "wagmi";
import { shortenAddress, formatMNEE } from "@/lib/utils";

// Mock data - replace with contract reads
const mockROSCA = {
  state: 1, // ACTIVE
  currentRound: 3,
  totalRounds: 5,
  memberCount: 5,
  contributionAmount: BigInt(100 * 1e6),
  potAmount: BigInt(500 * 1e6),
  biddingDeadline: Date.now() + 18 * 60 * 60 * 1000, // 18 hours from now
};

const mockMembers = [
  { address: "0x1234...5678", rep: 85, paid: true, receivedPayout: true, round: 1 },
  { address: "0xabcd...ef01", rep: 62, paid: true, receivedPayout: true, round: 2 },
  { address: "0x9876...5432", rep: 45, paid: true, receivedPayout: false, bidding: true },
  { address: "0xfedc...ba98", rep: 90, paid: true, receivedPayout: false },
  { address: "0x5555...6666", rep: 30, paid: false, receivedPayout: false },
];

const mockBids = [
  { address: "0x1234...5678", amount: BigInt(480 * 1e6) },
  { address: "0x9876...5432", amount: BigInt(475 * 1e6) },
  { address: "0xabcd...ef01", amount: BigInt(490 * 1e6) },
];

const stateLabels = ["Pending", "Active", "Completed", "Cancelled"];

export default function ROSCADetailPage({ params }: { params: { address: string } }) {
  const { address: userAddress, isConnected } = useAccount();
  const [bidAmount, setBidAmount] = useState("");

  const timeLeft = mockROSCA.biddingDeadline - Date.now();
  const hoursLeft = Math.floor(timeLeft / (1000 * 60 * 60));
  const minutesLeft = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));

  const isMember = true; // Mock - check if user is member
  const hasContributed = true; // Mock
  const hasReceivedPayout = false; // Mock
  const userBid = mockBids.find(b => b.address === "0x9876...5432"); // Mock current user bid

  // Sort bids lowest first
  const sortedBids = [...mockBids].sort((a, b) => Number(a.amount - b.amount));
  const lowestBid = sortedBids[0];

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex justify-between items-start mb-8">
        <div>
          <h1 className="text-3xl font-bold">
            ${formatMNEE(mockROSCA.contributionAmount)}/month ROSCA
          </h1>
          <p className="text-muted-foreground">{params.address}</p>
        </div>
        <span className="px-3 py-1 text-sm rounded-full bg-green-500 text-white">
          {stateLabels[mockROSCA.state]}
        </span>
      </div>

      {/* Progress */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Round {mockROSCA.currentRound} of {mockROSCA.totalRounds}</CardTitle>
          <CardDescription>
            {mockROSCA.state === 1 && `Bidding ends in ${hoursLeft}h ${minutesLeft}m`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="w-full bg-secondary rounded-full h-3">
            <div
              className="bg-primary h-3 rounded-full transition-all"
              style={{ width: `${(mockROSCA.currentRound / mockROSCA.totalRounds) * 100}%` }}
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
              <p className="text-4xl font-bold mb-2">${formatMNEE(mockROSCA.potAmount)}</p>
              <p className="text-sm text-muted-foreground">
                {mockROSCA.memberCount} members &times; ${formatMNEE(mockROSCA.contributionAmount)}
              </p>
            </CardContent>
          </Card>

          {/* Your Status */}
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
                {userBid && (
                  <div className="flex justify-between">
                    <span>Your bid</span>
                    <span>${formatMNEE(userBid.amount)}</span>
                  </div>
                )}

                {!hasContributed && (
                  <Button className="w-full">Contribute ${formatMNEE(mockROSCA.contributionAmount)}</Button>
                )}
              </CardContent>
            </Card>
          )}

          {/* Bidding */}
          {isMember && hasContributed && !hasReceivedPayout && (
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
                    placeholder={formatMNEE(mockROSCA.potAmount)}
                    max={Number(mockROSCA.potAmount) / 1e6}
                    min={1}
                  />
                  <p className="text-xs text-muted-foreground">
                    Max: ${formatMNEE(mockROSCA.potAmount)} (full pot)
                  </p>
                </div>

                {bidAmount && (
                  <div className="bg-secondary p-3 rounded-lg text-sm">
                    <p>If you win with this bid:</p>
                    <p>You receive: <strong>${bidAmount}</strong></p>
                    <p>Others share: <strong>${(Number(mockROSCA.potAmount) / 1e6 - parseFloat(bidAmount)).toFixed(2)}</strong></p>
                  </div>
                )}

                <Button className="w-full">
                  {userBid ? "Update Bid" : "Place Bid"}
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
                      <span className="text-sm">{bid.address}</span>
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
              <CardTitle>Members</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {mockMembers.map((member, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-secondary rounded-lg">
                    <div className="flex items-center gap-3">
                      <span className={`w-2 h-2 rounded-full ${member.paid ? "bg-green-500" : "bg-yellow-500"}`} />
                      <div>
                        <p className="text-sm font-medium">{member.address}</p>
                        <p className="text-xs text-muted-foreground">
                          Rep: &#9733;{member.rep}
                        </p>
                      </div>
                    </div>
                    <div className="text-right text-xs">
                      {member.receivedPayout && <p className="text-muted-foreground">Received R{member.round}</p>}
                      {member.bidding && <p className="text-primary">Bidding</p>}
                      {!member.paid && <p className="text-yellow-500">Pending</p>}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
