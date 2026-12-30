import { formatDuration, type BoardEntry } from "@/lib/study";
import { cn } from "@/lib/utils";

/** The digital wall board: top 10 students by total study time, ticking live. */
export function Leaderboard({ entries, currentUserId }: { entries: BoardEntry[]; currentUserId: string }) {
  const rows = Array.from({ length: 10 }, (_, i) => entries[i]);
  return (
    <section
      aria-label="Top 10 leaderboard"
      className="w-[205px] rounded-xl border-4 border-floor-deep bg-board p-2 font-mono text-board-foreground shadow-badge sm:w-[270px] sm:p-3"
    >
      <header className="mb-1.5 flex items-center justify-between gap-2 border-b border-board-foreground/25 pb-1.5">
        <h2 className="led-text font-mono text-[11px] font-bold tracking-widest uppercase sm:text-xs">
          Top 10 · Study hours
        </h2>
        <span className="flex shrink-0 items-center gap-1 text-[9px] tracking-wider text-live uppercase">
          <span className="size-1.5 animate-pulse rounded-full bg-live" />
          Live
        </span>
      </header>
      <ol className="space-y-px">
        {rows.map((entry, i) => (
          <li
            key={entry?.id ?? `empty-${i}`}
            className={cn(
              "grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-1.5 rounded px-1 text-[10.5px] leading-[17px] sm:text-xs sm:leading-5",
              entry?.id === currentUserId && "bg-board-foreground/15",
              !entry && "opacity-35",
            )}
          >
            <span className="text-board-foreground/60 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
            <span className="flex min-w-0 items-center gap-1">
              <span className="truncate">{entry?.name ?? "· · ·"}</span>
              {entry?.studying && <span className="size-1.5 shrink-0 rounded-full bg-live" title="Studying now" />}
            </span>
            <span className="led-text tabular-nums">{entry ? formatDuration(entry.seconds) : "--:--:--"}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
