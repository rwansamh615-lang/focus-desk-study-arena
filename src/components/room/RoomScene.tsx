import { Crosshair, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import classroomWall from "@/assets/classroom-wall.webp";
import { DeskSeat, type DeskOccupant } from "@/components/room/DeskSeat";
import { Leaderboard } from "@/components/room/Leaderboard";
import type { RoomProfile, RoomSeat } from "@/hooks/use-room";
import { firstEmptySeat, pageOfSeat, PAGE_COUNT, seatsOnPage } from "@/lib/seat-grid";
import { rankLeaderboard, SEAT_COUNT } from "@/lib/study";

interface RoomSceneProps {
  seats: RoomSeat[];
  profiles: RoomProfile[];
  currentUserId: string;
  /** Server-adjusted current time in ms. */
  now: number;
  pendingSeat: number | null;
  onSit: (seatNumber: number) => void;
  /** Seat the page selector should scroll to; null clears the request. */
  jumpToSeat: number | null;
  onJumpHandled: () => void;
}

function pageLabel(page: number): string {
  const from = page * 96 + 1;
  const to = Math.min((page + 1) * 96, SEAT_COUNT);
  return `المكاتب ${from}–${to}`;
}

/** The classroom: wall with the leaderboard, then pages of desks on the floor. */
export function RoomScene({
  seats,
  profiles,
  currentUserId,
  now,
  pendingSeat,
  onSit,
  jumpToSeat,
  onJumpHandled,
}: RoomSceneProps) {
  const [page, setPage] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null);

  // The room page asks to jump to a seat (e.g. "my desk"); show its page once.
  const requestedPage = jumpToSeat === null ? null : pageOfSeat(jumpToSeat);
  useEffect(() => {
    if (requestedPage === null) return;
    setPage(requestedPage);
    onJumpHandled();
  }, [requestedPage, onJumpHandled]);

  const profileById = new Map(profiles.map((p) => [p.id, p]));
  const seatByNumber = new Map(seats.map((s) => [s.seat_number, s]));
  const mySeat = seats.find((s) => s.user_id === currentUserId) ?? null;
  const iAmSeated = mySeat !== null;
  const board = rankLeaderboard(profiles, seats, now);
  const visibleSeats = seatsOnPage(page);

  const jumpToEmpty = () => {
    if (iAmSeated) return;
    const empty = firstEmptySeat(seats.map((s) => s.seat_number), 1);
    if (empty === null) return;
    setPage(pageOfSeat(empty));
    gridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const mySeatPage = mySeat ? pageOfSeat(mySeat.seat_number) : null;

  return (
    <div className="room-floor min-h-full">
      <div className="relative h-[290px] overflow-hidden sm:h-[340px] lg:h-[400px]">
        <img
          src={classroomWall}
          alt="جدار فصل دافئ بنوافذ عالية ورفوف كتب ومصابيح"
          width={1904}
          height={816}
          fetchPriority="high"
          className="size-full object-cover object-left"
        />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-linear-to-b from-transparent to-floor" aria-hidden />
        <div className="absolute top-3 left-3 sm:top-5 sm:left-6">
          <Leaderboard entries={board} currentUserId={currentUserId} />
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-3 pb-10 sm:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-floor/70 px-3 py-2 backdrop-blur-sm">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              aria-label="الصفحة السابقة من المكاتب"
              className="cursor-pointer rounded-full bg-espresso p-1.5 text-espresso-foreground transition-colors hover:bg-espresso/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight className="size-4" />
            </button>
            <select
              value={page}
              onChange={(e) => setPage(Number(e.target.value))}
              aria-label="اختر صفحة المكاتب"
              className="cursor-pointer rounded-full border border-floor-deep bg-espresso px-3 py-1.5 text-xs font-bold text-espresso-foreground outline-hidden"
            >
              {Array.from({ length: PAGE_COUNT }, (_, p) => (
                <option key={p} value={p}>
                  {pageLabel(p)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(PAGE_COUNT - 1, p + 1))}
              disabled={page === PAGE_COUNT - 1}
              aria-label="الصفحة التالية من المكاتب"
              className="cursor-pointer rounded-full bg-espresso p-1.5 text-espresso-foreground transition-colors hover:bg-espresso/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="size-4" />
            </button>
            {mySeat !== null && mySeatPage !== null && page !== mySeatPage && (
              <button
                type="button"
                onClick={() => setPage(mySeatPage)}
                className="cursor-pointer rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                مكتبك ({mySeat.seat_number})
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={jumpToEmpty}
            disabled={iAmSeated}
            className={
              iAmSeated
                ? "flex cursor-not-allowed items-center gap-1.5 rounded-full bg-espresso-foreground/10 px-3 py-1.5 text-xs font-bold text-espresso-foreground/50"
                : "flex cursor-pointer items-center gap-1.5 rounded-full bg-glow px-3 py-1.5 text-xs font-bold text-espresso transition-colors hover:bg-glow/90"
            }
          >
            <Crosshair className="size-4" />
            {iAmSeated ? "أنت جالس بالفعل" : "اقفز إلى أول مكتب فارغ"}
          </button>
        </div>

        <div ref={gridRef} className="grid grid-cols-2 items-end gap-x-3 gap-y-6 sm:grid-cols-4 sm:gap-x-5 lg:grid-cols-6 lg:gap-y-8">
          {visibleSeats.map((seatNumber) => {
            const seat = seatByNumber.get(seatNumber);
            const profile = seat ? profileById.get(seat.user_id) : undefined;
            const occupant: DeskOccupant | null = seat
              ? {
                  name: profile?.display_name ?? "طالب",
                  subject: profile?.subject ?? "…",
                  statusNote: profile?.status_note?.trim() ? profile.status_note.trim() : null,
                  avatar: profile?.avatar ?? "female",
                  startedAt: seat.started_at,
                  isMe: seat.user_id === currentUserId,
                }
              : null;
            return (
              <DeskSeat
                key={seatNumber}
                seatNumber={seatNumber}
                occupant={occupant}
                now={now}
                canSit={!iAmSeated}
                busy={pendingSeat === seatNumber}
                onSit={onSit}
              />
            );
          })}
        </div>
        <p className="mt-6 text-center text-xs text-espresso-foreground/60">
          {SEAT_COUNT} مكتبًا موزعة على {PAGE_COUNT} صفحات — استخدم زر القفز للوصول لأول مكتب فارغ بسرعة.
        </p>
      </div>
    </div>
  );
}
