"use client";

import { useCallback, useMemo, useEffect } from "react";
import { useAccount } from "wagmi";
import { useAI } from "./useAI";
import { useUserReputation, useUserStats } from "./useContracts";
import {
  RiskScoreInput,
  RiskScore,
  OnChainContext,
  UserStats,
} from "@/lib/ai/types";

interface UseRiskScoringOptions {
  autoFetch?: boolean; // Auto-fetch on wallet connect
}

export function useRiskScoring(options: UseRiskScoringOptions = {}) {
  const { autoFetch = true } = options;
  const { address, isConnected } = useAccount();
  const { execute, loading, error, result, contextUsed, reset } = useAI<
    RiskScoreInput,
    RiskScore
  >("risk-score");

  // Fetch user data
  const { data: reputation, isLoading: repLoading } = useUserReputation(address);
  const { data: stats, isLoading: statsLoading } = useUserStats(address);

  // Parse user stats
  const userStats: UserStats | null = useMemo(() => {
    if (!stats) return null;
    const s = stats as { 
      reputation: bigint; 
      completedROSCAs: bigint; 
      createdROSCAs: bigint; 
      defaultedROSCAs: bigint; 
      latePayments: bigint; 
      totalSaved: bigint; 
    };
    return {
      completedROSCAs: Number(s.completedROSCAs),
      defaults: Number(s.defaultedROSCAs),
      latePayments: Number(s.latePayments),
      totalContributed: s.totalSaved,
      totalReceived: BigInt(0),
      reputationPoints: Number(s.reputation),
    };
  }, [stats]);

  // Build user context
  const userContext: OnChainContext | null = useMemo(() => {
    if (!address) return null;
    
    return {
      userAddress: address,
      userReputation: reputation ? Number(reputation) : 0,
      userStats: userStats || {
        completedROSCAs: 0,
        defaults: 0,
        latePayments: 0,
        totalContributed: BigInt(0),
        totalReceived: BigInt(0),
        reputationPoints: 0,
      },
    };
  }, [address, reputation, userStats]);

  // Fetch risk score
  const fetchRiskScore = useCallback(async () => {
    if (!userContext) {
      return { success: false, error: "Please connect your wallet" };
    }

    const input: RiskScoreInput = {
      userContext,
    };

    return execute(input);
  }, [userContext, execute]);

  // Auto-fetch on wallet connect (if enabled)
  useEffect(() => {
    if (autoFetch && isConnected && userContext && !result && !loading && !repLoading && !statsLoading) {
      fetchRiskScore();
    }
  }, [autoFetch, isConnected, userContext, result, loading, repLoading, statsLoading, fetchRiskScore]);

  // Computed values for easy access
  const riskLevel = result?.riskLevel || null;
  const score = result?.score || null;
  const collateralRate = result?.collateralTier.rate || null;
  const tierName = result?.collateralTier.name || null;

  return {
    fetchRiskScore,
    riskScore: result,
    loading: loading || repLoading || statsLoading,
    error,
    contextUsed,
    reset,
    // Convenience accessors
    riskLevel,
    score,
    collateralRate,
    tierName,
    // Raw data
    userReputation: reputation ? Number(reputation) : 0,
    userStats,
  };
}
