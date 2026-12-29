import { AppError } from "./http";

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_FALLBACK_MODEL = "gemini-3.6-flash";

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== "your_gemini_api_key_here");
}

export function getActiveGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
}

interface GeminiCandidatePart {
  text?: string;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: GeminiCandidatePart[];
    };
    finishReason?: string;
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

async function callGeminiModel(
  model: string,
  apiKey: string,
  systemInstruction: string,
  userPrompt: string,
  temperature: number,
  timeoutMs: number
): Promise<{ text: string; model: string }> {
  const url = `${GEMINI_API_BASE}/models/${encodeURIComponent(model)}:generateContent`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemInstruction }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          temperature,
          responseMimeType: "application/json",
        },
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    const bodyText = await response.text();
    let parsed: GeminiResponse = {};
    try {
      parsed = JSON.parse(bodyText) as GeminiResponse;
    } catch {
      // leave empty
    }

    if (!response.ok) {
      // Log raw upstream status/message server-side only; never leak project IDs or key hints to clients.
      console.error(
        `[gemini] Upstream error HTTP ${response.status} on model=${model}`
      );
      if (response.status === 429) {
        throw new AppError(
          429,
          "UPSTREAM_RATE_LIMIT",
          "The AI service free-tier rate limit was reached. Please wait a moment and try again."
        );
      }
      if (response.status === 401 || response.status === 403) {
        throw new AppError(
          502,
          "GEMINI_AUTH_ERROR",
          "Upstream Gemini API authentication failed. Please verify the server's GEMINI_API_KEY configuration."
        );
      }
      if (response.status === 404) {
        throw new AppError(
          404,
          "GEMINI_MODEL_NOT_FOUND",
          "Configured Gemini model is currently unavailable."
        );
      }
      throw new AppError(
        502,
        "GEMINI_API_ERROR",
        "The upstream AI service returned an error. Please try again shortly."
      );
    }

    const text = parsed.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();

    if (!text) {
      throw new AppError(
        502,
        "GEMINI_EMPTY_RESPONSE",
        "Gemini returned an empty response. Please try again with clearer source details."
      );
    }

    return { text, model };
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new AppError(
        504,
        "GEMINI_TIMEOUT",
        "Gemini API request timed out. Please try again with fewer sources."
      );
    }
    console.error("[gemini] Network error:", err instanceof Error ? err.message : "unknown");
    throw new AppError(
      502,
      "GEMINI_NETWORK_ERROR",
      "Unable to reach the upstream AI service. Please try again shortly."
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateStructuredJson<T>(options: {
  systemInstruction: string;
  userPrompt: string;
  temperature?: number;
  attemptTimeoutMs?: number;
  validate?: (value: T) => boolean;
}): Promise<{ data: T; model: string; latencyMs: number }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    throw new AppError(
      503,
      "GEMINI_NOT_CONFIGURED",
      "GEMINI_API_KEY is not configured. Copy .env.example to .env.local and add your free Google AI Studio Gemini API key (or configure it in Vercel Environment Variables)."
    );
  }

  const primaryModel = getActiveGeminiModel();
  const fallbackModel =
    process.env.GEMINI_FALLBACK_MODEL?.trim() || DEFAULT_FALLBACK_MODEL;
  const modelsToTry =
    fallbackModel && fallbackModel !== primaryModel
      ? [primaryModel, fallbackModel]
      : [primaryModel];

  const startedAt = Date.now();
  let lastError: unknown;

  for (let i = 0; i < modelsToTry.length; i++) {
    const model = modelsToTry[i];
    try {
      const result = await callGeminiModel(
        model,
        apiKey,
        options.systemInstruction,
        options.userPrompt,
        options.temperature ?? 0.15,
        options.attemptTimeoutMs ?? 45_000
      );
      const cleaned = stripMarkdownFences(result.text);
      let data: T;
      try {
        data = JSON.parse(cleaned) as T;
        if (options.validate && !options.validate(data)) {
          throw new Error("Unexpected response structure");
        }
      } catch {
        throw new AppError(
          502,
          "GEMINI_INVALID_JSON",
          "Gemini returned malformed JSON. Please retry the request."
        );
      }
      return {
        data,
        model: result.model,
        latencyMs: Date.now() - startedAt,
      };
    } catch (err) {
      lastError = err;
      const canFallback =
        i < modelsToTry.length - 1 &&
        err instanceof AppError &&
        (err.code === "GEMINI_MODEL_NOT_FOUND" ||
          err.code === "UPSTREAM_RATE_LIMIT" ||
          (err.code === "GEMINI_TIMEOUT" && options.attemptTimeoutMs !== undefined) ||
          (err.status === 502 && err.code !== "GEMINI_AUTH_ERROR"));
      if (!canFallback) {
        throw err;
      }
    }
  }

  throw lastError;
}
