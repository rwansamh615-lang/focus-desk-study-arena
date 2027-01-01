import deskEmpty from "@/assets/desk-empty.webp";
import deskFemaleHijab from "@/assets/desk-female-hijab.svg";
import deskMale from "@/assets/desk-male.webp";
import { elapsedSeconds, formatDuration } from "@/lib/study";
import { cn } from "@/lib/utils";

export interface DeskOccupant {
  userId: string;
  name: string;
  subject: string;
  statusNote: string | null;
  avatar: string;
  startedAt: string;
  isMe: boolean;
}

interface DeskSeatProps {
  seatNumber: number;
  occupant: DeskOccupant | null;
  now: number;
  canSit: boolean;
  busy: boolean;
  onSit: (seatNumber: number) => void;
  isAdmin?: boolean;
  onKick?: (userId: string, name: string) => void;
}

export function DeskSeat({
  seatNumber,
  occupant,
  now,
  canSit,
  busy,
  onSit,
  isAdmin = false,
  onKick,
}: DeskSeatProps) {
  if (occupant) {
    return (
      <div
        className="flex flex-col items-center relative"
        data-testid={`desk-${seatNumber}`}
      >
        {isAdmin && !occupant.isMe && onKick && (
          <button
            type="button"
            onClick={() => onKick(occupant.userId, occupant.name)}
            title="طرد من المكتب"
            className="mb-1 rounded-full bg-destructive px-2 py-0.5 text-[10px] font-bold text-destructive-foreground shadow hover:opacity-90 cursor-pointer"
          >
            طرد ✕
          </button>
        )}
        {occupant.statusNote && (
          <div className="relative z-10 mb-1 max-w-full">
            <p className="truncate rounded-full border border-border bg-card px-2.5 py-0.5 text-[10px] font-bold text-card-foreground shadow-badge">
              {occupant.statusNote}
            </p>
          </div>
        )}
        <div
          className={cn(
            "relative w-full max-w-[210px] rounded-full",
            occupant.isMe && "animate-in zoom-in-95",
          )}
        >
          {occupant.isMe && (
            <div className="absolute inset-x-[12%] bottom-[6%] h-[18%] rounded-[50%] shadow-lamp aria-hidden" />
          )}
          <img
            src={occupant.avatar === "male" ? deskMale : deskFemaleHijab}
            alt={`${occupant.name} على المكتب ${seatNumber}`}
            width={560}
            height={560}
            className="w-full h-auto object-contain"
          />
        </div>
        <div className="mt-1 text-center max-w-full px-1">
          <p className="truncate text-xs font-bold text-espresso">
            {occupant.name}
          </p>
          <p className="truncate text-[10px] text-espresso/75">
            {occupant.subject}
          </p>
          <p className="font-mono text-[10px] text-espresso/60" dir="ltr">
            {formatDuration(elapsedSeconds(occupant.startedAt, now))}
          </p>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={!canSit || busy}
      onClick={() => onSit(seatNumber)}
      data-testid={`desk-${seatNumber}`}
      className={cn(
        "group flex flex-col items-center rounded-2xl p-1 transition",
        canSit && !busy
          ? "cursor-pointer hover:scale-[1.02]"
          : "cursor-default opacity-85",
      )}
    >
      <div className="relative w-full max-w-[210px]">
        <img
          src={deskEmpty}
          alt={`مكتب فارغ ${seatNumber}`}
          width={560}
          height={560}
          className="w-full h-auto object-contain"
        />
      </div>
      <span className="mt-1 rounded-full bg-espresso/10 px-2.5 py-0.5 text-[10px] font-bold text-espresso/80">
        مكتب {seatNumber}
      </span>
    </button>
  );
}
