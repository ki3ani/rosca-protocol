"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { formatMNEE } from "@/lib/utils";
import { useAllROSCAs, useUserReputation, useIsMember } from "@/hooks/useContracts";
import { contracts } from "@/lib/contracts";
import { useReadContract, useAccount } from "wagmi";

const stateLabels = ["Pending", "Active", "Completed", "Cancelled"];
const stateColors = ["bg-yellow-500", "bg-green-500", "bg-blue-500", "bg-gray-500"];

// Component to display a single ROSCA card with its data
function ROSCACard({ address }: { address: string }) {
  const { address: userAddress } = useAccount();

  const { data: info, isLoading } = useReadContract({
    address: address as `0x${string}`,
    abi: contracts.ROSCA.abi,
    functionName: "getROSCAInfo",
  });

  const { data: creator } = useReadContract({
    address: address as `0x${string}`,
    abi: contracts.ROSCA.abi,
    functionName: "creator",
  });

  const { data: creatorRep } = useUserReputation(creator as string);
  const { data: isMember } = useIsMember(address, userAddress);

  if (isLoading) {
    return (
      <Card className="animate-pulse">
        <CardHeader>
          <div className="h-6 bg-secondary rounded w-2/3" />
          <div className="h-4 bg-secondary rounded w-1/2 mt-2" />
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="h-4 bg-secondary rounded" />
            <div className="h-4 bg-secondary rounded" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!info) return null;

  const infoArray = info as readonly [number, bigint, bigint, bigint, bigint, bigint, bigint];
  const [state, currentRound, totalRounds, memberCount, maxMembers, contributionAmount, potentialPot] = infoArray;

  const canJoin = state === 0 && Number(memberCount) < Number(maxMembers) && !isMember;

  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardHeader>
        <div className="flex justify-between items-start">
          <div>
            <CardTitle className="text-xl">
              ${formatMNEE(contributionAmount)}/round
            </CardTitle>
            {isMember && (
              <span className="inline-block mt-1 px-2 py-0.5 text-xs rounded-full bg-primary/10 text-primary border border-primary">
                Member
              </span>
            )}
          </div>
          <span className={`px-2 py-1 text-xs rounded-full text-white ${stateColors[state]}`}>
            {stateLabels[state]}
          </span>
        </div>
        <CardDescription>
          {Number(maxMembers)} members &bull; Pot: ${formatMNEE(potentialPot)}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Members</span>
            <span>{Number(memberCount)}/{Number(maxMembers)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Round</span>
            <span>{Number(currentRound)}/{Number(totalRounds)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Creator Rep</span>
            <span>&#9733; {creatorRep !== undefined ? Number(creatorRep) : 0}</span>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-secondary rounded-full h-2">
            <div
              className="bg-primary h-2 rounded-full"
              style={{ width: `${(Number(memberCount) / Number(maxMembers)) * 100}%` }}
            />
          </div>

          <Link href={`/rosca/${address}`}>
            <Button className="w-full" variant={canJoin ? "default" : "outline"}>
              {isMember ? "View My ROSCA" : canJoin ? "Join ROSCA" : "View Details"}
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function BrowsePage() {
  const [mounted, setMounted] = useState(false);
  const { data: roscaAddresses, isLoading, error } = useAllROSCAs();

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="animate-pulse">
        <div className="h-10 bg-secondary rounded w-1/3 mb-8" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardHeader>
                <div className="h-6 bg-secondary rounded w-2/3" />
              </CardHeader>
              <CardContent>
                <div className="h-20 bg-secondary rounded" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold">Browse ROSCAs</h1>
          <p className="text-muted-foreground">Find a savings circle to join</p>
        </div>
        <Link href="/create">
          <Button>Create New ROSCA</Button>
        </Link>
      </div>

      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader>
                <div className="h-6 bg-secondary rounded w-2/3" />
                <div className="h-4 bg-secondary rounded w-1/2 mt-2" />
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="h-4 bg-secondary rounded" />
                  <div className="h-4 bg-secondary rounded" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {error && (
        <div className="text-center py-16">
          <p className="text-red-500 mb-4">Error loading ROSCAs: {error.message}</p>
          <Button onClick={() => window.location.reload()}>Retry</Button>
        </div>
      )}

      {!isLoading && !error && roscaAddresses && (roscaAddresses as string[]).length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {(roscaAddresses as string[]).map((address) => (
            <ROSCACard key={address} address={address} />
          ))}
        </div>
      )}

      {!isLoading && !error && (!roscaAddresses || (roscaAddresses as string[]).length === 0) && (
        <div className="text-center py-16">
          <p className="text-muted-foreground mb-4">No ROSCAs created yet</p>
          <Link href="/create">
            <Button>Create the first one</Button>
          </Link>
        </div>
      )}
    </div>
  );
}
