"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccount } from "wagmi";

export default function CreatePage() {
  const { isConnected } = useAccount();
  const [contribution, setContribution] = useState("100");
  const [members, setMembers] = useState("5");
  const [duration, setDuration] = useState("7");

  const potSize = parseFloat(contribution || "0") * parseInt(members || "0");
  const collateralRequired = potSize * 0.25; // 25% for new users

  const handleCreate = async () => {
    // TODO: Implement contract interaction
    alert("Contract interaction not yet implemented. Deploy contracts first!");
  };

  if (!isConnected) {
    return (
      <div className="max-w-lg mx-auto text-center py-16">
        <h1 className="text-2xl font-bold mb-4">Connect Wallet</h1>
        <p className="text-muted-foreground">
          Please connect your wallet to create a ROSCA
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="text-3xl font-bold mb-2">Create New ROSCA</h1>
      <p className="text-muted-foreground mb-8">
        Set up a new savings circle for others to join
      </p>

      <Card>
        <CardHeader>
          <CardTitle>ROSCA Parameters</CardTitle>
          <CardDescription>
            Configure your savings circle
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Contribution Amount */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Contribution Amount (MNEE)</label>
            <Input
              type="number"
              value={contribution}
              onChange={(e) => setContribution(e.target.value)}
              placeholder="100"
              min="1"
            />
            <p className="text-xs text-muted-foreground">
              Amount each member contributes per round
            </p>
          </div>

          {/* Number of Members */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Number of Members</label>
            <Input
              type="number"
              value={members}
              onChange={(e) => setMembers(e.target.value)}
              placeholder="5"
              min="3"
              max="12"
            />
            <p className="text-xs text-muted-foreground">
              3-12 members allowed
            </p>
          </div>

          {/* Round Duration */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Round Duration (days)</label>
            <Input
              type="number"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="7"
              min="1"
            />
            <p className="text-xs text-muted-foreground">
              Duration of each contribution + bidding round
            </p>
          </div>

          {/* Summary */}
          <div className="bg-secondary p-4 rounded-lg space-y-2">
            <h3 className="font-medium">Summary</h3>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Total Pot</span>
              <span>${potSize.toFixed(2)} MNEE</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Your Collateral</span>
              <span>${collateralRequired.toFixed(2)} MNEE</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Duration</span>
              <span>{parseInt(members || "0") * parseInt(duration || "0")} days total</span>
            </div>
          </div>

          <Button className="w-full" size="lg" onClick={handleCreate}>
            Create ROSCA
          </Button>

          <p className="text-xs text-center text-muted-foreground">
            You&apos;ll automatically join as the first member
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
