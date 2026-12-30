import classroomWall from "@/assets/classroom-wall.webp";
import { DeskSeat, type DeskOccupant } from "@/components/room/DeskSeat";
import { Leaderboard } from "@/components/room/Leaderboard";
import type { RoomProfile, RoomSeat } from "@/hooks/use-room";
import { rankLeaderboard, SEAT_COUNT } from "@/lib/study";

interface RoomSceneProps {
  seats: RoomSeat[];
  profiles: RoomProfile[];
  currentUserId: string;
  /** Server-adjusted current time in ms. */
  now: number;
  pendingSeat: number | null;
  onSit: (seatNumber: number) => void;
}

/** The classroom: wall with windows and the leaderboard, then rows of desks on the floor. */
export function RoomScene({ seats, profiles, currentUserId, now, pendingSeat, onSit }: RoomSceneProps) {
  const profileById = new Map(profiles.map((p) => [p.id, p]));
  const seatByNumber = new Map(seats.map((s) => [s.seat_number, s]));
  const iAmSeated = seats.some((s) => s.user_id === currentUserId);
  const board = rankLeaderboard(profiles, seats, now);

  return (
    <div className="room-floor min-h-full">
      <div className="relative h-[290px] overflow-hidden sm:h-[340px] lg:h-[400px]">
        <img
          src={classroomWall}
          alt="A warm classroom wall with tall windows, bookshelves and lamps"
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

      <div className="mx-auto -mt-10 grid max-w-5xl grid-cols-2 gap-x-3 gap-y-6 px-3 pb-10 sm:grid-cols-3 sm:gap-x-6 sm:px-6 lg:grid-cols-4 lg:gap-y-8">
        {Array.from({ length: SEAT_COUNT }, (_, i) => i + 1).map((seatNumber) => {
          const seat = seatByNumber.get(seatNumber);
          const profile = seat ? profileById.get(seat.user_id) : undefined;
          const occupant: DeskOccupant | null = seat
            ? {
                name: profile?.display_name ?? "Student",
                subject: profile?.subject ?? "…",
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
    </div>
  );
}
