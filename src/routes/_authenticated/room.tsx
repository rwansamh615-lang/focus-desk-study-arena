import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { Crown, GraduationCap, LogOut } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { OwnerPanel } from "@/components/room/OwnerPanel";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFocusLock } from "@/hooks/use-focus-lock";
import { usePrayerAnnouncer } from "@/hooks/use-prayer";
import {
  boardNotesQueryOptions,
  isAdminQueryOptions,
  profileQueryOptions,
  roomQueryOptions,
  useNow,
  useRoomPulse,
  useRoomRealtime,
  type RoomProfile,
} from "@/hooks/use-room";
import { supabase } from "@/integrations/supabase/client";
import { ADHKAR, DHIKR_EVERY_MS, pickRotating, rotationSlot } from "@/lib/adhkar";
import { arabicError } from "@/lib/messages";
import { getAudio, playChime, setAmbient, type Ambient } from "@/lib/sounds";
import { elapsedSeconds, formatDuration } from "@/lib/study";

export const Route = createFileRoute("/_authenticated/room")({
  loader: async ({ context: { queryClient, user } }) => {
    await Promise.all([
      queryClient.ensureQueryData(roomQueryOptions),
      queryClient.ensureQueryData(profileQueryOptions(user.id)),
      queryClient.ensureQueryData(isAdminQueryOptions(user.id)),
      queryClient.ensureQueryData(boardNotesQueryOptions),
    ]);
  },
  component: RoomPage,
  head: () => ({
    meta: [
      { title: "غرفة المذاكرة — Study Arena" },
      {
        name: "description",
        content: "اختر مكتباً، شغّل المؤقّت وذاكر مع أصدقائك لحظة بلحظة.",
      },
      { property: "og:title", content: "غرفة المذاكرة — Study Arena" },
      {
        property: "og:description",
        content: "اختر مكتباً، شغّل المؤقّت وذاكر مع أصدقائك لحظة بلحظة.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
});

function RoomPage() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: room } = useSuspenseQuery(roomQueryOptions);
  const { data: me } = useSuspenseQuery(profileQueryOptions(user.id));
  const { data: isAdmin } = useSuspenseQuery(isAdminQueryOptions(user.id));
  const { data: boardNotes } = useSuspenseQuery(boardNotesQueryOptions);

  useRoomRealtime();
  const clockOffset = useRoomPulse();
  const rawNow = useNow();
  const now = rawNow + clockOffset;

  const [pendingSeat, setPendingSeat] = useState<number | null>(null);
  const [subjectOpen, setSubjectOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [profileEditOpen, setProfileEditOpen] = useState(false);
  const [editName, setEditName] = useState(me?.display_name ?? "");
  const [editAvatar, setEditAvatar] = useState<"female" | "male">(
    me?.avatar === "male" ? "male" : "female",
  );
  const [ambient, setAmbientState] = useState<Ambient>("off");
  const [kicked, setKicked] = useState<string | null>(null);
  const [prayer, setPrayer] = useState<{ nameAr: string; until: number } | null>(null);
  const [prayerBreak, setPrayerBreak] = useState(false);
  const [jumpToSeat, setJumpToSeat] = useState<number | null>(null);
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [ownerStudent, setOwnerStudent] = useState<RoomProfile | null>(null);

  const mySeat = room.seats.find((s) => s.user_id === user.id) ?? null;

  const refresh = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["room"] }),
      queryClient.invalidateQueries({ queryKey: ["profile", user.id] }),
    ]);
  }, [queryClient, user.id]);

  const sit = useMutation({
    mutationFn: async (seatNumber: number) => {
      setPendingSeat(seatNumber);
      const { error } = await supabase.rpc("take_seat", { p_seat: seatNumber });
      if (error) throw error;
    },
    onSuccess: (_, seatNumber) => {
      toast.success("جلست على المكتب رقم " + seatNumber);
    },
    onError: (error) => {
      toast.error(arabicError(error, "تعذّر الجلوس على المكتب"));
    },
    onSettled: async () => {
      setPendingSeat(null);
      await refresh();
    },
  });

  const leave = useMutation({
    mutationFn: async (endedAtIso?: string) => {
      const { error } = await supabase.rpc(
        "leave_seat",
        endedAtIso === undefined ? {} : { p_ended_at: endedAtIso },
      );
      if (error) throw error;
    },
    onSettled: refresh,
  });

  const addNote = useMutation({
    mutationFn: async (text: string) => {
      const { error } = await supabase.from("board_notes").insert({ body: text, user_id: user.id });
      if (error) throw error;
    },
    onError: (error) => {
      toast.error(arabicError(error, "تعذّر تعليق النوتة على السبورة"));
    },
    onSettled: refresh,
  });

  const deleteNote = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("board_notes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("تم مسح النوتة من السبورة");
    },
    onError: (error) => {
      toast.error(arabicError(error, "تعذّر مسح النوتة"));
    },
    onSettled: refresh,
  });

  const saveSubject = useMutation({
    mutationFn: async (subject: string) => {
      const { error } = await supabase
        .from("profiles")
        .update({ subject })
        .eq("id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      setSubjectOpen(false);
      toast.success("تم تحديث المادة الدراسية");
    },
    onError: (error) => {
      toast.error(arabicError(error, "تعذّر حفظ المادة"));
    },
    onSettled: refresh,
  });

  const saveProfileEdit = useMutation({
    mutationFn: async () => {
      const cleanName = editName.trim();
      if (!cleanName) throw new Error("يرجى كتابة الاسم");
      const { error } = await supabase
        .from("profiles")
        .update({
          display_name: cleanName.slice(0, 40),
          avatar: editAvatar,
        })
        .eq("id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      setProfileEditOpen(false);
      toast.success("تم تحديث بياناتك بنجاح");
    },
    onError: (error) => {
      toast.error(arabicError(error, "تعذّر حفظ البيانات"));
    },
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
    onError: (error) => {
      toast.error(arabicError(error, "تعذّر حفظ الحالة"));
    },
    onSettled: refresh,
  });

  const handleSit = (seatNumber: number) => {
    getAudio();
    sit.mutate(seatNumber);
  };

  const handleLeave = () => {
    if (!mySeat) return;
    const studied = formatDuration(elapsedSeconds(mySeat.started_at, now));
    leave.mutate(undefined, {
      onSuccess: () =>
        toast.success("وقت الاستراحة! تمت إضافة " + studied + " إلى إجماليك."),
    });
  };

  const secondsLeft = useFocusLock(
    mySeat !== null,
    (deadlineMs) => {
      if (!mySeat) return;
      const studied = formatDuration(elapsedSeconds(mySeat.started_at, deadlineMs));
      leave.mutate(new Date(deadlineMs).toISOString(), {
        onSuccess: () => setKicked(studied),
      });
    },
    () => toast("أهلاً بعودتك — حافظ على تركيزك!"),
    prayerBreak,
  );

  usePrayerAnnouncer((nameAr) => {
    setPrayer({ nameAr, until: Date.now() + 5 * 60_000 });
    playChime();
  });

  useEffect(() => {
    if (prayer === null) return;
    const timer = window.setTimeout(
      () => setPrayer(null),
      Math.max(0, prayer.until - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [prayer]);

  // A dhikr reminder for everyone who has the room open, at the same moment for all.
  const dhikrSlot = rotationSlot(now, DHIKR_EVERY_MS);
  const lastDhikrSlot = useRef(dhikrSlot);
  useEffect(() => {
    if (dhikrSlot <= lastDhikrSlot.current) return;
    lastDhikrSlot.current = dhikrSlot;
    const dhikr = pickRotating(ADHKAR, dhikrSlot)[0];
    if (dhikr) toast("🤍 ذِكر", { description: dhikr, duration: 15_000 });
  }, [dhikrSlot]);

  const takePrayerBreak = () => {
    setPrayerBreak(true);
    setPrayer(null);
    window.setTimeout(() => setPrayerBreak(false), 10 * 60_000);
  };

  const cycleAmbient = () => {
    const order: Ambient[] = ["off", "rain", "library", "lofi"];
    const next = order[(order.indexOf(ambient) + 1) % order.length] ?? "off";
    setAmbient(next);
    setAmbientState(next);
  };

  const signOut = async () => {
    setAmbient("off");
    await supabase.auth.signOut();
    await router.invalidate();
    await navigate({ to: "/auth" });
  };

  const openProfileModal = () => {
    setEditName(me?.display_name ?? "");
    setEditAvatar(me?.avatar === "male" ? "male" : "female");
    setProfileEditOpen(true);
  };
  return (
    <div className="flex h-dvh flex-col bg-floor text-espresso">
      <header className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 bg-espresso px-3 py-2 text-espresso-foreground sm:px-6">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-glow text-espresso">
            <GraduationCap className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">
              {me?.display_name ?? user.email} {isAdmin ? "👑" : ""}
            </p>
            <p className="truncate font-mono text-[11px] text-espresso-foreground/70">
              الإجمالي{" "}
              {formatDuration(
                (me?.total_seconds ?? 0) +
                  (mySeat ? elapsedSeconds(mySeat.started_at, now) : 0),
              )}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isAdmin && (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setOwnerStudent(null);
                setOwnerOpen(true);
              }}
              className="gap-1.5 bg-glow text-xs text-espresso hover:bg-glow/90"
            >
              <Crown className="size-3.5" />
              لوحة المالكة
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={signOut}
            className="gap-1.5 text-xs text-espresso-foreground hover:bg-espresso-foreground/10 hover:text-espresso-foreground"
          >
            <LogOut className="size-3.5" />
            خروج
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
          isAdmin={isAdmin}
          onManage={(targetId) => {
            setOwnerStudent(room.profiles.find((p) => p.id === targetId) ?? null);
            setOwnerOpen(true);
          }}
          onOpenProfileEdit={openProfileModal}
          boardNotes={boardNotes}
          onAddNote={(text) => addNote.mutate(text)}
          onDeleteNote={(id) => deleteNote.mutate(id)}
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

      <Dialog open={profileEditOpen} onOpenChange={setProfileEditOpen}>
        <DialogContent className="max-w-sm">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveProfileEdit.mutate();
            }}
            className="space-y-4"
          >
            <DialogHeader>
              <DialogTitle>تعديل بياناتي الشخصية</DialogTitle>
              <DialogDescription>
                يمكنك تغيير اسمك الظاهر في الغرفة أو اختيار شخصيتك في أي وقت.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              <Label htmlFor="editDisplayName">الاسم الظاهر</Label>
              <Input
                id="editDisplayName"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={40}
                placeholder="اكتب اسمك هنا"
              />
            </div>

            <div className="space-y-2">
              <Label>الشخصية</Label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={editAvatar === "female" ? "default" : "outline"}
                  onClick={() => setEditAvatar("female")}
                >
                  طالبة (محجبة)
                </Button>
                <Button
                  type="button"
                  variant={editAvatar === "male" ? "default" : "outline"}
                  onClick={() => setEditAvatar("male")}
                >
                  طالب
                </Button>
              </div>
            </div>

            <DialogFooter>
              <Button type="submit" disabled={saveProfileEdit.isPending}>
                {saveProfileEdit.isPending ? "جارٍ الحفظ..." : "حفظ التعديلات"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {isAdmin && (
        <OwnerPanel
          open={ownerOpen}
          onOpenChange={setOwnerOpen}
          seats={room.seats}
          initialStudent={ownerStudent}
        />
      )}

      {secondsLeft !== null && <FocusWarning secondsLeft={secondsLeft} />}

      <Dialog open={kicked !== null} onOpenChange={(open) => !open && setKicked(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>انتهت الجلسة تلقائياً</DialogTitle>
            <DialogDescription>
              تم حفظ وقت مذاكرتك ({kicked}) وإخلاء المكتب.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" onClick={() => setKicked(null)}>
              حسناً
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
