"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronRight, Pin, PinOff } from "lucide-react";
import { MonoLabel } from "@myos/ui";
import { getNavItem, isActiveItem, menuHref } from "@/lib/shell/nav";
import { useNav } from "@/lib/shell/use-nav";
import { usePins } from "@/lib/shell/use-pins";
import { SidebarNavItem } from "./sidebar-nav-item";

export interface SidebarContentProps {
  collapsed: boolean;
  onNavigate?: (() => void) | undefined;
}

const STORE_KEY = "myos.sidebar.sections.v2";
/** Remembered open/closed state of the "More" drawer, alongside the sections inside it. */
const MORE = "More";

function sectionHasActive(items: { href: string }[], pathname: string): boolean {
  return items.some((it) => isActiveItem(it.href, pathname));
}

/** Hover-revealed pin/unpin control overlaid on a sidebar row (expanded mode only). */
function PinToggle({
  href,
  pinned,
  onToggle,
}: {
  href: string;
  pinned: boolean;
  onToggle: (href: string) => void;
}) {
  return (
    <button
      type="button"
      aria-label={pinned ? "Unpin from top" : "Pin to top"}
      title={pinned ? "Unpin from top" : "Pin to top"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggle(href);
      }}
      className={`text-fg-subtle hover:text-fg hover:bg-overlay focus-visible:ring-ring absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 outline-none transition-opacity focus-visible:opacity-100 focus-visible:ring-1 ${
        pinned ? "opacity-60" : "opacity-0 group-hover:opacity-100"
      }`}
    >
      {pinned ? <PinOff size={12} aria-hidden /> : <Pin size={12} aria-hidden />}
    </button>
  );
}

/**
 * The nav body, shared by the desktop sidebar and the phone drawer. The everyday places are always
 * there; everything else sits behind "More", in sections that remember whether you left them open.
 * Anything used often can be pinned to the top.
 */
export function SidebarContent({ collapsed, onNavigate }: SidebarContentProps) {
  const pathname = usePathname();
  const { everyday, more, items, short } = useNav();
  const { pinned, toggle: togglePin, isPinned } = usePins();

  const [open, setOpen] = useState<Record<string, boolean>>({});

  // Restore the remembered open/closed choice (per-viewer, best-effort).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) setOpen((prev) => ({ ...prev, ...(JSON.parse(raw) as Record<string, boolean>) }));
    } catch {
      /* storage unavailable — defaults are fine */
    }
  }, []);

  // Always reveal the section that contains the current page.
  useEffect(() => {
    const active = more.find((s) => sectionHasActive(s.items, pathname));
    if (active) setOpen((prev) => ({ ...prev, [MORE]: true, [active.label]: true }));
  }, [pathname, more]);

  const toggle = (label: string) =>
    setOpen((prev) => {
      const next = { ...prev, [label]: !prev[label] };
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });

  // Icon-rail mode: just the everyday pages. Expanding the sidebar reveals the rest.
  if (collapsed) {
    return (
      <nav aria-label="Primary" className="flex-1 space-y-0.5 overflow-y-auto px-2 py-2">
        {everyday.map((item) => (
          <SidebarNavItem key={item.href} item={item} collapsed onNavigate={onNavigate} />
        ))}
      </nav>
    );
  }

  // Resolve pinned hrefs to nav items, skipping any that no longer exist. A page that has moved in with
  // another counts as that one.
  const pinnedItems = [...new Set(pinned.map(menuHref))]
    .map((href) => {
      try {
        return getNavItem(href);
      } catch {
        return null;
      }
    })
    .filter((item): item is ReturnType<typeof getNavItem> => item !== null)
    .filter((item) => items.some((visible) => visible.href === item.href));

  // Every pin that leads to this place, including one saved under an older address.
  const unpin = (href: string) =>
    pinned.filter((pin) => menuHref(pin) === href).forEach((pin) => togglePin(pin));

  return (
    <nav aria-label="Primary" className="flex-1 space-y-3 overflow-y-auto px-2 py-2">
      {pinnedItems.length > 0 ? (
        <div className="space-y-1">
          <div className="px-2.5 py-1.5">
            <MonoLabel tone="subtle" aria-hidden>
              Pinned
            </MonoLabel>
          </div>
          <div className="space-y-0.5">
            {pinnedItems.map((item) => (
              <div key={item.href} className="group relative">
                <SidebarNavItem item={item} collapsed={false} onNavigate={onNavigate} />
                <PinToggle href={item.href} pinned onToggle={unpin} />
              </div>
            ))}
          </div>
          <div aria-hidden className="bg-border mx-2.5 mt-2 h-px" />
        </div>
      ) : null}
      <div className="space-y-0.5">
        {everyday.map((item) => (
          <SidebarNavItem key={item.href} item={item} collapsed={false} onNavigate={onNavigate} />
        ))}
      </div>
      {short
        ? more.map((section) => (
            <div key={section.label} className="border-border space-y-0.5 border-t pt-3">
              {section.items.map((item) => (
                <SidebarNavItem
                  key={item.href}
                  item={item}
                  collapsed={false}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          ))
        : null}
      <button
        type="button"
        onClick={() => toggle(MORE)}
        aria-expanded={open[MORE] ?? false}
        className={`text-fg-muted hover:bg-elevated hover:text-fg focus-visible:ring-ring text-body-m min-h-9 w-full items-center gap-3 rounded-md px-2.5 outline-none focus-visible:ring-2 ${short ? "hidden" : "flex"}`}
      >
        <ChevronDown
          size={16}
          aria-hidden
          className={`transition-transform ${open[MORE] ? "rotate-180" : ""}`}
        />
        More
      </button>
      {(open[MORE] && !short ? more : []).map((section) => {
        const isOpen = open[section.label] ?? false;
        return (
          <div key={section.label} className="space-y-1">
            <button
              type="button"
              onClick={() => toggle(section.label)}
              aria-expanded={isOpen}
              title={section.blurb}
              className="text-fg-subtle hover:text-fg-muted flex w-full items-center justify-between rounded-sm px-2.5 py-1.5"
            >
              <MonoLabel tone="subtle" aria-hidden>
                {section.label}
              </MonoLabel>
              <ChevronRight
                size={12}
                aria-hidden
                className={`transition-transform ${isOpen ? "rotate-90" : ""}`}
              />
            </button>
            {isOpen ? (
              <div className="space-y-0.5">
                {section.items.map((item) => (
                  <div key={item.href} className="group relative">
                    <SidebarNavItem item={item} collapsed={false} onNavigate={onNavigate} />
                    <PinToggle href={item.href} pinned={isPinned(item.href)} onToggle={togglePin} />
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}
