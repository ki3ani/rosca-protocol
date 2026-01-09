"use client";

import { useState } from "react";
import { useRiskScoring } from "@/hooks/useRiskScoring";
import { RiskFactor } from "@/lib/ai/types";

// Risk level indicator component
function RiskIndicator({ level }: { level: "low" | "medium" | "high" | null }) {
  if (!level) return null;

  const config = {
    low: { color: "bg-green-500", text: "text-green-700", bg: "bg-green-50", label: "Low Risk" },
    medium: { color: "bg-yellow-500", text: "text-yellow-700", bg: "bg-yellow-50", label: "Medium Risk" },
    high: { color: "bg-red-500", text: "text-red-700", bg: "bg-red-50", label: "High Risk" },
  };

  const c = config[level];

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${c.bg} ${c.text}`}>
      <span className={`w-2 h-2 rounded-full ${c.color}`} />
      {c.label}
    </span>
  );
}

// Score gauge component
function ScoreGauge({ score }: { score: number }) {
  const rotation = (score / 100) * 180 - 90; // -90 to 90 degrees
  
  return (
    <div className="relative w-32 h-16 mx-auto">
      {/* Background arc */}
      <svg className="w-full h-full" viewBox="0 0 100 50">
        <defs>
          <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="50%" stopColor="#eab308" />
            <stop offset="100%" stopColor="#22c55e" />
          </linearGradient>
        </defs>
        <path
          d="M 10 50 A 40 40 0 0 1 90 50"
          fill="none"
          stroke="url(#gaugeGradient)"
          strokeWidth="8"
          strokeLinecap="round"
        />
      </svg>
      {/* Needle */}
      <div
        className="absolute bottom-0 left-1/2 w-1 h-12 bg-slate-700 rounded-full origin-bottom transition-transform duration-500"
        style={{ transform: `translateX(-50%) rotate(${rotation}deg)` }}
      />
      {/* Score label */}
      <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2">
        <span className="text-2xl font-bold text-slate-900">{score}</span>
        <span className="text-sm text-slate-500">/100</span>
      </div>
    </div>
  );
}

// Factor item component
function FactorItem({ factor }: { factor: RiskFactor }) {
  const impactConfig = {
    positive: { icon: "✓", color: "text-green-600", bg: "bg-green-50" },
    negative: { icon: "✗", color: "text-red-600", bg: "bg-red-50" },
    neutral: { icon: "○", color: "text-slate-500", bg: "bg-slate-50" },
  };

  const c = impactConfig[factor.impact];

  return (
    <div className={`flex items-center gap-2 px-3 py-2 rounded-lg ${c.bg}`}>
      <span className={`text-sm ${c.color}`}>{c.icon}</span>
      <span className="text-sm text-slate-700 flex-1">{factor.factor}</span>
      <span className="text-xs text-slate-400 capitalize">{factor.weight}</span>
    </div>
  );
}

// Collateral tier badge
function CollateralBadge({ name, rate }: { name: string; rate: number }) {
  const tierConfig: Record<string, { color: string; icon: string }> = {
    Newcomer: { color: "bg-slate-100 text-slate-700 border-slate-200", icon: "🌱" },
    Member: { color: "bg-blue-100 text-blue-700 border-blue-200", icon: "👤" },
    Trusted: { color: "bg-purple-100 text-purple-700 border-purple-200", icon: "⭐" },
    Veteran: { color: "bg-amber-100 text-amber-700 border-amber-200", icon: "🏆" },
  };

  const c = tierConfig[name] || tierConfig.Newcomer;

  return (
    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border ${c.color}`}>
      <span>{c.icon}</span>
      <div>
        <span className="font-medium">{name}</span>
        <span className="text-xs ml-1 opacity-75">({rate}% collateral)</span>
      </div>
    </div>
  );
}

interface RiskScoreCardProps {
  compact?: boolean; // For use in smaller spaces
  autoFetch?: boolean;
}

export function RiskScoreCard({ compact = false, autoFetch = true }: RiskScoreCardProps) {
  const [showDetails, setShowDetails] = useState(false);
  const {
    fetchRiskScore,
    riskScore,
    loading,
    error,
    contextUsed,
    reset,
    userReputation,
  } = useRiskScoring({ autoFetch });

  // Loading state
  if (loading) {
    return (
      <div className={`bg-white border border-slate-200 rounded-xl ${compact ? "p-4" : "p-5"} animate-pulse`}>
        <div className="flex items-center gap-2 mb-4">
          <div className="w-6 h-6 bg-slate-100 rounded" />
          <div className="h-5 w-32 bg-slate-100 rounded" />
        </div>
        <div className="h-16 w-32 bg-slate-100 rounded mx-auto mb-4" />
        <div className="h-4 w-full bg-slate-100 rounded" />
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className={`bg-red-50 border border-red-200 rounded-xl ${compact ? "p-4" : "p-5"}`}>
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xl">⚠️</span>
          <h3 className="font-semibold text-red-700">Risk Analysis Error</h3>
        </div>
        <p className="text-sm text-red-600 mb-3">{error}</p>
        <button
          onClick={fetchRiskScore}
          className="text-sm text-red-700 hover:text-red-800 underline"
        >
          Try again
        </button>
      </div>
    );
  }

  // No data yet
  if (!riskScore) {
    return (
      <div className={`bg-slate-50 border border-slate-200 rounded-xl ${compact ? "p-4" : "p-5"}`}>
        <div className="flex items-center gap-2 mb-3">
          <span className="text-xl">📊</span>
          <h3 className="font-semibold text-slate-900">Risk Assessment</h3>
        </div>
        <p className="text-sm text-slate-600 mb-3">
          Get an AI-powered analysis of your reputation and collateral requirements.
        </p>
        <button
          onClick={fetchRiskScore}
          className="w-full py-2 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg transition-colors"
        >
          Analyze My Profile
        </button>
      </div>
    );
  }

  // Compact view
  if (compact) {
    return (
      <div className="bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200 rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="text-lg">📊</span>
            <span className="font-medium text-slate-900">Risk Score</span>
          </div>
          <RiskIndicator level={riskScore.riskLevel} />
        </div>
        
        <div className="flex items-center justify-between">
          <div>
            <span className="text-3xl font-bold text-slate-900">{riskScore.score}</span>
            <span className="text-sm text-slate-500">/100</span>
          </div>
          <CollateralBadge
            name={riskScore.collateralTier.name}
            rate={riskScore.collateralTier.rate}
          />
        </div>

        <button
          onClick={() => setShowDetails(!showDetails)}
          className="mt-3 text-xs text-slate-500 hover:text-slate-700"
        >
          {showDetails ? "Hide details" : "Show details"}
        </button>

        {showDetails && (
          <div className="mt-3 pt-3 border-t border-slate-200 space-y-2">
            <p className="text-xs text-slate-600">{riskScore.reasoning}</p>
            {riskScore.improvementTips.length > 0 && (
              <div className="text-xs">
                <p className="font-medium text-slate-700 mb-1">Tips to improve:</p>
                <ul className="list-disc list-inside text-slate-600 space-y-0.5">
                  {riskScore.improvementTips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // Full view
  return (
    <div className="bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200 rounded-xl p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="text-xl">📊</span>
          <h3 className="font-semibold text-slate-900">AI Risk Assessment</h3>
        </div>
        <button
          onClick={reset}
          className="text-xs text-slate-500 hover:text-slate-700"
        >
          Refresh
        </button>
      </div>

      {/* Score gauge */}
      <div className="mb-6">
        <ScoreGauge score={riskScore.score} />
      </div>

      {/* Risk level and tier */}
      <div className="flex items-center justify-center gap-3 mb-4">
        <RiskIndicator level={riskScore.riskLevel} />
        <CollateralBadge
          name={riskScore.collateralTier.name}
          rate={riskScore.collateralTier.rate}
        />
      </div>

      {/* Reasoning */}
      <div className="bg-white/60 rounded-lg p-3 mb-4">
        <p className="text-sm text-slate-600">{riskScore.reasoning}</p>
      </div>

      {/* Factors */}
      {riskScore.factors.length > 0 && (
        <div className="mb-4">
          <h4 className="text-sm font-medium text-slate-700 mb-2">Contributing Factors</h4>
          <div className="space-y-2">
            {riskScore.factors.map((factor, i) => (
              <FactorItem key={i} factor={factor} />
            ))}
          </div>
        </div>
      )}

      {/* Improvement tips */}
      {riskScore.improvementTips.length > 0 && (
        <div className="bg-blue-50 border border-blue-100 rounded-lg p-3">
          <h4 className="text-sm font-medium text-blue-700 mb-2 flex items-center gap-1">
            <span>💡</span> How to Improve
          </h4>
          <ul className="space-y-1">
            {riskScore.improvementTips.map((tip, i) => (
              <li key={i} className="text-sm text-blue-600 flex items-start gap-2">
                <span className="text-blue-400">•</span>
                {tip}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Context drawer */}
      {contextUsed && (
        <details className="mt-4 text-xs">
          <summary className="cursor-pointer text-slate-500 hover:text-slate-700">
            View data used
          </summary>
          <pre className="mt-2 p-3 bg-white rounded-lg overflow-x-auto text-slate-600">
            {JSON.stringify(contextUsed, null, 2)}
          </pre>
        </details>
      )}

      {/* Disclaimer */}
      <p className="mt-4 text-xs text-slate-400 text-center">
        Assessment based on on-chain history. Collateral requirements enforced by smart contract.
      </p>
    </div>
  );
}
