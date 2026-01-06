"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAccount } from "wagmi";
import { shortenAddress } from "@/lib/utils";
import Link from "next/link";

// Mock data - replace with contract reads
const mockUserStats = {
  reputation: 45,
  completedROSCAs: 3,
  createdROSCAs: 1,
  defaultedROSCAs: 0,
  latePayments: 0,
  totalSaved: BigInt(1500 * 1e6),
};

const mockActiveROSCAs = [
  {
    address: "0x1234...5678",
    contribution: 100,
    round: 3,
    totalRounds: 5,
    status: "bidding",
  },
  {
    address: "0xabcd...ef01",
    contribution: 50,
    round: 1,
    totalRounds: 8,
    status: "contributing",
  },
];

function getCollateralTier(rep: number): { rate: number; nextTier: string } {
  if (rep > 100) return { rate: 10, nextTier: "Max tier reached!" };
  if (rep > 50) return { rate: 15, nextTier: `${100 - rep + 1} more points for 10%` };
  if (rep > 20) return { rate: 20, nextTier: `${50 - rep + 1} more points for 15%` };
  return { rate: 25, nextTier: `${20 - rep + 1} more points for 20%` };
}

export default function ProfilePage() {
  const { address, isConnected } = useAccount();

  if (!isConnected) {
    return (
      <div className="max-w-lg mx-auto text-center py-16">
        <h1 className="text-2xl font-bold mb-4">Connect Wallet</h1>
        <p className="text-muted-foreground">
          Please connect your wallet to view your profile
        </p>
      </div>
    );
  }

  const tier = getCollateralTier(mockUserStats.reputation);

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold mb-2">Your Profile</h1>
      <p className="text-muted-foreground mb-8">{address && shortenAddress(address, 6)}</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {/* Reputation Card */}
        <Card>
          <CardHeader>
            <CardTitle>Reputation Score</CardTitle>
            <CardDescription>Your on-chain credit score</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-center mb-4">
              <span className="text-5xl font-bold">&#9733; {mockUserStats.reputation}</span>
            </div>
            <div className="w-full bg-secondary rounded-full h-3 mb-2">
              <div
                className="bg-primary h-3 rounded-full transition-all"
                style={{ width: `${Math.min(mockUserStats.reputation, 100)}%` }}
              />
            </div>
            <p className="text-sm text-muted-foreground text-center">
              {tier.nextTier}
            </p>
          </CardContent>
        </Card>

        {/* Collateral Tier Card */}
        <Card>
          <CardHeader>
            <CardTitle>Collateral Rate</CardTitle>
            <CardDescription>Based on your reputation</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-center mb-4">
              <span className="text-5xl font-bold">{tier.rate}%</span>
            </div>
            <div className="grid grid-cols-4 gap-1 text-xs text-center">
              <div className={`p-2 rounded ${tier.rate === 25 ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
                25%
              </div>
              <div className={`p-2 rounded ${tier.rate === 20 ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
                20%
              </div>
              <div className={`p-2 rounded ${tier.rate === 15 ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
                15%
              </div>
              <div className={`p-2 rounded ${tier.rate === 10 ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
                10%
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Completed</CardDescription>
            <CardTitle className="text-2xl">{mockUserStats.completedROSCAs}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Created</CardDescription>
            <CardTitle className="text-2xl">{mockUserStats.createdROSCAs}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Saved</CardDescription>
            <CardTitle className="text-2xl">${(Number(mockUserStats.totalSaved) / 1e6).toFixed(0)}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Defaults</CardDescription>
            <CardTitle className="text-2xl">{mockUserStats.defaultedROSCAs}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Active ROSCAs */}
      <Card>
        <CardHeader>
          <CardTitle>Active ROSCAs</CardTitle>
          <CardDescription>Your current savings circles</CardDescription>
        </CardHeader>
        <CardContent>
          {mockActiveROSCAs.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground mb-4">No active ROSCAs</p>
              <Link href="/browse">
                <Button>Find a ROSCA to join</Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {mockActiveROSCAs.map((rosca, idx) => (
                <div key={idx} className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <p className="font-medium">${rosca.contribution}/month</p>
                    <p className="text-sm text-muted-foreground">
                      Round {rosca.round}/{rosca.totalRounds} &bull; {rosca.status}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="w-24 bg-secondary rounded-full h-2">
                      <div
                        className="bg-primary h-2 rounded-full"
                        style={{ width: `${(rosca.round / rosca.totalRounds) * 100}%` }}
                      />
                    </div>
                    <Link href={`/rosca/${rosca.address}`}>
                      <Button variant="outline" size="sm">View</Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
