import deskEmpty from "@/assets/desk-empty.webp";
import deskFemale from "@/assets/desk-female.webp";
import deskMale from "@/assets/desk-male.webp";
import { elapsedSeconds, formatDuration } from "@/lib/study";
import { cn } from "@/lib/utils";

export interface DeskOccupant {
  name: string;
  subject: string;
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
}

export function DeskSeat({ seatNumber, occupant, now, canSit, busy, onSit }: DeskSeatProps) {
  if (occupant) {
    return (
      <div className="flex flex-col items-center" data-testid={`desk-${seatNumber}`}>
        <div className={cn("relative w-full max-w-[210px] rounded-full", occupant.isMe && "animate-in zoom-in-95")}>
          {occupant.isMe && (
            <div className="absolute inset-x-[12%] bottom-[6%] h-[18%] rounded-[50%] shadow-lamp" aria-hidden />
          )}
          <img
            src={occupant.avatar === "male" ? deskMale : deskFemale}
            alt={`${occupant.name} studying at desk ${seatNumber}`}
            width={560}
            height={560}
            loading="lazy"
            className="relative aspect-square w-full object-contain drop-shadow-xl"
          />
        </div>
        <div
          className={cn(
            "relative -mt-4 w-full max-w-[190px] rounded-xl bg-espresso px-3 py-1.5 text-center text-espresso-foreground shadow-badge",
            occupant.isMe && "ring-2 ring-glow",
          )}
        >
          <p className="truncate text-sm leading-tight font-bold">
            {occupant.name}
            {occupant.isMe && <span className="font-normal text-glow"> (you)</span>}
          </p>
          <p className="truncate text-[11px] leading-tight text-espresso-foreground/70">
            Studying {occupant.subject}
          </p>
          <p className="led-text font-mono text-sm font-semibold text-glow tabular-nums" aria-label="Session time">
            {formatDuration(elapsedSeconds(occupant.startedAt, now))}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center" data-testid={`desk-${seatNumber}`}>
      <button
        type="button"
        onClick={() => onSit(seatNumber)}
        disabled={!canSit || busy}
        aria-label={`Sit at desk ${seatNumber} and start studying`}
        className="group flex w-full max-w-[210px] cursor-pointer flex-col items-center rounded-2xl outline-hidden transition-transform focus-visible:ring-3 focus-visible:ring-glow enabled:hover:-translate-y-1 disabled:cursor-default"
      >
        <img
          src={deskEmpty}
          alt=""
          width={560}
          height={560}
          loading="lazy"
          className={cn(
            "aspect-square w-full object-contain drop-shadow-xl transition-opacity",
            canSit ? "opacity-95 group-hover:opacity-100" : "opacity-70",
          )}
        />
        <span
          className={cn(
            "-mt-4 rounded-full border border-border bg-card/95 px-3 py-1 text-[11px] font-bold text-card-foreground shadow-badge transition-colors",
            canSit ? "group-hover:bg-primary group-hover:text-primary-foreground" : "opacity-60",
          )}
        >
          {busy ? "Sitting down…" : canSit ? "Sit & Start Studying" : `Desk ${seatNumber} · free`}
        </span>
      </button>
    </div>
  );
}
