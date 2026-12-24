import { describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({
  value: {
    AUTH_SECRET: "server-secret",
    GEMINI_API_KEY: "server-gemini",
    GROQ_API_KEY: "",
  } as Record<string, string | undefined>,
}));
vi.mock("server-only", () => ({}));
vi.mock("../env", () => ({ getEnv: () => env.value }));

import { currentKeys, openKey, sealKey } from "./keys";
import { runInScope } from "./scope";

describe("own keys", () => {
  it("are sealed for one account and one service", () => {
    const sealed = sealKey("a1", "groq", "gsk_secret_value_1234");
    expect(JSON.stringify(sealed)).not.toContain("secret");
    expect(openKey("a1", "groq", sealed)).toBe("gsk_secret_value_1234");
    expect(openKey("a2", "groq", sealed)).toBeNull();
    expect(openKey("a1", "openai", sealed)).toBeNull();
  });

  it("can't be stored on a server without a secret", () => {
    const before = env.value;
    env.value = {};
    expect(() => sealKey("a1", "groq", "x")).toThrow("can't store keys");
    env.value = before;
  });

  it("a member gets their own keys and never the server's", () => {
    expect(runInScope({ key: "a1", owner: false }, currentKeys)).toEqual({});
    expect(runInScope({ key: "a1", owner: false, keys: { groq: "mine" } }, currentKeys)).toEqual({
      groq: "mine",
    });
  });

  it("the owner gets the server's keys, with their own first", () => {
    expect(runInScope({ key: "owner", owner: true }, currentKeys)).toEqual({
      gemini: "server-gemini",
    });
    expect(
      runInScope({ key: "owner", owner: true, keys: { gemini: "mine" } }, currentKeys).gemini,
    ).toBe("mine");
  });

  it("a request with no known account gets nothing", () => {
    expect(currentKeys()).toEqual({});
  });
});
