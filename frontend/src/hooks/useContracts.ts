"use client";

import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { contracts, addresses } from "@/lib/contracts";
import { parseUnits } from "viem";

// ============ ROSCA Factory Hooks ============

export function useAllROSCAs() {
  return useReadContract({
    address: addresses.ROSCAFactory as `0x${string}`,
    abi: contracts.ROSCAFactory.abi,
    functionName: "getAllROSCAs",
  });
}

export function useJoinableROSCAs() {
  return useReadContract({
    address: addresses.ROSCAFactory as `0x${string}`,
    abi: contracts.ROSCAFactory.abi,
    functionName: "getJoinableROSCAs",
  });
}

export function useCreateROSCA() {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const createROSCA = (contributionAmount: number, maxMembers: number, roundDurationDays: number) => {
    const contributionInWei = parseUnits(contributionAmount.toString(), 6); // MNEE has 6 decimals
    const roundDurationSeconds = BigInt(roundDurationDays * 24 * 60 * 60);
    const gracePeriodSeconds = BigInt(2 * 24 * 60 * 60); // 2 days grace period

    writeContract({
      address: addresses.ROSCAFactory as `0x${string}`,
      abi: contracts.ROSCAFactory.abi,
      functionName: "createROSCA",
      args: [contributionInWei, BigInt(maxMembers), roundDurationSeconds, gracePeriodSeconds],
    });
  };

  return { createROSCA, hash, isPending, isConfirming, isSuccess, error };
}

// ============ ROSCA Instance Hooks ============

export function useROSCAInfo(roscaAddress: string) {
  return useReadContract({
    address: roscaAddress as `0x${string}`,
    abi: contracts.ROSCA.abi,
    functionName: "getROSCAInfo",
  });
}

export function useROSCAMembers(roscaAddress: string) {
  return useReadContract({
    address: roscaAddress as `0x${string}`,
    abi: contracts.ROSCA.abi,
    functionName: "getAllMembers",
  });
}

export function useCurrentRound(roscaAddress: string) {
  return useReadContract({
    address: roscaAddress as `0x${string}`,
    abi: contracts.ROSCA.abi,
    functionName: "getCurrentRound",
  });
}

export function useRoundBids(roscaAddress: string, roundNum: number) {
  return useReadContract({
    address: roscaAddress as `0x${string}`,
    abi: contracts.ROSCA.abi,
    functionName: "getRoundBids",
    args: [BigInt(roundNum)],
  });
}

export function useIsMember(roscaAddress: string, userAddress: string | undefined) {
  return useReadContract({
    address: roscaAddress as `0x${string}`,
    abi: contracts.ROSCA.abi,
    functionName: "isMember",
    args: [userAddress as `0x${string}`],
    query: { enabled: !!userAddress },
  });
}

export function useHasContributed(roscaAddress: string, userAddress: string | undefined) {
  return useReadContract({
    address: roscaAddress as `0x${string}`,
    abi: contracts.ROSCA.abi,
    functionName: "hasUserContributed",
    args: [userAddress as `0x${string}`],
    query: { enabled: !!userAddress },
  });
}

export function useUserBid(roscaAddress: string, userAddress: string | undefined) {
  return useReadContract({
    address: roscaAddress as `0x${string}`,
    abi: contracts.ROSCA.abi,
    functionName: "getUserBid",
    args: [userAddress as `0x${string}`],
    query: { enabled: !!userAddress },
  });
}

export function useJoinROSCA(roscaAddress: string) {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const join = () => {
    writeContract({
      address: roscaAddress as `0x${string}`,
      abi: contracts.ROSCA.abi,
      functionName: "join",
    });
  };

  return { join, hash, isPending, isConfirming, isSuccess, error };
}

export function useContribute(roscaAddress: string) {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const contribute = () => {
    writeContract({
      address: roscaAddress as `0x${string}`,
      abi: contracts.ROSCA.abi,
      functionName: "contribute",
    });
  };

  return { contribute, hash, isPending, isConfirming, isSuccess, error };
}

export function usePlaceBid(roscaAddress: string) {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const placeBid = (bidAmount: number) => {
    const bidInWei = parseUnits(bidAmount.toString(), 6);
    writeContract({
      address: roscaAddress as `0x${string}`,
      abi: contracts.ROSCA.abi,
      functionName: "placeBid",
      args: [bidInWei],
    });
  };

  return { placeBid, hash, isPending, isConfirming, isSuccess, error };
}

// ============ Reputation Hooks ============

export function useUserReputation(userAddress: string | undefined) {
  return useReadContract({
    address: addresses.ReputationRegistry as `0x${string}`,
    abi: contracts.ReputationRegistry.abi,
    functionName: "getReputation",
    args: [userAddress as `0x${string}`],
    query: { enabled: !!userAddress },
  });
}

export function useUserStats(userAddress: string | undefined) {
  return useReadContract({
    address: addresses.ReputationRegistry as `0x${string}`,
    abi: contracts.ReputationRegistry.abi,
    functionName: "getUserStats",
    args: [userAddress as `0x${string}`],
    query: { enabled: !!userAddress },
  });
}

export function useRequiredCollateral(userAddress: string | undefined, totalObligation: bigint) {
  return useReadContract({
    address: addresses.ReputationRegistry as `0x${string}`,
    abi: contracts.ReputationRegistry.abi,
    functionName: "calculateCollateral",
    args: [userAddress as `0x${string}`, totalObligation],
    query: { enabled: !!userAddress },
  });
}

// ============ Token Hooks ============
// NOTE: Using MockMNEE for testnet demo. For mainnet, replace with:
// MNEE Mainnet: 0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF

export function useMNEEBalance(userAddress: string | undefined) {
  return useReadContract({
    address: addresses.MockMNEE as `0x${string}`,
    abi: contracts.MockMNEE.abi,
    functionName: "balanceOf",
    args: [userAddress as `0x${string}`],
    query: { enabled: !!userAddress },
  });
}

export function useMNEEAllowance(userAddress: string | undefined, spender: string) {
  return useReadContract({
    address: addresses.MockMNEE as `0x${string}`,
    abi: contracts.MockMNEE.abi,
    functionName: "allowance",
    args: [userAddress as `0x${string}`, spender as `0x${string}`],
    query: { enabled: !!userAddress },
  });
}

export function useApproveMNEE() {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const approve = (spender: string, amount: bigint) => {
    writeContract({
      address: addresses.MockMNEE as `0x${string}`,
      abi: contracts.MockMNEE.abi,
      functionName: "approve",
      args: [spender as `0x${string}`, amount],
    });
  };

  return { approve, hash, isPending, isConfirming, isSuccess, error };
}

export function useMintMNEE() {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  // Check if token is configured (not zero address)
  const isConfigured = addresses.MockMNEE !== '0x0000000000000000000000000000000000000000';

  const mint = (to: string, amount: number) => {
    if (!isConfigured) {
      console.warn('[useMintMNEE] Token not configured for this environment');
      return;
    }
    const amountInWei = parseUnits(amount.toString(), 6);
    writeContract({
      address: addresses.MockMNEE as `0x${string}`,
      abi: contracts.MockMNEE.abi,
      functionName: "mint",
      args: [to as `0x${string}`, amountInWei],
    });
  };

  return { mint, hash, isPending, isConfirming, isSuccess, error, isConfigured };
}
