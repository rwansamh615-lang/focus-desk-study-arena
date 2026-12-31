import { SEAT_COUNT } from "@/lib/study";

/**
 * Seats 1..1000 on a page grid: 4 columns on phones, 6 on small tablets, 8 on desktop.
 * The room is shown in pages of `SEATS_PER_PAGE` desks with instant page navigation,
 * which keeps the DOM small (a thousand live timers would stutter).
 */
export const SEATS_PER_PAGE = 96;

export function seatsOnPage(page: number): number[] {
  const start = page * SEATS_PER_PAGE + 1;
  const end = Math.min(start + SEATS_PER_PAGE - 1, SEAT_COUNT);
  const seats: number[] = [];
  for (let n = start; n <= end; n++) seats.push(n);
  return seats;
}

export const PAGE_COUNT = Math.ceil(SEAT_COUNT / SEATS_PER_PAGE);

/** 1-based page holding this seat. */
export function pageOfSeat(seatNumber: number): number {
  return Math.floor((seatNumber - 1) / SEATS_PER_PAGE);
}

/** 1-based index of the first seat ≥ n that is not in `occupied`, or null. */
export function firstEmptySeat(
  occupied: Iterable<number>,
  from: number = 1,
): number | null {
  const taken = new Set(occupied);
  for (let n = Math.max(1, from); n <= SEAT_COUNT; n++) {
    if (!taken.has(n)) return n;
  }
  return null;
}
