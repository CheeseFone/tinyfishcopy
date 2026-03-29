import { TinyFish, type AgentRunParams, type CompleteEvent, type ProgressEvent } from "@tiny-fish/sdk";

let _client: TinyFish | null = null;

function getClient(): TinyFish {
  if (!_client) {
    const apiKey = process.env.TINYFISH_API_KEY;
    if (!apiKey) throw new Error("TINYFISH_API_KEY is not set");
    _client = new TinyFish({ apiKey });
  }
  return _client;
}

export interface TinyFishResult {
  run_id: string | null;
  status: string;
  result: Record<string, unknown> | null;
  error: string | null;
}

export async function runTinyFish(
  params: AgentRunParams,
  onProgress?: (purpose: string) => void
): Promise<TinyFishResult> {
  const client = getClient();

  if (onProgress) {
    // Use streaming so we can report progress
    const stream = await client.agent.stream(params);
    let result: TinyFishResult | null = null;

    for await (const event of stream) {
      if (event.type === "PROGRESS" && onProgress) {
        onProgress((event as ProgressEvent).purpose);
      }
      if (event.type === "COMPLETE") {
        const complete = event as CompleteEvent;
        result = {
          run_id: complete.run_id,
          status: complete.status,
          result: complete.result,
          error: complete.error?.message ?? null,
        };
      }
    }

    if (!result) throw new Error("Stream ended without COMPLETE event");
    return result;
  }

  // Synchronous run (waits for completion)
  const response = await client.agent.run(params);
  return {
    run_id: response.run_id,
    status: response.status,
    result: response.result,
    error: response.error?.message ?? null,
  };
}

export function parseJsonFromResult(result: Record<string, unknown> | string | null): unknown {
  if (!result) return null;
  if (typeof result === "object") {
    // SDK sometimes nests the actual result inside a "result" key
    if ("result" in result && Object.keys(result).length === 1) {
      return result.result;
    }
    return result;
  }

  // Try direct JSON parse
  try {
    return JSON.parse(result);
  } catch {
    // Try to extract JSON from markdown code blocks
    const jsonMatch = result.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[1].trim());
      } catch {
        // Fall through
      }
    }

    // Try to find JSON object/array in the text
    const objMatch = result.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (objMatch) {
      try {
        return JSON.parse(objMatch[1]);
      } catch {
        // Fall through
      }
    }

    return result;
  }
}
