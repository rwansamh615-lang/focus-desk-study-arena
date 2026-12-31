import { BookOpen, CloudRain, Coffee, Library, MessageCircle, Music, VolumeX } from "lucide-react";
import type { ReactNode } from "react";

import type { Ambient } from "@/lib/sounds";
import { cn } from "@/lib/utils";

interface ToolbarProps {
  seated: boolean;
  leaving: boolean;
  ambient: Ambient;
  hasStatusNote: boolean;
  onLeave: () => void;
  onChangeSubject: () => void;
  onEditStatus: () => void;
  onCycleAmbient: () => void;
}

const AMBIENT_LABEL: Record<Ambient, string> = {
  off: "الصوت مغلق",
  rain: "مطر",
  library: "مكتبة هادئة",
  lofi: "لو-فاي",
};

const AMBIENT_ICON: Record<Ambient, typeof VolumeX> = {
  off: VolumeX,
  rain: CloudRain,
  library: Library,
  lofi: Music,
};

function ToolButton({
  children,
  className,
  ...props
}: { children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-2 text-[11px] leading-tight font-bold transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-glow disabled:cursor-not-allowed disabled:opacity-40 sm:flex-row sm:gap-2 sm:px-4 sm:text-sm [&_svg]:size-5 [&_svg]:shrink-0",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Toolbar({
  seated,
  leaving,
  ambient,
  hasStatusNote,
  onLeave,
  onChangeSubject,
  onEditStatus,
  onCycleAmbient,
}: ToolbarProps) {
  const AmbientIcon = AMBIENT_ICON[ambient];
  return (
    <nav
      aria-label="أدوات الغرفة"
      className="shrink-0 border-t border-espresso-foreground/10 bg-espresso px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-espresso-foreground"
    >
      <div className="mx-auto grid max-w-3xl grid-cols-4 gap-2">
        <ToolButton
          onClick={onLeave}
          disabled={!seated || leaving}
          className="bg-primary text-primary-foreground enabled:hover:bg-primary/90"
        >
          <Coffee />
          <span className="text-center">
            غادر المكتب <span className="hidden sm:inline">/ خذ استراحة</span>
            <span className="sm:hidden">/ استراحة</span>
          </span>
        </ToolButton>
        <ToolButton onClick={onChangeSubject} className="bg-espresso-foreground/10 hover:bg-espresso-foreground/20">
          <BookOpen />
          <span className="text-center">تغيير المادة</span>
        </ToolButton>
        <ToolButton
          onClick={onEditStatus}
          className={cn(
            hasStatusNote
              ? "bg-glow text-espresso hover:bg-glow/90"
              : "bg-espresso-foreground/10 hover:bg-espresso-foreground/20",
          )}
        >
          <MessageCircle />
          <span className="text-center">فقاعة الحالة</span>
        </ToolButton>
        <ToolButton
          onClick={onCycleAmbient}
          aria-label={`صوت الخلفية: ${AMBIENT_LABEL[ambient]}. اضغط للتبديل بين الإغلاق والمطر والمكتبة الهادئة واللو-فاي.`}
          aria-pressed={ambient !== "off"}
          className={cn(
            ambient === "off"
              ? "bg-espresso-foreground/10 hover:bg-espresso-foreground/20"
              : "bg-glow text-espresso hover:bg-glow/90",
          )}
        >
          <AmbientIcon />
          <span className="text-center">{AMBIENT_LABEL[ambient]}</span>
        </ToolButton>
      </div>
    </nav>
  );
}
