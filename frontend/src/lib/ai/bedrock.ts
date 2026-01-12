import "server-only";

import {
  BedrockRuntimeClient,
  InvokeModelCommand,
} from "@aws-sdk/client-bedrock-runtime";

// AWS Bedrock configuration
const BEDROCK_REGION = process.env.AWS_REGION || "us-east-1";

// Support both AWS_BEDROCK_MODEL_ID (matches Python/.env) and BEDROCK_MODEL_ID (backward compat)
const BEDROCK_MODEL_ID =
  process.env.AWS_BEDROCK_MODEL_ID ||
  process.env.BEDROCK_MODEL_ID ||
  "us.anthropic.claude-sonnet-4-20250514-v1:0";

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
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

    if (!accessKeyId || !secretAccessKey) {
      throw new Error("AWS credentials not configured");
    }

    bedrockClient = new BedrockRuntimeClient({
      region: BEDROCK_REGION,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  }
  return bedrockClient;
}

/**
 * Check if AI is disabled via environment variable
 */
export function isAIDisabled(): boolean {
  return process.env.DISABLE_AI === "true" || process.env.AI_PROVIDER === "fallback";
}

/**
 * Check if an error is a billing/access-denied issue (expected in some environments)
 */
export function isBillingOrAccessDenied(err: unknown): boolean {
  const msg = String((err as Error)?.message ?? err);
  const name = String((err as Error)?.name ?? "");
  return (
    name.includes("AccessDeniedException") ||
    msg.includes("AccessDeniedException") ||
    msg.includes("INVALID_PAYMENT_INSTRUMENT") ||
    msg.includes("Marketplace subscription")
  );
}

/**
 * Call AWS Bedrock Claude API
 * This runs server-side only (in API route)
 */
export async function callBedrock(
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  // Check kill-switch
  if (isAIDisabled()) {
    throw new Error("AI is disabled in this environment");
  }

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
