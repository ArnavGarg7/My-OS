import { describe, expect, it } from "vitest";
import type { UserPreferences } from "@/server/identity/types";
import { NAV_ITEMS } from "./nav";
import { isOffLimits, navFor, OPTIONAL_PAGES, START_PAGES } from "./pages";

const viewer = (role: "owner" | "member", extraPages: string[] | null) => ({
  role,
  preferences: { extraPages } as UserPreferences,
});
const hrefs = (v: Parameters<typeof navFor>[0]) => navFor(v).items.map((i) => i.href);

describe("who sees which pages", () => {
  it("the owner keeps every page", () => {
    expect(navFor(viewer("owner", null)).items).toEqual(NAV_ITEMS);
  });

  it("a new person sees the everyday pages plus settings", () => {
    expect(new Set(hrefs(viewer("member", [])))).toEqual(
      new Set([...START_PAGES, "/settings", "/notifications", "/privacy"]),
    );
  });

  it("switching a page on adds it, and an owner-only page can't be switched on", () => {
    const seen = hrefs(viewer("member", ["/planner", "/connectors", "/vault"]));
    expect(seen).toContain("/planner");
    expect(seen).not.toContain("/connectors");
    expect(seen).not.toContain("/vault");
  });

  it("a member with no choice saved is treated as new, never as the owner", () => {
    expect(hrefs(viewer("member", null))).toEqual(hrefs(viewer("member", [])));
    expect(hrefs(null)).toEqual(hrefs(viewer("member", [])));
  });

  it("owner-only addresses are off limits to members only", () => {
    expect(isOffLimits(viewer("member", []), "/chief/chat")).toBe(true);
    expect(isOffLimits(viewer("member", []), "/ai/settings")).toBe(true);
    expect(isOffLimits(viewer("member", []), "/planner")).toBe(false);
    expect(isOffLimits(viewer("owner", null), "/chief/chat")).toBe(false);
    for (const page of OPTIONAL_PAGES) {
      expect(isOffLimits(viewer("member", []), page.href)).toBe(false);
    }
  });
});
