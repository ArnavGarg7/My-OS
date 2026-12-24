import "server-only";
import { createAiEngine, type AiEngine } from "@myos/ai";
import { currentScope } from "../account/scope";

/**
 * AI engine (Sprint 5.1). One deterministic, offline instance per account, shared across that
 * account's requests (it keeps telemetry, so people must never share one). No cloud clients are wired in 5.1 — the engine runs the local tier, so the whole
 * pipeline (gateway → context → budget → tools → provider → validation → telemetry) works with no
 * keys and no network. A later sprint constructs cloud clients from env and passes them here.
 *
 * The real-`sleep` injection means retry backoff actually waits in production; tests inject an
 * instant sleep at the core level.
 */
const globalForAi = globalThis as unknown as { __myosAiEngines?: Map<string, AiEngine> };

export function getAiEngine(): AiEngine {
  const engines = (globalForAi.__myosAiEngines ??= new Map());
  const key = currentScope()?.key ?? "none";
  let engine = engines.get(key);
  if (!engine) {
    engine = createAiEngine({
      tier: "local",
      sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    });
    engines.set(key, engine);
  }
  return engine;
}
