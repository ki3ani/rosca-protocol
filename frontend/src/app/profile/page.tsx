"use client";

import { useAccount } from "wagmi";
import { shortenAddress, formatMNEE } from "@/lib/utils";
import Link from "next/link";
import { useUserStats, useMNEEBalance, useMintMNEE } from "@/hooks/useContracts";
import { useReadContract } from "wagmi";
import { contracts, addresses } from "@/lib/contracts";
import { formatUnits } from "viem";
import { useEffect, useState } from "react";

// Tier configuration
const TIERS = [
  { name: "Newcomer", minRep: 0, maxRep: 20, rate: 25 },
  { name: "Member", minRep: 21, maxRep: 50, rate: 20 },
  { name: "Trusted", minRep: 51, maxRep: 100, rate: 15 },
  { name: "Veteran", minRep: 101, maxRep: 999, rate: 10 },
];

function getTier(rep: number) {
  for (let i = TIERS.length - 1; i >= 0; i--) {
    if (rep >= TIERS[i].minRep) return { tier: TIERS[i], index: i };
  }
  return { tier: TIERS[0], index: 0 };
}

// Active ROSCA card
function ActiveROSCACard({ address }: { address: string }) {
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
    <div className="flex items-center justify-between p-4 bg-white rounded-lg border border-slate-200 hover:border-slate-300 transition-colors">
      <div className="flex items-center gap-3">
        <div className={`w-2 h-2 rounded-full ${state === 1 ? "bg-blue-500" : "bg-amber-500"}`} />
        <div>
          <p className="text-sm font-medium text-slate-900">${formatMNEE(contributionAmount)}/round</p>
          <p className="text-xs text-slate-500">
            Round {Number(currentRound)}/{Number(totalRounds)} · {stateLabels[state]}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="text-right">
          <p className="text-sm font-medium text-slate-900">{Math.round(progress)}%</p>
          <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full ${state === 1 ? "bg-blue-500" : "bg-amber-500"}`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
        <Link href={`/rosca/${address}`}>
          <button className="h-8 px-3 rounded-md bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200 transition-colors">
            View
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


  if (!mounted) {
    return (
      <div className="max-w-3xl mx-auto">
        <div className="animate-pulse space-y-6">
          <div className="h-32 bg-slate-100 rounded-lg" />
          <div className="grid grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 bg-slate-100 rounded-lg" />
            ))}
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
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        </div>
        <h1 className="text-lg font-semibold text-slate-900 mb-2">Connect Your Wallet</h1>
        <p className="text-sm text-slate-500">Please connect your wallet to view your profile</p>
      </div>
    );
  }

  // Parse user stats
  const reputation = userStats ? Number((userStats as any).reputation) : 0;
  const completedROSCAs = userStats ? Number((userStats as any).completedROSCAs) : 0;
  const createdROSCAsCount = userStats ? Number((userStats as any).createdROSCAs) : 0;
  const defaultedROSCAs = userStats ? Number((userStats as any).defaultedROSCAs) : 0;
  const totalSaved = userStats ? (userStats as any).totalSaved as bigint : BigInt(0);

  const { tier, index: tierIndex } = getTier(reputation);
  const nextTier = TIERS[tierIndex + 1];
  const pointsToNext = nextTier ? nextTier.minRep - reputation : 0;

  // Combine ROSCAs
  const allROSCAs = new Set([
    ...((memberROSCAs as string[]) || []),
    ...((creatorROSCAs as string[]) || []),
  ]);
  const activeROSCAs = Array.from(allROSCAs);

  return (
    <div className="max-w-3xl mx-auto">
      {/* Header Card */}
      <div className="bg-white rounded-lg border border-slate-200 p-6 mb-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center">
              <span className="text-xl font-semibold text-slate-600">
                {reputation}
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-sm font-medium text-slate-900">{tier.name}</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                  {tier.rate}% collateral
                </span>
              </div>
              <p className="font-mono text-sm text-slate-500">
                {address && shortenAddress(address, 6)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-slate-500">MNEE Balance</p>
              <p className="text-lg font-semibold text-slate-900">
                ${balance ? formatUnits(balance, 6) : "0"}
              </p>
            </div>
            <button
              onClick={handleMintTokens}
              disabled={isMinting}
              className="h-9 px-4 rounded-md bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors disabled:opacity-50"
            >
              {isMinting ? "Minting..." : "Get Test Tokens"}
            </button>
          </div>
        </div>

        {nextTier && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="text-slate-500">Progress to {nextTier.name}</span>
              <span className="text-slate-700">{pointsToNext} pts remaining</span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-slate-900 transition-all duration-500"
                style={{ width: `${((reputation - tier.minRep) / (nextTier.minRep - tier.minRep)) * 100}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        {[
          { label: "Completed", value: completedROSCAs },
          { label: "Created", value: createdROSCAsCount },
          { label: "Total Saved", value: `$${formatMNEE(totalSaved)}` },
          { label: "Defaults", value: defaultedROSCAs, alert: defaultedROSCAs > 0 },
        ].map((stat) => (
          <div key={stat.label} className="bg-white rounded-lg border border-slate-200 p-4 text-center">
            <p className={`text-2xl font-semibold ${stat.alert ? "text-red-600" : "text-slate-900"}`}>
              {stat.value}
            </p>
            <p className="text-xs text-slate-500 mt-1">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Tier Progress */}
      <div className="bg-white rounded-lg border border-slate-200 p-6 mb-6">
        <h2 className="text-sm font-medium text-slate-900 mb-4">Collateral Tiers</h2>
        <div className="flex justify-between">
          {TIERS.map((t) => (
            <div key={t.name} className={`text-center ${reputation >= t.minRep ? "" : "opacity-40"}`}>
              <div className={`w-10 h-10 rounded-full mx-auto mb-2 flex items-center justify-center text-sm font-medium
                ${reputation >= t.minRep ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-500"}`}>
                {t.rate}%
              </div>
              <p className="text-xs font-medium text-slate-700">{t.name}</p>
              <p className="text-xs text-slate-500">{t.minRep}+ pts</p>
            </div>
          ))}
        </div>
      </div>

      {/* Active ROSCAs */}
      <div className="bg-white rounded-lg border border-slate-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-medium text-slate-900">Your Circles</h2>
            <p className="text-xs text-slate-500">{activeROSCAs.length} active</p>
          </div>
          <Link href="/browse">
            <button className="h-8 px-3 rounded-md bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200 transition-colors">
              Browse
            </button>
          </Link>
        </div>

        {activeROSCAs.length === 0 ? (
          <div className="text-center py-8 border border-dashed border-slate-200 rounded-lg">
            <p className="text-sm text-slate-500 mb-3">No active circles yet</p>
            <Link href="/browse">
              <button className="h-8 px-4 rounded-md bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors">
                Find Circles
              </button>
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {activeROSCAs.map((roscaAddress) => (
              <ActiveROSCACard key={roscaAddress} address={roscaAddress} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
