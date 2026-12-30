import { TriangleAlert } from "lucide-react";

/** Full-screen warning shown while the 10 second focus countdown runs. */
export function FocusWarning({ secondsLeft }: { secondsLeft: number }) {
  return (
    <div
      role="alertdialog"
      aria-live="assertive"
      aria-label="Focus warning"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-espresso/90 p-6 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm rounded-3xl border-2 border-destructive bg-card p-6 text-center shadow-badge">
        <TriangleAlert className="mx-auto size-10 text-destructive" />
        <h2 className="mt-2 text-2xl font-semibold">Come back to your desk!</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          You left the study room. Return now or you'll lose your seat and your timer will stop.
        </p>
        <p className="mt-4 font-mono text-7xl font-bold text-destructive tabular-nums">{secondsLeft}</p>
        <p className="text-xs tracking-widest text-muted-foreground uppercase">seconds left</p>
      </div>
    </div>
  );
}
