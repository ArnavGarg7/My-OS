"use client";

import { useMemo } from "react";
import { useIdentity } from "@/lib/identity";
import { navFor, type VisibleNav } from "./pages";

/** The pages this person sees, and whether they are the owner of this install. */
export function useNav(): VisibleNav & { isOwner: boolean; hasAi: boolean } {
  const { identity } = useIdentity();
  return useMemo(
    () => ({
      ...navFor(identity),
      isOwner: identity?.role === "owner",
      hasAi: identity?.hasAi ?? false,
    }),
    [identity],
  );
}
