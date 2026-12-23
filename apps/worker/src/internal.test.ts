import { describe, expect, it, vi } from "vitest";
import { callInternal } from "./internal";

const reply = (body: string, init: ResponseInit) =>
  vi.fn(async () => new Response(body, init)) as unknown as typeof fetch;

describe("callInternal", () => {
  it("returns the result when the endpoint confirms it ran", async () => {
    const f = reply('{"status":"ok","delivered":2}', { status: 200 });
    await expect(callInternal("http://web", "/x", "s", f)).resolves.toMatchObject({ delivered: 2 });
  });
  it("fails loudly when redirected to sign-in", async () => {
    const f = reply("", { status: 307, headers: { location: "/sign-in" } });
    await expect(callInternal("http://web", "/x", "s", f)).rejects.toThrow(/307.*sign-in/);
  });
  it("fails when a 200 is not the endpoint's own answer", async () => {
    const f = reply("<html>Sign in</html>", { status: 200 });
    await expect(callInternal("http://web", "/x", "s", f)).rejects.toThrow(/did not confirm/);
  });
});
