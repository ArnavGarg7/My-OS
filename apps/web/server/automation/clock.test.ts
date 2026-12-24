import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeRule } from "@myos/core/automation";

const h = vi.hoisted(() => ({
  rules: vi.fn(),
  events: vi.fn(),
  fire: vi.fn(),
  seedBuiltins: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("./repository", () => ({ list: h.rules }));
vi.mock("./service", () => ({ fire: h.fire, seedBuiltins: h.seedBuiltins }));
vi.mock("../calendar/service", () => ({ list: h.events }));

import { tick } from "./clock";

const db = {} as never;
const prefs = {
  timezone: "Asia/Kolkata",
  preferredStartOfDay: "07:00",
  preferredEndOfDay: "22:00",
};
const minute = (iso: string) => Math.floor(Date.parse(iso) / 60_000);
const fired = () => h.fire.mock.calls.map((c) => (c[1] as { event: string }).event);

beforeEach(() => {
  vi.clearAllMocks();
  h.fire.mockResolvedValue([{}]);
  h.events.mockResolvedValue([]);
  h.rules.mockResolvedValue([
    makeRule({ id: "t", status: "enabled", trigger: { kind: "time", event: "daily 07:00" } }),
    makeRule({
      id: "c",
      status: "enabled",
      trigger: { kind: "calendar", event: "calendar.meeting_started" },
    }),
  ]);
});

describe("tick", () => {
  it("fires a daily rule at its minute in the owner's time zone, once", async () => {
    const at = "2026-12-24T01:30:20Z"; // 07:00 in India
    await tick(db, prefs, new Date(at), minute(at) - 1);
    expect(fired()).toEqual(["daily 07:00"]);
    h.fire.mockClear();
    await tick(db, prefs, new Date("2026-12-24T01:30:50Z"), minute(at));
    await tick(db, prefs, new Date("2026-12-24T01:31:20Z"), minute(at));
    expect(h.fire).not.toHaveBeenCalled();
  });

  it("catches up on a missed minute but not on a missed morning", async () => {
    await tick(db, prefs, new Date("2026-12-24T01:33:00Z"), minute("2026-12-24T01:28:00Z"));
    expect(fired()).toEqual(["daily 07:00"]);
    h.fire.mockClear();
    await tick(db, prefs, new Date("2026-12-24T06:00:00Z"), minute("2026-12-24T01:28:00Z"));
    expect(h.fire).not.toHaveBeenCalled();
  });

  it("fires when a timed calendar event starts, and ignores all-day ones", async () => {
    const event = { title: "Lab", status: "confirmed", endAt: "2026-12-24T06:00:00Z" };
    h.events.mockResolvedValue([
      { ...event, allDay: false, startAt: "2026-12-24T05:00:00Z" },
      { ...event, allDay: true, startAt: "2026-12-24T05:00:00Z" },
    ]);
    const at = "2026-12-24T05:00:10Z";
    await tick(db, prefs, new Date(at), minute(at) - 1);
    expect(fired()).toEqual(["calendar.meeting_started"]);
  });
});
