import {
  BedrockRuntimeClient,
  InvokeModelCommand,
} from "@aws-sdk/client-bedrock-runtime";
import {
  BidAssistantInput,
  BidRecommendation,
  DiscoveryInput,
  DiscoveryResult,
  RiskScoreInput,
  RiskScore,
  AIFeature,
} from "./types";

// AWS Bedrock configuration
const BEDROCK_REGION = process.env.AWS_REGION || "us-east-1";
const BEDROCK_MODEL_ID = process.env.BEDROCK_MODEL_ID || "anthropic.claude-3-haiku-20240307-v1:0";

interface BedrockMessage {
  role: "user" | "assistant";
  content: string;
}

interface BedrockRequest {
  anthropic_version: string;
  max_tokens: number;
  temperature: number;
  system: string;
  messages: BedrockMessage[];
}

interface BedrockResponse {
  content: Array<{ type: string; text: string }>;
  stop_reason: string;
  usage: { input_tokens: number; output_tokens: number };
}

// Lazy-initialized Bedrock client
let bedrockClient: BedrockRuntimeClient | null = null;

function getBedrockClient(): BedrockRuntimeClient {
  if (!bedrockClient) {
    const AWS_ACCESS_KEY_ID = process.env.AWS_ACCESS_KEY_ID;
    const AWS_SECRET_ACCESS_KEY = process.env.AWS_SECRET_ACCESS_KEY;

    if (!AWS_ACCESS_KEY_ID || !AWS_SECRET_ACCESS_KEY) {
      throw new Error("AWS credentials not configured");
    }

    bedrockClient = new BedrockRuntimeClient({
      region: BEDROCK_REGION,
      credentials: {
        accessKeyId: AWS_ACCESS_KEY_ID,
        secretAccessKey: AWS_SECRET_ACCESS_KEY,
      },
    });
  }
  return bedrockClient;
}

/**
 * Call AWS Bedrock Claude API
 * This runs server-side only (in API route)
 */
export async function callBedrock(
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const client = getBedrockClient();

  const body: BedrockRequest = {
    anthropic_version: "bedrock-2023-05-31",
    max_tokens: 1024,
    temperature: 0.7,
    system: systemPrompt,
    messages: [{ role: "user", content: userPrompt }],
  };

  const command = new InvokeModelCommand({
    modelId: BEDROCK_MODEL_ID,
    contentType: "application/json",
    accept: "application/json",
    body: JSON.stringify(body),
  });

  const response = await client.send(command);
  
  // Decode response body
  const responseBody = new TextDecoder().decode(response.body);
  const data: BedrockResponse = JSON.parse(responseBody);
  
  return data.content[0].text;
}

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
