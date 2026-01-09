"use client";

import { useCallback, useMemo, useState } from "react";
import { useAccount, useReadContract } from "wagmi";
import { useAI } from "./useAI";
import { useJoinableROSCAs, useUserReputation, useUserStats } from "./useContracts";
import { contracts } from "@/lib/contracts";
import {
  DiscoveryInput,
  DiscoveryResult,
  ROSCAContext,
  OnChainContext,
  UserStats,
} from "@/lib/ai/types";

// Helper to fetch ROSCA info for discovery
function useROSCAContexts(addresses: string[]) {
  const [contexts, setContexts] = useState<ROSCAContext[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchContexts = useCallback(async () => {
    if (addresses.length === 0) {
      setContexts([]);
      return;
    }

    setIsLoading(true);
    
    // For simplicity, we'll build basic contexts from addresses
    // In production, you'd batch these reads
    const basicContexts: ROSCAContext[] = addresses.map((addr) => ({
      address: addr,
      potSize: BigInt(0),
      contributionAmount: BigInt(0),
      currentRound: 0,
      totalRounds: 0,
      memberCount: 0,
      maxMembers: 0,
      state: "Pending" as const,
      roundState: "Contributing" as const,
      hasUserReceivedPayout: false,
      hasUserContributed: false,
      userCurrentBid: BigInt(0),
      roundDuration: 0,
      gracePeriod: 0,
      biddingDeadline: 0,
    }));
    
    setContexts(basicContexts);
    setIsLoading(false);
  }, [addresses]);

  return { contexts, isLoading, fetchContexts };
}

export function useROSCADiscovery() {
  const { address } = useAccount();
  const { execute, loading: aiLoading, error, result, contextUsed, reset } = useAI<
    DiscoveryInput,
    DiscoveryResult
  >("discovery");

  // Fetch joinable ROSCAs
  const { data: joinableAddresses, isLoading: roscasLoading } = useJoinableROSCAs();

  // Fetch user data
  const { data: reputation } = useUserReputation(address);
  const { data: stats } = useUserStats(address);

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

  // Available ROSCAs
  const availableROSCAs = useMemo((): ROSCAContext[] => {
    if (!joinableAddresses) return [];
    
    const addresses = joinableAddresses as string[];
    return addresses.map((addr) => ({
      address: addr,
      potSize: BigInt(0), // Will be enriched by component
      contributionAmount: BigInt(0),
      currentRound: 0,
      totalRounds: 0,
      memberCount: 0,
      maxMembers: 0,
      state: "Pending" as const,
      roundState: "Contributing" as const,
      hasUserReceivedPayout: false,
      hasUserContributed: false,
      userCurrentBid: BigInt(0),
      roundDuration: 0,
      gracePeriod: 0,
      biddingDeadline: 0,
    }));
  }, [joinableAddresses]);

  // Search for matches
  const searchMatches = useCallback(
    async (userGoal: string, enrichedROSCAs?: ROSCAContext[]) => {
      if (!userContext) {
        return { success: false, error: "Please connect your wallet" };
      }

      if (!userGoal.trim()) {
        return { success: false, error: "Please describe your savings goal" };
      }

      const input: DiscoveryInput = {
        availableROSCAs: enrichedROSCAs || availableROSCAs,
        userContext,
        userGoal,
      };

      return execute(input);
    },
    [userContext, availableROSCAs, execute]
  );

  return {
    searchMatches,
    matches: result,
    loading: aiLoading || roscasLoading,
    error,
    contextUsed,
    reset,
    availableROSCAs,
    joinableCount: availableROSCAs.length,
  };
}
