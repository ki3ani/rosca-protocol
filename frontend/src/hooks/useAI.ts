"use client";

import { useState, useCallback } from "react";
import { AIFeature, AIResponse } from "@/lib/ai/types";

// Custom JSON serializer that handles BigInt
function serializeWithBigInt(obj: unknown): string {
  return JSON.stringify(obj, (_, value) =>
    typeof value === "bigint" ? value.toString() : value
  );
}

interface UseAIOptions {
  onSuccess?: (data: unknown) => void;
  onError?: (error: string) => void;
}

export function useAI<TInput, TOutput>(
  feature: AIFeature,
  options?: UseAIOptions
) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TOutput | null>(null);
  const [contextUsed, setContextUsed] = useState<Record<string, unknown> | null>(null);

  const execute = useCallback(
    async (input: TInput): Promise<AIResponse<TOutput>> => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: serializeWithBigInt({ feature, context: input }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error || `Request failed: ${response.statusText}`);
        }

        const data = await response.json();
        
        if (data.success && data.data) {
          setResult(data.data as TOutput);
          setContextUsed(data.contextUsed || null);
          options?.onSuccess?.(data.data);
          return { success: true, data: data.data as TOutput, contextUsed: data.contextUsed };
        } else {
          throw new Error(data.error || "Unknown error");
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Unknown error";
        setError(errorMessage);
        options?.onError?.(errorMessage);
        return { success: false, error: errorMessage };
      } finally {
        setLoading(false);
      }
    },
    [feature, options]
  );

  const reset = useCallback(() => {
    setResult(null);
    setError(null);
    setContextUsed(null);
  }, []);

  return {
    execute,
    loading,
    error,
    result,
    contextUsed,
    reset,
  };
}
