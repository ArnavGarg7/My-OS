import { describe, expect, it } from "vitest";
import { cn } from "./cn";

describe("cn", () => {
  it("joins truthy class names", () => {
    expect(cn("a", "b")).toBe("a b");
  });

  it("drops falsy values", () => {
    expect(cn("a", false, null, undefined, "b")).toBe("a b");
  });

  it("keeps a text colour next to one of our font sizes", () => {
    expect(cn("text-on-accent", "text-body-s")).toBe("text-on-accent text-body-s");
    expect(cn("text-heading-s", "text-fg-muted")).toBe("text-heading-s text-fg-muted");
    expect(cn("text-body-s", "text-body-m")).toBe("text-body-m");
  });

  it("resolves conflicting Tailwind utilities (last wins)", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
  });
});
