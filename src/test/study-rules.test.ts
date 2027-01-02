import { describe, expect, it } from "vitest";

import { ADHKAR, BOARD_DUAS, DHIKR_EVERY_MS, DUA_ROTATE_MS, pickRotating, rotationSlot } from "@/lib/adhkar";
import { FOCUS_GRACE_MS, hasExpired, isAway, secondsLeft } from "@/lib/focus-lock";
import { formatDuration, hoursMinutesToSeconds, rankLeaderboard, splitHoursMinutes } from "@/lib/study";

describe("study timer", () => {
  it("shows time as HH:MM:SS", () => {
    expect(formatDuration(0)).toBe("00:00:00");
    expect(formatDuration(3725)).toBe("01:02:05");
    expect(formatDuration(360000)).toBe("100:00:00");
  });
});

describe("leaderboard", () => {
  const start = "2026-12-30T10:00:00.000Z";
  const now = new Date("2026-12-30T10:30:00.000Z").getTime();

  it("ranks by total study time including the running session", () => {
    const board = rankLeaderboard(
      [
        { id: "a", display_name: "Ava", total_seconds: 3600 },
        { id: "b", display_name: "Bilal", total_seconds: 2400 },
      ],
      [{ user_id: "b", started_at: start }],
      now,
    );
    expect(board.map((e) => e.id)).toEqual(["b", "a"]);
    expect(board[0]?.seconds).toBe(2400 + 1800);
    expect(board[0]?.studying).toBe(true);
  });

  it("shows only the top 10", () => {
    const profiles = Array.from({ length: 14 }, (_, i) => ({
      id: `u${i}`,
      display_name: `Student ${i}`,
      total_seconds: (i + 1) * 60,
    }));
    const board = rankLeaderboard(profiles, [], now);
    expect(board).toHaveLength(10);
    expect(board[0]?.id).toBe("u13");
  });
});

describe("focus lock", () => {
  it("gives a 10 second warning before the seat is lost", () => {
    expect(FOCUS_GRACE_MS).toBe(10_000);
    const deadline = 50_000 + FOCUS_GRACE_MS;
    expect(secondsLeft(50_000, deadline)).toBe(10);
    expect(hasExpired(deadline - 1, deadline)).toBe(false);
    expect(hasExpired(deadline, deadline)).toBe(true);
  });

  it("counts a hidden tab or an unfocused window as away", () => {
    expect(isAway("hidden", true)).toBe(true);
    expect(isAway("visible", false)).toBe(true);
    expect(isAway("visible", true)).toBe(false);
  });
});

describe("owner time adjustment", () => {
  it("turns hours and minutes into stored seconds", () => {
    expect(hoursMinutesToSeconds(2, 30)).toBe(9000);
    expect(hoursMinutesToSeconds(0, 0)).toBe(0);
    expect(hoursMinutesToSeconds(-3, Number.NaN)).toBe(0);
  });

  it("shows a stored total as hours and minutes", () => {
    expect(splitHoursMinutes(9059)).toEqual({ hours: 2, minutes: 30 });
  });
});

describe("board duas and dhikr reminders", () => {
  it("changes the board duas every 5 minutes and sends a dhikr every 10", () => {
    expect(DUA_ROTATE_MS).toBe(5 * 60_000);
    expect(DHIKR_EVERY_MS).toBe(10 * 60_000);
    expect(rotationSlot(DUA_ROTATE_MS - 1, DUA_ROTATE_MS)).toBe(0);
    expect(rotationSlot(DUA_ROTATE_MS, DUA_ROTATE_MS)).toBe(1);
  });

  it("shows two different duas per period and moves on in the next one", () => {
    const first = pickRotating(BOARD_DUAS, 0, 2);
    const second = pickRotating(BOARD_DUAS, 1, 2);
    expect(first).toHaveLength(2);
    expect(first[0]).not.toBe(first[1]);
    expect(second[0]).not.toBe(first[0]);
    expect(pickRotating(ADHKAR, ADHKAR.length)[0]).toBe(ADHKAR[0]);
  });
});
