import "server-only";
import type {
  CloudClient,
  ProviderGenerateInput,
  ProviderGenerateResult,
  RegistryClients,
} from "@myos/ai/providers";
import { getModel } from "@myos/ai/config";
import { currentKeys } from "../account/keys";

/**
 * Real provider adapters (Sprint 5.3). This is the ONLY place cloud AI providers are wired. Keys come
 * from `currentKeys` (the person's own, plus the server's for the owner) and are never logged, never
 * sent to the browser, never placed in source. Each adapter is a fetch-based `CloudClient` (no vendor SDK,
 * so the pure @myos/ai package stays dependency-free). A provider activates only when its key is
 * present; the Local provider always remains the offline fallback. `healthCheck`/`ping` verify
 * connectivity at runtime in the deployed environment.
 *
 * SECURITY: keys are captured in closures and used only for the Authorization/x-api-key header on
 * outbound requests. They are never returned, logged, or serialized.
 */

/** Resolve the real vendor model id from our registry key (falls back to the key). */
function vendorModel(modelKey: string): string {
  return getModel(modelKey)?.id ?? modelKey;
}

/** Anthropic (Messages API) — POST /v1/messages. */
function anthropicClient(apiKey: string): CloudClient {
  return {
    async generate(input: ProviderGenerateInput): Promise<ProviderGenerateResult> {
      const system = input.messages
        .filter((m) => m.role === "system")
        .map((m) => m.content)
        .join("\n");
      const messages = input.messages
        .filter((m) => m.role !== "system")
        .map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content }));
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: vendorModel(input.modelId),
          max_tokens: input.maxOutputTokens,
          ...(system ? { system } : {}),
          messages,
        }),
      });
      if (!res.ok) throw new Error(`anthropic ${res.status}`);
      const data = (await res.json()) as {
        content?: { text?: string }[];
        stop_reason?: string;
        usage?: { input_tokens?: number; output_tokens?: number };
      };
      return {
        text: data.content?.map((c) => c.text ?? "").join("") ?? "",
        finishReason:
          data.stop_reason === "max_tokens"
            ? "max_tokens"
            : data.stop_reason === "refusal"
              ? "refusal"
              : "stop",
        usage: {
          inputTokens: data.usage?.input_tokens ?? 0,
          outputTokens: data.usage?.output_tokens ?? 0,
          cachedTokens: 0,
        },
      };
    },
    async ping() {
      const res = await fetch("https://api.anthropic.com/v1/models", {
        headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
      });
      return res.ok;
    },
  };
}

/** OpenAI-compatible chat completions (OpenAI + Groq share this shape). */
function openAiCompatibleClient(apiKey: string, baseUrl: string): CloudClient {
  return {
    async generate(input: ProviderGenerateInput): Promise<ProviderGenerateResult> {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          model: vendorModel(input.modelId),
          max_tokens: input.maxOutputTokens,
          messages: input.messages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      if (!res.ok) throw new Error(`${baseUrl} ${res.status}`);
      const data = (await res.json()) as {
        choices?: { message?: { content?: string }; finish_reason?: string }[];
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const choice = data.choices?.[0];
      return {
        text: choice?.message?.content ?? "",
        finishReason: choice?.finish_reason === "length" ? "max_tokens" : "stop",
        usage: {
          inputTokens: data.usage?.prompt_tokens ?? 0,
          outputTokens: data.usage?.completion_tokens ?? 0,
          cachedTokens: 0,
        },
      };
    },
    async ping() {
      const res = await fetch(`${baseUrl}/models`, {
        headers: { authorization: `Bearer ${apiKey}` },
      });
      return res.ok;
    },
  };
}

/** Google Gemini (generateContent). */
function geminiClient(apiKey: string): CloudClient {
  return {
    async generate(input: ProviderGenerateInput): Promise<ProviderGenerateResult> {
      const model = vendorModel(input.modelId);
      const system = input.messages
        .filter((m) => m.role === "system")
        .map((m) => m.content)
        .join("\n");
      const contents = input.messages
        .filter((m) => m.role !== "system")
        .map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        }));
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "x-goog-api-key": apiKey, "content-type": "application/json" },
          body: JSON.stringify({
            ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
            contents,
            generationConfig: { maxOutputTokens: input.maxOutputTokens },
          }),
        },
      );
      if (!res.ok) throw new Error(`gemini ${res.status}`);
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
        usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
      };
      return {
        text: data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "",
        finishReason: "stop",
        usage: {
          inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
          outputTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
          cachedTokens: 0,
        },
      };
    },
    async ping() {
      const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
        headers: { "x-goog-api-key": apiKey },
      });
      return res.ok;
    },
  };
}

/** The AI services a person can use, and how to talk to each with a given key. */
const CLIENTS = {
  anthropic: anthropicClient,
  openai: (key: string) => openAiCompatibleClient(key, "https://api.openai.com/v1"),
  gemini: geminiClient,
  groq: (key: string) => openAiCompatibleClient(key, "https://api.groq.com/openai/v1"),
} as const;

export type AiProvider = keyof typeof CLIENTS;
export const AI_PROVIDERS = Object.keys(CLIENTS) as AiProvider[];

/**
 * Clients for the keys this request may use: the person's own, and for the owner also the server's.
 * A provider with no key is simply absent, and the built-in answers take over.
 */
export function createProviders(): RegistryClients {
  const keys = currentKeys();
  const clients: Partial<Record<AiProvider, CloudClient>> = {};
  for (const name of AI_PROVIDERS) {
    const key = keys[name];
    if (key) clients[name] = CLIENTS[name](key);
  }
  return clients;
}

/** Does this key work? False when the service refuses it; throws when the service can't be reached. */
export function checkAiKey(name: AiProvider, key: string): Promise<boolean> {
  return CLIENTS[name](key).ping!();
}

/** Which providers have a key this request may use, without ever exposing the key. */
export function configuredProviders(): Record<string, boolean> {
  const keys = currentKeys();
  return {
    anthropic: Boolean(keys.anthropic),
    openai: Boolean(keys.openai),
    gemini: Boolean(keys.gemini),
    groq: Boolean(keys.groq),
    local: true,
  };
}
