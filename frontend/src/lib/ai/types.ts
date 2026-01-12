// ============ On-Chain Context Types ============

export interface UserStats {
  completedROSCAs: number;
  defaults: number;
  latePayments: number;
  totalContributed: bigint;
  totalReceived: bigint;
  reputationPoints: number;
}

export interface OnChainContext {
  userAddress: string;
  userReputation: number;
  userStats: UserStats;
}

export interface ROSCAContext {
  address: string;
  potSize: bigint;
  contributionAmount: bigint;
  currentRound: number;
  totalRounds: number;
  memberCount: number;
  maxMembers: number;
  state: ROSCAState;
  roundState: RoundState;
  hasUserReceivedPayout: boolean;
  hasUserContributed: boolean;
  userCurrentBid: bigint;
  roundDuration: number;
  gracePeriod: number;
  biddingDeadline: number;
  // UI metadata (optional, for AI context)
  name?: string;
  description?: string;
  category?: string;
  tags?: string[];
}

export type ROSCAState = "Pending" | "Active" | "Completed" | "Cancelled";
export type RoundState = "Contributing" | "Bidding" | "Settling";

// ============ Bid Assistant Types ============

export interface BidAssistantInput {
  roscaContext: ROSCAContext;
  userContext: OnChainContext;
  userMessage?: string;
}

export interface BidOption {
  name: "aggressive" | "balanced" | "patient";
  bidPercent: number;
  bidAmount: string; // formatted MNEE amount
  winProbability: string;
  expectedPayout: string;
  reasoning: string;
}

export interface BidRecommendation {
  recommended: "aggressive" | "balanced" | "patient";
  options: BidOption[];
  reasoning: string;
  confidence: "high" | "medium" | "low";
  canBid: boolean;
  ineligibleReason?: string;
}

// ============ Discovery Types ============

export interface DiscoveryInput {
  availableROSCAs: ROSCAContext[];
  userContext: OnChainContext;
  userGoal: string;
}

export interface ROSCAMatch {
  roscaAddress: string;
  matchScore: number;
  reasoning: string;
  pros: string[];
  cons: string[];
}

export interface DiscoveryResult {
  matches: ROSCAMatch[];
  suggestion?: {
    contributionAmount: number;
    maxMembers: number;
    roundDurationDays: number;
    reasoning: string;
  };
}

// ============ Risk Scoring Types ============

export interface RiskScoreInput {
  userContext: OnChainContext;
}

export interface RiskFactor {
  factor: string;
  impact: "positive" | "negative" | "neutral";
  weight: "high" | "medium" | "low";
}

export interface RiskScore {
  score: number; // 0-100
  riskLevel: "low" | "medium" | "high";
  collateralTier: {
    name: string;
    rate: number; // percentage (10-25)
  };
  reasoning: string;
  factors: RiskFactor[];
  improvementTips: string[];
}

// ============ API Types ============

export type AIFeature = "bid-assistant" | "discovery" | "risk-score";

export interface AIRequest {
  feature: AIFeature;
  context: BidAssistantInput | DiscoveryInput | RiskScoreInput;
}

export interface AIResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  contextUsed?: Record<string, unknown>;
}

// ============ Fiat Conversion Types ============

export interface FiatConversion {
  currency: string;
  symbol: string;
  rate: number; // rate per 1 USD (since MNEE ≈ $1)
}

export const SUPPORTED_CURRENCIES: FiatConversion[] = [
  { currency: "USD", symbol: "$", rate: 1 },
  { currency: "KES", symbol: "KSh", rate: 129 },
  { currency: "NGN", symbol: "₦", rate: 1550 },
  { currency: "ZAR", symbol: "R", rate: 18.5 },
  { currency: "GHS", symbol: "GH₵", rate: 15.5 },
  { currency: "PHP", symbol: "₱", rate: 56 },
  { currency: "MXN", symbol: "MX$", rate: 17 },
  { currency: "INR", symbol: "₹", rate: 83 },
  { currency: "EUR", symbol: "€", rate: 0.92 },
  { currency: "GBP", symbol: "£", rate: 0.79 },
];
