"use client";

import { useState } from "react";
import { useBidAssistant } from "@/hooks/useBidAssistant";
import { ROSCAContext, BidOption } from "@/lib/ai/types";
import { formatMNEE } from "@/lib/utils";

interface BidAssistantProps {
  roscaContext: ROSCAContext | null;
  onBidSelect?: (bidPercent: number, bidAmount: string) => void;
}

// Strategy card component
function StrategyCard({
  option,
  isRecommended,
  onSelect,
}: {
  option: BidOption;
  isRecommended: boolean;
  onSelect: () => void;
}) {
  const strategyStyles = {
    aggressive: {
      bg: "bg-red-50 hover:bg-red-100 border-red-200",
      badge: "bg-red-500",
      text: "text-red-700",
      icon: "🔥",
    },
    balanced: {
      bg: "bg-blue-50 hover:bg-blue-100 border-blue-200",
      badge: "bg-blue-500",
      text: "text-blue-700",
      icon: "⚖️",
    },
    patient: {
      bg: "bg-green-50 hover:bg-green-100 border-green-200",
      badge: "bg-green-500",
      text: "text-green-700",
      icon: "🌱",
    },
  };

  const style = strategyStyles[option.name];

  return (
    <button
      onClick={onSelect}
      className={`relative p-4 rounded-lg border-2 transition-all text-left ${style.bg} ${
        isRecommended ? "ring-2 ring-purple-500 ring-offset-2" : ""
      }`}
    >
      {isRecommended && (
        <span className="absolute -top-2 -right-2 bg-purple-500 text-white text-xs px-2 py-0.5 rounded-full">
          Recommended
        </span>
      )}
      
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xl">{style.icon}</span>
        <span className={`font-semibold capitalize ${style.text}`}>{option.name}</span>
      </div>
      
      <div className="space-y-1 text-sm">
        <p className="font-medium text-slate-900">
          Bid: <span className={style.text}>{option.bidPercent}%</span> ({option.bidAmount} MNEE)
        </p>
        <p className="text-slate-600">
          Win chance: <span className="font-medium">{option.winProbability}</span>
        </p>
        <p className="text-slate-600">
          Expected payout: <span className="font-medium">{option.expectedPayout} MNEE</span>
        </p>
      </div>
      
      <p className="mt-2 text-xs text-slate-500">{option.reasoning}</p>
    </button>
  );
}

// Context drawer component
function ContextDrawer({ context }: { context: Record<string, unknown> | null }) {
  const [isOpen, setIsOpen] = useState(false);

  if (!context) return null;

  return (
    <div className="mt-4">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700"
      >
        <svg
          className={`w-4 h-4 transition-transform ${isOpen ? "rotate-90" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
        View context used
      </button>
      
      {isOpen && (
        <div className="mt-2 p-3 bg-slate-50 rounded-lg text-xs font-mono overflow-x-auto">
          <pre>{JSON.stringify(context, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}

export function BidAssistant({ roscaContext, onBidSelect }: BidAssistantProps) {
  const [userMessage, setUserMessage] = useState("");
  const {
    getRecommendation,
    recommendation,
    loading,
    error,
    contextUsed,
    reset,
    canUseAssistant,
  } = useBidAssistant({ roscaContext });

  const handleGetAdvice = async () => {
    await getRecommendation(userMessage || undefined);
  };

  const handleSelectStrategy = (option: BidOption) => {
    onBidSelect?.(option.bidPercent, option.bidAmount);
  };

  // Show disabled state
  if (!canUseAssistant.can) {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xl">🤖</span>
          <h3 className="font-semibold text-slate-900">AI Bid Assistant</h3>
        </div>
        <p className="text-sm text-slate-500">{canUseAssistant.reason}</p>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-purple-50 to-indigo-50 border border-purple-200 rounded-xl p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="text-xl">🤖</span>
          <h3 className="font-semibold text-slate-900">AI Bid Assistant</h3>
        </div>
        {recommendation && (
          <button
            onClick={reset}
            className="text-xs text-slate-500 hover:text-slate-700"
          >
            Reset
          </button>
        )}
      </div>

      {/* Input section */}
      {!recommendation && (
        <>
          <textarea
            placeholder="Optional: Describe your situation (e.g., 'I need money urgently for rent' or 'I can wait for maximum returns')"
            value={userMessage}
            onChange={(e) => setUserMessage(e.target.value)}
            rows={2}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          />

          <button
            onClick={handleGetAdvice}
            disabled={loading}
            className="mt-3 w-full py-2.5 px-4 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-300 text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Analyzing...
              </>
            ) : (
              <>
                <span>✨</span>
                Get AI Recommendation
              </>
            )}
          </button>
        </>
      )}

      {/* Error state */}
      {error && (
        <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-700">{error}</p>
          <button
            onClick={handleGetAdvice}
            className="mt-2 text-xs text-red-600 hover:text-red-800 underline"
          >
            Try again
          </button>
        </div>
      )}

      {/* Results */}
      {recommendation && (
        <div className="space-y-4">
          {/* Eligibility warning */}
          {!recommendation.canBid && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
              <p className="text-sm text-amber-700 font-medium">⚠️ Cannot bid right now</p>
              <p className="text-xs text-amber-600 mt-1">{recommendation.ineligibleReason}</p>
            </div>
          )}

          {/* Strategy options */}
          {recommendation.canBid && recommendation.options && (
            <div className="grid gap-3">
              {recommendation.options.map((option) => (
                <StrategyCard
                  key={option.name}
                  option={option}
                  isRecommended={option.name === recommendation.recommended}
                  onSelect={() => handleSelectStrategy(option)}
                />
              ))}
            </div>
          )}

          {/* Overall reasoning */}
          <div className="p-3 bg-white/60 rounded-lg">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-medium text-slate-700">AI Analysis</span>
              <span
                className={`text-xs px-1.5 py-0.5 rounded ${
                  recommendation.confidence === "high"
                    ? "bg-green-100 text-green-700"
                    : recommendation.confidence === "medium"
                    ? "bg-yellow-100 text-yellow-700"
                    : "bg-red-100 text-red-700"
                }`}
              >
                {recommendation.confidence} confidence
              </span>
            </div>
            <p className="text-sm text-slate-600">{recommendation.reasoning}</p>
          </div>

          {/* Context drawer */}
          <ContextDrawer context={contextUsed} />

          {/* Disclaimer */}
          <p className="text-xs text-slate-400 text-center">
            AI recommendations are advisory only. Always verify on-chain data before bidding.
          </p>
        </div>
      )}
    </div>
  );
}
