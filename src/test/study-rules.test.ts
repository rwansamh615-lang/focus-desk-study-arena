import { describe, expect, it } from "vitest";

import { FOCUS_GRACE_MS, hasExpired, isAway, secondsLeft } from "@/lib/focus-lock";
import { formatDuration, rankLeaderboard } from "@/lib/study";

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
