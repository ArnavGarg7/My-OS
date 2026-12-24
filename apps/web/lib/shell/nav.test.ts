import { describe, expect, it } from "vitest";
import {
  getNavItem,
  isActiveItem,
  menuHref,
  NAV_HREFS,
  NAV_ITEMS,
  NAV_SECTIONS,
  PAGE_GROUPS,
  resolveActive,
} from "./nav";

describe("nav config", () => {
  it("has the five expected sections in order", () => {
    expect(NAV_SECTIONS.map((s) => s.label)).toEqual([
      "Everyday",
      "Plan",
      "Life",
      "Insights",
      "System",
    ]);
  });

  it("keeps the everyday set to six places", () => {
    expect(NAV_SECTIONS[0]!.items.map((i) => i.label)).toEqual([
      "Today",
      "Tasks",
      "Habits",
      "Calendar",
      "Goals",
      "Journal",
    ]);
  });

  it("defines 26 routes with unique hrefs", () => {
    expect(NAV_ITEMS).toHaveLength(26);
    expect(new Set(NAV_HREFS).size).toBe(26);
  });

  it("gives every item an icon and a description", () => {
    for (const item of NAV_ITEMS) {
      expect(item.icon).toBeTypeOf("object");
      expect(item.description.length).toBeGreaterThan(0);
      expect(item.href.startsWith("/")).toBe(true);
    }
  });

  it("resolves the active item + section from a pathname", () => {
    const resolved = resolveActive("/health");
    expect(resolved?.item.label).toBe("Health");
    expect(resolved?.section.label).toBe("Life");
    expect(resolveActive("/unknown")).toBeNull();
  });

  it("pages that share a place light up the one in the menu", () => {
    expect(resolveActive("/tomorrow")?.item.label).toBe("Planner");
    expect(menuHref("/nutrition")).toBe("/health");
    expect(isActiveItem("/health", "/nutrition")).toBe(true);
    expect(isActiveItem("/health", "/habits")).toBe(false);
    for (const [first, ...others] of PAGE_GROUPS) {
      expect(NAV_HREFS).toContain(first!.href);
      for (const page of others) expect(NAV_HREFS).not.toContain(page.href);
    }
  });

  it("looks items up by href", () => {
    expect(getNavItem("/today").label).toBe("Today");
    expect(() => getNavItem("/nope")).toThrow();
  });
});
