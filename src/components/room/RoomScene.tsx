import { Crosshair, ChevronLeft, ChevronRight, Settings } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { DeskSeat, type DeskOccupant } from "@/components/room/DeskSeat";
import { Leaderboard } from "@/components/room/Leaderboard";
import type { RoomProfile, RoomSeat } from "@/hooks/use-room";
import { firstEmptySeat, pageOfSeat, PAGE_COUNT, seatsOnPage } from "@/lib/seat-grid";
import { rankLeaderboard, SEAT_COUNT } from "@/lib/study";

interface RoomSceneProps {
  seats: RoomSeat[];
  profiles: RoomProfile[];
  currentUserId: string;
  now: number;
  pendingSeat: number | null;
  onSit: (seatNumber: number) => void;
  jumpToSeat: number | null;
  onJumpHandled: () => void;
  isAdmin?: boolean;
  onKick?: (userId: string, name: string) => void;
  onOpenProfileEdit?: () => void;
}

function pageLabel(page: number): string {
  const from = page * 96 + 1;
  const to = Math.min((page + 1) * 96, SEAT_COUNT);
  return `المكاتب ${from}-${to}`;
}

export function RoomScene({
  seats,
  profiles,
  currentUserId,
  now,
  pendingSeat,
  onSit,
  jumpToSeat,
  onJumpHandled,
  isAdmin = false,
  onKick,
  onOpenProfileEdit,
}: RoomSceneProps) {
  const [page, setPage] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null);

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
      <div className="relative bg-floor-deep/40 border-b border-espresso/20 px-4 py-6">
        <div className="mx-auto max-w-4xl flex flex-col items-center gap-3">
          {onOpenProfileEdit && (
            <button
              type="button"
              onClick={onOpenProfileEdit}
              className="self-end flex items-center gap-1.5 rounded-full bg-espresso/90 px-3 py-1.5 text-xs font-bold text-espresso-foreground shadow hover:bg-espresso cursor-pointer"
            >
              <Settings className="size-3.5" />
              تعديل بياناتي {isAdmin ? "(المالكة 👑)" : ""}
            </button>
          )}
          <Leaderboard entries={board} currentUserId={currentUserId} />
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-3 pb-10 sm:px-6 pt-4">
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
            {mySeatPage !== null && page !== mySeatPage && (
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

        <div
          ref={gridRef}
          className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-4 sm:gap-x-5 lg:grid-cols-6 lg:gap-y-8"
        >
          {visibleSeats.map((seatNumber) => {
            const seat = seatByNumber.get(seatNumber);
            const profile = seat ? profileById.get(seat.user_id) : undefined;
            const occupant: DeskOccupant | null = seat
              ? {
                  userId: seat.user_id,
                  name: profile?.display_name ?? "طالب",
                  subject: profile?.subject ?? "—",
                  statusNote: profile?.status_note?.trim()
                    ? profile.status_note.trim()
                    : null,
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
                isAdmin={isAdmin}
                onKick={onKick}
              />
            );
          })}
        </div>

        <p className="mt-6 text-center text-xs text-espresso-foreground/60">
          {SEAT_COUNT} مكتباً موزعة على {PAGE_COUNT} صفحات — استخدم زر القفز للوصول لأول مكتب فارغ بسرعة.
        </p>
      </div>
    </div>
  );
}
                : "flex cursor-pointer items-center gap-1.5 rounded-full bg-glow px-3 py-1.5 text-xs font-bold text-espresso transition-colors hover:bg-glow/90"
            }
          >
            <Crosshair className="size-4" />
            {iAmSeated ? "أنت جالس بالفعل" : "اقفز إلى أول مكتب فارغ"}
          </button>
        </div>

        <div
          ref={gridRef}
          className="grid grid-cols-4 gap-x-1.5 gap-y-4 sm:grid-cols-6 sm:gap-x-4 lg:grid-cols-8 lg:gap-y-6"
        >
          {visibleSeats.map((seatNumber) => {
            const seat = seatByNumber.get(seatNumber);
            const profile = seat ? profileById.get(seat.user_id) : undefined;
            const occupant: DeskOccupant | null = seat
              ? {
                  userId: seat.user_id,
                  name: profile?.display_name ?? "طالب",
                  subject: profile?.subject ?? "—",
                  statusNote: profile?.status_note?.trim()
                    ? profile.status_note.trim()
                    : null,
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
                isAdmin={isAdmin}
                onKick={onKick}
              />
            );
          })}
        </div>

        <p className="mt-6 text-center text-xs text-espresso-foreground/60">
          {SEAT_COUNT} مكتباً موزعة على {PAGE_COUNT} صفحات — استخدم زر القفز للوصول لأول مكتب فارغ بسرعة.
        </p>
      </div>
    </div>
  );
}
