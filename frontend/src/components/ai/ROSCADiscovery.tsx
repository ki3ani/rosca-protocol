"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useReadContract } from "wagmi";
import { useROSCADiscovery } from "@/hooks/useROSCADiscovery";
import { contracts } from "@/lib/contracts";
import { ROSCAContext, ROSCAMatch, SUPPORTED_CURRENCIES, FiatConversion } from "@/lib/ai/types";
import { formatMNEE } from "@/lib/utils";
import { formatUnits } from "viem";

// Enriched ROSCA card for discovery results
function MatchCard({
  match,
  selectedCurrency,
}: {
  match: ROSCAMatch;
  selectedCurrency: FiatConversion;
}) {
  // Fetch ROSCA info
  const { data: info } = useReadContract({
    address: match.roscaAddress as `0x${string}`,
    abi: contracts.ROSCA.abi,
    functionName: "getROSCAInfo",
  });

  if (!info) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-4 animate-pulse">
        <div className="h-6 w-20 bg-slate-100 rounded mb-3" />
        <div className="h-8 w-32 bg-slate-100 rounded mb-2" />
        <div className="h-4 w-full bg-slate-100 rounded" />
      </div>
    );
  }

  const infoArray = info as readonly [number, bigint, bigint, bigint, bigint, bigint, bigint];
  const [state, currentRound, totalRounds, memberCount, maxMembers, contributionAmount, potentialPot] = infoArray;
  
  const contributionMNEE = Number(formatUnits(contributionAmount, 6));
  const contributionFiat = contributionMNEE * selectedCurrency.rate;
  const potMNEE = Number(formatUnits(potentialPot, 6));
  const potFiat = potMNEE * selectedCurrency.rate;
  const spotsLeft = Number(maxMembers) - Number(memberCount);

  // Match score color
  const scoreColor =
    match.matchScore >= 80
      ? "text-green-600 bg-green-50"
      : match.matchScore >= 50
      ? "text-yellow-600 bg-yellow-50"
      : "text-red-600 bg-red-50";

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4 hover:border-slate-300 hover:shadow-md transition-all">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div>
          <span
            className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${scoreColor}`}
          >
            {match.matchScore}% match
          </span>
        </div>
        <span className="text-xs text-slate-500">
          {spotsLeft} spot{spotsLeft !== 1 ? "s" : ""} left
        </span>
      </div>

      {/* Contribution info */}
      <div className="mb-3">
        <p className="text-xl font-semibold text-slate-900">
          {selectedCurrency.symbol}{contributionFiat.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          <span className="text-sm font-normal text-slate-500 ml-1">/ round</span>
        </p>
        <p className="text-sm text-slate-500">
          ≈ {contributionMNEE.toFixed(2)} MNEE
        </p>
      </div>

      {/* Stats */}
      <div className="flex items-center gap-4 py-2 border-t border-slate-100 text-sm text-slate-600">
        <span>
          <span className="font-medium">{Number(memberCount)}/{Number(maxMembers)}</span> members
        </span>
        <span className="text-slate-300">•</span>
        <span>
          Pot: <span className="font-medium">{selectedCurrency.symbol}{potFiat.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
        </span>
      </div>

      {/* AI Reasoning */}
      <div className="mt-3 p-2 bg-purple-50 rounded-lg">
        <p className="text-xs text-purple-700">{match.reasoning}</p>
      </div>

      {/* Pros/Cons */}
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div>
          {match.pros.slice(0, 2).map((pro, i) => (
            <p key={i} className="text-green-600">✓ {pro}</p>
          ))}
        </div>
        <div>
          {match.cons.slice(0, 2).map((con, i) => (
            <p key={i} className="text-red-500">✗ {con}</p>
          ))}
        </div>
      </div>

      {/* Action */}
      <Link href={`/rosca/${match.roscaAddress}`}>
        <button className="mt-4 w-full py-2 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg transition-colors">
          View Circle
        </button>
      </Link>
    </div>
  );
}

// Currency selector component
function CurrencySelector({
  selected,
  onSelect,
}: {
  selected: FiatConversion;
  onSelect: (currency: FiatConversion) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm hover:border-slate-300"
      >
        <span>{selected.symbol}</span>
        <span className="text-slate-600">{selected.currency}</span>
        <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
          <div className="absolute top-full left-0 mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-lg z-20 max-h-60 overflow-y-auto">
            {SUPPORTED_CURRENCIES.map((currency) => (
              <button
                key={currency.currency}
                onClick={() => {
                  onSelect(currency);
                  setIsOpen(false);
                }}
                className={`w-full px-3 py-2 text-left text-sm hover:bg-slate-50 flex items-center justify-between ${
                  selected.currency === currency.currency ? "bg-purple-50" : ""
                }`}
              >
                <span>
                  {currency.symbol} {currency.currency}
                </span>
                <span className="text-xs text-slate-400">
                  {currency.rate === 1 ? "Base" : `1 USD = ${currency.rate}`}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// Suggestion card for creating new ROSCA
function SuggestionCard({
  suggestion,
  selectedCurrency,
}: {
  suggestion: {
    contributionAmount: number;
    maxMembers: number;
    roundDurationDays: number;
    reasoning: string;
  };
  selectedCurrency: FiatConversion;
}) {
  const fiatAmount = suggestion.contributionAmount * selectedCurrency.rate;

  return (
    <div className="bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-200 rounded-lg p-4">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xl">💡</span>
        <h4 className="font-semibold text-slate-900">Create Your Own Circle</h4>
      </div>

      <p className="text-sm text-slate-600 mb-3">{suggestion.reasoning}</p>

      <div className="grid grid-cols-3 gap-3 text-center mb-4">
        <div className="bg-white/60 rounded-lg p-2">
          <p className="text-lg font-semibold text-slate-900">
            {selectedCurrency.symbol}{fiatAmount.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </p>
          <p className="text-xs text-slate-500">per round</p>
        </div>
        <div className="bg-white/60 rounded-lg p-2">
          <p className="text-lg font-semibold text-slate-900">{suggestion.maxMembers}</p>
          <p className="text-xs text-slate-500">members</p>
        </div>
        <div className="bg-white/60 rounded-lg p-2">
          <p className="text-lg font-semibold text-slate-900">{suggestion.roundDurationDays}</p>
          <p className="text-xs text-slate-500">day rounds</p>
        </div>
      </div>

      <Link href={`/create?contribution=${suggestion.contributionAmount}&members=${suggestion.maxMembers}&duration=${suggestion.roundDurationDays}`}>
        <button className="w-full py-2 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition-colors">
          Create This Circle
        </button>
      </Link>
    </div>
  );
}

export function ROSCADiscovery() {
  const [userGoal, setUserGoal] = useState("");
  const [selectedCurrency, setSelectedCurrency] = useState<FiatConversion>(
    SUPPORTED_CURRENCIES.find((c) => c.currency === "USD") || SUPPORTED_CURRENCIES[0]
  );
  
  const {
    searchMatches,
    matches,
    loading,
    error,
    contextUsed,
    reset,
    joinableCount,
  } = useROSCADiscovery();

  const handleSearch = async () => {
    if (!userGoal.trim()) return;
    await searchMatches(userGoal);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSearch();
    }
  };

  return (
    <div className="space-y-6">
      {/* Search section */}
      <div className="bg-gradient-to-br from-purple-50 to-indigo-50 border border-purple-200 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-xl">🔍</span>
          <h3 className="font-semibold text-slate-900">AI Circle Discovery</h3>
          <span className="text-xs text-slate-500 ml-auto">
            {joinableCount} circles available
          </span>
        </div>

        {/* Currency selector */}
        <div className="flex items-center gap-3 mb-3">
          <span className="text-sm text-slate-600">Show prices in:</span>
          <CurrencySelector selected={selectedCurrency} onSelect={setSelectedCurrency} />
        </div>

        {/* Goal input */}
        <textarea
          placeholder="Describe your savings goal (e.g., 'I want to save $200/month with 5-6 people for about 3 months' or 'Looking for a small group for school fees')"
          value={userGoal}
          onChange={(e) => setUserGoal(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={3}
          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
        />

        <button
          onClick={handleSearch}
          disabled={loading || !userGoal.trim()}
          className="mt-3 w-full py-2.5 px-4 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-300 text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Finding matches...
            </>
          ) : (
            <>
              <span>✨</span>
              Find Matching Circles
            </>
          )}
        </button>

        {/* Conversion note */}
        <p className="mt-2 text-xs text-slate-400 text-center">
          Display only: 1 MNEE ≈ $1 USD ≈ {selectedCurrency.symbol}{selectedCurrency.rate} {selectedCurrency.currency}
        </p>
      </div>

      {/* Error state */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-700">{error}</p>
          <button
            onClick={handleSearch}
            className="mt-2 text-xs text-red-600 hover:text-red-800 underline"
          >
            Try again
          </button>
        </div>
      )}

      {/* Results */}
      {matches && (
        <div className="space-y-4">
          {/* Reset button */}
          <div className="flex items-center justify-between">
            <h4 className="font-medium text-slate-900">
              {matches.matches.length > 0
                ? `Found ${matches.matches.length} matching circle${matches.matches.length !== 1 ? "s" : ""}`
                : "No exact matches found"}
            </h4>
            <button
              onClick={reset}
              className="text-xs text-slate-500 hover:text-slate-700"
            >
              New search
            </button>
          </div>

          {/* Match cards */}
          {matches.matches.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {matches.matches.map((match) => (
                <MatchCard
                  key={match.roscaAddress}
                  match={match}
                  selectedCurrency={selectedCurrency}
                />
              ))}
            </div>
          )}

          {/* Suggestion card */}
          {matches.suggestion && (
            <SuggestionCard
              suggestion={matches.suggestion}
              selectedCurrency={selectedCurrency}
            />
          )}

          {/* Context drawer */}
          {contextUsed && (
            <details className="text-xs">
              <summary className="cursor-pointer text-slate-500 hover:text-slate-700">
                View context used
              </summary>
              <pre className="mt-2 p-3 bg-slate-50 rounded-lg overflow-x-auto">
                {JSON.stringify(contextUsed, null, 2)}
              </pre>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
