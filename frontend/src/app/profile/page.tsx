"use client";

import { useEffect, useState, useMemo } from "react";
import { useAccount } from "wagmi";
import { formatUnits } from "viem";
import Link from "next/link";
import { useReadContract } from "wagmi";
import { contracts, addresses } from "@/lib/contracts";
import { shortenAddress, formatMNEE } from "@/lib/utils";
import { useUserStats, useMNEEBalance, useMintMNEE } from "@/hooks/useContracts";
import { useArchive } from "@/hooks/useArchive";
import { toast } from "@/lib/toast";
import { Skeleton, SkeletonCircleCard, SkeletonStats } from "@/components/ui/skeleton";
import { RiskScoreCard } from "@/components/ai";

// ============ Types ============
interface NextAction {
  id: string;
  type: "contribute" | "bid" | "join" | "claim";
  title: string;
  description: string;
  urgency: "high" | "medium" | "low";
  roscaAddress?: string;
  deadline?: string;
}

// ============ Tier Configuration ============
const TIERS = [
  { name: "Newcomer", minRep: 0, rate: 25, icon: "🌱", color: "bg-slate-100 text-slate-700" },
  { name: "Member", minRep: 21, rate: 20, icon: "⭐", color: "bg-blue-100 text-blue-700" },
  { name: "Trusted", minRep: 51, rate: 15, icon: "🌟", color: "bg-purple-100 text-purple-700" },
  { name: "Veteran", minRep: 101, rate: 10, icon: "👑", color: "bg-amber-100 text-amber-700" },
];

function getTier(rep: number) {
  for (let i = TIERS.length - 1; i >= 0; i--) {
    if (rep >= TIERS[i].minRep) {
      const nextTier = TIERS[i + 1];
      return { tier: TIERS[i], nextTier, index: i };
    }
  }
  return { tier: TIERS[0], nextTier: TIERS[1], index: 0 };
}

// ============ Components ============

// Next Action Card
function NextActionCard({ action }: { action: NextAction }) {
  const urgencyColors = {
    high: "border-red-200 bg-red-50",
    medium: "border-amber-200 bg-amber-50",
    low: "border-blue-200 bg-blue-50",
  };

  const urgencyBadge = {
    high: "bg-red-100 text-red-700",
    medium: "bg-amber-100 text-amber-700",
    low: "bg-blue-100 text-blue-700",
  };

  const actionIcons = {
    contribute: "💰",
    bid: "🎯",
    join: "👋",
    claim: "🎁",
  };

  return (
    <div className={`border rounded-xl p-4 ${urgencyColors[action.urgency]}`}>
      <div className="flex items-start gap-3">
        <div className="text-2xl">{actionIcons[action.type]}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h4 className="font-semibold text-slate-900 truncate">{action.title}</h4>
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${urgencyBadge[action.urgency]}`}>
              {action.urgency === "high" ? "Urgent" : action.urgency === "medium" ? "Soon" : "When ready"}
            </span>
          </div>
          <p className="text-sm text-slate-600 mb-3">{action.description}</p>
          {action.deadline && (
            <p className="text-xs text-slate-500 mb-3">
              ⏰ {action.deadline}
            </p>
          )}
          {action.roscaAddress && (
            <Link href={`/rosca/${action.roscaAddress}`}>
              <button className="h-8 px-4 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors">
                Take Action →
              </button>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

// Circle card component (enhanced)
function CircleCard({
  address,
  onArchive,
  isArchived,
  showArchiveButton,
}: {
  address: string;
  onArchive: () => void;
  isArchived: boolean;
  showArchiveButton: boolean;
}) {
  const { data: info } = useReadContract({
    address: address as `0x${string}`,
    abi: contracts.ROSCA.abi,
    functionName: "getROSCAInfo",
  });

  if (!info) {
    return <SkeletonCircleCard />;
  }

  const infoArray = info as readonly [number, bigint, bigint, bigint, bigint, bigint, bigint];
  const [state, currentRound, totalRounds, memberCount, maxMembers, contributionAmount, potentialPot] = infoArray;

  const stateLabels = ["Pending", "Active", "Completed", "Cancelled"];
  const stateColors: Record<number, { bg: string; text: string; dot: string }> = {
    0: { bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-500" },
    1: { bg: "bg-blue-50", text: "text-blue-700", dot: "bg-blue-500 animate-pulse" },
    2: { bg: "bg-slate-50", text: "text-slate-600", dot: "bg-slate-400" },
    3: { bg: "bg-red-50", text: "text-red-600", dot: "bg-red-400" },
  };

  const progress = Number(totalRounds) > 0 ? (Number(currentRound) / Number(totalRounds)) * 100 : 0;
  const isInactive = state === 2 || state === 3;
  const colors = stateColors[state];

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 hover:border-slate-300 hover:shadow-md transition-all duration-200">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className={`w-2.5 h-2.5 rounded-full ${colors.dot}`} />
          <div>
            <p className="text-lg font-bold text-slate-900">${formatMNEE(contributionAmount)}/round</p>
            <p className="text-xs text-slate-500">
              Pot: ${formatMNEE(potentialPot)} · {Number(memberCount)}/{Number(maxMembers)} members
            </p>
          </div>
        </div>
        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${colors.bg} ${colors.text}`}>
          {stateLabels[state]}
        </span>
      </div>

      {/* Progress bar */}
      <div className="mb-4">
        <div className="flex justify-between text-xs text-slate-500 mb-1.5">
          <span>Round {Number(currentRound)}/{Number(totalRounds)}</span>
          <span>{Math.round(progress)}% complete</span>
        </div>
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${state === 1 ? "bg-blue-500" : "bg-slate-300"}`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <Link href={`/rosca/${address}`} className="flex-1">
          <button className="w-full h-9 px-4 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors">
            {state === 1 ? "Contribute / Bid" : "View"}
          </button>
        </Link>
        {showArchiveButton && isInactive && (
          <button
            onClick={onArchive}
            className="h-9 w-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-colors"
            title={isArchived ? "Unarchive" : "Archive"}
          >
            {isArchived ? (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4l3 3m0 0l3-3m-3 3V8" />
              </svg>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

// Stat Card
function StatCard({ 
  value, 
  label, 
  icon,
  trend,
}: { 
  value: string; 
  label: string; 
  icon: string;
  trend?: { value: string; positive: boolean };
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4">
      <div className="flex items-start justify-between mb-2">
        <span className="text-2xl">{icon}</span>
        {trend && (
          <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${
            trend.positive ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
          }`}>
            {trend.positive ? "↑" : "↓"} {trend.value}
          </span>
        )}
      </div>
      <p className="text-2xl font-bold text-slate-900 mb-0.5">{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}

// Tab button
function TabButton({
  active,
  onClick,
  children,
  count,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  count: number;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
        active
          ? "bg-slate-900 text-white"
          : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
      }`}
    >
      {children}
      <span className={`ml-1.5 ${active ? "text-slate-300" : "text-slate-400"}`}>
        ({count})
      </span>
    </button>
  );
}

// ============ Main Page ============
export default function ProfilePage() {
  const { address, isConnected } = useAccount();
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<"active" | "completed" | "archived">("active");
  const [mintLoadingId, setMintLoadingId] = useState<string | number | null>(null);

  const { data: userStats, isLoading: statsLoading } = useUserStats(address);
  const { data: balance, refetch: refetchBalance } = useMNEEBalance(address);
  const { mint, isPending: isMinting, isSuccess: mintSuccess, hash: mintHash, error: mintError, isConfigured: isTokenConfigured } = useMintMNEE();
  const { archivedAddresses, toggleArchive, isArchived } = useArchive();

  // Check if factory is configured (not zero address)
  const isFactoryConfigured = addresses.ROSCAFactory !== "0x0000000000000000000000000000000000000000";

  const { data: memberROSCAs, isLoading: roscasLoading } = useReadContract({
    address: addresses.ROSCAFactory as `0x${string}`,
    abi: contracts.ROSCAFactory.abi,
    functionName: "getMemberROSCAs",
    args: [address as `0x${string}`],
    query: { enabled: !!address && isFactoryConfigured },
  });

  const { data: creatorROSCAs } = useReadContract({
    address: addresses.ROSCAFactory as `0x${string}`,
    abi: contracts.ROSCAFactory.abi,
    functionName: "getCreatorROSCAs",
    args: [address as `0x${string}`],
    query: { enabled: !!address && isFactoryConfigured },
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  // Handle mint success - dismiss loading toast and show success
  useEffect(() => {
    if (mintSuccess && mintHash) {
      if (mintLoadingId) {
        toast.dismiss(mintLoadingId);
        setMintLoadingId(null);
      }
      toast.txSuccess(mintHash, "Tokens minted successfully!");
      refetchBalance();
    }
  }, [mintSuccess, mintHash, refetchBalance, mintLoadingId]);

  // Handle mint error - dismiss loading toast and show error
  useEffect(() => {
    if (mintError) {
      if (mintLoadingId) {
        toast.dismiss(mintLoadingId);
        setMintLoadingId(null);
      }
      toast.txError(mintError);
    }
  }, [mintError, mintLoadingId]);

  const handleMintTokens = () => {
    if (!address) return;
    
    if (!isTokenConfigured) {
      toast.error("Token not configured. Please set NEXT_PUBLIC_MNEE_ADDRESS in environment.");
      return;
    }

    const loadingId = toast.loading("Minting");
    setMintLoadingId(loadingId);
    mint(address, 10000);
  };

  // Parse user stats
  const reputation = userStats ? Number((userStats as any).reputation) : 0;
  const completedROSCAs = userStats ? Number((userStats as any).completedROSCAs) : 0;
  const totalSaved = userStats ? ((userStats as any).totalSaved as bigint) : BigInt(0);
  const latePayments = userStats ? Number((userStats as any).latePayments) : 0;
  const defaultedROSCAs = userStats ? Number((userStats as any).defaultedROSCAs) : 0;

  const { tier, nextTier } = getTier(reputation);
  const progressToNext = nextTier
    ? ((reputation - tier.minRep) / (nextTier.minRep - tier.minRep)) * 100
    : 100;
  const pointsToNext = nextTier ? nextTier.minRep - reputation : 0;

  // Combine ROSCAs
  const allROSCAs = Array.from(
    new Set([
      ...((memberROSCAs as string[]) || []),
      ...((creatorROSCAs as string[]) || []),
    ])
  );

  const activeCircles = allROSCAs.filter((addr) => !isArchived(addr));
  const archivedCircles = allROSCAs.filter((addr) => isArchived(addr));

  // Generate next actions (mock data for now - would be from contract reads)
  const nextActions: NextAction[] = useMemo(() => {
    const actions: NextAction[] = [];
    
    if (activeCircles.length === 0) {
      actions.push({
        id: "join-first",
        type: "join",
        title: "Join your first circle",
        description: "Browse available savings circles and join one that matches your goals",
        urgency: "low",
      });
    }
    
    // In production, you'd fetch actual contribution/bid deadlines from contracts
    if (activeCircles.length > 0) {
      actions.push({
        id: "contribute-1",
        type: "contribute",
        title: "Make your contribution",
        description: "Your monthly contribution is due for an active circle",
        urgency: "medium",
        roscaAddress: activeCircles[0],
        deadline: "Due in 3 days",
      });
    }

    return actions;
  }, [activeCircles]);

  if (!mounted) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="animate-pulse space-y-6">
          <Skeleton className="h-40 w-full rounded-2xl" />
          <SkeletonStats />
          <div className="space-y-4">
            <SkeletonCircleCard />
            <SkeletonCircleCard />
          </div>
        </div>
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="max-w-md mx-auto text-center py-20">
        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center mx-auto mb-6">
          <svg className="w-10 h-10 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Connect Your Wallet</h1>
        <p className="text-slate-500 mb-6">Connect your wallet to view your profile and manage your savings circles</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      {/* Profile Header Card */}
      <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-2xl p-6 mb-6 text-white">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          {/* Left: Avatar + Address + Tier */}
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center shadow-lg">
              <span className="text-white text-2xl font-bold">
                {address?.slice(2, 4).toUpperCase()}
              </span>
            </div>
            <div>
              <p className="font-mono text-sm text-slate-300 mb-1">
                {address && shortenAddress(address, 6)}
              </p>
              <div className="flex items-center gap-2">
                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${tier.color}`}>
                  <span>{tier.icon}</span>
                  <span>{tier.name}</span>
                </span>
                <span className="text-xs text-slate-400">{tier.rate}% collateral</span>
              </div>
            </div>
          </div>

          {/* Right: Balance + Actions */}
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-slate-400 mb-0.5">MNEE Balance</p>
              <p className="text-2xl font-bold">
                ${balance ? Number(formatUnits(balance, 6)).toLocaleString() : "0"}
              </p>
            </div>
            <button
              onClick={handleMintTokens}
              disabled={isMinting}
              className="h-10 px-5 rounded-xl bg-white text-slate-900 font-medium hover:bg-slate-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isMinting ? "Minting..." : "Get Tokens"}
            </button>
          </div>
        </div>

        {/* Reputation Progress */}
        {nextTier && (
          <div className="bg-white/10 rounded-xl p-4">
            <div className="flex items-center justify-between text-sm mb-2">
              <div className="flex items-center gap-3">
                <span className="font-bold text-lg">{reputation} pts</span>
                <span className="text-slate-400">•</span>
                <span className="text-slate-300">{pointsToNext} points to {nextTier.name}</span>
              </div>
              <span className="text-xs text-slate-400">
                Unlock {nextTier.rate}% collateral
              </span>
            </div>
            <div className="h-2.5 bg-white/20 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-400 to-purple-400 transition-all duration-500 rounded-full"
                style={{ width: `${progressToNext}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Next Actions Section */}
      {nextActions.length > 0 && (
        <div className="mb-6">
          <h2 className="text-lg font-bold text-slate-900 mb-3 flex items-center gap-2">
            <span>⚡</span>
            Next Actions
          </h2>
          <div className="space-y-3">
            {nextActions.map((action) => (
              <NextActionCard key={action.id} action={action} />
            ))}
          </div>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <StatCard
          value={activeCircles.length.toString()}
          label="Active Circles"
          icon="🔵"
        />
        <StatCard
          value={`$${formatMNEE(totalSaved)}`}
          label="Total Saved"
          icon="💰"
        />
        <StatCard
          value={completedROSCAs.toString()}
          label="Completed"
          icon="✅"
        />
        <StatCard
          value={latePayments.toString()}
          label="Late Payments"
          icon={latePayments > 0 ? "⚠️" : "🎯"}
        />
      </div>

      {/* AI Risk Score */}
      <div className="mb-6">
        <RiskScoreCard autoFetch={true} />
      </div>

      {/* Circles Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-slate-900">Your Circles</h2>
          <div className="flex gap-2">
            <TabButton
              active={activeTab === "active"}
              onClick={() => setActiveTab("active")}
              count={activeCircles.length}
            >
              Active
            </TabButton>
            <TabButton
              active={activeTab === "archived"}
              onClick={() => setActiveTab("archived")}
              count={archivedCircles.length}
            >
              Archived
            </TabButton>
          </div>
        </div>

        {/* Circle List */}
        {roscasLoading ? (
          <div className="space-y-4">
            <SkeletonCircleCard />
            <SkeletonCircleCard />
          </div>
        ) : activeTab === "active" ? (
          activeCircles.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-xl">
              <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </div>
              <h3 className="font-semibold text-slate-900 mb-1">No active circles</h3>
              <p className="text-sm text-slate-500 mb-6">Join or create a savings circle to get started</p>
              <Link href="/browse">
                <button className="h-10 px-6 rounded-xl bg-slate-900 text-white font-medium hover:bg-slate-800 transition-colors">
                  Browse Circles
                </button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {activeCircles.map((addr) => (
                <CircleCard
                  key={addr}
                  address={addr}
                  onArchive={() => {
                    toggleArchive(addr);
                    toast.success("Circle archived");
                  }}
                  isArchived={false}
                  showArchiveButton={true}
                />
              ))}
            </div>
          )
        ) : (
          archivedCircles.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-xl">
              <p className="text-sm text-slate-500">No archived circles</p>
            </div>
          ) : (
            <div className="space-y-4">
              {archivedCircles.map((addr) => (
                <CircleCard
                  key={addr}
                  address={addr}
                  onArchive={() => {
                    toggleArchive(addr);
                    toast.success("Circle unarchived");
                  }}
                  isArchived={true}
                  showArchiveButton={true}
                />
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
}
