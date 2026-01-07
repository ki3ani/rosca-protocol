"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccount, useWaitForTransactionReceipt, useWriteContract, useReadContract } from "wagmi";
import { addresses, contracts } from "@/lib/contracts";
import { parseUnits, formatUnits } from "viem";
import { useRouter } from "next/navigation";

export default function CreatePage() {
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const [contribution, setContribution] = useState("100");
  const [members, setMembers] = useState("5");
  const [duration, setDuration] = useState("1");
  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState<"input" | "approving" | "creating" | "joining" | "success">("input");
  const [newRoscaAddress, setNewRoscaAddress] = useState<string | null>(null);

  // Fix hydration
  useEffect(() => {
    setMounted(true);
  }, []);

  // Read balance and allowance
  const { data: balance } = useReadContract({
    address: addresses.MockMNEE as `0x${string}`,
    abi: contracts.MockMNEE.abi,
    functionName: "balanceOf",
    args: [address as `0x${string}`],
    query: { enabled: !!address },
  });

  const { data: allowance, refetch: refetchAllowance } = useReadContract({
    address: addresses.MockMNEE as `0x${string}`,
    abi: contracts.MockMNEE.abi,
    functionName: "allowance",
    args: [address as `0x${string}`, addresses.ROSCAFactory as `0x${string}`],
    query: { enabled: !!address },
  });

  const { data: reputation } = useReadContract({
    address: addresses.ReputationRegistry as `0x${string}`,
    abi: contracts.ReputationRegistry.abi,
    functionName: "getReputation",
    args: [address as `0x${string}`],
    query: { enabled: !!address },
  });

  // Write contracts
  const { writeContract: approve, data: approveHash, isPending: isApproving, error: approveError } = useWriteContract();
  const { writeContract: createRosca, data: createHash, isPending: isCreating, error: createError } = useWriteContract();
  const { writeContract: mintTokens, data: mintHash, isPending: isMinting } = useWriteContract();

  // Wait for transactions
  const { isSuccess: approveSuccess } = useWaitForTransactionReceipt({ hash: approveHash });
  const { isSuccess: createSuccess, data: createReceipt } = useWaitForTransactionReceipt({ hash: createHash });
  const { isSuccess: mintSuccess } = useWaitForTransactionReceipt({ hash: mintHash });

  const potSize = parseFloat(contribution || "0") * parseInt(members || "0");
  const rep = reputation !== undefined ? Number(reputation) : 0;
  let collateralRate = 25;
  if (rep > 100) collateralRate = 10;
  else if (rep > 50) collateralRate = 15;
  else if (rep > 20) collateralRate = 20;
  const collateralRequired = potSize * (collateralRate / 100);
  const totalNeeded = parseUnits(collateralRequired.toFixed(6), 6);

  const hasEnoughBalance = balance !== undefined && balance >= totalNeeded;
  const hasEnoughAllowance = allowance !== undefined && allowance >= totalNeeded;

  // Handle approve success - trigger create
  useEffect(() => {
    if (approveSuccess && step === "approving") {
      refetchAllowance();
      // Now create the ROSCA
      const contributionInWei = parseUnits(contribution, 6);
      const roundDurationSeconds = BigInt(parseInt(duration) * 24 * 60 * 60);
      const gracePeriodSeconds = BigInt(2 * 24 * 60 * 60);

      createRosca({
        address: addresses.ROSCAFactory as `0x${string}`,
        abi: contracts.ROSCAFactory.abi,
        functionName: "createROSCA",
        args: [contributionInWei, BigInt(parseInt(members)), roundDurationSeconds, gracePeriodSeconds],
      });
      setStep("creating");
    }
  }, [approveSuccess, step, contribution, members, duration, createRosca, refetchAllowance]);

  // Handle create success - get new ROSCA address and prompt to join
  useEffect(() => {
    if (createSuccess && createReceipt && step === "creating") {
      // Parse the ROSCACreated event to get the new address
      const logs = createReceipt.logs;
      if (logs.length > 0) {
        // The first log should be the ROSCACreated event
        // The first topic after the event signature is the indexed roscaAddress
        const roscaCreatedLog = logs.find(log =>
          log.address.toLowerCase() === addresses.ROSCAFactory.toLowerCase()
        );
        if (roscaCreatedLog && roscaCreatedLog.topics[1]) {
          const newAddress = `0x${roscaCreatedLog.topics[1].slice(-40)}`;
          setNewRoscaAddress(newAddress);
          setStep("success");
        }
      }
    }
  }, [createSuccess, createReceipt, step]);

  // Handle mint success
  useEffect(() => {
    if (mintSuccess) {
      window.location.reload();
    }
  }, [mintSuccess]);

  const handleApproveAndCreate = () => {
    if (!hasEnoughAllowance) {
      // Need to approve first
      approve({
        address: addresses.MockMNEE as `0x${string}`,
        abi: contracts.MockMNEE.abi,
        functionName: "approve",
        args: [addresses.ROSCAFactory as `0x${string}`, parseUnits("1000000", 6)],
      });
      setStep("approving");
    } else {
      // Already approved, create directly
      const contributionInWei = parseUnits(contribution, 6);
      const roundDurationSeconds = BigInt(parseInt(duration) * 24 * 60 * 60);
      const gracePeriodSeconds = BigInt(2 * 24 * 60 * 60);

      createRosca({
        address: addresses.ROSCAFactory as `0x${string}`,
        abi: contracts.ROSCAFactory.abi,
        functionName: "createROSCA",
        args: [contributionInWei, BigInt(parseInt(members)), roundDurationSeconds, gracePeriodSeconds],
      });
      setStep("creating");
    }
  };

  const handleMintTestTokens = () => {
    if (address) {
      mintTokens({
        address: addresses.MockMNEE as `0x${string}`,
        abi: contracts.MockMNEE.abi,
        functionName: "mint",
        args: [address as `0x${string}`, parseUnits("10000", 6)],
      });
    }
  };

  if (!mounted) {
    return <div className="max-w-lg mx-auto py-16 text-center">Loading...</div>;
  }

  if (!isConnected) {
    return (
      <div className="max-w-lg mx-auto text-center py-16">
        <h1 className="text-2xl font-bold mb-4">Connect Wallet</h1>
        <p className="text-muted-foreground">Please connect your wallet to create a ROSCA</p>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="text-3xl font-bold mb-2">Create New ROSCA</h1>
      <p className="text-muted-foreground mb-8">Set up a new savings circle for others to join</p>

      {/* Balance Info */}
      <Card className="mb-6">
        <CardContent className="pt-6">
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Your MNEE Balance</span>
            <span className="font-medium">${balance !== undefined ? formatUnits(balance, 6) : "0"}</span>
          </div>
          {!hasEnoughBalance && balance !== undefined && (
            <div className="mt-4">
              <p className="text-sm text-yellow-600 mb-2">You need ${collateralRequired.toFixed(2)} MNEE for collateral</p>
              <Button variant="outline" size="sm" onClick={handleMintTestTokens} disabled={isMinting}>
                {isMinting ? "Minting..." : "Mint Test Tokens (10,000 MNEE)"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>ROSCA Parameters</CardTitle>
          <CardDescription>Configure your savings circle</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-medium">Contribution Amount (MNEE)</label>
            <Input
              type="number"
              value={contribution}
              onChange={(e) => setContribution(e.target.value)}
              placeholder="100"
              min="1"
              disabled={step !== "input"}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Number of Members</label>
            <Input
              type="number"
              value={members}
              onChange={(e) => setMembers(e.target.value)}
              placeholder="5"
              min="3"
              max="12"
              disabled={step !== "input"}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Round Duration (days)</label>
            <Input
              type="number"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="1"
              min="1"
              disabled={step !== "input"}
            />
          </div>

          {/* Summary */}
          <div className="bg-secondary p-4 rounded-lg space-y-2">
            <h3 className="font-medium">Summary</h3>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Total Pot</span>
              <span>${potSize.toFixed(2)} MNEE</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Your Collateral ({collateralRate}%)</span>
              <span>${collateralRequired.toFixed(2)} MNEE</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Duration</span>
              <span>{parseInt(members || "0") * parseInt(duration || "0")} days total</span>
            </div>
          </div>

          {/* Error messages */}
          {approveError && (
            <div className="bg-red-50 border border-red-200 p-3 rounded-lg text-sm text-red-800">
              Approval failed: {approveError.message}
            </div>
          )}
          {createError && (
            <div className="bg-red-50 border border-red-200 p-3 rounded-lg text-sm text-red-800">
              Creation failed: {createError.message}
            </div>
          )}

          {/* Success Message */}
          {step === "success" && newRoscaAddress && (
            <div className="bg-green-50 border border-green-200 p-4 rounded-lg text-center space-y-3">
              <p className="text-green-800 font-medium">ROSCA Created Successfully!</p>
              <p className="text-green-600 text-sm">Now join your ROSCA to become the first member</p>
              <Button onClick={() => router.push(`/rosca/${newRoscaAddress}`)}>
                Go to ROSCA & Join
              </Button>
            </div>
          )}

          {/* Action Buttons */}
          {step === "input" && (
            <Button
              className="w-full"
              size="lg"
              onClick={handleApproveAndCreate}
              disabled={!hasEnoughBalance}
            >
              {!hasEnoughBalance ? "Insufficient Balance" : hasEnoughAllowance ? "Create ROSCA" : "Approve & Create ROSCA"}
            </Button>
          )}

          {step === "approving" && (
            <Button className="w-full" size="lg" disabled>
              {isApproving ? "Approving in wallet..." : "Waiting for approval..."}
            </Button>
          )}

          {step === "creating" && (
            <Button className="w-full" size="lg" disabled>
              {isCreating ? "Creating in wallet..." : "Creating ROSCA..."}
            </Button>
          )}

          <p className="text-xs text-center text-muted-foreground">
            After creating, you&apos;ll need to join as the first member
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
