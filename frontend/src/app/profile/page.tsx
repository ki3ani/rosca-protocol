"use client";

import { useEffect, useState } from "react";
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

// Tier configuration
const TIERS = [
  { name: "Newcomer", minRep: 0, rate: 25 },
  { name: "Member", minRep: 21, rate: 20 },
  { name: "Trusted", minRep: 51, rate: 15 },
  { name: "Veteran", minRep: 101, rate: 10 },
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

// Circle card component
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
  const [state, currentRound, totalRounds, memberCount, maxMembers, contributionAmount] = infoArray;

  const stateLabels = ["Pending", "Active", "Completed", "Cancelled"];
  const stateColors: Record<number, string> = {
    0: "bg-amber-100 text-amber-700",
    1: "bg-blue-100 text-blue-700",
    2: "bg-slate-100 text-slate-600",
    3: "bg-red-100 text-red-600",
  };

  const progress = Number(totalRounds) > 0 ? (Number(currentRound) / Number(totalRounds)) * 100 : 0;
  const isInactive = state === 2 || state === 3;

  return (
    <div className="bg-white rounded-lg border border-slate-200 p-4 hover:border-slate-300 transition-colors">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className={`w-2 h-2 rounded-full ${state === 1 ? "bg-blue-500 animate-pulse" : state === 0 ? "bg-amber-500" : "bg-slate-400"}`} />
          <div>
            <p className="text-sm font-semibold text-slate-900">${formatMNEE(contributionAmount)}/round</p>
            <p className="text-xs text-slate-500">
              {Number(memberCount)}/{Number(maxMembers)} members
            </p>
          </div>
        </div>
        <span className={`px-2 py-0.5 rounded text-xs font-medium ${stateColors[state]}`}>
          {stateLabels[state]}
        </span>
      </div>

      {/* Progress bar */}
      <div className="mb-3">
        <div className="flex justify-between text-xs text-slate-500 mb-1">
          <span>Round {Number(currentRound)}/{Number(totalRounds)}</span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all ${state === 1 ? "bg-blue-500" : "bg-slate-300"}`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between">
        <Link href={`/rosca/${address}`}>
          <button className="h-8 px-4 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors">
            View
          </button>
        </Link>
        {showArchiveButton && isInactive && (
          <button
            onClick={onArchive}
            className="h-8 px-3 rounded-md text-xs font-medium text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            {isArchived ? "Unarchive" : "Archive"}
          </button>
        )}
      </div>
    </div>
  );
}

// Tab button component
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
      className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
        active
          ? "bg-slate-900 text-white"
          : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
      }`}
    >
      {children} ({count})
    </button>
  );
}

export default function ProfilePage() {
  const { address, isConnected } = useAccount();
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<"active" | "completed" | "archived">("active");

  const { data: userStats, isLoading: statsLoading } = useUserStats(address);
  const { data: balance, refetch: refetchBalance } = useMNEEBalance(address);
  const { mint, isPending: isMinting, isSuccess: mintSuccess, hash: mintHash, error: mintError } = useMintMNEE();
  const { archivedAddresses, toggleArchive, isArchived } = useArchive();

  const { data: memberROSCAs, isLoading: roscasLoading } = useReadContract({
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
    setMounted(true);
  }, []);

  // Handle mint success with toast
  useEffect(() => {
    if (mintSuccess && mintHash) {
      toast.txSuccess(mintHash, "Tokens minted successfully!");
      refetchBalance();
    }
  }, [mintSuccess, mintHash, refetchBalance]);

  // Handle mint error
  useEffect(() => {
    if (mintError) {
      toast.txError(mintError);
    }
  }, [mintError]);

  const handleMintTokens = () => {
    if (address) {
      toast.loading("Minting tokens...");
      mint(address, 10000);
    }
  };

  // Parse user stats
  const reputation = userStats ? Number((userStats as any).reputation) : 0;
  const completedROSCAs = userStats ? Number((userStats as any).completedROSCAs) : 0;
  const totalSaved = userStats ? ((userStats as any).totalSaved as bigint) : BigInt(0);

  const { tier, nextTier } = getTier(reputation);
  const progressToNext = nextTier
    ? ((reputation - tier.minRep) / (nextTier.minRep - tier.minRep)) * 100
    : 100;
  const pointsToNext = nextTier ? nextTier.minRep - reputation : 0;

  // Combine and categorize ROSCAs
  const allROSCAs = Array.from(
    new Set([
      ...((memberROSCAs as string[]) || []),
      ...((creatorROSCAs as string[]) || []),
    ])
  );

  // We need to fetch state for each ROSCA to categorize - for now, show all in active
  // The CircleCard component will show the actual state
  const activeCircles = allROSCAs.filter((addr) => !isArchived(addr));
  const archivedCircles = allROSCAs.filter((addr) => isArchived(addr));

  if (!mounted) {
    return (
      <div className="max-w-3xl mx-auto px-4">
        <div className="animate-pulse space-y-6">
          <Skeleton className="h-32 w-full rounded-lg" />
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
      <div className="max-w-md mx-auto text-center py-16">
        <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        </div>
        <h1 className="text-xl font-semibold text-slate-900 mb-2">Connect Your Wallet</h1>
        <p className="text-sm text-slate-500">Connect your wallet to view your profile</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4">
      {/* Header Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 mb-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          {/* Left: Address + Tier */}
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center">
              <span className="text-white text-lg font-bold">
                {address?.slice(2, 4).toUpperCase()}
              </span>
            </div>
            <div>
              <p className="font-mono text-sm text-slate-600 mb-1">
                {address && shortenAddress(address, 6)}
              </p>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                  {tier.name}
                </span>
                <span className="text-xs text-slate-500">{tier.rate}% collateral</span>
              </div>
            </div>
          </div>

          {/* Right: Balance + Actions */}
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-xs text-slate-500">Balance</p>
              <p className="text-lg font-semibold text-slate-900">
                ${balance ? formatUnits(balance, 6) : "0"}
              </p>
            </div>
            <button
              onClick={handleMintTokens}
              disabled={isMinting}
              className="h-9 px-4 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isMinting ? "Minting..." : "Get Tokens"}
            </button>
          </div>
        </div>

        {/* Reputation Progress */}
        {nextTier && (
          <div className="mt-5 pt-5 border-t border-slate-100">
            <div className="flex items-center justify-between text-sm mb-2">
              <div className="flex items-center gap-2">
                <span className="font-medium text-slate-900">{reputation} pts</span>
                <span className="text-slate-400">|</span>
                <span className="text-slate-500">{pointsToNext} to {nextTier.name}</span>
              </div>
              <span className="text-xs text-slate-400">
                Next: {nextTier.rate}% collateral
              </span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-slate-900 transition-all duration-500 rounded-full"
                style={{ width: `${progressToNext}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-lg border border-slate-200 p-4 text-center">
          <p className="text-2xl font-bold text-slate-900">{activeCircles.length}</p>
          <p className="text-xs text-slate-500 mt-1">Active Circles</p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-4 text-center">
          <p className="text-2xl font-bold text-slate-900">${formatMNEE(totalSaved)}</p>
          <p className="text-xs text-slate-500 mt-1">Total Saved</p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-4 text-center">
          <p className="text-2xl font-bold text-slate-900">{completedROSCAs}</p>
          <p className="text-xs text-slate-500 mt-1">Completed</p>
        </div>
      </div>

      {/* AI Risk Score Card */}
      <div className="mb-6">
        <RiskScoreCard autoFetch={true} />
      </div>

      {/* Circles Section */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        {/* Tab Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-slate-900">Your Circles</h2>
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
            <div className="text-center py-12 border border-dashed border-slate-200 rounded-lg">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3">
                <svg className="w-6 h-6 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </div>
              <p className="text-sm text-slate-600 mb-1">No active circles</p>
              <p className="text-xs text-slate-400 mb-4">Join or create a savings circle to get started</p>
              <Link href="/browse">
                <button className="h-9 px-4 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors">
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
            <div className="text-center py-12 border border-dashed border-slate-200 rounded-lg">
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
