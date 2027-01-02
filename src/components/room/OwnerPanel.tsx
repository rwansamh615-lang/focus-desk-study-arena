import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Crown, DoorOpen, RotateCcw, Search } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { studentsQueryOptions, type RoomProfile, type RoomSeat } from "@/hooks/use-room";
import { supabase } from "@/integrations/supabase/client";
import { arabicError } from "@/lib/messages";
import { formatDuration, hoursMinutesToSeconds, splitHoursMinutes } from "@/lib/study";

interface OwnerPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  seats: RoomSeat[];
  /** Student to open straight away (from a desk's manage button), or null for the list. */
  initialStudent: RoomProfile | null;
}

/** The owner's control panel: remove a student from a desk, fix their details or set their study time. */
export function OwnerPanel({ open, onOpenChange, seats, initialStudent }: OwnerPanelProps) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [student, setStudent] = useState<RoomProfile | null>(null);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [note, setNote] = useState("");
  const [hours, setHours] = useState("0");
  const [minutes, setMinutes] = useState("0");

  const students = useQuery({ ...studentsQueryOptions(search.trim()), enabled: open });
  const seatByUser = new Map(seats.map((s) => [s.user_id, s.seat_number]));

  const select = (next: RoomProfile | null) => {
    setStudent(next);
    if (!next) return;
    const split = splitHoursMinutes(next.total_seconds);
    setName(next.display_name);
    setSubject(next.subject);
    setNote(next.status_note);
    setHours(String(split.hours));
    setMinutes(String(split.minutes));
  };

  useEffect(() => {
    if (open) select(initialStudent);
    // Only when the panel opens or is pointed at another student.
  }, [open, initialStudent]);

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["room"] }),
      queryClient.invalidateQueries({ queryKey: ["profile"] }),
    ]);
  };

  const kick = useMutation({
    mutationFn: async (target: RoomProfile) => {
      const { error } = await supabase.rpc("admin_kick_user", { p_target_user_id: target.id });
      if (error) throw error;
      return target.display_name;
    },
    onSuccess: (who) => toast.success("تم إخراج " + who + " من المكتب وحفظ وقته"),
    onError: (error) => toast.error(arabicError(error, "تعذّر إخراج الطالب")),
    onSettled: refresh,
  });

  const setTime = async (target: RoomProfile, seconds: number) => {
    const { error } = await supabase.rpc("admin_set_total_seconds", {
      p_target_user_id: target.id,
      p_seconds: seconds,
    });
    if (error) throw error;
  };

  const save = useMutation({
    mutationFn: async (target: RoomProfile) => {
      const { error } = await supabase.rpc("admin_update_profile", {
        p_target_user_id: target.id,
        p_display_name: name,
        p_subject: subject,
        p_status_note: note,
      });
      if (error) throw error;
      const before = splitHoursMinutes(target.total_seconds);
      const seconds = hoursMinutesToSeconds(Number(hours), Number(minutes));
      if (seconds !== hoursMinutesToSeconds(before.hours, before.minutes)) {
        await setTime(target, seconds);
      }
    },
    onSuccess: () => {
      toast.success("تم حفظ التعديلات");
      setStudent(null);
    },
    onError: (error) => toast.error(arabicError(error, "تعذّر حفظ التعديلات")),
    onSettled: refresh,
  });

  const resetTime = useMutation({
    mutationFn: (target: RoomProfile) => setTime(target, 0),
    onSuccess: () => {
      toast.success("تم تصفير الوقت");
      setHours("0");
      setMinutes("0");
      setStudent(null);
    },
    onError: (error) => toast.error(arabicError(error, "تعذّر تصفير الوقت")),
    onSettled: refresh,
  });

  const busy = kick.isPending || save.isPending || resetTime.isPending;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (student) save.mutate(student);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Crown className="size-5 text-primary" />
            لوحة المالكة
          </DialogTitle>
          <DialogDescription>
            {student
              ? "عدّلي بيانات الطالب أو وقته، أو أخرجيه من مكتبه."
              : "اختاري طالباً لتعديل بياناته أو وقته، أو لإخراجه من مكتبه."}
          </DialogDescription>
        </DialogHeader>

        {student === null ? (
          <div className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="ابحثي باسم الطالب"
                placeholder="ابحثي باسم الطالب..."
                className="ps-9"
              />
            </div>
            <ul className="space-y-1.5">
              {students.isPending && <li className="py-4 text-center text-sm text-muted-foreground">جارٍ التحميل…</li>}
              {students.isError && (
                <li className="py-4 text-center text-sm text-destructive">تعذّر تحميل قائمة الطلاب</li>
              )}
              {students.data?.length === 0 && (
                <li className="py-4 text-center text-sm text-muted-foreground">لا يوجد طلاب بهذا الاسم</li>
              )}
              {students.data?.map((s) => {
                const seat = seatByUser.get(s.id);
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => select(s)}
                      className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-start transition-colors hover:bg-accent"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold">{s.display_name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {seat !== undefined ? "يذاكر الآن · مكتب " + seat : "خارج الغرفة"} · {s.subject}
                        </span>
                      </span>
                      <span className="font-mono text-xs tabular-nums" dir="ltr">
                        {formatDuration(s.total_seconds)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <button
              type="button"
              onClick={() => setStudent(null)}
              className="flex cursor-pointer items-center gap-1 text-xs font-bold text-muted-foreground hover:text-foreground"
            >
              <ArrowRight className="size-3.5" />
              كل الطلاب
            </button>

            <div className="space-y-2">
              <Label htmlFor="ownerName">الاسم الظاهر</Label>
              <Input id="ownerName" value={name} maxLength={40} required onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ownerSubject">المادة</Label>
              <Input id="ownerSubject" value={subject} maxLength={60} onChange={(e) => setSubject(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ownerNote">فقاعة الحالة (اتركيها فارغة لمسحها)</Label>
              <Input id="ownerNote" value={note} maxLength={80} onChange={(e) => setNote(e.target.value)} />
            </div>

            <fieldset className="space-y-2 rounded-xl border border-border p-3">
              <legend className="px-1 text-sm font-bold">إجمالي وقت المذاكرة</legend>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="ownerHours">ساعات</Label>
                  <Input
                    id="ownerHours"
                    type="number"
                    min={0}
                    max={99999}
                    dir="ltr"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ownerMinutes">دقائق</Label>
                  <Input
                    id="ownerMinutes"
                    type="number"
                    min={0}
                    max={59}
                    dir="ltr"
                    value={minutes}
                    onChange={(e) => setMinutes(e.target.value)}
                  />
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => resetTime.mutate(student)}
                className="w-full gap-1.5"
              >
                <RotateCcw className="size-3.5" />
                تصفير الوقت
              </Button>
              <p className="text-xs text-muted-foreground">
                عند تغيير الوقت لطالب جالس الآن يبدأ عدّاد جلسته من جديد.
              </p>
            </fieldset>

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="destructive"
                disabled={busy || !seatByUser.has(student.id)}
                onClick={() => kick.mutate(student, { onSuccess: () => setStudent(null) })}
                className="gap-1.5"
              >
                <DoorOpen className="size-4" />
                {seatByUser.has(student.id) ? "إخراج من المكتب" : "ليس على مكتب"}
              </Button>
              <Button type="submit" disabled={busy}>
                {save.isPending ? "جارٍ الحفظ…" : "حفظ التعديلات"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
