"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, SkipForward } from "lucide-react";
import { Button, Text } from "@myos/ui";
import {
  DEFAULT_POMODORO,
  advance,
  phaseMinutes,
  startState,
  type PomodoroState,
} from "@myos/core/interaction";
import { trpc } from "@/lib/trpc/client";
import { useToaster } from "@/lib/framework";
import { useOptionalTimeline } from "@/lib/timeline";
import type { UseFocus } from "./use-focus";

/**
 * Pomodoro (Stage 9). Extends the EXISTING Focus engine — it does NOT add a second timer.
 * A WORK phase is a real Focus session (focus.start/complete), so it produces genuine
 * session data + task actual-minutes; breaks are local countdowns (not sessions). The
 * countdown is timestamp-based (deadline − now), so it stays accurate across tab
 * backgrounding/sleep/offline, matching the Focus engine's own semantics.
 *
 * Because /focus also renders the manual FocusWorkspace and the OS allows only ONE active
 * session at a time, both surfaces share the same `focus` controller: the Pomodoro refuses
 * to start over a session it doesn't own (no silent abandon), keeps the workspace in sync
 * (invalidate on start), and resets itself if its session is ended from the workspace.
 */
const config = DEFAULT_POMODORO;

export function PomodoroCard({ focus }: { focus: UseFocus }) {
  const toaster = useToaster();
  const utils = trpc.useUtils();
  const timeline = useOptionalTimeline();
  const [pomo, setPomo] = useState<PomodoroState>(startState);
  const [deadline, setDeadline] = useState<number | null>(null); // epoch ms
  const [pausedRemaining, setPausedRemaining] = useState<number | null>(null); // ms, when paused
  const [remaining, setRemaining] = useState<number>(phaseMinutes(pomo.phase, config) * 60_000);
  const sessionIdRef = useRef<string | null>(null);

  const start = trpc.focus.start.useMutation();
  const complete = trpc.focus.complete.useMutation();
  const pauseM = trpc.focus.pause.useMutation();
  const resumeM = trpc.focus.resume.useMutation();

  const running = deadline !== null && pausedRemaining === null;

  // A session started (or now owned) by the manual workspace — not this card.
  const externalActive = focus.active != null && focus.active.id !== sessionIdRef.current;

  // If our work session is ended/replaced from the workspace, stop our countdown so the two
  // surfaces never disagree (we'd otherwise tick against a completed session and error on complete).
  useEffect(() => {
    const ours = sessionIdRef.current;
    if (!ours || pomo.phase !== "work") return;
    if (focus.active?.id === ours) return; // still ours
    sessionIdRef.current = null;
    setDeadline(null);
    setPausedRemaining(null);
    setRemaining(phaseMinutes(pomo.phase, config) * 60_000);
    toaster.info("Pomodoro paused", "The focus session was ended from the workspace.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus.active?.id]);

  // Timestamp-based tick — display only; truth is the deadline.
  useEffect(() => {
    if (!running || deadline === null) return;
    const tick = () => {
      const left = deadline - Date.now();
      setRemaining(Math.max(0, left));
      if (left <= 0) onPhaseComplete();
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, deadline]);

  const beginPhase = (state: PomodoroState) => {
    const ms = phaseMinutes(state.phase, config) * 60_000;
    setRemaining(ms);
    setPausedRemaining(null);
    if (state.phase === "work") {
      start.mutate(
        { type: "focus", plannedMinutes: config.workMinutes },
        {
          onSuccess: (session) => {
            sessionIdRef.current = session.id;
            setDeadline(Date.now() + ms);
            // Keep the manual workspace in sync — it now shows THIS session as active
            // instead of a second, conflicting "start" surface.
            void utils.focus.invalidate();
          },
          onError: (e) => toaster.error("Couldn't start focus", e.message),
        },
      );
    } else {
      sessionIdRef.current = null;
      setDeadline(Date.now() + ms);
    }
  };

  const onPhaseComplete = () => {
    setDeadline(null);
    if (pomo.phase === "work" && sessionIdRef.current) {
      complete.mutate(
        { sessionId: sessionIdRef.current },
        { onSuccess: () => void utils.focus.invalidate() },
      );
      // From the deadline, not `remaining`: the timer calls this with an old copy of the state.
      const left = pausedRemaining ?? (deadline === null ? 0 : Math.max(0, deadline - Date.now()));
      const minutes = Math.round((config.workMinutes * 60_000 - left) / 60_000);
      if (minutes > 0) {
        timeline.emit({
          kind: "focus.completed",
          source: "focus",
          title: `Focused for ${minutes}m`,
          meta: { focusMinutes: minutes },
        });
      }
      toaster.success("Round done", "Time for a break.");
    }
    const next = advance(pomo, config);
    setPomo(next);
    setRemaining(phaseMinutes(next.phase, config) * 60_000);
    // Auto-start breaks; wait for the user to start the next work phase (consent).
    if (next.phase !== "work") beginPhase(next);
  };

  const pause = () => {
    if (deadline === null) return;
    setPausedRemaining(Math.max(0, deadline - Date.now()));
    setDeadline(null);
    // Pause the real Focus session too (its timer is timestamp-based), so recorded minutes stay honest.
    if (pomo.phase === "work" && sessionIdRef.current)
      pauseM.mutate({ sessionId: sessionIdRef.current });
  };
  const resume = () => {
    if (pausedRemaining === null) return;
    setDeadline(Date.now() + pausedRemaining);
    setPausedRemaining(null);
    if (pomo.phase === "work" && sessionIdRef.current)
      resumeM.mutate({ sessionId: sessionIdRef.current });
  };

  const skip = () => onPhaseComplete();

  const mm = Math.floor(remaining / 60_000);
  const ss = Math.floor((remaining % 60_000) / 1000);
  const idle = deadline === null && pausedRemaining === null;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-5 text-center">
      <div className="flex flex-col items-center gap-1" aria-live="polite">
        <Text variant="body-m" tone={pomo.phase === "work" ? "default" : "muted"}>
          {pomo.phase === "work" ? `Round ${pomo.completedWorkCycles + 1}` : "Break"}
        </Text>
        <Text variant="display-l" className="tabular-nums">
          {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
        </Text>
      </div>
      <Text variant="body-s" tone="muted">
        {externalActive
          ? "A session is already running. Finish it first."
          : `${config.workMinutes} minutes of work, ${config.shortBreakMinutes} minutes off, and a longer ${config.longBreakMinutes}-minute break now and then.`}
      </Text>
      <div className="flex w-full items-center gap-2">
        {idle ? (
          <Button
            size="lg"
            className="flex-1"
            onClick={() => beginPhase(pomo)}
            disabled={start.isPending || externalActive}
          >
            <Play size={16} aria-hidden /> {pomo.phase === "work" ? "Start" : "Start break"}
          </Button>
        ) : (
          <>
            <Button
              size="lg"
              className="flex-1"
              variant={running ? "secondary" : "primary"}
              onClick={running ? pause : resume}
            >
              {running ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
              {running ? "Pause" : "Resume"}
            </Button>
            <Button size="lg" variant="ghost" onClick={skip}>
              <SkipForward size={16} aria-hidden /> Skip
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
