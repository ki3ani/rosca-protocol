"use client";

import { useCallback, useMemo } from "react";
import { useAccount } from "wagmi";
import { useAI } from "./useAI";
import { useUserReputation, useUserStats } from "./useContracts";
import {
  BidAssistantInput,
  BidRecommendation,
  ROSCAContext,
  OnChainContext,
  UserStats,
} from "@/lib/ai/types";

interface UseBidAssistantProps {
  roscaContext: ROSCAContext | null;
}

export function useBidAssistant({ roscaContext }: UseBidAssistantProps) {
  const { address } = useAccount();
  const { execute, loading, error, result, contextUsed, reset } = useAI<
    BidAssistantInput,
    BidRecommendation
  >("bid-assistant");

  // Fetch user data
  const { data: reputation } = useUserReputation(address);
  const { data: stats } = useUserStats(address);

  // Parse user stats
  const userStats: UserStats | null = useMemo(() => {
    if (!stats) return null;
    
    // UserStats from contract returns an object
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
      totalReceived: BigInt(0), // Not directly available
      reputationPoints: Number(s.reputation),
    };
  }, [stats]);

  // Build user context
  const userContext: OnChainContext | null = useMemo(() => {
    if (!address || !userStats) return null;
    
    return {
      userAddress: address,
      userReputation: reputation ? Number(reputation) : 0,
      userStats,
    };
  }, [address, reputation, userStats]);

  // Check if user can use the assistant
  const canUseAssistant = useMemo(() => {
    if (!roscaContext) return { can: false, reason: "No ROSCA context available" };
    if (!address) return { can: false, reason: "Please connect your wallet" };
    if (!userContext) return { can: false, reason: "Loading user data..." };
    return { can: true, reason: null };
  }, [roscaContext, address, userContext]);

  // Get recommendation
  const getRecommendation = useCallback(
    async (userMessage?: string) => {
      if (!canUseAssistant.can || !roscaContext || !userContext) {
        return { success: false, error: canUseAssistant.reason || "Cannot use assistant" };
      }

      const input: BidAssistantInput = {
        roscaContext,
        userContext,
        userMessage,
      };

      return execute(input);
    },
    [canUseAssistant, roscaContext, userContext, execute]
  );

  return {
    getRecommendation,
    recommendation: result,
    loading,
    error,
    contextUsed,
    reset,
    canUseAssistant,
  };
}
