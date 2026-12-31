import { Crown, Medal, Award } from "lucide-react";
import { formatDuration, type BoardEntry } from "@/lib/study";
import { cn } from "@/lib/utils";

const TOP_ICONS = [Crown, Medal, Award] as const;
const TOP_COLORS = ["text-glow", "text-espresso-foreground/85", "text-[#C88A5A]"];

/** The digital wall board: top 10 students by total study time, ticking live. */
export function Leaderboard({ entries, currentUserId }: { entries: BoardEntry[]; currentUserId: string }) {
  const rows = Array.from({ length: 10 }, (_, i) => entries[i]);
  return (
    <section
      aria-label="لوحة أفضل 10"
      className="w-[205px] rounded-xl border-4 border-floor-deep bg-board p-2 font-mono text-board-foreground shadow-badge sm:w-[270px] sm:p-3"
    >
      <header className="mb-1.5 flex items-center justify-between gap-2 border-b border-board-foreground/25 pb-1.5">
        <h2 className="led-text font-mono text-[11px] font-bold sm:text-xs">
          أفضل 10 · ساعات المذاكرة
        </h2>
        <span className="flex shrink-0 items-center gap-1 text-[10px] text-live">
          <span className="size-1.5 animate-pulse rounded-full bg-live" />
          مباشر
        </span>
      </header>
      <ol className="space-y-px">
        {rows.map((entry, i) => {
          const TopIcon = i < 3 ? TOP_ICONS[i] : undefined;
          return (
            <li
              key={entry?.id ?? `empty-${i}`}
              className={cn(
                "grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-1.5 rounded px-1 text-[10.5px] leading-[17px] sm:text-xs sm:leading-5",
                entry?.id === currentUserId && "bg-board-foreground/15",
                !entry && "opacity-35",
              )}
            >
              <span className="flex items-center gap-0.5 text-board-foreground/60 tabular-nums">
                {TopIcon ? <TopIcon className={cn("size-3 shrink-0", TOP_COLORS[i])} aria-hidden /> : null}
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="flex min-w-0 items-center gap-1">
                <span className={cn("truncate", i === 0 && entry && "font-bold")}>{entry?.name ?? "· · ·"}</span>
                {entry?.studying && <span className="size-1.5 shrink-0 rounded-full bg-live" title="يذاكر الآن" />}
              </span>
              <span className="led-text tabular-nums" dir="ltr">{entry ? formatDuration(entry.seconds) : "--:--:--"}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
