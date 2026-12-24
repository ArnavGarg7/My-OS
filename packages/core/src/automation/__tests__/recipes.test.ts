import { describe, expect, it } from "vitest";
import {
  RECIPE_ACTIONS,
  RECIPE_SUGGESTIONS,
  RECIPE_TRIGGERS,
  dailyTime,
  describeRule,
  recipeDraft,
} from "../recipes";
import { validateAutomation } from "../validation";

describe("recipes", () => {
  it("every combination it allows is a valid rule", () => {
    for (const t of RECIPE_TRIGGERS) {
      for (const a of RECIPE_ACTIONS) {
        const draft = recipeDraft({ trigger: t.key, time: "08:00", action: a.key, text: "x" });
        if (draft) expect(validateAutomation(draft).issues).toEqual([]);
        else expect(a.notAfter).toContain(t.kind);
      }
    }
  });

  it("needs the time or the text when the sentence asks for one", () => {
    expect(recipeDraft({ trigger: "time", action: "plan" })).toBeNull();
    expect(recipeDraft({ trigger: "task-done", action: "remind", text: " " })).toBeNull();
  });

  it("reads back as a sentence", () => {
    const d = recipeDraft({ trigger: "task-done", action: "remind", text: "take a break" })!;
    expect(describeRule(d)).toBe("When I finish a task, remind me: Take a break");
    expect(dailyTime("daily 07:05")).toBe("07:05");
    expect(dailyTime("task.completed")).toBeNull();
  });

  it("suggests only finished rules", () => {
    for (const s of RECIPE_SUGGESTIONS) expect(validateAutomation(s.draft).valid).toBe(true);
  });
});
