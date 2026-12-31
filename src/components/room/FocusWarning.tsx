import { TriangleAlert } from "lucide-react";

/** Full-screen warning shown while the 10 second focus countdown runs. */
export function FocusWarning({ secondsLeft }: { secondsLeft: number }) {
  return (
    <div
      role="alertdialog"
      aria-live="assertive"
      aria-label="تحذير التركيز"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-espresso/90 p-6 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm rounded-3xl border-2 border-destructive bg-card p-6 text-center shadow-badge">
        <TriangleAlert className="mx-auto size-10 text-destructive" />
        <h2 className="mt-2 text-2xl font-semibold">ارجع إلى مكتبك!</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          لقد غادرت غرفة المذاكرة. عُد الآن وإلا ستفقد مقعدك ويتوقف المؤقّت.
        </p>
        <p className="mt-4 font-mono text-7xl font-bold text-destructive tabular-nums">{secondsLeft}</p>
        <p className="text-xs text-muted-foreground">ثوانٍ متبقية</p>
      </div>
    </div>
  );
}
