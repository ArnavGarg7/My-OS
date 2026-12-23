import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../task/service", () => ({
  list: vi.fn(async () => [
    {
      id: "1",
      title: "Submit DBMS assignment",
      status: "not_started",
      priority: "high",
      dueAt: "2026-07-13T12:00:00Z",
      completedAt: null,
      estimatedMinutes: 45,
    },
    {
      id: "2",
      title: "Finished thing",
      status: "completed",
      priority: "low",
      dueAt: null,
      completedAt: "2026-07-15T06:00:00Z",
      estimatedMinutes: null,
    },
  ]),
}));
vi.mock("../calendar/service", () => ({ list: vi.fn(async () => []) }));
vi.mock("../goal/service", () => ({ list: vi.fn(async () => []) }));
vi.mock("../life/summary", () => ({ checklist: vi.fn(async () => null) }));
vi.mock("../interaction/service", () => ({ whenLabel: (iso: string) => iso }));
vi.mock("./providers", () => ({ createEnvProviders: () => ({}) }));

import { askAi, readAnswer } from "./ask";

const db = {} as never;
const NOW = new Date("2026-07-15T12:00:00Z");
const client = (text: string) => ({
  generate: vi.fn(async (_input: { messages: { role: string; content: string }[] }) => ({
    text,
    finishReason: "stop" as const,
    usage: { inputTokens: 1, outputTokens: 1, cachedTokens: 0 },
  })),
});
const ask = (clients: Record<string, unknown>) =>
  askAi(db, "Asia/Kolkata", [], "what is late?", NOW, clients as never);

describe("askAi", () => {
  it("returns null, not a made-up answer, when no provider has a key", async () => {
    expect(await ask({})).toBeNull();
  });

  it("really calls the provider, with open tasks marked overdue and finished ones left out", async () => {
    const groq = client('{"reply":"Your DBMS assignment is late.","action":null}');
    expect(await ask({ groq })).toMatchObject({
      provider: "groq",
      reply: "Your DBMS assignment is late.",
    });
    const system = groq.generate.mock.calls[0]![0].messages[0]!.content;
    expect(system).toMatch(/Submit DBMS assignment.*OVERDUE/);
    expect(system).not.toContain("Finished thing");
  });

  it("falls to the next provider and names the one that answered", async () => {
    const groq = { generate: vi.fn(async () => Promise.reject(new Error("429"))) };
    const gemini = client('{"reply":"Hi","action":null}');
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await ask({ groq, gemini }))?.provider).toBe("gemini");
  });
});

describe("readAnswer", () => {
  it("keeps a valid action and drops one that breaks the rules", () => {
    expect(
      readAnswer('```json\n{"reply":"Sure","action":{"kind":"log_water","amountMl":500}}\n```')
        ?.action,
    ).toEqual({ kind: "log_water", amountMl: 500 });
    expect(readAnswer('{"reply":"Sure","action":{"kind":"delete_everything"}}')).toEqual({
      reply: "Sure",
      action: null,
    });
  });
});
