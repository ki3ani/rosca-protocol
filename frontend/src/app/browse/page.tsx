"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { formatMNEE } from "@/lib/utils";
import { useAllROSCAs, useUserReputation, useIsMember } from "@/hooks/useContracts";
import { contracts } from "@/lib/contracts";
import { useReadContract, useAccount } from "wagmi";
import { useArchive } from "@/hooks/useArchive";
import { toast } from "@/lib/toast";
import { useROSCADiscovery } from "@/hooks/useROSCADiscovery";
import { formatUnits } from "viem";
import { 
  CircleMeta, 
  loadSeedCircleMeta, 
  getLocalCircleMeta, 
  mergeCircleMeta,
  buildSearchText,
  getCategoryConfig,
} from "@/lib/circleMeta";

// ============ Types ============
type SavingsGoal = "school" | "rent" | "business" | "emergency" | "general";
type RiskLevel = "low" | "medium" | "high";
type GroupSize = "small" | "medium" | "large";

interface CircleFinderForm {
  goal: SavingsGoal | null;
  amountNeeded: string;
  timeframe: string; // weeks
  riskLevel: RiskLevel;
  groupSize: GroupSize | null;
}

// ============ Constants ============
const GOALS = [
  { id: "school" as const, label: "School Fees", icon: "🎓", description: "Education expenses" },
  { id: "rent" as const, label: "Rent / Housing", icon: "🏠", description: "Housing payments" },
  { id: "business" as const, label: "Business", icon: "💼", description: "Start or grow business" },
  { id: "emergency" as const, label: "Emergency", icon: "🚨", description: "Unexpected expenses" },
  { id: "general" as const, label: "General Savings", icon: "💰", description: "Build savings" },
];

const GROUP_SIZES = [
  { id: "small" as const, label: "Small", range: "3-5 members", description: "Faster payouts, less pot" },
  { id: "medium" as const, label: "Medium", range: "6-8 members", description: "Balanced option" },
  { id: "large" as const, label: "Large", range: "9-12 members", description: "Bigger pot, longer wait" },
];

const stateConfig = {
  0: { label: "Open", color: "bg-emerald-500", textColor: "text-emerald-700", bgLight: "bg-emerald-50" },
  1: { label: "Active", color: "bg-blue-500", textColor: "text-blue-700", bgLight: "bg-blue-50" },
  2: { label: "Completed", color: "bg-slate-400", textColor: "text-slate-600", bgLight: "bg-slate-50" },
  3: { label: "Cancelled", color: "bg-red-400", textColor: "text-red-600", bgLight: "bg-red-50" },
};

// ============ Helper Functions ============
function getGroupSizeRange(size: GroupSize): [number, number] {
  switch (size) {
    case "small": return [3, 5];
    case "medium": return [6, 8];
    case "large": return [9, 12];
  }
}

// ============ Components ============

// Progress ring component
function ProgressRing({ current, total, size = 48 }: { current: number; total: number; size?: number }) {
  const strokeWidth = 3;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const progress = total > 0 ? (current / total) * 100 : 0;
  const offset = circumference - (progress / 100) * circumference;
  const isFull = current >= total;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg className="transform -rotate-90" width={size} height={size}>
        <circle
          className="stroke-slate-100"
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
        <span className="text-[10px] font-semibold text-slate-600">{current}/{total}</span>
      </div>
    </div>
  );
}

// Goal selection card
function GoalCard({ 
  goal, 
  selected, 
  onSelect 
}: { 
  goal: typeof GOALS[0]; 
  selected: boolean; 
  onSelect: () => void;
}) {
  return (
    <button
      onClick={onSelect}
      className={`flex flex-col items-center p-4 rounded-xl border-2 transition-all duration-200 ${
        selected 
          ? "border-blue-500 bg-blue-50 shadow-sm" 
          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
      }`}
    >
      <span className="text-2xl mb-2">{goal.icon}</span>
      <span className={`text-sm font-medium ${selected ? "text-blue-700" : "text-slate-700"}`}>
        {goal.label}
      </span>
    </button>
  );
}

// Group size selection
function GroupSizeCard({ 
  size, 
  selected, 
  onSelect 
}: { 
  size: typeof GROUP_SIZES[0]; 
  selected: boolean; 
  onSelect: () => void;
}) {
  return (
    <button
      onClick={onSelect}
      className={`flex-1 p-3 rounded-lg border-2 text-left transition-all duration-200 ${
        selected 
          ? "border-blue-500 bg-blue-50" 
          : "border-slate-200 bg-white hover:border-slate-300"
      }`}
    >
      <p className={`font-medium text-sm ${selected ? "text-blue-700" : "text-slate-700"}`}>
        {size.label}
      </p>
      <p className="text-xs text-slate-500">{size.range}</p>
    </button>
  );
}

// ROSCA Card Component
function ROSCACard({
  address,
  matchScore,
  matchReason,
  onArchive,
  isArchived,
  meta,
}: {
  address: string;
  matchScore?: number;
  matchReason?: string;
  onArchive: () => void;
  isArchived: boolean;
  meta?: CircleMeta;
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
      <div className="bg-white rounded-xl border border-slate-200 p-4 animate-pulse">
        <div className="flex justify-between items-start mb-3">
          <div className="h-5 w-16 bg-slate-100 rounded-full" />
          <div className="w-12 h-12 rounded-full bg-slate-100" />
        </div>
        <div className="h-7 w-24 bg-slate-100 rounded mb-2" />
        <div className="h-4 w-32 bg-slate-100 rounded mb-4" />
        <div className="h-10 bg-slate-100 rounded-lg" />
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
    <div className="bg-white rounded-xl border border-slate-200 p-4 hover:border-slate-300 hover:shadow-lg transition-all duration-200 group">
      {/* Match Score Badge (if AI suggested) */}
      {matchScore !== undefined && (
        <div className="mb-3">
          <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
            matchScore >= 80 ? "bg-emerald-100 text-emerald-700" :
            matchScore >= 60 ? "bg-blue-100 text-blue-700" :
            "bg-amber-100 text-amber-700"
          }`}>
            <span>✨</span>
            <span>{matchScore}% match</span>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`inline-flex items-center h-6 px-2.5 rounded-full text-xs font-medium text-white ${config.color}`}>
            {config.label}
          </span>
          {meta?.category && (
            <span className={`inline-flex items-center h-6 px-2.5 rounded-full text-xs font-medium bg-${getCategoryConfig(meta.category).color}-100 text-${getCategoryConfig(meta.category).color}-700`}>
              {getCategoryConfig(meta.category).icon} {getCategoryConfig(meta.category).label}
            </span>
          )}
          {isMember && (
            <span className="inline-flex items-center h-6 px-2.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
              Member
            </span>
          )}
        </div>
        <ProgressRing current={Number(memberCount)} total={Number(maxMembers)} />
      </div>

      {/* Title */}
      {meta?.title && (
        <h3 className="font-semibold text-slate-900 mb-1 line-clamp-1">{meta.title}</h3>
      )}

      {/* Description */}
      {meta?.description && (
        <p className="text-xs text-slate-500 mb-2 line-clamp-2">{meta.description}</p>
      )}

      {/* Contribution Amount */}
      <div className="mb-2">
        <p className="text-xl font-bold text-slate-900">
          ${formatMNEE(contributionAmount)}
          <span className="text-sm font-normal text-slate-500 ml-1">/ round</span>
        </p>
        <p className="text-sm text-slate-500">
          Pot: <span className="font-semibold text-slate-700">${formatMNEE(potentialPot)}</span>
        </p>
      </div>

      {/* Tags */}
      {meta?.tags && meta.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {meta.tags.slice(0, 3).map((tag) => (
            <span key={tag} className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600">
              #{tag}
            </span>
          ))}
        </div>
      )}

      {/* Match Reason (if AI suggested) */}
      {matchReason && !meta?.description && (
        <p className="text-xs text-slate-500 mb-3 line-clamp-2">{matchReason}</p>
      )}

      {/* Stats */}
      <div className="flex items-center gap-3 py-2 border-t border-slate-100 mb-2 text-xs text-slate-500">
        <span>
          Round <span className="font-medium text-slate-700">{Number(currentRound)}/{Number(totalRounds)}</span>
        </span>
        <span className="text-slate-200">•</span>
        <span>
          Rep <span className="font-medium text-slate-700">{creatorRep !== undefined ? Number(creatorRep) : 0}</span>
        </span>
        <span className="text-slate-200">•</span>
        <span className={`font-medium ${spotsLeft <= 2 && spotsLeft > 0 ? "text-amber-600" : "text-slate-700"}`}>
          {spotsLeft} spot{spotsLeft !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Action Button */}
      <Link href={`/rosca/${address}`} className="block">
        <button
          className={`w-full h-10 rounded-lg font-medium text-sm transition-all duration-200
            ${canJoin
              ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm hover:shadow"
              : isMember
              ? "bg-blue-600 text-white hover:bg-blue-700 shadow-sm hover:shadow"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
        >
          {isMember ? "View Circle" : canJoin ? "Join Circle" : "View Details"}
        </button>
      </Link>
    </div>
  );
}

// Circle Finder Form Component
function CircleFinder({
  form,
  setForm,
  onSearch,
  onClear,
  isSearching,
}: {
  form: CircleFinderForm;
  setForm: (form: CircleFinderForm) => void;
  onSearch: () => void;
  onClear: () => void;
  isSearching: boolean;
}) {
  const [step, setStep] = useState(1);
  const totalSteps = 3;

  const canProceed = () => {
    switch (step) {
      case 1: return form.goal !== null;
      case 2: return form.amountNeeded !== "" || form.timeframe !== "";
      case 3: return true;
    }
    return false;
  };

  const hasAnyInput = form.goal !== null || form.amountNeeded !== "" || form.timeframe !== "";

  return (
    <div className="bg-gradient-to-br from-slate-50 to-blue-50 rounded-2xl border border-slate-200 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <span className="text-2xl">🔍</span>
            Find Your Circle
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">Tell us what you&apos;re saving for</p>
        </div>
        {hasAnyInput && (
          <button
            onClick={onClear}
            className="text-xs text-slate-500 hover:text-slate-700 underline"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Step Indicator */}
      <div className="flex items-center gap-2 mb-6">
        {[1, 2, 3].map((s) => (
          <div key={s} className="flex items-center">
            <button
              onClick={() => setStep(s)}
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all ${
                s === step
                  ? "bg-blue-600 text-white"
                  : s < step
                  ? "bg-emerald-500 text-white"
                  : "bg-slate-200 text-slate-500"
              }`}
            >
              {s < step ? "✓" : s}
            </button>
            {s < totalSteps && (
              <div className={`w-8 h-0.5 mx-1 ${s < step ? "bg-emerald-500" : "bg-slate-200"}`} />
            )}
          </div>
        ))}
      </div>

      {/* Step Content */}
      <div className="min-h-[180px]">
        {/* Step 1: Goal */}
        {step === 1 && (
          <div>
            <p className="text-sm font-medium text-slate-700 mb-3">What are you saving for?</p>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {GOALS.map((goal) => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  selected={form.goal === goal.id}
                  onSelect={() => setForm({ ...form, goal: goal.id })}
                />
              ))}
            </div>
          </div>
        )}

        {/* Step 2: Amount & Timeframe */}
        {step === 2 && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                How much do you need? <span className="text-slate-400 font-normal">(approximate)</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
                <input
                  type="number"
                  value={form.amountNeeded}
                  onChange={(e) => setForm({ ...form, amountNeeded: e.target.value })}
                  placeholder="500"
                  className="w-full h-11 pl-8 pr-4 rounded-lg border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                When do you need it? <span className="text-slate-400 font-normal">(weeks)</span>
              </label>
              <input
                type="number"
                value={form.timeframe}
                onChange={(e) => setForm({ ...form, timeframe: e.target.value })}
                placeholder="4"
                className="w-full h-11 px-4 rounded-lg border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
              />
            </div>
          </div>
        )}

        {/* Step 3: Preferences */}
        {step === 3 && (
          <div className="space-y-4">
            <div>
              <p className="text-sm font-medium text-slate-700 mb-2">Preferred group size</p>
              <div className="flex gap-2">
                {GROUP_SIZES.map((size) => (
                  <GroupSizeCard
                    key={size.id}
                    size={size}
                    selected={form.groupSize === size.id}
                    onSelect={() => setForm({ ...form, groupSize: size.id })}
                  />
                ))}
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-700 mb-2">Risk tolerance</p>
              <div className="flex gap-2">
                {(["low", "medium", "high"] as const).map((level) => (
                  <button
                    key={level}
                    onClick={() => setForm({ ...form, riskLevel: level })}
                    className={`flex-1 py-2 px-3 rounded-lg border-2 text-sm font-medium transition-all ${
                      form.riskLevel === level
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {level.charAt(0).toUpperCase() + level.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-200">
        <button
          onClick={() => setStep(Math.max(1, step - 1))}
          disabled={step === 1}
          className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Back
        </button>
        <div className="flex gap-2">
          {step < totalSteps ? (
            <button
              onClick={() => setStep(step + 1)}
              disabled={!canProceed()}
              className="px-6 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Continue
            </button>
          ) : (
            <button
              onClick={onSearch}
              disabled={isSearching}
              className="px-6 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center gap-2"
            >
              {isSearching ? (
                <>
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Searching...
                </>
              ) : (
                <>
                  <span>✨</span>
                  Find Matches
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ============ Main Page ============
export default function BrowsePage() {
  const [mounted, setMounted] = useState(false);
  const [showFinder, setShowFinder] = useState(true);
  const [filter, setFilter] = useState<"all" | "open" | "active">("all");
  const [showArchived, setShowArchived] = useState(false);
  const [searchResults, setSearchResults] = useState<string[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  
  // Metadata state
  const [seedMeta, setSeedMeta] = useState<Record<string, CircleMeta>>({});
  const [localMeta, setLocalMeta] = useState<Record<string, CircleMeta>>({});
  
  const [finderForm, setFinderForm] = useState<CircleFinderForm>({
    goal: null,
    amountNeeded: "",
    timeframe: "",
    riskLevel: "medium",
    groupSize: null,
  });

  const { data: roscaAddresses, isLoading, error } = useAllROSCAs();
  const { isArchived, toggleArchive } = useArchive();
  const { address } = useAccount();
  const { searchMatches, loading: aiLoading, matches: aiResult } = useROSCADiscovery();

  useEffect(() => {
    setMounted(true);
    // Load metadata
    loadSeedCircleMeta().then(setSeedMeta);
    setLocalMeta(getLocalCircleMeta());
  }, []);

  // Helper to get merged metadata for an address
  const getMetaFor = (addr: string): CircleMeta | undefined => {
    return mergeCircleMeta(addr, seedMeta, localMeta);
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  // Build AI search query from form
  const handleSearch = async () => {
    setIsSearching(true);
    
    // Build goal description for AI
    const goalDescriptions: Record<SavingsGoal, string> = {
      school: "school fees and education expenses",
      rent: "rent and housing payments",
      business: "starting or growing a business",
      emergency: "emergency fund for unexpected expenses",
      general: "general savings goals",
    };

    const goalText = finderForm.goal ? goalDescriptions[finderForm.goal] : "general savings";
    const amountText = finderForm.amountNeeded ? `around $${finderForm.amountNeeded}` : "";
    const timeText = finderForm.timeframe ? `within ${finderForm.timeframe} weeks` : "";
    const sizeText = finderForm.groupSize ? `prefer ${finderForm.groupSize} groups` : "";

    const query = `Looking for a circle for ${goalText}. ${amountText} ${timeText}. ${sizeText}. Risk tolerance: ${finderForm.riskLevel}.`;

    try {
      await searchMatches(query);
      setShowFinder(false);
    } catch (e) {
      console.error("Search failed:", e);
    }
    
    setIsSearching(false);
  };

  const handleClearSearch = () => {
    setFinderForm({
      goal: null,
      amountNeeded: "",
      timeframe: "",
      riskLevel: "medium",
      groupSize: null,
    });
    setSearchResults(null);
  };

  // Filter addresses
  const filteredAddresses = useMemo(() => {
    let addresses = (roscaAddresses as string[] | undefined) || [];
    
    // Filter by archived state
    if (!showArchived) {
      addresses = addresses.filter((addr) => !isArchived(addr));
    }
    
    return addresses;
  }, [roscaAddresses, showArchived, isArchived]);

  // Get AI-matched addresses
  const aiMatchedAddresses = aiResult?.matches?.map(m => m.roscaAddress) || [];

  if (!mounted) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-6 animate-pulse">
        <div className="h-8 bg-slate-200 rounded w-48 mb-2" />
        <div className="h-4 bg-slate-100 rounded w-64 mb-8" />
        <div className="h-64 bg-slate-100 rounded-2xl mb-8" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 h-48" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Find Your Circle</h1>
          <p className="text-slate-500">Discover savings circles that match your goals</p>
        </div>
        <Link href="/create">
          <button className="h-10 px-5 rounded-lg bg-slate-900 text-white font-medium hover:bg-slate-800 transition-colors flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Create Circle
          </button>
        </Link>
      </div>

      {/* Circle Finder */}
      {showFinder && (
        <div className="mb-8">
          <CircleFinder
            form={finderForm}
            setForm={setFinderForm}
            onSearch={handleSearch}
            onClear={handleClearSearch}
            isSearching={isSearching || aiLoading}
          />
        </div>
      )}

      {/* AI Results Section */}
      {!showFinder && aiResult && (
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <span>✨</span>
                Recommended for You
              </h2>
              <p className="text-sm text-slate-500">
                {aiResult.matches?.length
                  ? `Found ${aiResult.matches.length} circle${aiResult.matches.length > 1 ? 's' : ''} matching your goals`
                  : aiResult.suggestion?.reasoning || "Based on your preferences"}
              </p>
            </div>
            <button
              onClick={() => setShowFinder(true)}
              className="text-sm text-blue-600 hover:text-blue-700 font-medium"
            >
              ← Refine search
            </button>
          </div>
          
          {aiResult.matches && aiResult.matches.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {aiResult.matches.map((match) => (
                <ROSCACard
                  key={match.roscaAddress}
                  address={match.roscaAddress}
                  matchScore={match.matchScore}
                  matchReason={match.reasoning}
                  onArchive={() => {
                    toggleArchive(match.roscaAddress);
                    toast.success(isArchived(match.roscaAddress) ? "Circle unarchived" : "Circle archived");
                  }}
                  isArchived={isArchived(match.roscaAddress)}
                  meta={getMetaFor(match.roscaAddress)}
                />
              ))}
            </div>
          ) : (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 text-center">
              <p className="text-amber-700 font-medium mb-2">No perfect matches found</p>
              <p className="text-sm text-amber-600 mb-4">Try adjusting your preferences or browse all circles below</p>
              <button
                onClick={() => setShowFinder(true)}
                className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700"
              >
                Adjust Preferences
              </button>
            </div>
          )}
        </div>
      )}

      {/* All Circles Section */}
      <div>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
          <h2 className="text-lg font-semibold text-slate-900">
            {showFinder ? "All Circles" : "More Circles"}
          </h2>
          
          <div className="flex items-center gap-3">
            {/* Filter tabs */}
            <div className="flex bg-slate-100 rounded-lg p-0.5">
              {[
                { key: "all", label: "All" },
                { key: "open", label: "Open" },
                { key: "active", label: "Active" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setFilter(tab.key as typeof filter)}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors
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
            <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-600">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Archived
            </label>
          </div>
        </div>

        {/* Loading state */}
        {isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 animate-pulse">
                <div className="flex justify-between items-start mb-3">
                  <div className="h-6 w-16 bg-slate-100 rounded-full" />
                  <div className="w-12 h-12 rounded-full bg-slate-100" />
                </div>
                <div className="h-8 w-28 bg-slate-100 rounded mb-2" />
                <div className="h-4 w-20 bg-slate-100 rounded mb-4" />
                <div className="h-10 bg-slate-100 rounded-lg" />
              </div>
            ))}
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <p className="font-medium text-slate-900 mb-1">Error loading circles</p>
            <p className="text-sm text-slate-500 mb-4">{error.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="h-9 px-4 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Circles Grid */}
        {!isLoading && !error && filteredAddresses.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAddresses
              .filter((addr) => !aiMatchedAddresses.includes(addr)) // Don't show AI matches again
              .map((address) => (
                <ROSCACard
                  key={address}
                  address={address}
                  onArchive={() => {
                    toggleArchive(address);
                    toast.success(isArchived(address) ? "Circle unarchived" : "Circle archived");
                  }}
                  isArchived={isArchived(address)}
                  meta={getMetaFor(address)}
                />
              ))}
          </div>
        )}

        {/* Empty state */}
        {!isLoading && !error && filteredAddresses.length === 0 && (
          <div className="bg-white rounded-xl border-2 border-dashed border-slate-200 p-12 text-center">
            <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-4">
              <svg className="w-7 h-7 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
            </div>
            <h3 className="font-semibold text-slate-900 mb-1">No circles yet</h3>
            <p className="text-sm text-slate-500 mb-6">Be the first to create a savings circle</p>
            <Link href="/create">
              <button className="h-10 px-5 rounded-lg bg-slate-900 text-white font-medium hover:bg-slate-800 transition-colors">
                Create Circle
              </button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
