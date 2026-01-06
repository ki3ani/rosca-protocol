"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { formatMNEE } from "@/lib/utils";

// Mock data for demo - replace with actual contract reads
const mockROSCAs = [
  {
    address: "0x1234...5678",
    contributionAmount: BigInt(100 * 1e6),
    maxMembers: 5,
    memberCount: 3,
    currentRound: 0,
    state: 0, // PENDING
    creatorRep: 85,
  },
  {
    address: "0xabcd...ef01",
    contributionAmount: BigInt(50 * 1e6),
    maxMembers: 8,
    memberCount: 8,
    currentRound: 3,
    state: 1, // ACTIVE
    creatorRep: 120,
  },
  {
    address: "0x9876...5432",
    contributionAmount: BigInt(200 * 1e6),
    maxMembers: 4,
    memberCount: 2,
    currentRound: 0,
    state: 0, // PENDING
    creatorRep: 45,
  },
];

const stateLabels = ["Pending", "Active", "Completed", "Cancelled"];
const stateColors = ["bg-yellow-500", "bg-green-500", "bg-blue-500", "bg-gray-500"];

export default function BrowsePage() {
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {mockROSCAs.map((rosca, idx) => (
          <Card key={idx} className="hover:shadow-lg transition-shadow">
            <CardHeader>
              <div className="flex justify-between items-start">
                <CardTitle className="text-xl">
                  ${formatMNEE(rosca.contributionAmount)}/month
                </CardTitle>
                <span className={`px-2 py-1 text-xs rounded-full text-white ${stateColors[rosca.state]}`}>
                  {stateLabels[rosca.state]}
                </span>
              </div>
              <CardDescription>
                {rosca.maxMembers} members &bull; Pot: ${formatMNEE(rosca.contributionAmount * BigInt(rosca.maxMembers))}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Members</span>
                  <span>{rosca.memberCount}/{rosca.maxMembers}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Round</span>
                  <span>{rosca.currentRound}/{rosca.maxMembers}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Creator Rep</span>
                  <span>&#9733; {rosca.creatorRep}</span>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-secondary rounded-full h-2">
                  <div
                    className="bg-primary h-2 rounded-full"
                    style={{ width: `${(rosca.memberCount / rosca.maxMembers) * 100}%` }}
                  />
                </div>

                <Link href={`/rosca/${rosca.address}`}>
                  <Button className="w-full" variant={rosca.state === 0 ? "default" : "outline"}>
                    {rosca.state === 0 ? "Join ROSCA" : "View Details"}
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {mockROSCAs.length === 0 && (
        <div className="text-center py-16">
          <p className="text-muted-foreground mb-4">No ROSCAs available</p>
          <Link href="/create">
            <Button>Create the first one</Button>
          </Link>
        </div>
      )}
    </div>
  );
}
