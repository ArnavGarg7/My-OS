"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@myos/ui";
import { pageGroup } from "@/lib/shell/nav";

/** Tabs between pages that share one place in the menu, such as Health and Food. */
export function PageGroupTabs() {
  const pathname = usePathname();
  const group = pageGroup(pathname);
  if (!group) return null;

  return (
    <nav aria-label="Pages in this section" className="px-4 pt-4 md:px-6">
      <div className="bg-inset inline-flex items-center gap-1 rounded-lg p-1">
        {group.map((page) => {
          const active = pathname === page.href || pathname.startsWith(`${page.href}/`);
          return (
            <Link
              key={page.href}
              href={page.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "text-body-s focus-visible:ring-ring inline-flex min-h-9 items-center rounded-md px-4 font-medium outline-none focus-visible:ring-2",
                active ? "bg-surface text-fg shadow-e1" : "text-fg-muted hover:text-fg",
              )}
            >
              {page.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
