"use client";

import { useState } from "react";
import { ArrowUp, Mic } from "lucide-react";
import { cn } from "@myos/ui";
import { parseTask } from "@myos/core/task";
import { useToaster } from "@/lib/framework";
import { useVoice } from "@/lib/interaction/use-voice";
import { useOptionalOffline } from "@/lib/offline";
import { trpc } from "@/lib/trpc/client";

/**
 * The one place to add anything. Type or say it — "call mom tomorrow 6pm", "drank 2 glasses of water",
 * "spent 250 on lunch" — and it lands where it belongs. Unrecognised words become a task, and offline
 * they're queued as one, so nothing typed here is ever lost.
 */
export function AddBox({ onDone, autoFocus }: { onDone?: () => void; autoFocus?: boolean }) {
  const [text, setText] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const toaster = useToaster();
  const offline = useOptionalOffline();
  const utils = trpc.useUtils();

  const add = trpc.interaction.quickAdd.useMutation({
    onSuccess: (res, sent) => {
      if (!res.ok) {
        toaster.warning("Not quite", res.message);
        setText(sent.text);
        return;
      }
      void utils.invalidate();
      if (res.answer) {
        setAnswer(res.answer);
        return;
      }
      toaster.success(res.message);
      onDone?.();
    },
    onError: (e, sent) => {
      setText(sent.text);
      toaster.error("Couldn't add that", e.message);
    },
  });

  const submit = (raw: string) => {
    const value = raw.trim();
    if (!value || add.isPending) return;
    setAnswer(null);
    setText("");
    if (offline && typeof navigator !== "undefined" && !navigator.onLine) {
      const draft = parseTask(value, new Date());
      offline.enqueue(
        "task.create",
        {
          title: draft.title,
          priority: draft.priority,
          ...(draft.dueAt ? { dueAt: draft.dueAt } : {}),
        },
        { label: draft.title },
      );
      toaster.success("Saved on this device", "It syncs when you're back online.");
      onDone?.();
      return;
    }
    add.mutate({ text: value });
  };

  const voice = useVoice(submit);
  const listening = voice.state === "listening";

  return (
    <div className="flex flex-col gap-2">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(text);
        }}
        className="border-border bg-elevated focus-within:border-accent-border flex items-center gap-1 rounded-2xl border p-1.5 pl-4 transition-colors"
      >
        <input
          value={listening ? voice.transcript : text}
          onChange={(e) => setText(e.target.value)}
          readOnly={listening}
          autoFocus={autoFocus}
          enterKeyHint="done"
          maxLength={1000}
          aria-label="Add anything"
          placeholder={listening ? "Listening…" : "Add anything…"}
          className="text-fg placeholder:text-fg-subtle h-11 min-w-0 flex-1 bg-transparent text-base outline-none"
        />
        {voice.supported ? (
          <button
            type="button"
            onClick={() => (listening ? voice.stop() : voice.start())}
            aria-label={listening ? "Stop listening" : "Speak instead of typing"}
            aria-pressed={listening}
            className={cn(
              "focus-visible:ring-ring flex size-11 shrink-0 items-center justify-center rounded-xl outline-none focus-visible:ring-2",
              listening
                ? "bg-accent text-on-accent animate-pulse-soft"
                : "text-fg-muted hover:bg-overlay hover:text-fg",
            )}
          >
            <Mic size={20} aria-hidden />
          </button>
        ) : null}
        <button
          type="submit"
          aria-label="Add"
          disabled={!text.trim() || add.isPending}
          className="bg-accent text-on-accent focus-visible:ring-ring flex size-11 shrink-0 items-center justify-center rounded-xl outline-none transition-opacity focus-visible:ring-2 disabled:opacity-40"
        >
          <ArrowUp size={20} aria-hidden />
        </button>
      </form>
      <p aria-live="polite" className="text-body-s text-fg-muted px-1">
        {answer ??
          (voice.state === "error"
            ? "I couldn't hear that. Check the microphone permission, or type instead."
            : "Try “call mom tomorrow 6pm”, “drank 2 glasses of water” or “spent 250 on lunch”.")}
      </p>
    </div>
  );
}
