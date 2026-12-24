import "server-only";
import type { Database } from "@myos/db";
import {
  runTurn,
  defaultAiSettings,
  type ChatInput,
  type ConversationFeedback,
} from "@myos/ai/assistant";
import { parseIntent, type Intent } from "@myos/core/interaction";
import type { AssistantProposal, AssistantTurn } from "@myos/ai/assistant";
import { whenLabel } from "../interaction/service";
import { KeysUnavailableError, saveKey, savedKeys, type Account, type KeyName } from "../account";
import { supportEmail } from "../account/support";
import { askAi } from "./ask";
import { getAiEngine } from "../ai/engine";
import { assistantPolicyInputs, getAssistantRegistry } from "./engine";
import { ASSISTANT_GRANTS, buildToolRegistry } from "./tool-handlers";
import { checkAiKey, configuredProviders } from "./providers";
import {
  conversationHistory,
  listConversations,
  loadOrCreateConversation,
  recordConversationFeedback,
  recordTurn,
} from "./repository";

/**
 * Assistant service. A turn goes to the configured AI (`ask.ts`) with a bounded snapshot of the day.
 * With no key — or when every provider is down — the built-in rules answer instead, and the turn says
 * so: `provider` always names what ACTUALLY answered. Changes are proposals carrying a validated
 * intent; accepting one runs it through `interaction.execute`.
 */

/** Plain-words description of a change, for the Accept card. */
function describe(intent: Intent, tz: string): string {
  switch (intent.kind) {
    case "create_task":
      return `Add task “${intent.title}”${intent.dueAt ? `, due ${whenLabel(intent.dueAt, tz)}` : ""}`;
    case "complete_task":
      return `Mark “${intent.query}” as done`;
    case "reschedule":
      return `Move “${intent.query}” to ${whenLabel(intent.to, tz)}`;
    case "create_event":
      return `Add “${intent.title}” to your calendar, ${whenLabel(intent.startAt, tz)}`;
    case "create_habit":
      return `Start a daily habit: “${intent.name}”`;
    case "complete_habit":
      return `Tick “${intent.query}” for today`;
    case "log_water":
      return `Log ${intent.amountMl} ml of water`;
    case "log_sleep":
      return `Log ${Math.round(intent.durationMinutes / 6) / 10} hours of sleep`;
    case "log_expense":
      return `Log an expense of ${intent.amount}${intent.note ? ` for ${intent.note}` : ""}`;
    case "start_focus":
      return `Start a ${intent.durationMinutes ?? 25}-minute focus session${intent.taskQuery ? ` on “${intent.taskQuery}”` : ""}`;
    case "capture_inbox":
      return `Save to your inbox: “${intent.content}”`;
    default:
      return "";
  }
}

function toProposal(intent: Intent | null, tz: string): AssistantProposal | null {
  const summary = intent ? describe(intent, tz) : "";
  if (!intent || !summary) return null;
  const kind = intent.kind === "reschedule" ? "reschedule" : "task";
  return { kind, summary, preview: [], payload: { intent } };
}

function logInteraction(feature: string, provider: string, latencyMs: number): void {
  getAiEngine().telemetry.record({
    requestId: `asst_${Date.now().toString(36)}`,
    feature,
    provider,
    model: provider === "local" ? "built-in-rules" : provider,
    promptVersion: "system.assistant@1",
    inputTokens: 0,
    outputTokens: 0,
    cachedTokens: 0,
    latencyMs,
    retries: 0,
    repairCount: 0,
    toolCalls: 0,
    toolTimeMs: 0,
    costUsd: 0,
    status: "ok",
  });
}

/** assistant.chat — one conversational turn, grounded + persisted. */
export async function chat(db: Database, tz: string, name: string, input: ChatInput) {
  const now = new Date();
  const registry = buildToolRegistry(db, tz, name);
  const conversation = await loadOrCreateConversation(
    db,
    input.conversationId,
    input.mode ?? "chief",
    now,
  );

  const ai = await askAi(db, tz, conversation.messages, input.message, now).catch(() => null);
  let turn: AssistantTurn;
  if (ai) {
    turn = {
      message: {
        id: `msg_${now.getTime().toString(36)}`,
        role: "assistant",
        content: ai.reply,
        createdAt: now.toISOString(),
      },
      mode: input.mode ?? "chief",
      provider: ai.provider,
      proposal: toProposal(ai.action, tz),
      grounded: true,
      unknown: false,
    };
  } else {
    // No model answered: built-in rules only, and labelled as such.
    const basic = await runTurn(conversation, input.message, {
      registry,
      policy: assistantPolicyInputs(true),
      granted: ASSISTANT_GRANTS,
      now: () => now,
    });
    const proposal = toProposal(parseIntent(input.message, now, tz), tz);
    const { local: _local, ...cloud } = configuredProviders();
    const aiDown = Object.values(cloud).some(Boolean);
    const content = proposal
      ? "I can do that for you — tap Accept to confirm."
      : basic.proposal
        ? "I couldn't work out that change. Try naming the task and the new time, like “move DBMS assignment to tomorrow 5pm”."
        : basic.message.content;
    turn = {
      ...basic,
      proposal,
      message: {
        ...basic.message,
        content: aiDown
          ? `(The AI isn't reachable right now, so this is a basic answer.)\n\n${content}`
          : content,
      },
    };
  }

  const sessionId = await recordTurn(db, conversation.id, input.message, turn).catch(() => "");
  const latency = Date.now() - now.getTime();
  logInteraction("assistant.chat", turn.provider, latency);

  return { conversationId: conversation.id, sessionId, turn };
}

/** assistant.history — recent conversations + one conversation's turns. */
export async function history(db: Database, conversationId?: string) {
  if (conversationId)
    return { conversations: [], turns: await conversationHistory(db, conversationId) };
  return { conversations: await listConversations(db), turns: [] };
}

/** assistant.providers — configured status + live health (never exposes keys). */
export async function providers() {
  const configured = configuredProviders();
  const health = await getAssistantRegistry().healthAll();
  return health.map((h) => ({
    provider: h.provider,
    configured: configured[h.provider] ?? false,
    state: h.state,
    detail: h.detail,
  }));
}

/** assistant.settings — the AI settings + which providers are configured (keys never returned). */
export function settings() {
  return {
    settings: defaultAiSettings(),
    configured: configuredProviders(),
    supportEmail: supportEmail(),
  };
}

/** assistant.keys — the keys this person added: which service, and the last four characters. */
export function keys(account: Account) {
  return savedKeys(account);
}

/** assistant.addKey — try the key with its own service first, then store it encrypted. */
export async function addKey(account: Account, name: KeyName, key: string) {
  const works = await checkAiKey(name, key).catch(() => null);
  if (works === null)
    return {
      ok: false as const,
      error: "Couldn't check the key right now. Try again in a minute.",
    };
  if (!works)
    return { ok: false as const, error: "That key didn't work. Check you copied all of it." };
  try {
    await saveKey(account, name, key);
  } catch (error) {
    if (error instanceof KeysUnavailableError) return { ok: false as const, error: error.message };
    throw error;
  }
  return { ok: true as const };
}

/** assistant.feedback — record feedback on an assistant message. */
export async function feedback(db: Database, fb: ConversationFeedback) {
  await recordConversationFeedback(db, fb.messageId, fb.outcome, fb.note);
  return { ok: true };
}
