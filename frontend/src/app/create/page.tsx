"use client";

import { useState, useEffect } from "react";
import { useAccount, useWaitForTransactionReceipt, useWriteContract, useReadContract } from "wagmi";
import { addresses, contracts } from "@/lib/contracts";
import { parseUnits, formatUnits } from "viem";
import { useRouter } from "next/navigation";

// Step indicator
function StepIndicator({ currentStep }: { currentStep: number }) {
  const steps = ["Configure", "Approve", "Create", "Done"];

  return (
    <div className="flex items-center justify-center mb-8">
      {steps.map((step, index) => (
        <div key={step} className="flex items-center">
          <div className="flex flex-col items-center">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all
                ${index < currentStep
                  ? "bg-emerald-500 text-white"
                  : index === currentStep
                  ? "bg-slate-900 text-white"
                  : "bg-slate-200 text-slate-500"
                }`}
            >
              {index < currentStep ? (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                index + 1
              )}
            </div>
            <span className={`text-xs mt-1.5 font-medium ${index <= currentStep ? "text-slate-900" : "text-slate-400"}`}>
              {step}
            </span>
          </div>
          {index < steps.length - 1 && (
            <div className={`w-12 h-0.5 mx-2 -mt-4 ${index < currentStep ? "bg-emerald-500" : "bg-slate-200"}`} />
          )}
        </div>
      ))}
    </div>
  );
}

// Preview card
function PreviewCard({ contribution, members, duration, collateralRate }: {
  contribution: string; members: string; duration: string; collateralRate: number;
}) {
  const potSize = parseFloat(contribution || "0") * parseInt(members || "0");
  const collateral = potSize * (collateralRate / 100);
  const totalDays = parseInt(members || "0") * parseInt(duration || "0");

  return (
    <div className="bg-white rounded-lg border border-slate-200 p-5">
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">Preview</span>
      </div>

      <div className="mb-5">
        <p className="text-3xl font-semibold text-slate-900">
          ${contribution || "0"}
          <span className="text-base font-normal text-slate-500 ml-1">/ round</span>
        </p>
        <p className="text-sm text-slate-500 mt-1">
          Total Pot: <span className="font-medium text-slate-700">${potSize.toFixed(0)}</span>
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3 py-4 border-t border-slate-100">
        <div className="text-center">
          <p className="text-xl font-semibold text-slate-900">{members || "0"}</p>
          <p className="text-xs text-slate-500">Members</p>
        </div>
        <div className="text-center border-x border-slate-100">
          <p className="text-xl font-semibold text-slate-900">{totalDays}</p>
          <p className="text-xs text-slate-500">Days</p>
        </div>
        <div className="text-center">
          <p className="text-xl font-semibold text-slate-900">${collateral.toFixed(0)}</p>
          <p className="text-xs text-slate-500">Collateral</p>
        </div>
      </div>
    </div>
  );
}

export default function CreatePage() {
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const [contribution, setContribution] = useState("100");
  const [members, setMembers] = useState("5");
  const [duration, setDuration] = useState("1");
  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState<"input" | "approving" | "creating" | "success">("input");
  const [newRoscaAddress, setNewRoscaAddress] = useState<string | null>(null);

  useEffect(() => { setMounted(true); }, []);

  // Contract reads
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

  // Contract writes
  const { writeContract: approve, data: approveHash, isPending: isApproving } = useWriteContract();
  const { writeContract: createRosca, data: createHash, isPending: isCreating } = useWriteContract();
  const { writeContract: mintTokens, data: mintHash, isPending: isMinting } = useWriteContract();

  // Transaction receipts
  const { isSuccess: approveSuccess } = useWaitForTransactionReceipt({ hash: approveHash });
  const { isSuccess: createSuccess, data: createReceipt } = useWaitForTransactionReceipt({ hash: createHash });
  const { isSuccess: mintSuccess } = useWaitForTransactionReceipt({ hash: mintHash });

  // Calculate values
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

  const stepNumber = step === "input" ? 0 : step === "approving" ? 1 : step === "creating" ? 2 : 3;

  // Tier info
  const getTierName = (r: number) => {
    if (r > 100) return "Veteran";
    if (r > 50) return "Trusted";
    if (r > 20) return "Member";
    return "Newcomer";
  };

  // Effects
  useEffect(() => {
    if (approveSuccess && step === "approving") {
      refetchAllowance();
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

  useEffect(() => {
    if (createSuccess && createReceipt && step === "creating") {
      const logs = createReceipt.logs;
      if (logs.length > 0) {
        const roscaCreatedLog = logs.find(log => log.address.toLowerCase() === addresses.ROSCAFactory.toLowerCase());
        if (roscaCreatedLog && roscaCreatedLog.topics[1]) {
          const newAddress = `0x${roscaCreatedLog.topics[1].slice(-40)}`;
          setNewRoscaAddress(newAddress);
          setStep("success");
        }
      }
    }
  }, [createSuccess, createReceipt, step]);

  useEffect(() => {
    if (mintSuccess) window.location.reload();
  }, [mintSuccess]);

  // Handlers
  const handleApproveAndCreate = () => {
    if (!hasEnoughAllowance) {
      approve({
        address: addresses.MockMNEE as `0x${string}`,
        abi: contracts.MockMNEE.abi,
        functionName: "approve",
        args: [addresses.ROSCAFactory as `0x${string}`, parseUnits("1000000", 6)],
      });
      setStep("approving");
    } else {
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
    return (
      <div className="max-w-3xl mx-auto">
        <div className="animate-pulse space-y-6">
          <div className="h-6 bg-slate-200 rounded w-48 mx-auto" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="h-80 bg-slate-100 rounded-lg" />
            <div className="h-48 bg-slate-100 rounded-lg" />
          </div>
        </div>
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="max-w-md mx-auto text-center py-12">
        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-4">
          <svg className="w-6 h-6 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
        <h1 className="text-lg font-semibold text-slate-900 mb-2">Connect Your Wallet</h1>
        <p className="text-sm text-slate-500">Please connect your wallet to create a savings circle</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      {/* Header */}
      <div className="text-center mb-6">
        <h1 className="text-xl font-semibold text-slate-900">Create Circle</h1>
        <p className="text-sm text-slate-500">Launch a new savings circle</p>
      </div>

      <StepIndicator currentStep={stepNumber} />

      {/* Main Content */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Form Side */}
        <div className="space-y-5">
          {/* Balance Card */}
          <div className="bg-white rounded-lg border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-xs text-slate-500 mb-0.5">Your Balance</p>
                <p className="text-xl font-semibold text-slate-900">
                  ${balance !== undefined ? formatUnits(balance, 6) : "0"} MNEE
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500 mb-0.5">Reputation</p>
                <p className="text-lg font-semibold text-slate-900">{rep}</p>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm py-2 border-t border-slate-100">
              <span className="text-slate-500">Tier: <span className="font-medium text-slate-700">{getTierName(rep)}</span></span>
              <span className="text-slate-500">Collateral: <span className="font-medium text-slate-700">{collateralRate}%</span></span>
            </div>

            {!hasEnoughBalance && balance !== undefined && (
              <div className="mt-3 p-3 rounded-md bg-amber-50 border border-amber-200">
                <p className="text-sm text-amber-700 mb-2">
                  Need ${collateralRequired.toFixed(2)} MNEE for collateral
                </p>
                <button
                  onClick={handleMintTestTokens}
                  disabled={isMinting}
                  className="h-8 px-4 rounded-md bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 transition-colors disabled:opacity-50"
                >
                  {isMinting ? "Minting..." : "Get Test Tokens"}
                </button>
              </div>
            )}
          </div>

          {/* Configuration Form */}
          <div className={`bg-white rounded-lg border border-slate-200 p-5 space-y-4 ${step !== "input" ? "opacity-50 pointer-events-none" : ""}`}>
            {/* Contribution Input */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Contribution per Round
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
                <input
                  type="number"
                  value={contribution}
                  onChange={(e) => setContribution(e.target.value)}
                  placeholder="100"
                  min="1"
                  className="w-full h-10 pl-7 pr-16 rounded-md border border-slate-300 text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  disabled={step !== "input"}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">MNEE</span>
              </div>
            </div>

            {/* Members Input */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Number of Members
              </label>
              <input
                type="number"
                value={members}
                onChange={(e) => setMembers(e.target.value)}
                placeholder="5"
                min="3"
                max="12"
                className="w-full h-10 px-3 rounded-md border border-slate-300 text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                disabled={step !== "input"}
              />
              <p className="text-xs text-slate-500 mt-1">Between 3 and 12 members</p>
            </div>

            {/* Duration Input */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Round Duration
              </label>
              <div className="relative">
                <input
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="1"
                  min="1"
                  className="w-full h-10 px-3 pr-14 rounded-md border border-slate-300 text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  disabled={step !== "input"}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">days</span>
              </div>
            </div>
          </div>
        </div>

        {/* Preview Side */}
        <div className="space-y-5">
          <PreviewCard
            contribution={contribution}
            members={members}
            duration={duration}
            collateralRate={collateralRate}
          />

          {/* Success State */}
          {step === "success" && newRoscaAddress && (
            <div className="bg-white rounded-lg border border-emerald-200 p-6 text-center">
              <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-3">
                <svg className="w-5 h-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-slate-900 mb-1">Circle Created</h3>
              <p className="text-sm text-slate-500 mb-4">Your savings circle is ready</p>
              <button
                onClick={() => router.push(`/rosca/${newRoscaAddress}`)}
                className="h-9 px-4 rounded-md bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition-colors"
              >
                View Circle
              </button>
            </div>
          )}

          {/* Action Button */}
          {step !== "success" && (
            <div>
              <button
                className={`w-full h-10 rounded-md font-medium text-sm transition-colors flex items-center justify-center gap-2
                  ${step === "input" && hasEnoughBalance
                    ? "bg-slate-900 text-white hover:bg-slate-800"
                    : "bg-slate-200 text-slate-500 cursor-not-allowed"
                  }`}
                onClick={handleApproveAndCreate}
                disabled={!hasEnoughBalance || step !== "input"}
              >
                {step === "approving" ? (
                  <>
                    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    {isApproving ? "Confirm in Wallet..." : "Approving..."}
                  </>
                ) : step === "creating" ? (
                  <>
                    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    {isCreating ? "Confirm in Wallet..." : "Creating..."}
                  </>
                ) : !hasEnoughBalance ? (
                  "Insufficient Balance"
                ) : hasEnoughAllowance ? (
                  "Create Circle"
                ) : (
                  "Approve & Create"
                )}
              </button>

              <p className="text-xs text-center text-slate-500 mt-3">
                After creating, you&apos;ll need to join as the first member
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
