import { NextRequest, NextResponse } from "next/server";
import { callBedrock, isAIDisabled, isBillingOrAccessDenied } from "@/lib/ai/bedrock";
import {
  generateBidPrompt,
  generateDiscoveryPrompt,
  generateRiskPrompt,
  calculateBaselineBid,
  calculateBaselineRiskScore,
  SYSTEM_PROMPT,
} from "@/lib/ai/prompts";
import {
  AIFeature,
  BidAssistantInput,
  DiscoveryInput,
  RiskScoreInput,
  BidRecommendation,
  DiscoveryResult,
  RiskScore,
} from "@/lib/ai/types";
import { formatUnits } from "viem";

// Simple in-memory rate limiting
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX = 10; // 10 requests per minute per IP

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const record = rateLimitMap.get(ip);
  
  if (!record || now > record.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    return true;
  }
  
  if (record.count >= RATE_LIMIT_MAX) {
    return false;
  }
  
  record.count++;
  return true;
}

export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const ip = request.headers.get("x-forwarded-for") || 
               request.headers.get("x-real-ip") || 
               "unknown";
    
    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Please try again in a minute." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { feature, context } = body as { feature: AIFeature; context: unknown };

    if (!feature || !context) {
      return NextResponse.json(
        { error: "Missing feature or context" },
        { status: 400 }
      );
    }

    let prompt: string;
    let contextUsed: Record<string, unknown>;
    let fallbackResult: unknown;

    switch (feature) {
      case "bid-assistant": {
        const input = context as BidAssistantInput;
        prompt = generateBidPrompt(input);
        contextUsed = {
          potSize: formatUnits(input.roscaContext.potSize, 6),
          currentRound: input.roscaContext.currentRound,
          totalRounds: input.roscaContext.totalRounds,
          memberCount: input.roscaContext.memberCount,
          userReputation: input.userContext.userReputation,
          userMessage: input.userMessage || "none",
        };
        // Prepare fallback
        const baseline = calculateBaselineBid(input);
        fallbackResult = createFallbackBidResult(input, baseline);
        break;
      }
      
      case "discovery": {
        const input = context as DiscoveryInput;
        prompt = generateDiscoveryPrompt(input);
        contextUsed = {
          availableCount: input.availableROSCAs.length,
          userGoal: input.userGoal,
          userReputation: input.userContext.userReputation,
        };
        fallbackResult = createFallbackDiscoveryResult(input);
        break;
      }
      
      case "risk-score": {
        const input = context as RiskScoreInput;
        prompt = generateRiskPrompt(input);
        contextUsed = {
          userAddress: input.userContext.userAddress,
          reputation: input.userContext.userReputation,
          completedROSCAs: input.userContext.userStats.completedROSCAs,
          defaults: input.userContext.userStats.defaults,
          latePayments: input.userContext.userStats.latePayments,
        };
        const baseline = calculateBaselineRiskScore(input);
        fallbackResult = createFallbackRiskResult(input, baseline);
        break;
      }
      
      default:
        return NextResponse.json(
          { error: `Invalid feature: ${feature}` },
          { status: 400 }
        );
    }

    // Try to call Bedrock
    let result: unknown;
    try {
      // Check if AI is disabled via env var
      if (isAIDisabled()) {
        console.info("[ai] disabled via DISABLE_AI or AI_PROVIDER=fallback; using fallback");
        result = fallbackResult;
      } else {
        const aiResponse = await callBedrock(SYSTEM_PROMPT, prompt);
        
        // Parse JSON from response
        const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
          console.error("AI response did not contain valid JSON:", aiResponse);
          throw new Error("Invalid AI response format");
        }
        
        result = JSON.parse(jsonMatch[0]);
        
        // Validate and clamp the result based on feature
        result = validateAndClampResult(feature, result);
      }
      
    } catch (aiError) {
      // For billing/access-denied errors, log a short warning (not scary stack trace)
      if (isBillingOrAccessDenied(aiError)) {
        console.warn("[ai] unavailable (billing/model access); using fallback");
      } else {
        console.error("AI call failed, using fallback:", aiError);
      }
      result = fallbackResult;
    }

    return NextResponse.json({
      success: true,
      data: result,
      contextUsed,
    });

  } catch (error) {
    console.error("AI API route error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}

// ============ Validation & Clamping ============

function validateAndClampResult(feature: AIFeature, result: unknown): unknown {
  switch (feature) {
    case "bid-assistant": {
      const bid = result as BidRecommendation;
      // Clamp bid percentages
      if (bid.options) {
        bid.options = bid.options.map((opt) => ({
          ...opt,
          bidPercent: Math.max(75, Math.min(100, opt.bidPercent)),
        }));
      }
      return bid;
    }
    
    case "discovery": {
      const discovery = result as DiscoveryResult;
      // Clamp match scores
      if (discovery.matches) {
        discovery.matches = discovery.matches.map((m) => ({
          ...m,
          matchScore: Math.max(0, Math.min(100, m.matchScore)),
        }));
      }
      // Clamp suggestion parameters
      if (discovery.suggestion) {
        discovery.suggestion.contributionAmount = Math.max(1, discovery.suggestion.contributionAmount);
        discovery.suggestion.maxMembers = Math.max(4, Math.min(12, discovery.suggestion.maxMembers));
        discovery.suggestion.roundDurationDays = Math.max(7, Math.min(30, discovery.suggestion.roundDurationDays));
      }
      return discovery;
    }
    
    case "risk-score": {
      const risk = result as RiskScore;
      // Clamp score
      risk.score = Math.max(0, Math.min(100, risk.score));
      // Ensure valid tier rate
      const validRates = [10, 15, 20, 25];
      if (!validRates.includes(risk.collateralTier.rate)) {
        risk.collateralTier.rate = 25;
      }
      return risk;
    }
    
    default:
      return result;
  }
}

// ============ Fallback Result Generators ============

function createFallbackBidResult(
  input: BidAssistantInput,
  baseline: { aggressive: number; balanced: number; patient: number }
): BidRecommendation {
  const potSize = Number(formatUnits(input.roscaContext.potSize, 6));
  
  const canBid = !input.roscaContext.hasUserReceivedPayout && 
                 input.roscaContext.roundState === "Bidding";
  
  return {
    recommended: "balanced",
    options: [
      {
        name: "aggressive",
        bidPercent: baseline.aggressive,
        bidAmount: (potSize * baseline.aggressive / 100).toFixed(2),
        winProbability: "High (60-80%)",
        expectedPayout: (potSize * baseline.aggressive / 100).toFixed(2),
        reasoning: "Higher chance to win now, but accept smaller payout.",
      },
      {
        name: "balanced",
        bidPercent: baseline.balanced,
        bidAmount: (potSize * baseline.balanced / 100).toFixed(2),
        winProbability: "Medium (40-60%)",
        expectedPayout: (potSize * baseline.balanced / 100).toFixed(2),
        reasoning: "Balanced approach between winning probability and payout size.",
      },
      {
        name: "patient",
        bidPercent: baseline.patient,
        bidAmount: (potSize * baseline.patient / 100).toFixed(2),
        winProbability: "Low (20-40%)",
        expectedPayout: (potSize * baseline.patient / 100).toFixed(2),
        reasoning: "Wait for later rounds with higher payout.",
      },
    ],
    reasoning: "Recommendation based on current round position and user reputation.",
    confidence: "medium",
    canBid,
    ineligibleReason: canBid ? undefined : 
      input.roscaContext.hasUserReceivedPayout ? "You have already received a payout in this ROSCA." :
      `Current round state is ${input.roscaContext.roundState}, not Bidding.`,
  };
}

function createFallbackDiscoveryResult(input: DiscoveryInput): DiscoveryResult {
  const joinableROSCAs = input.availableROSCAs.filter(
    r => r.state === "Pending" || (r.state === "Active" && r.memberCount < r.maxMembers)
  );
  
  // Simple scoring: prefer ROSCAs with more open spots
  const scoredROSCAs = joinableROSCAs.map(r => ({
    rosca: r,
    score: Math.round(((r.maxMembers - r.memberCount) / r.maxMembers) * 100),
  })).sort((a, b) => b.score - a.score);
  
  return {
    matches: scoredROSCAs.slice(0, 3).map(({ rosca, score }) => ({
      roscaAddress: rosca.address,
      matchScore: score,
      reasoning: `Has ${rosca.maxMembers - rosca.memberCount} open spots out of ${rosca.maxMembers}.`,
      pros: ["Open spots available", `${rosca.memberCount} members already joined`],
      cons: score < 50 ? ["Limited spots remaining"] : [],
    })),
    suggestion: {
      contributionAmount: 100,
      maxMembers: 6,
      roundDurationDays: 14,
      reasoning: "Standard parameters for a new savings circle.",
    },
  };
}

function createFallbackRiskResult(
  input: RiskScoreInput,
  baseline: { score: number; riskLevel: "low" | "medium" | "high"; tierName: string; tierRate: number }
): RiskScore {
  const { userStats } = input.userContext;
  
  const factors = [];
  
  if (userStats.completedROSCAs > 0) {
    factors.push({ factor: "Completed circles", impact: "positive" as const, weight: "high" as const });
  }
  if (userStats.defaults > 0) {
    factors.push({ factor: "Past defaults", impact: "negative" as const, weight: "high" as const });
  }
  if (userStats.latePayments > 0) {
    factors.push({ factor: "Late payments", impact: "negative" as const, weight: "medium" as const });
  }
  if (userStats.completedROSCAs === 0 && userStats.defaults === 0) {
    factors.push({ factor: "New user", impact: "neutral" as const, weight: "medium" as const });
  }
  
  const tips = [];
  if (userStats.completedROSCAs === 0) {
    tips.push("Complete your first ROSCA to build reputation");
  }
  if (userStats.latePayments > 0) {
    tips.push("Make contributions on time to improve your score");
  }
  if (baseline.tierRate > 10) {
    tips.push(`Reach ${baseline.tierName === "Newcomer" ? "21" : baseline.tierName === "Member" ? "51" : "101"} reputation points for lower collateral`);
  }
  
  return {
    score: baseline.score,
    riskLevel: baseline.riskLevel,
    collateralTier: {
      name: baseline.tierName,
      rate: baseline.tierRate,
    },
    reasoning: `Based on ${userStats.completedROSCAs} completed circles, ${userStats.defaults} defaults, and ${userStats.latePayments} late payments.`,
    factors,
    improvementTips: tips.length > 0 ? tips : ["Keep contributing on time to maintain good standing"],
  };
}
