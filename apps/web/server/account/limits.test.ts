import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { Account } from "./accounts";
import { checkLimits } from "./limits";
import { mayUseOwnerKeys, runInScope } from "./scope";

let next = 0;
const account = (over: Partial<Account> = {}, bytes = 1000) =>
  ({
    key: `a${next++}`,
    owner: false,
    email: "x@example.com",
    handle: { sql: async () => [{ bytes: String(bytes) }] },
    ...over,
  }) as unknown as Account;

describe("limits for members", () => {
  it("keeps connectors and the vault for the owner", async () => {
    await expect(checkLimits(account(), "connectors.connect", "mutation")).rejects.toThrow(
      "isn't available",
    );
    await expect(checkLimits(account(), "vault.create", "mutation")).rejects.toThrow();
    await expect(
      checkLimits(account({ owner: true }), "connectors.connect", "mutation"),
    ).resolves.toBeUndefined();
  });

  it("stops a flood of changes and lets go the next minute", async () => {
    const a = account();
    const t = 1_000_000 * 60_000;
    for (let i = 0; i < 240; i++) await checkLimits(a, "task.create", "mutation", t);
    await expect(checkLimits(a, "task.create", "mutation", t)).rejects.toThrow("Wait a minute");
    await expect(checkLimits(a, "task.create", "mutation", t + 60_000)).resolves.toBeUndefined();
  });

  it("a full account can still delete things, including itself", async () => {
    const a = account({}, 200 * 1024 * 1024);
    await expect(checkLimits(a, "task.create", "mutation")).rejects.toThrow("full");
    await expect(checkLimits(a, "task.delete", "mutation")).resolves.toBeUndefined();
    await expect(checkLimits(a, "me.deleteAccount", "mutation")).resolves.toBeUndefined();
  });
});

describe("the owner's keys", () => {
  it("only the owner's requests may use them, and an unknown request may not", async () => {
    expect(mayUseOwnerKeys()).toBe(false);
    expect(runInScope({ key: "owner", owner: true }, mayUseOwnerKeys)).toBe(true);
    expect(runInScope({ key: "a1", owner: false }, mayUseOwnerKeys)).toBe(false);
    // Still right after awaiting, and with two people at once.
    const later = async () => {
      await new Promise((r) => setTimeout(r, 5));
      return mayUseOwnerKeys();
    };
    expect(
      await Promise.all([
        runInScope({ key: "owner", owner: true }, later),
        runInScope({ key: "a1", owner: false }, later),
      ]),
    ).toEqual([true, false]);
  });
});
