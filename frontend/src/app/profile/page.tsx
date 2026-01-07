"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAccount } from "wagmi";
import { shortenAddress, formatMNEE } from "@/lib/utils";
import Link from "next/link";
import { useUserStats, useMNEEBalance, useMintMNEE } from "@/hooks/useContracts";
import { useReadContract } from "wagmi";
import { contracts, addresses } from "@/lib/contracts";
import { formatUnits } from "viem";
import { useEffect } from "react";

function getCollateralTier(rep: number): { rate: number; nextTier: string } {
  if (rep > 100) return { rate: 10, nextTier: "Max tier reached!" };
  if (rep > 50) return { rate: 15, nextTier: `${101 - rep} more points for 10%` };
  if (rep > 20) return { rate: 20, nextTier: `${51 - rep} more points for 15%` };
  return { rate: 25, nextTier: `${21 - rep} more points for 20%` };
}

// Component to show ROSCA card with details
function ActiveROSCACard({ address }: { address: string }) {
  const { data: info } = useReadContract({
    address: address as `0x${string}`,
    abi: contracts.ROSCA.abi,
    functionName: "getROSCAInfo",
  });

  if (!info) return null;

  const infoArray = info as readonly [number, bigint, bigint, bigint, bigint, bigint, bigint];
  const [state, currentRound, totalRounds, memberCount, maxMembers, contributionAmount] = infoArray;

  // Only show active ROSCAs
  if (state === 2 || state === 3) return null;

  const stateLabels = ["Pending", "Active", "Completed", "Cancelled"];

  return (
    <div className="flex items-center justify-between p-4 border rounded-lg">
      <div>
        <p className="font-medium">${formatMNEE(contributionAmount)}/round</p>
        <p className="text-sm text-muted-foreground">
          Round {Number(currentRound)}/{Number(totalRounds)} &bull; {stateLabels[state]}
        </p>
      </div>
      <div className="flex items-center gap-4">
        <div className="w-24 bg-secondary rounded-full h-2">
          <div
            className="bg-primary h-2 rounded-full"
            style={{ width: `${Number(totalRounds) > 0 ? (Number(currentRound) / Number(totalRounds)) * 100 : 0}%` }}
          />
        </div>
        <Link href={`/rosca/${address}`}>
          <Button variant="outline" size="sm">View</Button>
        </Link>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { address, isConnected } = useAccount();

  // Fetch user stats from contract
  const { data: userStats, isLoading: statsLoading } = useUserStats(address);
  const { data: balance } = useMNEEBalance(address);
  const { mint, isPending: isMinting, isSuccess: mintSuccess } = useMintMNEE();

  // Fetch user's ROSCAs
  const { data: memberROSCAs } = useReadContract({
    address: addresses.ROSCAFactory as `0x${string}`,
    abi: contracts.ROSCAFactory.abi,
    functionName: "getMemberROSCAs",
    args: [address as `0x${string}`],
    query: { enabled: !!address },
  });

  const { data: creatorROSCAs } = useReadContract({
    address: addresses.ROSCAFactory as `0x${string}`,
    abi: contracts.ROSCAFactory.abi,
    functionName: "getCreatorROSCAs",
    args: [address as `0x${string}`],
    query: { enabled: !!address },
  });

  useEffect(() => {
    if (mintSuccess) {
      window.location.reload();
    }
  }, [mintSuccess]);

  const handleMintTokens = () => {
    if (address) {
      mint(address, 10000);
    }
  };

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

  // Parse user stats
  const reputation = userStats ? Number((userStats as any).reputation) : 0;
  const completedROSCAs = userStats ? Number((userStats as any).completedROSCAs) : 0;
  const createdROSCAsCount = userStats ? Number((userStats as any).createdROSCAs) : 0;
  const defaultedROSCAs = userStats ? Number((userStats as any).defaultedROSCAs) : 0;
  const latePayments = userStats ? Number((userStats as any).latePayments) : 0;
  const totalSaved = userStats ? (userStats as any).totalSaved as bigint : BigInt(0);

  const tier = getCollateralTier(reputation);

  // Combine member and creator ROSCAs (unique)
  const allROSCAs = new Set([
    ...((memberROSCAs as string[]) || []),
    ...((creatorROSCAs as string[]) || []),
  ]);
  const activeROSCAs = Array.from(allROSCAs);

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold mb-2">Your Profile</h1>
      <p className="text-muted-foreground mb-8 font-mono">{address && shortenAddress(address, 6)}</p>

      {/* MNEE Balance */}
      <Card className="mb-6">
        <CardContent className="pt-6">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-sm text-muted-foreground">Your MNEE Balance</p>
              <p className="text-2xl font-bold">${balance ? formatUnits(balance, 6) : "0"}</p>
            </div>
            <Button variant="outline" onClick={handleMintTokens} disabled={isMinting}>
              {isMinting ? "Minting..." : "Mint Test Tokens"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {/* Reputation Card */}
        <Card>
          <CardHeader>
            <CardTitle>Reputation Score</CardTitle>
            <CardDescription>Your on-chain credit score</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-center mb-4">
              <span className="text-5xl font-bold">&#9733; {reputation}</span>
            </div>
            <div className="w-full bg-secondary rounded-full h-3 mb-2">
              <div
                className="bg-primary h-3 rounded-full transition-all"
                style={{ width: `${Math.min(reputation, 100)}%` }}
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
            <CardTitle className="text-2xl">{completedROSCAs}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Created</CardDescription>
            <CardTitle className="text-2xl">{createdROSCAsCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Saved</CardDescription>
            <CardTitle className="text-2xl">${formatMNEE(totalSaved)}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Defaults</CardDescription>
            <CardTitle className="text-2xl">{defaultedROSCAs}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Active ROSCAs */}
      <Card>
        <CardHeader>
          <CardTitle>Your ROSCAs</CardTitle>
          <CardDescription>Savings circles you&apos;re part of</CardDescription>
        </CardHeader>
        <CardContent>
          {activeROSCAs.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground mb-4">No active ROSCAs</p>
              <Link href="/browse">
                <Button>Find a ROSCA to join</Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {activeROSCAs.map((roscaAddress) => (
                <ActiveROSCACard key={roscaAddress} address={roscaAddress} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
