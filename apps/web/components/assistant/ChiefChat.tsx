"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mic } from "lucide-react";
import { Badge, Button, Card, IconButton, Text, Textarea } from "@myos/ui";
import { useVoice } from "@/lib/interaction/use-voice";
import { PageContainer, PageContent, PageHeader } from "@/components/framework";
import { useNav } from "@/lib/shell/use-nav";
import { trpc, type RouterInputs, type RouterOutputs } from "@/lib/trpc/client";

type ChatResult = RouterOutputs["assistant"]["chat"];
type Turn = ChatResult["turn"];

/** A message as rendered in the transcript — either the user's text or a completed assistant turn. */
interface UiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  turn?: Turn;
}

/**
 * Ask AI — talk to the app. Answers come from the configured AI over a small snapshot of the day; any
 * change it suggests appears as a card that does nothing until Accept, which then really makes it.
 */
export function ChiefChat() {
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const chat = trpc.assistant.chat.useMutation();
  const { hasAi } = useNav();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, chat.isPending]);

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || chat.isPending) return;
    const localId = `u_${Date.now().toString(36)}`;
    setMessages((m) => [...m, { id: localId, role: "user", content: trimmed }]);
    setDraft("");
    chat.mutate(
      { message: trimmed, ...(conversationId ? { conversationId } : {}) },
      {
        onSuccess: (res) => {
          setConversationId(res.conversationId);
          setMessages((m) => [
            ...m,
            {
              id: res.sessionId || `a_${Date.now().toString(36)}`,
              role: "assistant",
              content: res.turn.message.content,
              turn: res.turn,
            },
          ]);
        },
      },
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Ask AI"
        description="Ask about your day, or say what you want changed. Nothing changes until you accept it."
      />
      <PageContent>
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
          {hasAi ? null : <NeedsKey />}
          {messages.length === 0 ? <EmptyState onPick={send} /> : null}

          <div className="flex flex-col gap-4">
            {messages.map((m) =>
              m.role === "user" ? (
                <UserBubble key={m.id} text={m.content} />
              ) : (
                <AssistantBubble key={m.id} message={m} />
              ),
            )}
            {chat.isPending ? <ThinkingIndicator /> : null}
            {chat.isError ? (
              <Text variant="body-s" className="text-danger">
                That didn't go through. Check your connection and try again.
              </Text>
            ) : null}
            <div ref={endRef} />
          </div>

          <Composer
            draft={draft}
            setDraft={setDraft}
            onSend={() => send(draft)}
            onSpeak={send}
            pending={chat.isPending}
          />
        </div>
      </PageContent>
    </PageContainer>
  );
}

/** Without a key the built-in rules still answer simple things, but say plainly what's missing. */
function NeedsKey() {
  return (
    <Card className="border-accent-border flex flex-col gap-3 border p-5">
      <Text variant="body-m">
        Add your own AI key for real conversations. Until then you&rsquo;ll get basic built-in
        answers.
      </Text>
      <Button asChild size="sm" className="self-start">
        <Link href="/ai/settings">Add a key</Link>
      </Button>
    </Card>
  );
}

const SUGGESTIONS = [
  "What should I do now?",
  "What's left this week?",
  "Plan my evening",
  "Add a task: revise trees tomorrow 7pm",
];

function EmptyState({ onPick }: { onPick: (text: string) => void }) {
  return (
    <Card className="flex flex-col gap-3 p-6">
      <Text variant="heading-m">How can I help?</Text>
      <Text variant="body-s" className="text-fg-muted">
        I can see your open tasks, calendar, habits and goals. I can't see your journal, health,
        money, notes or vault.
      </Text>
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <Button key={s} variant="secondary" size="sm" onClick={() => onPick(s)}>
            {s}
          </Button>
        ))}
      </div>
    </Card>
  );
}

function Composer({
  draft,
  setDraft,
  onSend,
  onSpeak,
  pending,
}: {
  draft: string;
  setDraft: (v: string) => void;
  onSend: () => void;
  onSpeak: (text: string) => void;
  pending: boolean;
}) {
  const voice = useVoice(onSpeak);
  const listening = voice.state === "listening";
  return (
    <div className="bg-base border-border sticky bottom-0 flex items-end gap-2 border-t pb-3 pt-3">
      <Textarea
        value={listening ? voice.transcript : draft}
        aria-label="Message"
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            onSend();
          }
        }}
        placeholder="Ask anything…"
        className="min-h-11 flex-1 resize-none"
        rows={1}
      />
      {voice.supported ? (
        <IconButton
          variant={listening ? "primary" : "ghost"}
          aria-label={listening ? "Stop listening" : "Speak instead of typing"}
          aria-pressed={listening}
          className="size-11"
          onClick={() => (listening ? voice.stop() : voice.start())}
        >
          <Mic size={18} aria-hidden />
        </IconButton>
      ) : null}
      <Button
        variant="primary"
        className="min-h-11"
        onClick={onSend}
        disabled={pending || !draft.trim()}
      >
        Send
      </Button>
    </div>
  );
}

function UserBubble({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <div className="bg-accent-subtle border-border max-w-[80%] rounded-lg border px-4 py-2">
        <Text variant="body-m" className="whitespace-pre-wrap">
          {text}
        </Text>
      </div>
    </div>
  );
}

function AssistantBubble({ message }: { message: UiMessage }) {
  const turn = message.turn;
  return (
    <div className="flex flex-col gap-2">
      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {turn ? <ProviderBadge provider={turn.provider} /> : null}
          </div>
          {turn && turn.provider !== "local" ? <ReportAnswer text={message.content} /> : null}
          {turn?.unknown ? <Badge variant="warning">not found in your data</Badge> : null}
        </div>

        <Text variant="body-m" className="whitespace-pre-wrap">
          {message.content}
        </Text>

        {turn?.message.citations && turn.message.citations.length > 0 ? (
          <CitationPanel citations={turn.message.citations} />
        ) : null}

        {turn?.message.toolCalls && turn.message.toolCalls.length > 0 ? (
          <ToolTrail calls={turn.message.toolCalls} />
        ) : null}
      </Card>

      {turn?.proposal ? <ProposalPreview proposal={turn.proposal} /> : null}
    </div>
  );
}

const PROVIDER_NAME: Record<string, string> = {
  groq: "Groq",
  gemini: "Gemini",
  openai: "OpenAI",
  anthropic: "Claude",
};

/** Lets someone send a harmful or wrong answer to the developer. It opens their mail app first. */
function ReportAnswer({ text }: { text: string }) {
  const { data } = trpc.assistant.settings.useQuery(undefined, { staleTime: Infinity });
  if (!data?.supportEmail) return null;
  const body = `What was wrong with this answer?\n\n\n---\n${text.slice(0, 1500)}`;
  return (
    <a
      href={`mailto:${data.supportEmail}?subject=${encodeURIComponent("Report an AI answer")}&body=${encodeURIComponent(body)}`}
      className="text-fg-muted hover:text-fg text-body-s underline underline-offset-2"
    >
      Report
    </a>
  );
}

/** Names what actually answered. */
function ProviderBadge({ provider }: { provider: string }) {
  const name = PROVIDER_NAME[provider];
  return (
    <Text variant="caption" className="text-fg-muted">
      {name ? `Answered by ${name}` : "Basic answer, no AI used"}
    </Text>
  );
}

function CitationPanel({ citations }: { citations: NonNullable<Turn["message"]["citations"]> }) {
  return (
    <div className="border-border flex flex-col gap-1.5 border-t pt-2">
      <Text variant="body-s" className="text-fg-muted">
        Sources
      </Text>
      <div className="flex flex-wrap gap-1.5">
        {citations.map((c, i) => (
          <Badge key={`${c.module}:${c.id}:${i}`} variant="neutral">
            {c.module} · {c.label}
          </Badge>
        ))}
      </div>
    </div>
  );
}

function ToolTrail({ calls }: { calls: NonNullable<Turn["message"]["toolCalls"]> }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-border border-t pt-2">
      <button
        type="button"
        className="text-fg-muted hover:text-fg text-xs underline underline-offset-2"
        onClick={() => setOpen((o) => !o)}
      >
        {open ? "Hide" : "Show"} how I found this ({calls.length} tool
        {calls.length === 1 ? "" : "s"})
      </button>
      {open ? (
        <div className="mt-2 flex flex-col gap-1">
          {calls.map((t, i) => (
            <div key={`${t.tool}:${i}`} className="flex items-center justify-between">
              <Text variant="body-s" className="font-mono">
                {t.tool}
              </Text>
              <div className="flex items-center gap-2">
                <Text variant="body-s" className="text-fg-muted">
                  {t.resultSummary}
                </Text>
                <Badge variant={t.ok ? "success" : "danger"}>{t.ok ? "ok" : "failed"}</Badge>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

type ExecuteInput = RouterInputs["interaction"]["execute"];

function ProposalPreview({ proposal }: { proposal: NonNullable<Turn["proposal"]> }) {
  const [dismissed, setDismissed] = useState(false);
  const router = useRouter();
  const utils = trpc.useUtils();
  const run = trpc.interaction.execute.useMutation({
    onSuccess: (res) => {
      if (!res.ok) return;
      void utils.invalidate();
      if (res.kind === "start_focus" && res.navigateHref) router.push(res.navigateHref);
    },
  });
  // Validated by the server when proposed, and again when run.
  const intent = proposal.payload.intent as ExecuteInput["intent"] | undefined;
  if (!intent) return null;

  return (
    <Card className="border-accent-border flex flex-col gap-3 border p-4" aria-live="polite">
      <Text variant="body-m">{proposal.summary}</Text>
      {run.data?.ok ? (
        <Text variant="body-s" className="text-success">
          {run.data.message}
        </Text>
      ) : dismissed ? (
        <Text variant="body-s" className="text-fg-muted">
          Left as it was.
        </Text>
      ) : (
        <>
          {run.data || run.isError ? (
            <Text variant="body-s" className="text-danger">
              {run.data?.message ?? "That didn't save. Try again."}
            </Text>
          ) : null}
          <div className="flex gap-2">
            <Button
              variant="primary"
              className="min-h-11"
              loading={run.isPending}
              onClick={() => run.mutate({ intent })}
            >
              Accept
            </Button>
            <Button
              variant="ghost"
              className="min-h-11"
              disabled={run.isPending}
              onClick={() => setDismissed(true)}
            >
              No thanks
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

function ThinkingIndicator() {
  return (
    <div className="flex items-center gap-2">
      <div className="flex gap-1">
        <span className="bg-fg-muted h-2 w-2 animate-bounce rounded-full [animation-delay:-0.3s]" />
        <span className="bg-fg-muted h-2 w-2 animate-bounce rounded-full [animation-delay:-0.15s]" />
        <span className="bg-fg-muted h-2 w-2 animate-bounce rounded-full" />
      </div>
      <Text variant="body-s" className="text-fg-muted">
        Thinking…
      </Text>
    </div>
  );
}
