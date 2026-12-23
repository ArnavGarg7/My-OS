"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@myos/ui";

export interface PageTab {
  value: string;
  label: string;
  content: ReactNode;
}

/**
 * Tabs for a page with many sections: the everyday ones stay visible, the rest sit under "More".
 * A section opened from More joins the row, so you can always see where you are.
 */
export function PageTabs({ main, more = [] }: { main: PageTab[]; more?: PageTab[] }) {
  const [value, setValue] = useState(main[0]?.value ?? "");
  const row = useRef<HTMLDivElement>(null);

  // On a phone the chosen tab can sit outside the visible part of the row.
  useEffect(() => {
    const el = row.current;
    const tab = el?.querySelector<HTMLElement>('[data-state="active"]');
    if (!el || !tab) return;
    const right = tab.offsetLeft + tab.offsetWidth;
    if (tab.offsetLeft < el.scrollLeft) el.scrollLeft = tab.offsetLeft;
    else if (right > el.scrollLeft + el.clientWidth) el.scrollLeft = right - el.clientWidth;
  }, [value]);

  const opened = more.find((t) => t.value === value);
  const rest = more.filter((t) => t !== opened);

  return (
    <Tabs value={value} onValueChange={setValue}>
      <div className="flex items-center gap-1">
        {/* Only the tabs scroll on a phone, so More never slides out of sight. */}
        <div ref={row} className="relative min-w-0 overflow-x-auto">
          <TabsList>
            {[...main, ...(opened ? [opened] : [])].map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {rest.length > 0 ? (
          <DropdownMenu>
            <DropdownMenuTrigger className="text-body-s text-fg-muted hover:text-fg focus-visible:ring-ring inline-flex h-9 shrink-0 items-center gap-1 rounded-md px-3 font-medium outline-none focus-visible:ring-2">
              More
              <ChevronDown size={14} aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {rest.map((t) => (
                <DropdownMenuItem key={t.value} onSelect={() => setValue(t.value)}>
                  {t.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
      {[...main, ...more].map((t) => (
        <TabsContent key={t.value} value={t.value} className="mt-5">
          {t.content}
        </TabsContent>
      ))}
    </Tabs>
  );
}
