"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { formatMNEE } from "@/lib/utils";
import { useAllROSCAs, useUserReputation, useIsMember } from "@/hooks/useContracts";
import { contracts } from "@/lib/contracts";
import { useReadContract, useAccount } from "wagmi";

const stateLabels = ["Pending", "Active", "Completed", "Cancelled"];
const stateConfig = {
  0: { emoji: "⏳", label: "Open", gradient: "from-amber-400 to-amber-600", glow: "shadow-amber-500/20" },
  1: { emoji: "⚡", label: "Active", gradient: "from-teal-400 to-teal-600", glow: "shadow-teal-500/20" },
  2: { emoji: "✅", label: "Done", gradient: "from-green-400 to-green-600", glow: "shadow-green-500/20" },
  3: { emoji: "❌", label: "Cancelled", gradient: "from-gray-400 to-gray-600", glow: "" },
};

// Circular progress with glow effect
function CircularProgress({ current, total, size = 80 }: { current: number; total: number; size?: number }) {
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const progress = total > 0 ? (current / total) * 100 : 0;
  const offset = circumference - (progress / 100) * circumference;
  const isFull = current >= total;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg className="transform -rotate-90" width={size} height={size}>
        <circle
          className="stroke-md-surface-container-highest"
          strokeWidth={strokeWidth}
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
        <circle
          className={`transition-all duration-700 ${isFull ? "stroke-teal-500" : "stroke-amber-500"}`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
          style={{
            strokeDasharray: `${circumference} ${circumference}`,
            strokeDashoffset: offset,
            filter: isFull ? 'drop-shadow(0 0 6px rgb(20 184 166 / 0.5))' : 'drop-shadow(0 0 6px rgb(245 158 11 / 0.5))',
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-bold text-md-on-surface">{current}/{total}</span>
        <span className="text-[10px] text-md-on-surface-variant">members</span>
      </div>
    </div>
  );
}

// ROSCA Card Component
function ROSCACard({ address, index }: { address: string; index: number }) {
  const { address: userAddress } = useAccount();

  const { data: info, isLoading } = useReadContract({
    address: address as `0x${string}`,
    abi: contracts.ROSCA.abi,
    functionName: "getROSCAInfo",
  });

  const { data: creator } = useReadContract({
    address: address as `0x${string}`,
    abi: contracts.ROSCA.abi,
    functionName: "creator",
  });

  const { data: creatorRep } = useUserReputation(creator as string);
  const { data: isMember } = useIsMember(address, userAddress);

  if (isLoading) {
    return (
      <div className="card-elevated p-6 animate-pulse">
        <div className="flex justify-between items-start mb-6">
          <div className="space-y-3">
            <div className="h-7 w-24 bg-md-surface-container-highest rounded-full" />
            <div className="h-10 w-36 bg-md-surface-container-highest rounded-xl" />
          </div>
          <div className="w-20 h-20 rounded-full bg-md-surface-container-highest" />
        </div>
        <div className="h-14 bg-md-surface-container-highest rounded-full" />
      </div>
    );
  }

  if (!info) return null;

  const infoArray = info as readonly [number, bigint, bigint, bigint, bigint, bigint, bigint];
  const [state, currentRound, totalRounds, memberCount, maxMembers, contributionAmount, potentialPot] = infoArray;

  const canJoin = state === 0 && Number(memberCount) < Number(maxMembers) && !isMember;
  const spotsLeft = Number(maxMembers) - Number(memberCount);
  const config = stateConfig[state as keyof typeof stateConfig];

  return (
    <div
      className={`card-elevated p-6 group hover:shadow-2xl hover:scale-[1.02] transition-all duration-300 animate-fade-in border-2 border-transparent hover:border-md-primary/20 ${config.glow}`}
      style={{ animationDelay: `${index * 75}ms` }}
    >
      {/* Header with status badges */}
      <div className="flex items-center justify-between mb-4">
        <span className={`inline-flex items-center gap-2 h-8 px-4 rounded-full text-sm font-bold text-white bg-gradient-to-r ${config.gradient} shadow-lg`}>
          {config.emoji} {config.label}
        </span>

        {isMember && (
          <span className="inline-flex items-center gap-1.5 h-8 px-4 rounded-full text-sm font-bold bg-gradient-to-r from-teal-400 to-teal-600 text-white shadow-lg">
            ✓ Member
          </span>
        )}
      </div>

      {/* Main content */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <p className="text-4xl font-bold text-md-on-surface number-display mb-1">
            ${formatMNEE(contributionAmount)}
            <span className="text-lg font-normal text-md-on-surface-variant ml-1">/round</span>
          </p>
          <p className="text-md-on-surface-variant flex items-center gap-2">
            💰 Pot: <span className="font-bold text-amber-500">${formatMNEE(potentialPot)}</span>
          </p>
        </div>
        <CircularProgress current={Number(memberCount)} total={Number(maxMembers)} />
      </div>

      {/* Stats row */}
      <div className="flex items-center gap-2 py-4 mb-4 border-y border-md-outline-variant/30">
        <div className="flex-1 text-center p-2 rounded-xl bg-md-surface-container">
          <p className="text-xs text-md-on-surface-variant mb-0.5">Round</p>
          <p className="text-sm font-bold text-md-on-surface">{Number(currentRound)}/{Number(totalRounds)}</p>
        </div>
        <div className="flex-1 text-center p-2 rounded-xl bg-md-surface-container">
          <p className="text-xs text-md-on-surface-variant mb-0.5">Creator</p>
          <p className="text-sm font-bold text-amber-500 flex items-center justify-center gap-1">
            ⭐ {creatorRep !== undefined ? Number(creatorRep) : 0}
          </p>
        </div>
        <div className="flex-1 text-center p-2 rounded-xl bg-md-surface-container">
          <p className="text-xs text-md-on-surface-variant mb-0.5">Spots</p>
          <p className={`text-sm font-bold ${spotsLeft <= 2 && spotsLeft > 0 ? "text-red-500" : "text-md-on-surface"}`}>
            {spotsLeft} left
          </p>
        </div>
      </div>

      {/* Urgency indicator */}
      {state === 0 && spotsLeft > 0 && spotsLeft <= 2 && (
        <div className="mb-4 px-4 py-3 rounded-2xl bg-gradient-to-r from-red-500/10 to-orange-500/10 border border-red-500/30 flex items-center gap-2">
          <span className="text-xl animate-pulse">🔥</span>
          <span className="text-sm text-red-500 font-bold">
            Hurry! Only {spotsLeft} spot{spotsLeft > 1 ? "s" : ""} left!
          </span>
        </div>
      )}

      {/* Action button */}
      <Link href={`/rosca/${address}`}>
        <button
          className={`w-full h-14 rounded-full font-bold text-base transition-all duration-300 active:scale-95 flex items-center justify-center gap-2
            ${canJoin
              ? "bg-gradient-to-r from-teal-500 to-teal-600 text-white hover:shadow-xl hover:shadow-teal-500/30"
              : isMember
              ? "bg-gradient-to-r from-blue-500 to-blue-600 text-white hover:shadow-xl hover:shadow-blue-500/30"
              : "bg-md-surface-container-high text-md-on-surface-variant hover:bg-md-surface-container-highest border border-md-outline-variant"
            }`}
        >
          {isMember ? (
            <>👁️ View My Circle</>
          ) : canJoin ? (
            <>🎯 Join Circle</>
          ) : (
            <>📋 View Details</>
          )}
        </button>
      </Link>
    </div>
  );
}

export default function BrowsePage() {
  const [mounted, setMounted] = useState(false);
  const [filter, setFilter] = useState<"all" | "pending" | "active">("all");
  const { data: roscaAddresses, isLoading, error } = useAllROSCAs();

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="animate-pulse">
        <div className="h-12 bg-md-surface-container-high rounded-2xl w-1/3 mb-8" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card-elevated p-6">
              <div className="h-8 w-24 bg-md-surface-container-highest rounded-full mb-4" />
              <div className="h-12 w-36 bg-md-surface-container-highest rounded-xl mb-6" />
              <div className="h-14 bg-md-surface-container-highest rounded-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Background decorations */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-[500px] h-[500px] rounded-full bg-gradient-to-br from-teal-400/15 to-transparent blur-3xl" />
        <div className="absolute bottom-0 -left-40 w-[400px] h-[400px] rounded-full bg-gradient-to-br from-amber-400/10 to-transparent blur-3xl" />
      </div>

      <div className="relative">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-10">
          <div className="animate-fade-in">
            <h1 className="text-4xl md:text-5xl font-bold text-md-on-background mb-2 flex items-center gap-3">
              <span className="text-5xl">🔍</span>
              Find Your Circle
            </h1>
            <p className="text-lg text-md-on-surface-variant">
              Join a savings circle that fits your goals
            </p>
          </div>

          <div className="flex items-center gap-3 animate-fade-in" style={{ animationDelay: '100ms' }}>
            {/* Filter tabs */}
            <div className="flex bg-md-surface-container-high rounded-full p-1.5 shadow-inner">
              {[
                { key: "all", label: "All", emoji: "📋" },
                { key: "pending", label: "Open", emoji: "🟢" },
                { key: "active", label: "Active", emoji: "⚡" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setFilter(tab.key as typeof filter)}
                  className={`px-5 py-2.5 rounded-full text-sm font-bold transition-all duration-300 flex items-center gap-2
                    ${filter === tab.key
                      ? "bg-white text-md-on-surface shadow-lg"
                      : "text-md-on-surface-variant hover:text-md-on-surface"
                    }`}
                >
                  <span>{tab.emoji}</span>
                  {tab.label}
                </button>
              ))}
            </div>

            <Link href="/create">
              <button className="h-12 px-6 rounded-full bg-gradient-to-r from-amber-400 to-amber-600 text-white text-sm font-bold
                               hover:shadow-xl hover:shadow-amber-500/30 active:scale-95
                               transition-all duration-300 flex items-center gap-2">
                ➕ Create Circle
              </button>
            </Link>
          </div>
        </div>

        {/* Loading state */}
        {isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card-elevated p-6 animate-pulse">
                <div className="flex justify-between items-start mb-6">
                  <div className="space-y-3">
                    <div className="h-8 w-24 bg-md-surface-container-highest rounded-full" />
                    <div className="h-12 w-36 bg-md-surface-container-highest rounded-xl" />
                  </div>
                  <div className="w-20 h-20 rounded-full bg-md-surface-container-highest" />
                </div>
                <div className="h-14 bg-md-surface-container-highest rounded-full" />
              </div>
            ))}
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="card-elevated border-2 border-red-500/30 bg-gradient-to-br from-red-500/5 to-transparent p-12 text-center">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-red-400 to-red-600 flex items-center justify-center mx-auto mb-4 shadow-xl shadow-red-500/30">
              <span className="text-4xl">⚠️</span>
            </div>
            <p className="text-xl font-bold text-red-500 mb-2">Error loading circles</p>
            <p className="text-md-on-surface-variant text-sm mb-6">{error.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="h-12 px-6 rounded-full bg-red-500 text-white text-sm font-bold
                       hover:bg-red-600 active:scale-95 transition-all duration-300"
            >
              🔄 Try Again
            </button>
          </div>
        )}

        {/* ROSCA cards grid */}
        {!isLoading && !error && roscaAddresses && (roscaAddresses as string[]).length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {(roscaAddresses as string[]).map((address, index) => (
              <ROSCACard key={address} address={address} index={index} />
            ))}
          </div>
        )}

        {/* Empty state */}
        {!isLoading && !error && (!roscaAddresses || (roscaAddresses as string[]).length === 0) && (
          <div className="card-elevated border-2 border-dashed border-md-outline-variant p-16 text-center">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center mx-auto mb-6 shadow-xl shadow-teal-500/30 animate-bounce">
              <span className="text-5xl">🌱</span>
            </div>
            <h3 className="text-3xl font-bold text-md-on-surface mb-3">No circles yet</h3>
            <p className="text-lg text-md-on-surface-variant mb-8 max-w-md mx-auto">
              Be the first to create a savings circle and start building your on-chain credit score!
            </p>
            <Link href="/create">
              <button className="h-14 px-10 rounded-full bg-gradient-to-r from-teal-500 to-teal-600 text-white text-lg font-bold
                               hover:shadow-2xl hover:shadow-teal-500/40 active:scale-95
                               transition-all duration-300 inline-flex items-center gap-2">
                🚀 Create the First Circle
              </button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
