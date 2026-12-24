import "server-only";
import { ProviderRegistry } from "@myos/ai/providers";
import type { PolicyInputs } from "@myos/ai/chief";
import { createProviders } from "./providers";

/**
 * Assistant provider registry (Sprint 5.3), wired with the keys this request may use. Built fresh each
 * time because the keys differ from person to person; Local is always the fallback.
 */
export function getAssistantRegistry(): ProviderRegistry {
  return new ProviderRegistry({ ...createProviders(), now: () => new Date() });
}

/** Provider Policy inputs from the live registry (availability + offline switch). */
export function assistantPolicyInputs(offline = false): PolicyInputs {
  const registry = getAssistantRegistry();
  return {
    isAvailable: (provider) => {
      try {
        return registry.get(provider as never).available;
      } catch {
        return false;
      }
    },
    budgetOk: true,
    offline,
  };
}
