import { Crown } from "lucide-react";

import deskEmpty from "@/assets/desk-empty.webp";
import deskFemale from "@/assets/desk-female.webp";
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
  onManage?: ((userId: string) => void) | undefined;
}

export function DeskSeat({
  seatNumber,
  occupant,
  now,
  canSit,
  busy,
  onSit,
  isAdmin = false,
  onManage,
}: DeskSeatProps) {
  if (occupant) {
    return (
      <div className="flex min-w-0 flex-col items-center" data-testid={`desk-${seatNumber}`}>
        {occupant.statusNote && (
          <div className="relative z-10 mb-1.5 max-w-full" data-testid={`bubble-${seatNumber}`}>
            <p
              dir="auto"
              className="line-clamp-2 rounded-xl border-2 border-glow bg-card px-2 py-1 text-center text-[11px] leading-snug font-bold text-card-foreground shadow-badge sm:text-xs"
            >
              {occupant.statusNote}
            </p>
            <span
              aria-hidden
              className="absolute start-1/2 -bottom-1 size-2 -translate-x-1/2 rotate-45 border-e-2 border-b-2 border-glow bg-card rtl:translate-x-1/2"
            />
          </div>
        )}
        <div className={cn("relative w-full max-w-[210px]", occupant.isMe && "animate-in zoom-in-95")}>
          {occupant.isMe && (
            <div aria-hidden className="absolute inset-x-[12%] bottom-[6%] h-[18%] rounded-[50%] shadow-lamp" />
          )}
          <img
            src={occupant.avatar === "male" ? deskMale : deskFemale}
            alt={`${occupant.name} على المكتب ${seatNumber}`}
            width={560}
            height={560}
            className="relative h-auto w-full object-contain"
          />
        </div>
        <div
          className={cn(
            "-mt-1 w-full max-w-[170px] rounded-xl bg-espresso px-2 py-1.5 text-center text-espresso-foreground shadow-badge",
            occupant.isMe && "ring-2 ring-glow",
          )}
        >
          <p className="truncate text-xs font-bold">{occupant.name}</p>
          <p className="truncate text-[11px] text-espresso-foreground/70">{occupant.subject}</p>
          <p className="font-mono text-[11px] text-glow tabular-nums" dir="ltr">
            {formatDuration(elapsedSeconds(occupant.startedAt, now))}
          </p>
        </div>
        {isAdmin && onManage && (
          <button
            type="button"
            onClick={() => onManage(occupant.userId)}
            className="mt-1.5 flex cursor-pointer items-center gap-1 rounded-full bg-card px-2.5 py-1 text-[11px] font-bold text-card-foreground shadow-badge transition-colors hover:bg-accent"
          >
            <Crown className="size-3 text-primary" />
            إدارة
          </button>
        )}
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
        "group flex min-w-0 flex-col items-center rounded-2xl p-1 transition outline-hidden focus-visible:ring-2 focus-visible:ring-glow",
        canSit && !busy ? "cursor-pointer hover:scale-[1.03]" : "cursor-default opacity-80",
      )}
    >
      <div className="relative w-full max-w-[210px]">
        <img
          src={deskEmpty}
          alt={`مكتب فارغ ${seatNumber}`}
          width={560}
          height={560}
          loading="lazy"
          className="h-auto w-full object-contain"
        />
      </div>
      <span className="-mt-1 rounded-full bg-espresso/60 px-2.5 py-0.5 text-[11px] font-bold text-espresso-foreground">
        مكتب {seatNumber}
      </span>
    </button>
  );
}
