"use client";

import { GlassWater } from "lucide-react";
import { cn } from "@myos/ui";
import { useToaster } from "@/lib/framework";
import { trpc } from "@/lib/trpc/client";

const GLASS_ML = 250;

/** Water as glasses: tap the next empty one to log it. Uses the goal set in Nutrition. */
export function WaterGlasses() {
  const utils = trpc.useUtils();
  const toaster = useToaster();
  const summary = trpc.health.summary.useQuery({});
  const log = trpc.health.logWater.useMutation({
    onSettled: () => {
      void utils.health.invalidate();
      void utils.nutrition.invalidate();
    },
    onError: (e) => toaster.error("That didn't save", e.message),
  });

  const total =
    (summary.data?.hydration.totalMl ?? 0) + (log.isPending ? (log.variables?.amountMl ?? 0) : 0);
  const goal = summary.data?.hydration.goalMl ?? 2500;
  const target = Math.min(16, Math.max(1, Math.ceil(goal / GLASS_ML)));
  const filled = Math.min(target, Math.floor(total / GLASS_ML));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className="text-body-m font-medium">Water</span>
        <span className="text-body-s text-fg-muted tabular-nums">
          {(total / 1000).toFixed(2).replace(/0$/, "")} of {(goal / 1000).toFixed(1)} L
        </span>
      </div>
      <button
        type="button"
        onClick={() => log.mutate({ amountMl: GLASS_ML, source: "water" })}
        disabled={summary.isLoading || log.isPending}
        aria-label={`Log a glass of water. ${filled} of ${target} glasses so far.`}
        className="hover:bg-overlay focus-visible:ring-ring -mx-2 flex min-h-12 flex-wrap items-center gap-1.5 rounded-lg px-2 py-2 outline-none transition-colors focus-visible:ring-2"
      >
        {Array.from({ length: target }, (_, i) => (
          <GlassWater
            key={i}
            size={22}
            aria-hidden
            className={cn(
              "transition-colors",
              i < filled ? "text-info" : i === filled ? "text-fg-muted" : "text-border-strong",
            )}
            {...(i < filled ? { fill: "currentColor", fillOpacity: 0.35 } : {})}
          />
        ))}
      </button>
      <span className="text-body-s text-fg-subtle">Tap to add a glass ({GLASS_ML} ml)</span>
    </div>
  );
}
