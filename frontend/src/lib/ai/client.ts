import {
  BidAssistantInput,
  BidRecommendation,
  DiscoveryInput,
  DiscoveryResult,
  RiskScoreInput,
  RiskScore,
  AIFeature,
} from "./types";

// ============ Client-side API caller ============

/**
 * Call AI API from client-side
 * This proxies through our Next.js API route
 */
export async function callAI<T>(
  feature: AIFeature,
  context: BidAssistantInput | DiscoveryInput | RiskScoreInput
): Promise<{ success: boolean; data?: T; error?: string; contextUsed?: Record<string, unknown> }> {
  try {
    const response = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ feature, context }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `AI request failed: ${response.statusText}`);
    }

    const data = await response.json();
    return { success: true, data: data.data as T, contextUsed: data.contextUsed };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

// ============ Type-safe API callers ============

export async function getBidRecommendation(
  input: BidAssistantInput
): Promise<{ success: boolean; data?: BidRecommendation; error?: string; contextUsed?: Record<string, unknown> }> {
  return callAI<BidRecommendation>("bid-assistant", input);
}

export async function getROSCAMatches(
  input: DiscoveryInput
): Promise<{ success: boolean; data?: DiscoveryResult; error?: string; contextUsed?: Record<string, unknown> }> {
  return callAI<DiscoveryResult>("discovery", input);
}

export async function getRiskScore(
  input: RiskScoreInput
): Promise<{ success: boolean; data?: RiskScore; error?: string; contextUsed?: Record<string, unknown> }> {
  return callAI<RiskScore>("risk-score", input);
}
