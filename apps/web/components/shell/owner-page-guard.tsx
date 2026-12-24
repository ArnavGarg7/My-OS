"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useIdentity } from "@/lib/identity";
import { isOffLimits } from "@/lib/shell/pages";

/** Sends members who land on an owner-only page (an old link, a typed address) back to Today. */
export function OwnerPageGuard({ children }: { children: ReactNode }) {
  const { identity } = useIdentity();
  const pathname = usePathname();
  const router = useRouter();
  const offLimits = isOffLimits(identity, pathname);

  useEffect(() => {
    if (offLimits) router.replace("/today");
  }, [offLimits, router]);

  return offLimits ? null : <>{children}</>;
}
