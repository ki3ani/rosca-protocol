"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { formatMNEE } from "@/lib/utils";
import { useAllROSCAs, useUserReputation, useIsMember } from "@/hooks/useContracts";
import { contracts } from "@/lib/contracts";
import { useReadContract, useAccount } from "wagmi";
import { useArchive } from "@/hooks/useArchive";
import { toast } from "@/lib/toast";
import { ROSCADiscovery } from "@/components/ai";

const stateConfig = {
  0: { label: "Open", color: "bg-emerald-500" },
  1: { label: "Active", color: "bg-blue-500" },
  2: { label: "Completed", color: "bg-slate-400" },
  3: { label: "Cancelled", color: "bg-red-400" },
};

// Progress ring component
function ProgressRing({ current, total, size = 56 }: { current: number; total: number; size?: number }) {
  const strokeWidth = 4;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const progress = total > 0 ? (current / total) * 100 : 0;
  const offset = circumference - (progress / 100) * circumference;
  const isFull = current >= total;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg className="transform -rotate-90" width={size} height={size}>
        <circle
          className="stroke-slate-200"
          strokeWidth={strokeWidth}
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
        <circle
          className={isFull ? "stroke-emerald-500" : "stroke-blue-500"}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
          style={{
            strokeDasharray: `${circumference} ${circumference}`,
            strokeDashoffset: offset,
            transition: "stroke-dashoffset 0.5s ease",
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xs font-semibold text-slate-700">{current}/{total}</span>
      </div>
    </div>
  );
}

// ROSCA Card Component
function ROSCACard({
  address,
  onArchive,
  isArchived
}: {
  address: string;
  onArchive: () => void;
  isArchived: boolean;
}) {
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
      <div className="bg-white rounded-lg border border-slate-200 p-5 animate-pulse">
        <div className="flex justify-between items-start mb-4">
          <div className="h-5 w-14 bg-slate-100 rounded" />
          <div className="w-14 h-14 rounded-full bg-slate-100" />
        </div>
        <div className="h-7 w-28 bg-slate-100 rounded mb-2" />
        <div className="h-4 w-20 bg-slate-100 rounded mb-4" />
        <div className="h-9 bg-slate-100 rounded" />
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
    <div className="bg-white rounded-lg border border-slate-200 p-5 hover:border-slate-300 hover:shadow-md transition-all duration-200">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center h-5 px-2 rounded text-[11px] font-medium text-white ${config.color}`}>
            {config.label}
          </span>
          {isMember && (
            <span className="inline-flex items-center h-5 px-2 rounded text-[11px] font-medium bg-slate-100 text-slate-600">
              Member
            </span>
          )}
        </div>
        <ProgressRing current={Number(memberCount)} total={Number(maxMembers)} />
      </div>

      {/* Contribution Amount */}
      <div className="mb-4">
        <p className="text-xl font-semibold text-slate-900">
          ${formatMNEE(contributionAmount)}
          <span className="text-sm font-normal text-slate-500 ml-1">/ round</span>
        </p>
        <p className="text-sm text-slate-500">
          Pot: <span className="font-medium text-slate-700">${formatMNEE(potentialPot)}</span>
        </p>
      </div>

      {/* Stats */}
      <div className="flex items-center gap-4 py-3 border-t border-slate-100 mb-4 text-sm">
        <div>
          <span className="text-slate-500">Round </span>
          <span className="font-medium text-slate-700">{Number(currentRound)}/{Number(totalRounds)}</span>
        </div>
        <div className="w-px h-4 bg-slate-200" />
        <div>
          <span className="text-slate-500">Rep </span>
          <span className="font-medium text-slate-700">{creatorRep !== undefined ? Number(creatorRep) : 0}</span>
        </div>
        <div className="w-px h-4 bg-slate-200" />
        <div>
          <span className={`font-medium ${spotsLeft <= 2 && spotsLeft > 0 ? "text-amber-600" : "text-slate-700"}`}>
            {spotsLeft} spot{spotsLeft !== 1 ? "s" : ""} left
          </span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-2">
        <Link href={`/rosca/${address}`} className="flex-1">
          <button
            className={`w-full h-9 rounded font-medium text-sm transition-colors
              ${canJoin
                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                : isMember
                ? "bg-blue-600 text-white hover:bg-blue-700"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
          >
            {isMember ? "View Circle" : canJoin ? "Join Circle" : "View Details"}
          </button>
        </Link>
        {/* Archive button for completed/cancelled circles */}
        {(state === 2 || state === 3) && (
          <button
            onClick={onArchive}
            className="h-9 px-3 rounded text-xs font-medium text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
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

export default function BrowsePage() {
  const [mounted, setMounted] = useState(false);
  const [filter, setFilter] = useState<"all" | "pending" | "active">("all");
  const [showArchived, setShowArchived] = useState(false);
  const { data: roscaAddresses, isLoading, error } = useAllROSCAs();
  const { isArchived, toggleArchive } = useArchive();

  useEffect(() => {
    setMounted(true);
  }, []);

  // Filter out archived addresses unless showArchived is true
  const filteredAddresses = (roscaAddresses as string[] | undefined)?.filter(
    (addr) => showArchived || !isArchived(addr)
  ) || [];

  if (!mounted) {
    return (
      <div className="animate-pulse">
        <div className="h-7 bg-slate-200 rounded w-40 mb-2" />
        <div className="h-4 bg-slate-100 rounded w-56 mb-8" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-lg border border-slate-200 p-5">
              <div className="h-5 w-14 bg-slate-100 rounded mb-4" />
              <div className="h-7 w-28 bg-slate-100 rounded mb-4" />
              <div className="h-9 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Browse Circles</h1>
          <p className="text-sm text-slate-500">Find and join savings circles</p>
        </div>

        <div className="flex items-center gap-3">
          {/* Filter tabs */}
          <div className="flex bg-slate-100 rounded-md p-0.5">
            {[
              { key: "all", label: "All" },
              { key: "pending", label: "Open" },
              { key: "active", label: "Active" },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setFilter(tab.key as typeof filter)}
                className={`px-3 py-1.5 rounded text-sm font-medium transition-colors
                  ${filter === tab.key
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Show archived toggle */}
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
            />
            <span className="text-sm text-slate-600">Show archived</span>
          </label>

          <Link href="/create">
            <button className="h-8 px-4 rounded-md bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors">
              Create Circle
            </button>
          </Link>
        </div>
      </div>

      {/* AI Discovery Section */}
      <div className="mb-8">
        <ROSCADiscovery />
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-lg border border-slate-200 p-5 animate-pulse">
              <div className="flex justify-between items-start mb-4">
                <div className="h-5 w-14 bg-slate-100 rounded" />
                <div className="w-14 h-14 rounded-full bg-slate-100" />
              </div>
              <div className="h-7 w-28 bg-slate-100 rounded mb-4" />
              <div className="h-9 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="bg-white rounded-lg border border-slate-200 p-8 text-center">
          <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-3">
            <svg className="w-5 h-5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <p className="text-sm font-medium text-slate-900 mb-1">Error loading circles</p>
          <p className="text-sm text-slate-500 mb-4">{error.message}</p>
          <button
            onClick={() => window.location.reload()}
            className="h-8 px-4 rounded-md bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors"
          >
            Try Again
          </button>
        </div>
      )}

      {/* ROSCA cards grid */}
      {!isLoading && !error && filteredAddresses.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredAddresses.map((address) => (
            <ROSCACard
              key={address}
              address={address}
              onArchive={() => {
                toggleArchive(address);
                toast.success(isArchived(address) ? "Circle unarchived" : "Circle archived");
              }}
              isArchived={isArchived(address)}
            />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !error && filteredAddresses.length === 0 && (
        <div className="bg-white rounded-lg border border-dashed border-slate-300 p-12 text-center">
          <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3">
            <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
          </div>
          <h3 className="text-sm font-medium text-slate-900 mb-1">No circles yet</h3>
          <p className="text-sm text-slate-500 mb-4">Be the first to create a savings circle</p>
          <Link href="/create">
            <button className="h-8 px-4 rounded-md bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors">
              Create Circle
            </button>
          </Link>
        </div>
      )}
    </div>
  );
}
