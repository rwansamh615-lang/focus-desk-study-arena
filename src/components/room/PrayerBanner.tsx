import { MoonStar } from "lucide-react";

interface PrayerBannerProps {
  prayerName: string;
  minutesLeft: number;
  onPrayerBreak: () => void;
  onDismiss: () => void;
}

/**
 * Gentle room-wide notice shown for a few minutes when a prayer time arrives.
 * "Prayer break" suppresses the anti-distraction lock for 10 minutes without
 * freeing the desk.
 */
export function PrayerBanner({ prayerName, minutesLeft, onPrayerBreak, onDismiss }: PrayerBannerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-[55] flex justify-center px-3 pt-[max(0.5rem,env(safe-area-inset-top))]"
    >
      <div className="flex w-full max-w-xl items-center gap-3 rounded-2xl border border-glow/40 bg-espresso/95 px-4 py-3 text-espresso-foreground shadow-badge backdrop-blur">
        <MoonStar className="size-6 shrink-0 text-glow" />
        <div className="min-w-0 flex-1 text-sm leading-snug">
          <p className="font-bold">حان الآن موعد صلاة {prayerName}.. يلا قوموا للصلاة</p>
          <p className="text-xs text-espresso-foreground/70">
            المقعد محفوظ لك — خذ استراحة صلاة {minutesLeft} دقيقة بلا قفل تركيز.
          </p>
        </div>
        <button
          type="button"
          onClick={onPrayerBreak}
          className="shrink-0 cursor-pointer rounded-full bg-glow px-3 py-1.5 text-xs font-bold text-espresso transition-colors hover:bg-glow/90"
        >
          استراحة صلاة 10 دقائق
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="إغلاق تنبيه الصلاة"
          className="shrink-0 cursor-pointer rounded-full p-1 text-espresso-foreground/70 transition-colors hover:bg-espresso-foreground/15 hover:text-espresso-foreground"
        >
          <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M5 5 L15 15 M15 5 L5 15" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}
