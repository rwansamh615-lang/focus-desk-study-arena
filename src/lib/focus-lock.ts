/** How long a seated student may be away before losing the desk. */
export const FOCUS_GRACE_MS = 10_000;

/** Away = the tab is hidden or the window lost focus. */
export function isAway(visibility: DocumentVisibilityState, hasFocus: boolean): boolean {
  return visibility !== "visible" || !hasFocus;
}

export function hasExpired(nowMs: number, deadlineMs: number): boolean {
  return nowMs >= deadlineMs;
}

/** Whole seconds shown in the warning countdown (10 → 0). */
export function secondsLeft(nowMs: number, deadlineMs: number): number {
  return Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000));
}
