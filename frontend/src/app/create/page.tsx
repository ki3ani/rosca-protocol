"use client";

import { useState, useEffect, useMemo } from "react";
import { useAccount, useWaitForTransactionReceipt, useWriteContract, useReadContract } from "wagmi";
import { addresses, contracts } from "@/lib/contracts";
import { parseUnits, formatUnits } from "viem";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/toast";
import Link from "next/link";
import { setLocalCircleMeta } from "@/lib/circleMeta";

// ============ Types ============
type CirclePreset = "school" | "rent" | "business" | "custom";

interface WizardStep {
  id: number;
  title: string;
  description: string;
}

const STEPS: WizardStep[] = [
  { id: 1, title: "Choose Type", description: "Select a preset or customize" },
  { id: 2, title: "Set Amount", description: "Contribution per round" },
  { id: 3, title: "Configure", description: "Members and duration" },
  { id: 4, title: "Review", description: "Confirm and create" },
];

const PRESETS = [
  { 
    id: "school" as const, 
    label: "School Fees", 
    icon: "🎓", 
    contribution: "100",
    members: "5",
    duration: "7",
    description: "Perfect for education savings. 5 members, weekly rounds.",
    category: "education",
    tags: ["education", "school-fees", "tuition", "students"],
  },
  { 
    id: "rent" as const, 
    label: "Rent / Housing", 
    icon: "🏠", 
    contribution: "200",
    members: "4",
    duration: "7",
    description: "Monthly rent savings. 4 members, weekly rounds.",
    category: "housing",
    tags: ["housing", "rent", "apartment", "monthly"],
  },
  { 
    id: "business" as const, 
    label: "Business", 
    icon: "💼", 
    contribution: "500",
    members: "6",
    duration: "14",
    description: "Business capital. 6 members, bi-weekly rounds.",
    category: "business",
    tags: ["business", "capital", "entrepreneur", "inventory"],
  },
  { 
    id: "custom" as const, 
    label: "Custom", 
    icon: "⚙️", 
    contribution: "",
    members: "",
    duration: "",
    description: "Set your own parameters.",
    category: "general",
    tags: ["custom", "savings"],
  },
];

// ============ Components ============

// Step indicator with clickable steps
function StepIndicator({ 
  currentStep, 
  onStepClick 
}: { 
  currentStep: number; 
  onStepClick: (step: number) => void;
}) {
  return (
    <div className="flex items-center justify-center mb-8">
      {STEPS.map((step, index) => (
        <div key={step.id} className="flex items-center">
          <button
            onClick={() => onStepClick(step.id)}
            disabled={step.id > currentStep}
            className="flex flex-col items-center group"
          >
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold transition-all duration-300
                ${step.id < currentStep
                  ? "bg-emerald-500 text-white"
                  : step.id === currentStep
                  ? "bg-blue-600 text-white ring-4 ring-blue-100"
                  : "bg-slate-200 text-slate-500"
                }
                ${step.id <= currentStep ? "cursor-pointer hover:scale-105" : "cursor-not-allowed"}
              `}
            >
              {step.id < currentStep ? (
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                step.id
              )}
            </div>
            <span className={`text-xs mt-2 font-medium transition-colors ${
              step.id <= currentStep ? "text-slate-900" : "text-slate-400"
            }`}>
              {step.title}
            </span>
          </button>
          {index < STEPS.length - 1 && (
            <div className={`w-16 h-1 mx-2 -mt-6 rounded transition-colors duration-300 ${
              step.id < currentStep ? "bg-emerald-500" : "bg-slate-200"
            }`} />
          )}
        </div>
      ))}
    </div>
  );
}

// Preset selection card
function PresetCard({
  preset,
  selected,
  onSelect,
}: {
  preset: typeof PRESETS[0];
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      onClick={onSelect}
      className={`w-full text-left p-5 rounded-xl border-2 transition-all duration-200 ${
        selected
          ? "border-blue-500 bg-blue-50 shadow-sm"
          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
      }`}
    >
      <div className="flex items-start gap-4">
        <span className="text-3xl">{preset.icon}</span>
        <div className="flex-1">
          <h3 className={`font-semibold mb-1 ${selected ? "text-blue-700" : "text-slate-900"}`}>
            {preset.label}
          </h3>
          <p className="text-sm text-slate-500">{preset.description}</p>
          {preset.id !== "custom" && (
            <div className="flex gap-4 mt-2 text-xs text-slate-400">
              <span>${preset.contribution}/round</span>
              <span>{preset.members} members</span>
              <span>{preset.duration} day rounds</span>
            </div>
          )}
        </div>
        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
          selected ? "border-blue-500 bg-blue-500" : "border-slate-300"
        }`}>
          {selected && (
            <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          )}
        </div>
      </div>
    </button>
  );
}

// Live preview card
function PreviewCard({
  contribution,
  members,
  duration,
  collateralRate,
}: {
  contribution: string;
  members: string;
  duration: string;
  collateralRate: number;
}) {
  const potSize = parseFloat(contribution || "0") * parseInt(members || "0");
  const collateral = potSize * (collateralRate / 100);
  const totalDays = parseInt(members || "0") * parseInt(duration || "0");
  const estimatedEndDate = new Date();
  estimatedEndDate.setDate(estimatedEndDate.getDate() + totalDays);

  return (
    <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-2xl p-6 text-white">
      <h3 className="text-sm font-medium text-slate-400 uppercase tracking-wide mb-4">
        Circle Preview
      </h3>

      {/* Main amount */}
      <div className="mb-6">
        <p className="text-4xl font-bold mb-1">
          ${contribution || "0"}
          <span className="text-lg font-normal text-slate-400 ml-2">/ round</span>
        </p>
        <p className="text-sm text-slate-400">
          Total pot: <span className="text-white font-semibold">${potSize.toFixed(0)}</span>
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-3 gap-4 py-4 border-t border-slate-700">
        <div className="text-center">
          <p className="text-2xl font-bold">{members || "0"}</p>
          <p className="text-xs text-slate-400">Members</p>
        </div>
        <div className="text-center border-x border-slate-700">
          <p className="text-2xl font-bold">{duration || "0"}</p>
          <p className="text-xs text-slate-400">Days/Round</p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-bold">${collateral.toFixed(0)}</p>
          <p className="text-xs text-slate-400">Collateral</p>
        </div>
      </div>

      {/* Timeline */}
      {totalDays > 0 && (
        <div className="mt-4 pt-4 border-t border-slate-700">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">Duration</span>
            <span className="font-medium">{totalDays} days ({Math.round(totalDays / 7)} weeks)</span>
          </div>
          <div className="flex items-center justify-between text-sm mt-2">
            <span className="text-slate-400">Est. completion</span>
            <span className="font-medium">{estimatedEndDate.toLocaleDateString()}</span>
          </div>
        </div>
      )}
    </div>
  );
}

// Input field component
function FormInput({
  label,
  value,
  onChange,
  placeholder,
  prefix,
  suffix,
  min,
  max,
  hint,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  prefix?: string;
  suffix?: string;
  min?: string;
  max?: string;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-2">{label}</label>
      <div className="relative">
        {prefix && (
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 font-medium">
            {prefix}
          </span>
        )}
        <input
          type="number"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          min={min}
          max={max}
          disabled={disabled}
          className={`w-full h-12 rounded-xl border border-slate-300 text-slate-900 font-medium
            focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all
            disabled:bg-slate-100 disabled:cursor-not-allowed
            ${prefix ? "pl-8" : "pl-4"}
            ${suffix ? "pr-16" : "pr-4"}
          `}
        />
        {suffix && (
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-slate-500">
            {suffix}
          </span>
        )}
      </div>
      {hint && <p className="text-xs text-slate-500 mt-1.5">{hint}</p>}
    </div>
  );
}

// ============ Main Page ============
export default function CreatePage() {
  const router = useRouter();
  const { address, isConnected } = useAccount();
  
  // Wizard state
  const [step, setStep] = useState(1);
  const [selectedPreset, setSelectedPreset] = useState<CirclePreset | null>(null);
  const [contribution, setContribution] = useState("");
  const [members, setMembers] = useState("");
  const [duration, setDuration] = useState("");
  
  // Transaction state
  const [txStep, setTxStep] = useState<"idle" | "approving" | "creating" | "success">("idle");
  const [newRoscaAddress, setNewRoscaAddress] = useState<string | null>(null);
  const [loadingToastId, setLoadingToastId] = useState<string | number | null>(null);

  const [mounted, setMounted] = useState(false);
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
  const { 
    writeContract: approve, 
    data: approveHash, 
    isPending: isApproving,
    error: approveError,
    reset: resetApprove,
  } = useWriteContract();
  
  const { 
    writeContract: createRosca, 
    data: createHash, 
    isPending: isCreating,
    error: createError,
    reset: resetCreate,
  } = useWriteContract();
  
  const { 
    writeContract: mintTokens, 
    isPending: isMinting 
  } = useWriteContract();

  // Transaction receipts
  const { isSuccess: approveSuccess } = useWaitForTransactionReceipt({ hash: approveHash });
  const { isSuccess: createSuccess, data: createReceipt } = useWaitForTransactionReceipt({ hash: createHash });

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

  const getTierName = (r: number) => {
    if (r > 100) return "Veteran";
    if (r > 50) return "Trusted";
    if (r > 20) return "Member";
    return "Newcomer";
  };

  // Handle preset selection
  const handlePresetSelect = (preset: typeof PRESETS[0]) => {
    setSelectedPreset(preset.id);
    if (preset.id !== "custom") {
      setContribution(preset.contribution);
      setMembers(preset.members);
      setDuration(preset.duration);
    }
  };

  // Handle approval error
  useEffect(() => {
    if (approveError) {
      if (loadingToastId) toast.dismiss(loadingToastId);
      toast.txError(approveError);
      setTxStep("idle");
      resetApprove();
    }
  }, [approveError, loadingToastId, resetApprove]);

  // Handle create error
  useEffect(() => {
    if (createError) {
      if (loadingToastId) toast.dismiss(loadingToastId);
      toast.txError(createError);
      setTxStep("idle");
      resetCreate();
    }
  }, [createError, loadingToastId, resetCreate]);

  // Handle approval success -> create
  useEffect(() => {
    if (approveSuccess && txStep === "approving") {
      if (loadingToastId) toast.dismiss(loadingToastId);
      toast.success("Approval confirmed!");
      
      refetchAllowance();
      const id = toast.loading("Creating circle...");
      setLoadingToastId(id);
      
      const contributionInWei = parseUnits(contribution, 6);
      const roundDurationSeconds = BigInt(parseInt(duration) * 24 * 60 * 60);
      const gracePeriodSeconds = BigInt(2 * 24 * 60 * 60);
      
      createRosca({
        address: addresses.ROSCAFactory as `0x${string}`,
        abi: contracts.ROSCAFactory.abi,
        functionName: "createROSCA",
        args: [contributionInWei, BigInt(parseInt(members)), roundDurationSeconds, gracePeriodSeconds],
      });
      setTxStep("creating");
    }
  }, [approveSuccess, txStep, contribution, members, duration, createRosca, refetchAllowance, loadingToastId]);

  // Handle create success
  useEffect(() => {
    if (createSuccess && createReceipt && txStep === "creating") {
      if (loadingToastId) toast.dismiss(loadingToastId);
      
      const logs = createReceipt.logs;
      if (logs.length > 0) {
        const roscaCreatedLog = logs.find(log => 
          log.address.toLowerCase() === addresses.ROSCAFactory.toLowerCase()
        );
        if (roscaCreatedLog && roscaCreatedLog.topics[1]) {
          const newAddress = `0x${roscaCreatedLog.topics[1].slice(-40)}`;
          setNewRoscaAddress(newAddress);
          
          // Save circle metadata to localStorage
          const preset = PRESETS.find(p => p.id === selectedPreset);
          setLocalCircleMeta(newAddress, {
            title: preset?.label || "Custom Circle",
            description: preset?.description || `Custom savings circle with ${members} members, $${contribution}/round.`,
            category: preset?.category || "general",
            tags: preset?.tags || ["savings"],
            createdAt: new Date().toISOString(),
          });
          
          toast.txSuccess(createHash, "Circle created successfully!");
          setTxStep("success");
        }
      }
    }
  }, [createSuccess, createReceipt, txStep, createHash, loadingToastId, selectedPreset, members, contribution]);

  // Handle create circle
  const handleCreate = () => {
    if (!hasEnoughAllowance) {
      const id = toast.loading("Requesting approval...");
      setLoadingToastId(id);
      
      approve({
        address: addresses.MockMNEE as `0x${string}`,
        abi: contracts.MockMNEE.abi,
        functionName: "approve",
        args: [addresses.ROSCAFactory as `0x${string}`, parseUnits("1000000", 6)],
      });
      setTxStep("approving");
    } else {
      const id = toast.loading("Creating circle...");
      setLoadingToastId(id);
      
      const contributionInWei = parseUnits(contribution, 6);
      const roundDurationSeconds = BigInt(parseInt(duration) * 24 * 60 * 60);
      const gracePeriodSeconds = BigInt(2 * 24 * 60 * 60);
      
      createRosca({
        address: addresses.ROSCAFactory as `0x${string}`,
        abi: contracts.ROSCAFactory.abi,
        functionName: "createROSCA",
        args: [contributionInWei, BigInt(parseInt(members)), roundDurationSeconds, gracePeriodSeconds],
      });
      setTxStep("creating");
    }
  };

  const handleMintTokens = () => {
    if (address) {
      toast.loading("Minting tokens...");
      mintTokens({
        address: addresses.MockMNEE as `0x${string}`,
        abi: contracts.MockMNEE.abi,
        functionName: "mint",
        args: [address as `0x${string}`, parseUnits("10000", 6)],
      });
    }
  };

  // Validation
  const canProceed = useMemo(() => {
    switch (step) {
      case 1: return selectedPreset !== null;
      case 2: return contribution !== "" && parseFloat(contribution) > 0;
      case 3: return members !== "" && parseInt(members) >= 3 && parseInt(members) <= 12 && 
                     duration !== "" && parseInt(duration) >= 1;
      case 4: return hasEnoughBalance && txStep === "idle";
      default: return false;
    }
  }, [step, selectedPreset, contribution, members, duration, hasEnoughBalance, txStep]);

  if (!mounted) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6 animate-pulse">
        <div className="h-8 bg-slate-200 rounded w-48 mx-auto mb-8" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="h-96 bg-slate-100 rounded-2xl" />
          <div className="h-64 bg-slate-100 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="max-w-md mx-auto text-center py-20">
        <div className="w-20 h-20 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-6">
          <svg className="w-10 h-10 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Connect Your Wallet</h1>
        <p className="text-slate-500">Please connect your wallet to create a savings circle</p>
      </div>
    );
  }

  // Success state
  if (txStep === "success" && newRoscaAddress) {
    return (
      <div className="max-w-md mx-auto text-center py-20">
        <div className="w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-6">
          <svg className="w-10 h-10 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Circle Created! 🎉</h1>
        <p className="text-slate-500 mb-8">Your savings circle is ready. Share it with friends to get started.</p>
        
        <div className="bg-slate-100 rounded-xl p-4 mb-6">
          <p className="text-xs text-slate-500 mb-1">Circle Address</p>
          <p className="font-mono text-sm text-slate-700 break-all">{newRoscaAddress}</p>
        </div>

        <div className="flex gap-3 justify-center">
          <Link href={`/rosca/${newRoscaAddress}`}>
            <button className="h-11 px-6 rounded-xl bg-slate-900 text-white font-medium hover:bg-slate-800 transition-colors">
              View Circle
            </button>
          </Link>
          <Link href="/browse">
            <button className="h-11 px-6 rounded-xl border border-slate-300 text-slate-700 font-medium hover:bg-slate-50 transition-colors">
              Browse All
            </button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="text-center mb-6">
        <h1 className="text-2xl font-bold text-slate-900 mb-1">Create a Circle</h1>
        <p className="text-slate-500">Start a new savings group in a few simple steps</p>
      </div>

      {/* Step Indicator */}
      <StepIndicator 
        currentStep={step} 
        onStepClick={(s) => s < step && setStep(s)} 
      />

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Form Side */}
        <div className="lg:col-span-3">
          {/* Step 1: Choose Type */}
          {step === 1 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-lg font-bold text-slate-900 mb-1">Choose a Type</h2>
              <p className="text-sm text-slate-500 mb-6">Select a preset or customize your own circle</p>
              
              <div className="space-y-3">
                {PRESETS.map((preset) => (
                  <PresetCard
                    key={preset.id}
                    preset={preset}
                    selected={selectedPreset === preset.id}
                    onSelect={() => handlePresetSelect(preset)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Step 2: Set Amount */}
          {step === 2 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-lg font-bold text-slate-900 mb-1">Set Contribution Amount</h2>
              <p className="text-sm text-slate-500 mb-6">How much will each member contribute per round?</p>
              
              <FormInput
                label="Contribution per Round"
                value={contribution}
                onChange={setContribution}
                placeholder="100"
                prefix="$"
                suffix="MNEE"
                min="1"
                hint="This is the amount each member pays every round"
              />

              {/* Quick amount buttons */}
              <div className="flex gap-2 mt-4">
                {["50", "100", "200", "500"].map((amount) => (
                  <button
                    key={amount}
                    onClick={() => setContribution(amount)}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                      contribution === amount
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    ${amount}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step 3: Configure */}
          {step === 3 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900 mb-1">Configure Circle</h2>
                <p className="text-sm text-slate-500 mb-6">Set the number of members and round duration</p>
              </div>

              <FormInput
                label="Number of Members"
                value={members}
                onChange={setMembers}
                placeholder="5"
                min="3"
                max="12"
                hint="Between 3 and 12 members. More members = bigger pot, longer wait."
              />

              <FormInput
                label="Round Duration"
                value={duration}
                onChange={setDuration}
                placeholder="7"
                suffix="days"
                min="1"
                hint="Each round lasts this many days before moving to the next."
              />
            </div>
          )}

          {/* Step 4: Review */}
          {step === 4 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-lg font-bold text-slate-900 mb-1">Review & Create</h2>
              <p className="text-sm text-slate-500 mb-6">Confirm your circle settings</p>

              {/* Settings summary */}
              <div className="space-y-3 mb-6">
                <div className="flex justify-between py-3 border-b border-slate-100">
                  <span className="text-slate-500">Contribution</span>
                  <span className="font-semibold text-slate-900">${contribution} MNEE/round</span>
                </div>
                <div className="flex justify-between py-3 border-b border-slate-100">
                  <span className="text-slate-500">Members</span>
                  <span className="font-semibold text-slate-900">{members} people</span>
                </div>
                <div className="flex justify-between py-3 border-b border-slate-100">
                  <span className="text-slate-500">Round Duration</span>
                  <span className="font-semibold text-slate-900">{duration} days</span>
                </div>
                <div className="flex justify-between py-3 border-b border-slate-100">
                  <span className="text-slate-500">Total Pot</span>
                  <span className="font-semibold text-slate-900">${potSize.toFixed(0)} MNEE</span>
                </div>
                <div className="flex justify-between py-3">
                  <span className="text-slate-500">Collateral Required</span>
                  <span className="font-semibold text-slate-900">${collateralRequired.toFixed(2)} MNEE ({collateralRate}%)</span>
                </div>
              </div>

              {/* Balance check */}
              <div className={`rounded-xl p-4 mb-6 ${hasEnoughBalance ? "bg-emerald-50 border border-emerald-200" : "bg-amber-50 border border-amber-200"}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className={`text-sm font-medium ${hasEnoughBalance ? "text-emerald-700" : "text-amber-700"}`}>
                      {hasEnoughBalance ? "✓ Sufficient balance" : "⚠️ Insufficient balance"}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Your balance: ${balance ? formatUnits(balance, 6) : "0"} MNEE
                    </p>
                  </div>
                  {!hasEnoughBalance && (
                    <button
                      onClick={handleMintTokens}
                      disabled={isMinting}
                      className="h-9 px-4 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 disabled:opacity-50"
                    >
                      {isMinting ? "Minting..." : "Get Tokens"}
                    </button>
                  )}
                </div>
              </div>

              {/* Your tier info */}
              <div className="bg-slate-50 rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">Your Tier</span>
                  <span className="text-sm font-medium text-slate-700">{getTierName(rep)} ({collateralRate}% collateral)</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Preview Side */}
        <div className="lg:col-span-2">
          <div className="sticky top-24">
            <PreviewCard
              contribution={contribution}
              members={members}
              duration={duration}
              collateralRate={collateralRate}
            />
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between mt-8 pt-6 border-t border-slate-200">
        <button
          onClick={() => setStep(Math.max(1, step - 1))}
          disabled={step === 1}
          className="h-11 px-6 rounded-xl text-slate-600 font-medium hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          ← Back
        </button>

        {step < 4 ? (
          <button
            onClick={() => setStep(step + 1)}
            disabled={!canProceed}
            className="h-11 px-8 rounded-xl bg-slate-900 text-white font-medium hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Continue →
          </button>
        ) : (
          <button
            onClick={handleCreate}
            disabled={!canProceed || isApproving || isCreating}
            className="h-11 px-8 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
          >
            {txStep === "approving" ? (
              <>
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Approving...
              </>
            ) : txStep === "creating" ? (
              <>
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Creating...
              </>
            ) : !hasEnoughAllowance ? (
              "Approve & Create"
            ) : (
              "Create Circle"
            )}
          </button>
        )}
      </div>
    </div>
  );
}
