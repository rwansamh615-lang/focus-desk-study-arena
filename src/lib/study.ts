/** Number of desks in the room; matches the database rule (1–1,000). */
export const SEAT_COUNT = 1000;

/** Formats a number of seconds as HH:MM:SS. */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/** Whole seconds between a session's start and now, never negative. */
export function elapsedSeconds(startedAt: string, nowMs: number): number {
  return Math.max(0, Math.floor((nowMs - new Date(startedAt).getTime()) / 1000));
}

export interface BoardProfile {
  id: string;
  display_name: string;
  total_seconds: number;
}

export interface BoardSeat {
  user_id: string;
  started_at: string;
}

export interface BoardEntry {
  id: string;
  name: string;
  seconds: number;
  studying: boolean;
}

/**
 * Leaderboard: stored study time plus the session running right now,
 * highest first, limited to the top 10.
 */
export function rankLeaderboard(
  profiles: BoardProfile[],
  seats: BoardSeat[],
  nowMs: number,
  limit = 10,
): BoardEntry[] {
  const running = new Map(seats.map((s) => [s.user_id, elapsedSeconds(s.started_at, nowMs)]));
  const seen = new Set<string>();
  const entries: BoardEntry[] = [];
  for (const p of profiles) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    const live = running.get(p.id);
    entries.push({
      id: p.id,
      name: p.display_name,
      seconds: p.total_seconds + (live ?? 0),
      studying: live !== undefined,
    });
  }
  return entries
    .filter((e) => e.seconds > 0 || e.studying)
    .sort((a, b) => b.seconds - a.seconds || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/** Owner sets a student's total as hours and minutes; stored as whole seconds. */
export function hoursMinutesToSeconds(hours: number, minutes: number): number {
  const h = Number.isFinite(hours) ? Math.max(0, Math.floor(hours)) : 0;
  const m = Number.isFinite(minutes) ? Math.max(0, Math.floor(minutes)) : 0;
  return h * 3600 + m * 60;
}

/** Splits a stored total into the whole hours and minutes the owner edits. */
export function splitHoursMinutes(totalSeconds: number): { hours: number; minutes: number } {
  const s = Math.max(0, Math.floor(totalSeconds));
  return { hours: Math.floor(s / 3600), minutes: Math.floor((s % 3600) / 60) };
}
