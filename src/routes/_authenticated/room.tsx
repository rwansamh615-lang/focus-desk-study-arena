import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  useNavigate,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { GraduationCap, LogOut } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { FocusWarning } from "@/components/room/FocusWarning";
import { PrayerBanner } from "@/components/room/PrayerBanner";
import { RoomScene } from "@/components/room/RoomScene";
import { StatusBubbleDialog } from "@/components/room/StatusBubbleDialog";
import { SubjectDialog } from "@/components/room/SubjectDialog";
import { Toolbar } from "@/components/room/Toolbar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useFocusLock } from "@/hooks/use-focus-lock";
import { usePrayerAnnouncer } from "@/hooks/use-prayer";
import {
  profileQueryOptions,
  roomQueryOptions,
  useNow,
  useRoomPulse,
  useRoomRealtime,
} from "@/hooks/use-room";
import { supabase } from "@/integrations/supabase/client";
import { arabicError } from "@/lib/messages";
import { getAudio, playChime, setAmbient, type Ambient } from "@/lib/sounds";
import { elapsedSeconds, formatDuration } from "@/lib/study";

export const Route = createFileRoute("/_authenticated/room")({
  head: () => ({
    meta: [
      { title: "غرفة المذاكرة — Study Arena" },
      { name: "description", content: "اختر مكتبًا، شغّل المؤقّت وذاكر مع أصدقائك لحظة بلحظة." },
      { property: "og:title", content: "غرفة المذاكرة — Study Arena" },
      {
        property: "og:description",
        content: "اختر مكتبًا، شغّل المؤقّت وذاكر مع أصدقائك لحظة بلحظة.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(roomQueryOptions),
      context.queryClient.ensureQueryData(profileQueryOptions(context.user.id)),
    ]);
  },
  component: RoomPage,
  errorComponent: RoomError,
  notFoundComponent: () => <p className="p-8 text-center">هذه الغرفة غير موجودة.</p>,
});

function RoomError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  console.error(error);
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-semibold">تعذّر فتح غرفة المذاكرة</h1>
      <p className="text-sm text-muted-foreground">تحقق من اتصالك بالإنترنت وحاول مرة أخرى.</p>
      <Button
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        حاول مرة أخرى
      </Button>
    </div>
  );
}

const AMBIENT_ORDER: Ambient[] = ["off", "rain", "lofi"];

function RoomPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: room } = useSuspenseQuery(roomQueryOptions);
  const { data: me } = useSuspenseQuery(profileQueryOptions(user.id));
  useRoomRealtime();
  const offset = useRoomPulse();
  const now = useNow() + offset;

  const [pendingSeat, setPendingSeat] = useState<number | null>(null);
  const [subjectOpen, setSubjectOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [ambient, setAmbientState] = useState<Ambient>("off");
  const [kicked, setKicked] = useState<string | null>(null);
  const [prayer, setPrayer] = useState<{ nameAr: string; until: number } | null>(null);
  const [prayerBreak, setPrayerBreak] = useState(false);
  const [jumpToSeat, setJumpToSeat] = useState<number | null>(null);

  const mySeat = room.seats.find((s) => s.user_id === user.id) ?? null;
  const refresh = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["room"] }),
      queryClient.invalidateQueries({ queryKey: ["profile"] }),
    ]);
  }, [queryClient]);

  const sit = useMutation({
    mutationFn: async (seatNumber: number) => {
      const { error } = await supabase.rpc("take_seat", { p_seat: seatNumber });
      if (error) throw error;
    },
    onMutate: (seatNumber) => setPendingSeat(seatNumber),
    onError: (error) => toast.error(arabicError(error, "تعذّر الجلوس على هذا المكتب")),
    onSettled: async () => {
      await refresh();
      setPendingSeat(null);
    },
  });

  const leave = useMutation({
    // endedAt: when the session should be counted up to (server clock); omitted = right now.
    mutationFn: async (endedAt?: string) => {
      const { error } = await supabase.rpc("leave_seat", endedAt ? { p_ended_at: endedAt } : {});
      if (error) throw error;
    },
    onError: (error) => toast.error(arabicError(error, "تعذّرت مغادرة المكتب")),
    onSettled: refresh,
  });

  const saveSubject = useMutation({
    mutationFn: async (subject: string) => {
      const { error } = await supabase.from("profiles").update({ subject }).eq("id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      setSubjectOpen(false);
      toast.success("تم تحديث المادة");
    },
    onError: (error) => toast.error(arabicError(error, "تعذّر حفظ المادة")),
    onSettled: refresh,
  });

  const saveStatusNote = useMutation({
    mutationFn: async (note: string | null) => {
      const { error } = await supabase
        .from("profiles")
        .update({ status_note: note ?? "" })
        .eq("id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      setStatusOpen(false);
      toast.success("تم تحديث حالتك");
    },
    onError: (error) => toast.error(arabicError(error, "تعذّر حفظ الحالة")),
    onSettled: refresh,
  });

  const handleSit = (seatNumber: number) => {
    getAudio(); // unlock sound on this tap so the focus alarm can play later
    sit.mutate(seatNumber);
  };

  const handleLeave = () => {
    if (!mySeat) return;
    const studied = formatDuration(elapsedSeconds(mySeat.started_at, now));
    leave.mutate(undefined, {
      onSuccess: () => toast.success(`وقت الاستراحة! تمت إضافة ${studied} إلى إجماليك.`),
    });
  };

  const secondsLeft = useFocusLock(
    mySeat !== null,
    (deadlineMs) => {
      if (!mySeat) return;
      const endedAtMs = deadlineMs + offset;
      const studied = formatDuration(elapsedSeconds(mySeat.started_at, endedAtMs));
      leave.mutate(new Date(endedAtMs).toISOString(), { onSuccess: () => setKicked(studied) });
    },
    () => toast("أهلًا بعودتك — حافظ على تركيزك!"),
    prayerBreak,
  );

  usePrayerAnnouncer((nameAr) => {
    setPrayer({ nameAr, until: Date.now() + 5 * 60_000 });
    playChime();
  });

  // The banner hides itself after 5 minutes, or when dismissed.
  useEffect(() => {
    if (prayer === null) return;
    const timer = window.setTimeout(() => setPrayer(null), Math.max(0, prayer.until - Date.now()));
    return () => window.clearTimeout(timer);
  }, [prayer]);

  const takePrayerBreak = () => {
    setPrayerBreak(true);
    setPrayer(null);
    window.setTimeout(() => setPrayerBreak(false), 10 * 60_000);
  };

  const cycleAmbient = () => {
    const next =
      AMBIENT_ORDER[(AMBIENT_ORDER.indexOf(ambient) + 1) % AMBIENT_ORDER.length] ?? "off";
    setAmbient(next);
    setAmbientState(next);
  };

  const signOut = async () => {
    setAmbient("off");
    if (mySeat) await supabase.rpc("leave_seat");
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  };

  return (
    <div className="flex h-dvh flex-col bg-espresso">
      <header className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 bg-espresso px-3 py-2 text-espresso-foreground sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <GraduationCap className="size-6 shrink-0 text-glow" />
          <h1 className="truncate text-lg font-semibold">Study Arena</h1>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <div className="min-w-0 text-end leading-tight">
            <p className="truncate text-sm font-bold">{me?.display_name ?? user.email}</p>
            <p className="truncate font-mono text-[11px] text-espresso-foreground/70 tabular-nums">
              الإجمالي{" "}
              {formatDuration(
                (me?.total_seconds ?? 0) + (mySeat ? elapsedSeconds(mySeat.started_at, now) : 0),
              )}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => void signOut()}
            aria-label="تسجيل الخروج"
            className="shrink-0 text-espresso-foreground hover:bg-espresso-foreground/15 hover:text-espresso-foreground"
          >
            <LogOut className="rtl:-scale-x-100" />
          </Button>
        </div>
      </header>

      {prayer !== null && (
        <PrayerBanner
          prayerName={prayer.nameAr}
          minutesLeft={Math.max(1, Math.ceil((prayer.until - Date.now()) / 60_000))}
          onPrayerBreak={takePrayerBreak}
          onDismiss={() => setPrayer(null)}
        />
      )}

      <main className="min-h-0 flex-1 overflow-y-auto">
        <RoomScene
          seats={room.seats}
          profiles={room.profiles}
          currentUserId={user.id}
          now={now}
          pendingSeat={pendingSeat}
          onSit={handleSit}
          jumpToSeat={jumpToSeat}
          onJumpHandled={() => setJumpToSeat(null)}
        />
      </main>

      <Toolbar
        seated={mySeat !== null}
        leaving={leave.isPending}
        ambient={ambient}
        hasStatusNote={(me?.status_note ?? "").trim().length > 0}
        onLeave={handleLeave}
        onChangeSubject={() => setSubjectOpen(true)}
        onEditStatus={() => setStatusOpen(true)}
        onCycleAmbient={cycleAmbient}
      />

      <SubjectDialog
        open={subjectOpen}
        current={me?.subject ?? ""}
        saving={saveSubject.isPending}
        onOpenChange={setSubjectOpen}
        onSave={(subject) => saveSubject.mutate(subject)}
      />

      <StatusBubbleDialog
        open={statusOpen}
        current={me?.status_note ?? ""}
        saving={saveStatusNote.isPending}
        onOpenChange={setStatusOpen}
        onSave={(note) => saveStatusNote.mutate(note)}
      />

      {secondsLeft !== null && <FocusWarning secondsLeft={secondsLeft} />}

      <Dialog open={kicked !== null} onOpenChange={(open) => !open && setKicked(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>لقد فقدت مقعدك</DialogTitle>
            <DialogDescription>
              ابتعدت أكثر من 10 ثوانٍ، فتوقّف المؤقّت وأصبح مكتبك متاحًا. تم حفظ جلستك ومدتها{" "}
              <span className="font-mono font-bold text-foreground">{kicked}</span> في إجماليك.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setKicked(null)}>العودة إلى الغرفة</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
