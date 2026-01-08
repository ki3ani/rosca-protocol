"use client";

import { useAccount } from "wagmi";
import { shortenAddress, formatMNEE } from "@/lib/utils";
import Link from "next/link";
import { useUserStats, useMNEEBalance, useMintMNEE } from "@/hooks/useContracts";
import { useReadContract } from "wagmi";
import { contracts, addresses } from "@/lib/contracts";
import { formatUnits } from "viem";
import { useEffect, useState } from "react";

// Tier configuration with emojis and colors
const TIERS = [
  { name: "Newcomer", minRep: 0, maxRep: 20, rate: 25, emoji: "🌱", bg: "from-gray-400 to-gray-500", glow: "" },
  { name: "Member", minRep: 21, maxRep: 50, rate: 20, emoji: "🌿", bg: "from-teal-400 to-teal-600", glow: "shadow-teal-500/20" },
  { name: "Trusted", minRep: 51, maxRep: 100, rate: 15, emoji: "🌟", bg: "from-amber-400 to-amber-600", glow: "shadow-amber-500/30" },
  { name: "Veteran", minRep: 101, maxRep: 999, rate: 10, emoji: "👑", bg: "from-amber-300 via-yellow-400 to-amber-500", glow: "shadow-yellow-500/40" },
];

function getTier(rep: number) {
  for (let i = TIERS.length - 1; i >= 0; i--) {
    if (rep >= TIERS[i].minRep) return { tier: TIERS[i], index: i };
  }
  return { tier: TIERS[0], index: 0 };
}

// Achievement badges with emojis
const ACHIEVEMENTS = [
  { id: "first-rosca", name: "First Circle", description: "Join your first ROSCA", emoji: "🎯", check: (stats: any) => stats.completedROSCAs >= 1 },
  { id: "creator", name: "Circle Starter", description: "Create a ROSCA", emoji: "🚀", check: (stats: any) => stats.createdROSCAs >= 1 },
  { id: "saver", name: "Super Saver", description: "Save over $1,000", emoji: "💰", check: (stats: any) => Number(stats.totalSaved) >= 1000000000 },
  { id: "reliable", name: "Reliable", description: "Complete 3 ROSCAs", emoji: "⭐", check: (stats: any) => stats.completedROSCAs >= 3 },
  { id: "veteran", name: "Veteran Saver", description: "Reach 100 reputation", emoji: "🏆", check: (stats: any) => stats.reputation >= 100 },
  { id: "perfect", name: "Perfect Record", description: "No late payments", emoji: "✨", check: (stats: any) => stats.latePayments === 0 && stats.completedROSCAs >= 1 },
];

// Animated reputation ring
function ReputationRing({ reputation, tier }: { reputation: number; tier: typeof TIERS[0] }) {
  const maxForTier = tier.maxRep;
  const minForTier = tier.minRep;
  const progress = Math.min(((reputation - minForTier) / (maxForTier - minForTier)) * 100, 100);
  const strokeDashoffset = 283 - (283 * progress) / 100;

  return (
    <div className={`relative w-40 h-40 ${tier.glow} shadow-2xl rounded-full`}>
      <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
        <circle
          className="stroke-md-surface-container-highest"
          strokeWidth="8"
          fill="transparent"
          r="45"
          cx="50"
          cy="50"
        />
        <circle
          className="stroke-md-tertiary transition-all duration-1000"
          strokeWidth="8"
          strokeLinecap="round"
          fill="transparent"
          r="45"
          cx="50"
          cy="50"
          style={{
            strokeDasharray: "283 283",
            strokeDashoffset,
            transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
            filter: 'drop-shadow(0 0 8px hsl(38 90% 50% / 0.5))',
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl mb-1">{tier.emoji}</span>
        <span className="text-3xl font-bold text-md-on-surface number-display">{reputation}</span>
        <span className="text-xs text-md-on-surface-variant">reputation</span>
      </div>
    </div>
  );
}

// Active ROSCA card
function ActiveROSCACard({ address, index }: { address: string; index: number }) {
  const { data: info } = useReadContract({
    address: address as `0x${string}`,
    abi: contracts.ROSCA.abi,
    functionName: "getROSCAInfo",
  });

  if (!info) return null;

  const infoArray = info as readonly [number, bigint, bigint, bigint, bigint, bigint, bigint];
  const [state, currentRound, totalRounds, , , contributionAmount] = infoArray;

  if (state === 2 || state === 3) return null;

  const stateLabels = ["Pending", "Active", "Completed", "Cancelled"];
  const progress = Number(totalRounds) > 0 ? (Number(currentRound) / Number(totalRounds)) * 100 : 0;

  return (
    <div
      className="flex items-center justify-between p-4 rounded-2xl bg-md-surface-container-low hover:bg-md-surface-container
                 border border-md-outline-variant/30 hover:border-md-primary/30 hover:shadow-lg
                 transition-all duration-300 animate-fade-in group cursor-pointer"
      style={{ animationDelay: `${index * 75}ms` }}
    >
      <div className="flex items-center gap-4">
        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl
          ${state === 1 ? "bg-gradient-to-br from-teal-400 to-teal-600" : "bg-gradient-to-br from-amber-400 to-amber-500"}`}>
          {state === 1 ? "⚡" : "⏳"}
        </div>
        <div>
          <p className="text-lg font-bold text-md-on-surface number-display">${formatMNEE(contributionAmount)}/round</p>
          <p className="text-sm text-md-on-surface-variant">
            Round {Number(currentRound)}/{Number(totalRounds)} • {stateLabels[state]}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Circular mini-progress */}
        <div className="relative w-14 h-14">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
            <circle className="stroke-md-surface-container-highest" strokeWidth="3" fill="transparent" r="15" cx="18" cy="18" />
            <circle
              className={`transition-all duration-500 ${state === 1 ? "stroke-teal-500" : "stroke-amber-500"}`}
              strokeWidth="3"
              strokeLinecap="round"
              fill="transparent"
              r="15"
              cx="18"
              cy="18"
              style={{ strokeDasharray: "94 94", strokeDashoffset: 94 - (94 * progress) / 100 }}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-md-on-surface">
            {Math.round(progress)}%
          </span>
        </div>

        <Link href={`/rosca/${address}`}>
          <button className="h-10 px-5 rounded-full bg-md-primary text-md-on-primary text-sm font-medium
                           hover:bg-md-primary/90 hover:shadow-md active:scale-95 transition-all duration-200">
            View →
          </button>
        </Link>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { address, isConnected } = useAccount();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const { data: userStats } = useUserStats(address);
  const { data: balance } = useMNEEBalance(address);
  const { mint, isPending: isMinting, isSuccess: mintSuccess } = useMintMNEE();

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

  if (!mounted) {
    return (
      <div className="max-w-4xl mx-auto py-16">
        <div className="animate-pulse space-y-8">
          <div className="h-48 bg-md-surface-container-high rounded-3xl" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-32 bg-md-surface-container-high rounded-3xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="max-w-lg mx-auto text-center py-20">
        <div className="w-24 h-24 rounded-full bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center mx-auto mb-6 shadow-xl shadow-teal-500/30 animate-bounce">
          <span className="text-5xl">👤</span>
        </div>
        <h1 className="text-3xl font-bold text-md-on-background mb-4">Connect Your Wallet</h1>
        <p className="text-md-on-surface-variant text-lg">
          Please connect your wallet to view your profile and stats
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

  const { tier, index: tierIndex } = getTier(reputation);
  const nextTier = TIERS[tierIndex + 1];
  const pointsToNext = nextTier ? nextTier.minRep - reputation : 0;

  // Check achievements
  const stats = { reputation, completedROSCAs, createdROSCAs: createdROSCAsCount, totalSaved, latePayments };
  const earnedAchievements = ACHIEVEMENTS.filter(a => a.check(stats));

  // Combine ROSCAs
  const allROSCAs = new Set([
    ...((memberROSCAs as string[]) || []),
    ...((creatorROSCAs as string[]) || []),
  ]);
  const activeROSCAs = Array.from(allROSCAs);

  return (
    <div className="relative max-w-4xl mx-auto">
      {/* Background decorations */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-[500px] h-[500px] rounded-full bg-gradient-to-br from-teal-400/20 to-transparent blur-3xl" />
        <div className="absolute bottom-0 -left-40 w-[400px] h-[400px] rounded-full bg-gradient-to-br from-amber-400/15 to-transparent blur-3xl" />
      </div>

      <div className="relative">
        {/* Hero Header Card */}
        <div className="card-elevated mb-8 overflow-hidden animate-fade-in">
          {/* Gradient banner */}
          <div className={`h-28 bg-gradient-to-r ${tier.bg} relative`}>
            <div className="absolute inset-0 bg-black/10" />
            <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-md-surface-container-low to-transparent" />
          </div>

          <div className="px-6 pb-8 -mt-16">
            <div className="flex flex-col md:flex-row items-center gap-6">
              {/* Reputation Ring */}
              <ReputationRing reputation={reputation} tier={tier} />

              {/* User Info */}
              <div className="flex-1 text-center md:text-left">
                <div className="flex flex-col md:flex-row items-center gap-3 mb-3">
                  <span className={`inline-flex items-center gap-2 h-10 px-5 rounded-full text-sm font-bold text-white bg-gradient-to-r ${tier.bg} shadow-lg ${tier.glow}`}>
                    {tier.emoji} {tier.name}
                  </span>
                  <span className="px-3 py-1 rounded-full text-sm bg-md-surface-container-high text-md-on-surface-variant">
                    {tier.rate}% collateral
                  </span>
                </div>

                <p className="font-mono text-lg text-md-on-surface-variant mb-3">
                  {address && shortenAddress(address, 6)}
                </p>

                {nextTier && (
                  <div className="flex items-center justify-center md:justify-start gap-2">
                    <div className="flex-1 max-w-48 h-2 bg-md-surface-container-highest rounded-full overflow-hidden">
                      <div
                        className={`h-full bg-gradient-to-r ${nextTier.bg} transition-all duration-1000`}
                        style={{ width: `${((reputation - tier.minRep) / (nextTier.minRep - tier.minRep)) * 100}%` }}
                      />
                    </div>
                    <span className="text-sm text-md-on-surface-variant">
                      {pointsToNext} pts to {nextTier.emoji} {nextTier.name}
                    </span>
                  </div>
                )}
              </div>

              {/* Balance & Actions */}
              <div className="text-center md:text-right p-4 rounded-2xl bg-md-surface-container">
                <p className="text-sm text-md-on-surface-variant mb-1">MNEE Balance</p>
                <p className="text-3xl font-bold text-md-primary number-display mb-3">
                  ${balance ? formatUnits(balance, 6) : "0"}
                </p>
                <button
                  onClick={handleMintTokens}
                  disabled={isMinting}
                  className="h-10 px-5 rounded-full bg-md-tertiary text-md-on-tertiary text-sm font-medium
                           hover:bg-md-tertiary/90 hover:shadow-lg active:scale-95 transition-all duration-200 inline-flex items-center gap-2"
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
                    <>💸 Get Test Tokens</>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Grid - Fun colorful cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: "Completed", value: completedROSCAs, emoji: "✅", gradient: "from-teal-400 to-teal-600", shadow: "shadow-teal-500/20" },
            { label: "Created", value: createdROSCAsCount, emoji: "🚀", gradient: "from-blue-400 to-blue-600", shadow: "shadow-blue-500/20" },
            { label: "Total Saved", value: `$${formatMNEE(totalSaved)}`, emoji: "💰", gradient: "from-amber-400 to-amber-600", shadow: "shadow-amber-500/20" },
            { label: "Defaults", value: defaultedROSCAs, emoji: defaultedROSCAs > 0 ? "⚠️" : "🛡️", gradient: defaultedROSCAs > 0 ? "from-red-400 to-red-600" : "from-green-400 to-green-600", shadow: defaultedROSCAs > 0 ? "shadow-red-500/20" : "shadow-green-500/20" },
          ].map((stat, index) => (
            <div
              key={stat.label}
              className={`card-elevated p-5 text-center animate-fade-in hover:scale-105 transition-all duration-300 cursor-default ${stat.shadow} shadow-xl`}
              style={{ animationDelay: `${(index + 1) * 75}ms` }}
            >
              <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${stat.gradient} flex items-center justify-center mx-auto mb-3 text-2xl shadow-lg`}>
                {stat.emoji}
              </div>
              <p className="text-2xl font-bold text-md-on-surface number-display mb-1">{stat.value}</p>
              <p className="text-sm text-md-on-surface-variant">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Achievements Section */}
        <div className="card-elevated p-6 mb-8 animate-fade-in" style={{ animationDelay: '200ms' }}>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <span className="text-3xl">🏅</span>
              <div>
                <h2 className="text-xl font-bold text-md-on-surface">Achievements</h2>
                <p className="text-sm text-md-on-surface-variant">
                  {earnedAchievements.length}/{ACHIEVEMENTS.length} unlocked
                </p>
              </div>
            </div>
            <div className="flex -space-x-3">
              {earnedAchievements.slice(0, 4).map((a) => (
                <div
                  key={a.id}
                  className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 border-3 border-md-surface-container-low flex items-center justify-center text-xl shadow-lg"
                  title={a.name}
                >
                  {a.emoji}
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {ACHIEVEMENTS.map((achievement) => {
              const earned = achievement.check(stats);
              return (
                <div
                  key={achievement.id}
                  className={`p-4 rounded-2xl transition-all duration-300 border-2 ${
                    earned
                      ? "bg-gradient-to-br from-amber-500/10 to-amber-500/5 border-amber-500/30 shadow-lg shadow-amber-500/10"
                      : "bg-md-surface-container border-transparent opacity-50 grayscale"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`text-3xl ${earned ? "" : "grayscale"}`}>{achievement.emoji}</span>
                    <div>
                      <p className={`font-bold text-sm ${earned ? "text-md-on-surface" : "text-md-on-surface-variant"}`}>
                        {achievement.name}
                      </p>
                      <p className="text-xs text-md-on-surface-variant">{achievement.description}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Tier Progress */}
        <div className="card-elevated p-6 mb-8 animate-fade-in" style={{ animationDelay: '300ms' }}>
          <div className="flex items-center gap-3 mb-6">
            <span className="text-3xl">📊</span>
            <h2 className="text-xl font-bold text-md-on-surface">Collateral Tiers</h2>
          </div>

          {/* Progress bar */}
          <div className="relative mb-8">
            <div className="h-3 bg-md-surface-container-highest rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-teal-400 via-amber-400 to-yellow-400 transition-all duration-1000"
                style={{ width: `${Math.min((reputation / 100) * 100, 100)}%` }}
              />
            </div>
          </div>

          {/* Tier markers */}
          <div className="flex justify-between">
            {TIERS.map((t) => (
              <div key={t.name} className={`text-center transition-all duration-300 ${reputation >= t.minRep ? "scale-110" : "opacity-40"}`}>
                <div className={`w-14 h-14 rounded-2xl mx-auto mb-2 flex items-center justify-center text-2xl shadow-lg ${
                  reputation >= t.minRep ? `bg-gradient-to-br ${t.bg} ${t.glow}` : "bg-md-surface-container-high"
                }`}>
                  {t.emoji}
                </div>
                <p className="text-xs font-bold text-md-on-surface">{t.name}</p>
                <p className="text-xs text-md-on-surface-variant">{t.rate}%</p>
              </div>
            ))}
          </div>
        </div>

        {/* Active ROSCAs */}
        <div className="card-elevated p-6 animate-fade-in" style={{ animationDelay: '400ms' }}>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <span className="text-3xl">🔄</span>
              <div>
                <h2 className="text-xl font-bold text-md-on-surface">Your Circles</h2>
                <p className="text-sm text-md-on-surface-variant">
                  {activeROSCAs.length} active circle{activeROSCAs.length !== 1 ? "s" : ""}
                </p>
              </div>
            </div>
            <Link href="/browse">
              <button className="h-10 px-5 rounded-full bg-md-primary text-md-on-primary text-sm font-medium
                               hover:bg-md-primary/90 hover:shadow-lg active:scale-95 transition-all duration-200 inline-flex items-center gap-2">
                🔍 Find More
              </button>
            </Link>
          </div>

          {activeROSCAs.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-md-outline-variant rounded-3xl bg-md-surface-container/50">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center mx-auto mb-4 shadow-xl shadow-teal-500/30">
                <span className="text-4xl">🌱</span>
              </div>
              <p className="text-xl font-bold text-md-on-surface mb-2">No active circles yet</p>
              <p className="text-md-on-surface-variant mb-6 max-w-sm mx-auto">
                Join a savings circle to start building your on-chain reputation!
              </p>
              <Link href="/browse">
                <button className="h-12 px-8 rounded-full bg-gradient-to-r from-teal-500 to-teal-600 text-white text-sm font-bold
                                 hover:shadow-xl hover:shadow-teal-500/30 active:scale-95 transition-all duration-200">
                  🎯 Browse Circles
                </button>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {activeROSCAs.map((roscaAddress, index) => (
                <ActiveROSCACard key={roscaAddress} address={roscaAddress} index={index} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
