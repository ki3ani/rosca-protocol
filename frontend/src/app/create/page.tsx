"use client";

import { useState, useEffect } from "react";
import { useAccount, useWaitForTransactionReceipt, useWriteContract, useReadContract } from "wagmi";
import { addresses, contracts } from "@/lib/contracts";
import { parseUnits, formatUnits } from "viem";
import { useRouter } from "next/navigation";

// Step indicator with emojis
function StepIndicator({ currentStep }: { currentStep: number }) {
  const steps = [
    { emoji: "⚙️", label: "Configure" },
    { emoji: "✅", label: "Approve" },
    { emoji: "🚀", label: "Create" },
    { emoji: "🎉", label: "Done!" },
  ];

  return (
    <div className="flex items-center justify-center mb-10">
      {steps.map((step, index) => (
        <div key={step.label} className="flex items-center">
          <div className="flex flex-col items-center">
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl transition-all duration-500
                ${index < currentStep
                  ? "bg-gradient-to-br from-teal-400 to-teal-600 shadow-lg shadow-teal-500/30"
                  : index === currentStep
                  ? "bg-gradient-to-br from-amber-400 to-amber-600 shadow-xl shadow-amber-500/40 scale-110 animate-pulse"
                  : "bg-md-surface-container-high"
                }`}
            >
              {index < currentStep ? "✓" : step.emoji}
            </div>
            <span className={`text-xs mt-2 font-bold transition-colors duration-300
              ${index <= currentStep ? "text-md-on-surface" : "text-md-on-surface-variant"}`}>
              {step.label}
            </span>
          </div>
          {index < steps.length - 1 && (
            <div
              className={`w-12 h-1.5 mx-2 rounded-full transition-all duration-500 -mt-5
                ${index < currentStep ? "bg-gradient-to-r from-teal-400 to-teal-600" : "bg-md-surface-container-highest"}`}
            />
          )}
        </div>
      ))}
    </div>
  );
}

// Confetti celebration - uses seeded positions to avoid hydration mismatch
function Confetti() {
  const [confettiPieces, setConfettiPieces] = useState<Array<{ left: number; color: string; delay: number; duration: number }>>([]);

  useEffect(() => {
    const colors = ["#14b8a6", "#f59e0b", "#ef4444", "#3b82f6", "#8b5cf6"];
    const pieces = [...Array(60)].map(() => ({
      left: Math.random() * 100,
      color: colors[Math.floor(Math.random() * colors.length)],
      delay: Math.random() * 2,
      duration: 2 + Math.random() * 2,
    }));
    setConfettiPieces(pieces);
  }, []);

  if (confettiPieces.length === 0) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {confettiPieces.map((piece, i) => (
        <div
          key={i}
          className="absolute w-3 h-3 rounded-sm animate-confetti"
          style={{
            left: `${piece.left}%`,
            backgroundColor: piece.color,
            animationDelay: `${piece.delay}s`,
            animationDuration: `${piece.duration}s`,
          }}
        />
      ))}
      <style jsx>{`
        @keyframes confetti {
          0% { transform: translateY(-100vh) rotate(0deg); opacity: 1; }
          100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
        }
        .animate-confetti { animation: confetti 3s ease-out forwards; }
      `}</style>
    </div>
  );
}

// Live preview card
function PreviewCard({ contribution, members, duration, collateralRate }: {
  contribution: string; members: string; duration: string; collateralRate: number;
}) {
  const potSize = parseFloat(contribution || "0") * parseInt(members || "0");
  const collateral = potSize * (collateralRate / 100);
  const totalDays = parseInt(members || "0") * parseInt(duration || "0");

  return (
    <div className="relative">
      {/* Decorative elements */}
      <div className="absolute -top-6 -right-6 w-24 h-24 rounded-full bg-gradient-to-br from-amber-400/30 to-transparent blur-2xl" />
      <div className="absolute -bottom-6 -left-6 w-20 h-20 rounded-full bg-gradient-to-br from-teal-400/30 to-transparent blur-2xl" />

      <div className="card-elevated p-6 relative border-2 border-amber-500/20">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <span className="inline-flex items-center gap-2 h-8 px-4 rounded-full text-sm font-bold bg-gradient-to-r from-amber-400 to-amber-600 text-white shadow-lg">
            ✨ Live Preview
          </span>
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center text-2xl shadow-lg">
            💰
          </div>
        </div>

        {/* Main value */}
        <div className="mb-6">
          <p className="text-5xl font-bold text-md-on-surface number-display mb-1">
            ${contribution || "0"}
            <span className="text-xl font-normal text-md-on-surface-variant ml-2">/round</span>
          </p>
          <p className="text-md-on-surface-variant flex items-center gap-2">
            Total Pot: <span className="font-bold text-amber-500 text-xl">${potSize.toFixed(0)}</span>
          </p>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-md-surface-container">
          <div className="text-center">
            <p className="text-2xl font-bold text-teal-500 number-display">{members || "0"}</p>
            <p className="text-xs text-md-on-surface-variant">👥 Members</p>
          </div>
          <div className="text-center border-x border-md-outline-variant/30">
            <p className="text-2xl font-bold text-blue-500 number-display">{totalDays}</p>
            <p className="text-xs text-md-on-surface-variant">📅 Days</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-amber-500 number-display">${collateral.toFixed(0)}</p>
            <p className="text-xs text-md-on-surface-variant">🔒 Collateral</p>
          </div>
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
  const [showConfetti, setShowConfetti] = useState(false);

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
  const getTierInfo = (r: number) => {
    if (r > 100) return { emoji: "👑", name: "Veteran", gradient: "from-amber-300 via-yellow-400 to-amber-500" };
    if (r > 50) return { emoji: "🌟", name: "Trusted", gradient: "from-amber-400 to-amber-600" };
    if (r > 20) return { emoji: "🌿", name: "Member", gradient: "from-teal-400 to-teal-600" };
    return { emoji: "🌱", name: "Newcomer", gradient: "from-gray-400 to-gray-500" };
  };
  const tierInfo = getTierInfo(rep);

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
          setShowConfetti(true);
          setTimeout(() => setShowConfetti(false), 4000);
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
      <div className="max-w-4xl mx-auto py-16">
        <div className="animate-pulse space-y-8">
          <div className="h-12 bg-md-surface-container-high rounded-2xl w-1/3 mx-auto" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="h-96 bg-md-surface-container-high rounded-3xl" />
            <div className="h-64 bg-md-surface-container-high rounded-3xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="max-w-lg mx-auto text-center py-20">
        <div className="w-24 h-24 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center mx-auto mb-6 shadow-xl shadow-amber-500/30 animate-bounce">
          <span className="text-5xl">🔒</span>
        </div>
        <h1 className="text-3xl font-bold text-md-on-background mb-4">Connect Your Wallet</h1>
        <p className="text-lg text-md-on-surface-variant">
          Please connect your wallet to create a savings circle
        </p>
      </div>
    );
  }

  return (
    <div className="relative max-w-4xl mx-auto">
      {showConfetti && <Confetti />}

      {/* Background decorations */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-[500px] h-[500px] rounded-full bg-gradient-to-br from-amber-400/15 to-transparent blur-3xl" />
        <div className="absolute bottom-0 -left-40 w-[400px] h-[400px] rounded-full bg-gradient-to-br from-teal-400/10 to-transparent blur-3xl" />
      </div>

      <div className="relative">
        {/* Header */}
        <div className="text-center mb-8 animate-fade-in">
          <h1 className="text-4xl md:text-5xl font-bold text-md-on-background mb-3 flex items-center justify-center gap-3">
            <span className="text-5xl">✨</span>
            Create Your Circle
          </h1>
          <p className="text-lg text-md-on-surface-variant">
            Launch a savings circle and invite others to join
          </p>
        </div>

        <StepIndicator currentStep={stepNumber} />

        {/* Main Content */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Form Side */}
          <div className="space-y-6 animate-fade-in" style={{ animationDelay: '100ms' }}>
            {/* Balance Card */}
            <div className="card-elevated p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center text-2xl shadow-lg">
                    💵
                  </div>
                  <div>
                    <p className="text-sm text-md-on-surface-variant">Your Balance</p>
                    <p className="text-2xl font-bold text-md-on-surface number-display">
                      ${balance !== undefined ? formatUnits(balance, 6) : "0"}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-md-on-surface-variant mb-1">Rep Score</p>
                  <p className="text-xl font-bold text-amber-500 flex items-center gap-1">
                    ⭐ {rep}
                  </p>
                </div>
              </div>

              {!hasEnoughBalance && balance !== undefined && (
                <div className="p-4 rounded-2xl bg-gradient-to-r from-red-500/10 to-orange-500/10 border border-red-500/30">
                  <p className="text-sm text-red-500 font-bold mb-3">
                    ⚠️ Need ${collateralRequired.toFixed(2)} MNEE for collateral
                  </p>
                  <button
                    onClick={handleMintTestTokens}
                    disabled={isMinting}
                    className="h-10 px-5 rounded-full bg-red-500 text-white text-sm font-bold
                             hover:bg-red-600 active:scale-95 transition-all duration-200 flex items-center gap-2"
                  >
                    {isMinting ? (
                      <>
                        <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        Minting...
                      </>
                    ) : (
                      <>💸 Mint 10,000 Test MNEE</>
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Configuration Form */}
            <div className={`card-elevated p-6 space-y-5 transition-all duration-300 ${step !== "input" ? "opacity-50 pointer-events-none" : ""}`}>
              {/* Contribution Input */}
              <div className="space-y-2">
                <label className="text-sm font-bold text-md-on-surface flex items-center gap-2">
                  💵 Contribution per Round
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-md-on-surface-variant">$</span>
                  <input
                    type="number"
                    value={contribution}
                    onChange={(e) => setContribution(e.target.value)}
                    placeholder="100"
                    min="1"
                    className="w-full h-16 pl-10 pr-20 rounded-2xl bg-md-surface-container-highest border-2 border-transparent
                             text-2xl font-bold text-md-on-surface focus:ring-0 focus:border-teal-500
                             focus:bg-md-surface-container-high transition-all duration-200"
                    disabled={step !== "input"}
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-md-on-surface-variant">MNEE</span>
                </div>
              </div>

              {/* Members Input */}
              <div className="space-y-2">
                <label className="text-sm font-bold text-md-on-surface flex items-center gap-2">
                  👥 Number of Members
                </label>
                <input
                  type="number"
                  value={members}
                  onChange={(e) => setMembers(e.target.value)}
                  placeholder="5"
                  min="3"
                  max="12"
                  className="w-full h-16 px-5 rounded-2xl bg-md-surface-container-highest border-2 border-transparent
                           text-2xl font-bold text-md-on-surface focus:ring-0 focus:border-teal-500
                           focus:bg-md-surface-container-high transition-all duration-200"
                  disabled={step !== "input"}
                />
                <p className="text-xs text-md-on-surface-variant">Between 3 and 12 members</p>
              </div>

              {/* Duration Input */}
              <div className="space-y-2">
                <label className="text-sm font-bold text-md-on-surface flex items-center gap-2">
                  ⏱️ Round Duration
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="1"
                    min="1"
                    className="w-full h-16 px-5 pr-20 rounded-2xl bg-md-surface-container-highest border-2 border-transparent
                             text-2xl font-bold text-md-on-surface focus:ring-0 focus:border-teal-500
                             focus:bg-md-surface-container-high transition-all duration-200"
                    disabled={step !== "input"}
                  />
                  <span className="absolute right-5 top-1/2 -translate-y-1/2 text-sm font-bold text-md-on-surface-variant">days</span>
                </div>
              </div>

              {/* Tier badge */}
              <div className="p-4 rounded-2xl bg-md-surface-container border border-md-outline-variant/30">
                <div className="flex items-center gap-3">
                  <span className={`inline-flex items-center gap-2 h-9 px-4 rounded-full text-sm font-bold text-white bg-gradient-to-r ${tierInfo.gradient} shadow-lg`}>
                    {tierInfo.emoji} {tierInfo.name}
                  </span>
                  <span className="text-sm text-md-on-surface-variant">
                    {collateralRate}% collateral rate
                  </span>
                </div>
                <p className="text-xs text-md-on-surface-variant mt-2">
                  💡 Complete more ROSCAs to reduce your collateral!
                </p>
              </div>
            </div>
          </div>

          {/* Preview Side */}
          <div className="space-y-6 animate-fade-in" style={{ animationDelay: '200ms' }}>
            <PreviewCard
              contribution={contribution}
              members={members}
              duration={duration}
              collateralRate={collateralRate}
            />

            {/* Success State */}
            {step === "success" && newRoscaAddress && (
              <div className="card-elevated border-2 border-teal-500/30 bg-gradient-to-br from-teal-500/10 to-transparent p-8 text-center animate-scale-in">
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center mx-auto mb-4 shadow-xl shadow-teal-500/30">
                  <span className="text-4xl">🎉</span>
                </div>
                <h3 className="text-2xl font-bold text-md-on-surface mb-2">Circle Created!</h3>
                <p className="text-md-on-surface-variant mb-6">
                  Your savings circle is ready. Join now to become the first member!
                </p>
                <button
                  onClick={() => router.push(`/rosca/${newRoscaAddress}`)}
                  className="h-14 px-8 rounded-full bg-gradient-to-r from-teal-500 to-teal-600 text-white font-bold
                           hover:shadow-xl hover:shadow-teal-500/30 active:scale-95
                           transition-all duration-300 inline-flex items-center gap-2"
                >
                  🚀 Go to My Circle
                </button>
              </div>
            )}

            {/* Action Button */}
            {step !== "success" && (
              <div>
                <button
                  className={`w-full h-16 rounded-full font-bold text-lg transition-all duration-300 active:scale-95
                    flex items-center justify-center gap-2
                    ${step === "input" && hasEnoughBalance
                      ? "bg-gradient-to-r from-amber-400 to-amber-600 text-white hover:shadow-xl hover:shadow-amber-500/30"
                      : "bg-md-surface-container-high text-md-on-surface-variant cursor-not-allowed"
                    }`}
                  onClick={handleApproveAndCreate}
                  disabled={!hasEnoughBalance || step !== "input"}
                >
                  {step === "approving" ? (
                    <>
                      <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      {isApproving ? "Confirm in Wallet..." : "Approving..."}
                    </>
                  ) : step === "creating" ? (
                    <>
                      <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      {isCreating ? "Confirm in Wallet..." : "Creating Circle..."}
                    </>
                  ) : !hasEnoughBalance ? (
                    <>⚠️ Insufficient Balance</>
                  ) : hasEnoughAllowance ? (
                    <>🚀 Create Circle</>
                  ) : (
                    <>✅ Approve & Create Circle</>
                  )}
                </button>

                <p className="text-xs text-center text-md-on-surface-variant mt-4">
                  After creating, you&apos;ll need to join as the first member 👋
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
