import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crosshair,
  ListTodo,
  Pause,
  Play,
  RotateCcw,
  Send,
  Settings,
  Sparkles,
  StickyNote,
  Trash2,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import classroomWall from "@/assets/classroom-wall.webp";
import { DeskSeat, type DeskOccupant } from "@/components/room/DeskSeat";
import { Leaderboard } from "@/components/room/Leaderboard";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { RoomBoardNote, RoomProfile, RoomSeat } from "@/hooks/use-room";
import { BOARD_DUAS, DUA_ROTATE_MS, pickRotating, rotationSlot } from "@/lib/adhkar";
import { firstEmptySeat, pageOfSeat, PAGE_COUNT, SEATS_PER_PAGE, seatsOnPage } from "@/lib/seat-grid";
import { cn } from "@/lib/utils";
import { playChime } from "@/lib/sounds";
import { formatDuration, rankLeaderboard, SEAT_COUNT } from "@/lib/study";

interface RoomSceneProps {
  seats: RoomSeat[];
  profiles: RoomProfile[];
  currentUserId: string;
  now: number;
  pendingSeat: number | null;
  onSit: (seatNumber: number) => void;
  jumpToSeat: number | null;
  onJumpHandled: () => void;
  isAdmin?: boolean;
  onManage?: ((userId: string) => void) | undefined;
  onOpenProfileEdit?: (() => void) | undefined;
  /** Notes every student sees on the class board, newest first. */
  boardNotes: RoomBoardNote[];
  onAddNote: (text: string) => void;
  onDeleteNote: (id: string) => void;
}

interface TodoItem {
  id: string;
  text: string;
  done: boolean;
}

function getBadge(totalSeconds: number): string {
  const hours = totalSeconds / 3600;
  if (hours >= 10) return "أسطورة الفصل 🥇";
  if (hours >= 5) return "دحيح 🥈";
  if (hours >= 1) return "مجتهد 🥉";
  return "مبتدئ 🌱";
}

function pageLabel(page: number): string {
  const from = page * SEATS_PER_PAGE + 1;
  const to = Math.min((page + 1) * SEATS_PER_PAGE, SEAT_COUNT);
  return "المكاتب " + from + "-" + to;
}
export function RoomScene({
  seats,
  profiles,
  currentUserId,
  now,
  pendingSeat,
  onSit,
  jumpToSeat,
  onJumpHandled,
  isAdmin = false,
  onManage,
  onOpenProfileEdit,
  boardNotes,
  onAddNote,
  onDeleteNote,
}: RoomSceneProps) {
  const [page, setPage] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null);

  const [newNote, setNewNote] = useState("");
  const [openBoard, setOpenBoard] = useState<"none" | "top" | "notes">("none");

  // The board's duas change on a timer; it starts only for students who have not asked for reduced motion.
  const [duasRotating, setDuasRotating] = useState(false);
  const [duaSlot, setDuaSlot] = useState(() => rotationSlot(now, DUA_ROTATE_MS));
  useEffect(() => {
    setDuasRotating(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  const liveDuaSlot = rotationSlot(now, DUA_ROTATE_MS);
  useEffect(() => {
    if (duasRotating) setDuaSlot(liveDuaSlot);
  }, [duasRotating, liveDuaSlot]);
  const boardDuas = pickRotating(BOARD_DUAS, duaSlot, 2);

  const [activeTool, setActiveTool] = useState<"none" | "pomo" | "todo" | "note">("none");
  const [pomoMinutes, setPomoMinutes] = useState(25);
  const [pomoSecondsLeft, setPomoSecondsLeft] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);

  const [todos, setTodos] = useState<TodoItem[]>(() => {
    try {
      const saved = localStorage.getItem("study_arena_todos");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [todoInput, setTodoInput] = useState("");

  const [stickyText, setStickyText] = useState(() => {
    try {
      return localStorage.getItem("study_arena_sticky") ?? "";
    } catch {
      return "";
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("study_arena_todos", JSON.stringify(todos));
    } catch {}
  }, [todos]);

  useEffect(() => {
    try {
      localStorage.setItem("study_arena_sticky", stickyText);
    } catch {}
  }, [stickyText]);

  useEffect(() => {
    if (!pomoRunning) return;
    const timer = window.setInterval(() => {
      setPomoSecondsLeft((prev) => {
        if (prev <= 1) {
          setPomoRunning(false);
          playChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pomoRunning]);

  const requestedPage = jumpToSeat === null ? null : pageOfSeat(jumpToSeat);
  useEffect(() => {
    if (requestedPage === null) return;
    setPage(requestedPage);
    onJumpHandled();
  }, [requestedPage, onJumpHandled]);

  const profileById = new Map(profiles.map((p) => [p.id, p]));
  const seatByNumber = new Map(seats.map((s) => [s.seat_number, s]));
  const mySeat = seats.find((s) => s.user_id === currentUserId) ?? null;
  const myProfile = profileById.get(currentUserId);
  const iAmSeated = mySeat !== null;
  const board = rankLeaderboard(profiles, seats, now);
  const visibleSeats = seatsOnPage(page);

  const addBoardNote = () => {
    const clean = newNote.trim();
    if (!clean) return;
    onAddNote(clean.slice(0, 120));
    setNewNote("");
  };

  const addTodo = () => {
    const clean = todoInput.trim();
    if (!clean) return;
    setTodos((prev) => [...prev, { id: Date.now().toString(), text: clean, done: false }]);
    setTodoInput("");
  };

  const jumpToEmpty = () => {
    if (iAmSeated) return;
    const empty = firstEmptySeat(seats.map((s) => s.seat_number), 1);
    if (empty === null) return;
    setPage(pageOfSeat(empty));
    gridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const mySeatPage = mySeat ? pageOfSeat(mySeat.seat_number) : null;
  const pomoMins = String(Math.floor(pomoSecondsLeft / 60)).padStart(2, "0");
  const pomoSecs = String(pomoSecondsLeft % 60).padStart(2, "0");
  const toggleTool = (tool: "pomo" | "todo" | "note") =>
    setActiveTool((current) => (current === tool ? "none" : tool));
  const railButton =
    "flex size-11 cursor-pointer flex-col items-center justify-center rounded-full bg-espresso text-espresso-foreground shadow-badge ring-1 ring-espresso-foreground/25 transition-colors hover:bg-floor-deep";
  const toolTitles = { pomo: "مؤقت بومودورو", todo: "مهامي", note: "ملاحظاتي", none: "" };

  return (
    <div className="room-floor min-h-full">
      <section
        className="relative border-b-4 border-floor-deep bg-cover bg-center"
        style={{ backgroundImage: "url(" + classroomWall + ")" }}
      >
        <div className="bg-espresso/20 px-3 pt-3 pb-4 sm:px-6 sm:pb-8">
          <div className="mx-auto flex max-w-7xl flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex items-center gap-1.5 rounded-full bg-espresso px-3 py-1.5 text-xs font-bold text-espresso-foreground shadow-badge">
                  <Users className="size-3.5 text-live" />
                  يذاكر الآن: {seats.length}
                </span>
                {myProfile && (
                  <span className="rounded-full bg-glow px-3 py-1.5 text-xs font-bold text-espresso shadow-badge">
                    {getBadge(myProfile.total_seconds)}
                  </span>
                )}
              </div>
              {onOpenProfileEdit && (
                <button
                  type="button"
                  onClick={onOpenProfileEdit}
                  className="flex cursor-pointer items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-xs font-bold text-card-foreground shadow-badge transition-colors hover:bg-accent"
                >
                  <Settings className="size-3.5" />
                  تعديل بياناتي
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:max-w-md sm:gap-3">
              <button
                type="button"
                onClick={() => setOpenBoard("top")}
                aria-label="افتح لوحة أفضل 10"
                className="flex min-w-0 cursor-pointer flex-col rounded-lg border-[3px] border-floor-deep bg-board p-2 text-start font-mono text-board-foreground shadow-badge transition-transform hover:scale-[1.02]"
              >
                <span className="mb-1 flex items-center justify-between gap-1 border-b border-board-foreground/25 pb-1 text-[10px] font-bold">
                  <span className="led-text">أفضل 10</span>
                  <span className="flex items-center gap-1 text-live">
                    <span className="size-1.5 animate-pulse rounded-full bg-live" />
                    مباشر
                  </span>
                </span>
                {[0, 1, 2].map((i) => {
                  const entry = board[i];
                  return (
                    <span key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-1.5 text-[10px] leading-4">
                      <span className="truncate">
                        {i + 1}. {entry?.name ?? "· · ·"}
                      </span>
                      <span className="tabular-nums" dir="ltr">
                        {entry ? formatDuration(entry.seconds) : "--:--:--"}
                      </span>
                    </span>
                  );
                })}
                <span className="mt-auto pt-1 text-center font-sans text-[10px] text-board-foreground/65">
                  اضغط لعرض الكل
                </span>
              </button>

              <div className="flex min-w-0 flex-col rounded-lg border-[3px] border-floor-deep bg-board p-2 text-board-foreground shadow-badge">
                <div className="mb-1 flex items-center justify-between gap-1 border-b border-board-foreground/25 pb-1">
                  <span className="flex items-center gap-1 text-[10px] font-bold text-glow">
                    <Sparkles className="size-3" />
                    سبورة الفصل
                  </span>
                  <button
                    type="button"
                    onClick={() => setDuasRotating((on) => !on)}
                    aria-label={duasRotating ? "إيقاف تبديل الأدعية" : "تشغيل تبديل الأدعية"}
                    title={duasRotating ? "إيقاف تبديل الأدعية" : "تشغيل تبديل الأدعية"}
                    className="cursor-pointer rounded-full p-0.5 text-board-foreground/70 hover:text-glow"
                  >
                    {duasRotating ? <Pause className="size-3" /> : <Play className="size-3" />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenBoard("notes")}
                  className="flex min-w-0 flex-1 cursor-pointer flex-col text-start"
                >
                  <span
                    data-testid="board-dua"
                    className="line-clamp-3 text-[11px] leading-snug text-espresso-foreground"
                  >
                    {boardDuas[0]?.text}
                  </span>
                  <span className="mt-auto pt-1 text-center text-[10px] text-board-foreground/65">
                    {boardNotes.length > 0
                      ? "نوتات الزملاء: " + boardNotes.length + " · افتح السبورة"
                      : "افتح السبورة واكتب نوتة"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-3 px-2 pt-3 pb-10 sm:px-6">
        <section aria-label="المكاتب" className="space-y-4">
          <div
            ref={gridRef}
            className="flex scroll-mt-2 flex-wrap items-center justify-between gap-2 rounded-2xl bg-espresso px-3 py-2 text-espresso-foreground shadow-badge"
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                aria-label="الصفحة السابقة من المكاتب"
                className="cursor-pointer rounded-full bg-espresso-foreground/10 p-1.5 transition-colors hover:bg-espresso-foreground/20 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="size-4" />
              </button>
              <select
                value={page}
                onChange={(e) => setPage(Number(e.target.value))}
                aria-label="اختر صفحة المكاتب"
                className="cursor-pointer rounded-full border border-espresso-foreground/20 bg-espresso px-3 py-1.5 text-xs font-bold text-espresso-foreground outline-hidden"
              >
                {Array.from({ length: PAGE_COUNT }, (_, p) => (
                  <option key={p} value={p}>
                    {pageLabel(p)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(PAGE_COUNT - 1, p + 1))}
                disabled={page === PAGE_COUNT - 1}
                aria-label="الصفحة التالية من المكاتب"
                className="cursor-pointer rounded-full bg-espresso-foreground/10 p-1.5 transition-colors hover:bg-espresso-foreground/20 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="size-4" />
              </button>
            </div>
            {mySeat !== null ? (
              <button
                type="button"
                onClick={() => setPage(pageOfSeat(mySeat.seat_number))}
                disabled={page === mySeatPage}
                className="cursor-pointer rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-default disabled:opacity-70"
              >
                مكتبك رقم {mySeat.seat_number}
              </button>
            ) : (
              <button
                type="button"
                onClick={jumpToEmpty}
                className="flex cursor-pointer items-center gap-1.5 rounded-full bg-glow px-3 py-1.5 text-xs font-bold text-espresso transition-colors hover:bg-glow/90"
              >
                <Crosshair className="size-4" />
                أول مكتب فارغ
              </button>
            )}
          </div>

          <div className="grid grid-cols-4 items-end gap-x-1 gap-y-4 sm:grid-cols-6 sm:gap-x-3 lg:grid-cols-8 lg:gap-y-6 2xl:grid-cols-12">
            {visibleSeats.map((seatNumber) => {
              const seat = seatByNumber.get(seatNumber);
              const profile = seat ? profileById.get(seat.user_id) : undefined;
              const occupant: DeskOccupant | null = seat
                ? {
                    userId: seat.user_id,
                    name: profile?.display_name ?? "طالب",
                    subject: profile?.subject ?? "—",
                    statusNote: profile?.status_note?.trim() ? profile.status_note.trim() : null,
                    avatar: profile?.avatar ?? "female",
                    startedAt: seat.started_at,
                    isMe: seat.user_id === currentUserId,
                  }
                : null;
              return (
                <DeskSeat
                  key={seatNumber}
                  seatNumber={seatNumber}
                  occupant={occupant}
                  now={now}
                  canSit={!iAmSeated}
                  busy={pendingSeat === seatNumber}
                  onSit={onSit}
                  isAdmin={isAdmin}
                  onManage={onManage}
                />
              );
            })}
          </div>


          <p className="text-center text-xs text-espresso-foreground/70">
            {SEAT_COUNT} مكتباً موزعة على {PAGE_COUNT} صفحة.
          </p>
        </section>
      </div>

      <div role="group" aria-label="أدوات المذاكرة" className="fixed end-2 bottom-24 z-30 flex flex-col gap-2">
        <button type="button" onClick={() => toggleTool("pomo")} aria-label="مؤقت بومودورو" title="مؤقت بومودورو" className={railButton}>
          <Clock className="size-4" />
          {pomoRunning && (
            <span className="font-mono text-[9px] leading-none text-glow" dir="ltr">
              {pomoMins}:{pomoSecs}
            </span>
          )}
        </button>
        <button type="button" onClick={() => toggleTool("todo")} aria-label="مهامي" title="مهامي" className={railButton}>
          <ListTodo className="size-4" />
          {todos.length > 0 && (
            <span className="font-mono text-[9px] leading-none text-glow" dir="ltr">
              {todos.filter((t) => t.done).length}/{todos.length}
            </span>
          )}
        </button>
        <button type="button" onClick={() => toggleTool("note")} aria-label="ملاحظاتي" title="ملاحظاتي" className={railButton}>
          <StickyNote className="size-4" />
        </button>
      </div>

      <Dialog open={activeTool !== "none"} onOpenChange={(open) => !open && setActiveTool("none")}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{toolTitles[activeTool]}</DialogTitle>
            <DialogDescription>أدواتك الخاصة — تُحفظ على جهازك فقط.</DialogDescription>
          </DialogHeader>
          {activeTool === "pomo" && (
            <div className="mt-2 rounded-xl bg-muted p-3 text-center">
              <p className="font-mono text-3xl font-bold" dir="ltr">
                {pomoMins}:{pomoSecs}
              </p>
              <div className="mt-2 flex justify-center gap-2">
                {[25, 50].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setPomoRunning(false);
                      setPomoMinutes(m);
                      setPomoSecondsLeft(m * 60);
                    }}
                    className={cn(
                      "cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-colors",
                      pomoMinutes === m
                        ? "bg-espresso text-espresso-foreground"
                        : "bg-card text-card-foreground hover:bg-accent",
                    )}
                  >
                    {m} دقيقة
                  </button>
                ))}
              </div>
              <div className="mt-3 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setPomoRunning(!pomoRunning)}
                  className="flex cursor-pointer items-center gap-1 rounded-full bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  {pomoRunning ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                  {pomoRunning ? "إيقاف مؤقت" : "ابدأ المؤقت"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPomoRunning(false);
                    setPomoSecondsLeft(pomoMinutes * 60);
                  }}
                  className="flex cursor-pointer items-center gap-1 rounded-full bg-card px-3 py-1.5 text-xs font-bold text-card-foreground transition-colors hover:bg-accent"
                >
                  <RotateCcw className="size-3.5" />
                  إعادة
                </button>
              </div>
            </div>
          )}

          {activeTool === "todo" && (
            <div className="mt-2 rounded-xl bg-muted p-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addTodo();
                }}
                className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] gap-1.5"
              >
                <input
                  type="text"
                  value={todoInput}
                  onChange={(e) => setTodoInput(e.target.value)}
                  aria-label="مهمة جديدة"
                  placeholder="اكتب مهمة مذاكرة جديدة..."
                  className="min-w-0 rounded-full border border-input bg-card px-3 py-1.5 text-xs outline-hidden focus-visible:border-ring"
                />
                <button
                  type="submit"
                  className="cursor-pointer rounded-full bg-espresso px-3 py-1.5 text-xs font-bold text-espresso-foreground"
                >
                  إضافة
                </button>
              </form>
              <div className="max-h-40 space-y-1 overflow-y-auto">
                {todos.length === 0 && (
                  <p className="py-2 text-center text-xs text-muted-foreground">
                    لا توجد مهام بعد — أضف أهداف جلستك الآن!
                  </p>
                )}
                {todos.map((item) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-card px-2.5 py-1.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setTodos((prev) =>
                          prev.map((t) => (t.id === item.id ? { ...t, done: !t.done } : t)),
                        )
                      }
                      className="flex min-w-0 cursor-pointer items-center gap-1.5 text-start"
                    >
                      <CheckSquare
                        className={cn("size-4 shrink-0", item.done ? "text-primary" : "text-muted-foreground")}
                      />
                      <span className={cn("truncate", item.done && "line-through opacity-60")}>{item.text}</span>
                    </button>
                    <button
                      type="button"
                      aria-label="حذف المهمة"
                      onClick={() => setTodos((prev) => prev.filter((t) => t.id !== item.id))}
                      className="cursor-pointer text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTool === "note" && (
            <div className="mt-2 rounded-xl border-2 border-glow bg-accent p-3">
              <label htmlFor="stickyNote" className="mb-1.5 block text-xs font-bold text-accent-foreground">
                ورقة ملاحظاتك السريعة (تُحفظ تلقائياً على جهازك)
              </label>
              <textarea
                id="stickyNote"
                value={stickyText}
                onChange={(e) => setStickyText(e.target.value)}
                rows={4}
                placeholder="اكتب هنا أي قانون، قاعدة، أو تلخيص سريع أثناء المذاكرة..."
                className="w-full rounded-lg bg-card p-2 text-sm text-card-foreground outline-hidden"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={openBoard === "top"} onOpenChange={(open) => !open && setOpenBoard("none")}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>لوحة الأوائل</DialogTitle>
            <DialogDescription>أفضل 10 طلاب حسب إجمالي ساعات المذاكرة.</DialogDescription>
          </DialogHeader>
          <Leaderboard entries={board} currentUserId={currentUserId} />
        </DialogContent>
      </Dialog>

      <Dialog open={openBoard === "notes"} onOpenChange={(open) => !open && setOpenBoard("none")}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>سبورة الفصل</DialogTitle>
            <DialogDescription>علّق دعاءً أو نصيحة تظهر لكل زملائك في الغرفة.</DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border-4 border-floor-deep bg-board p-3 text-board-foreground">
                <ul className="mb-2.5 max-h-72 space-y-1.5 overflow-y-auto pe-1">
                  {boardNotes.map((note) => (
                    <li
                      key={note.id}
                      className="flex items-start justify-between gap-2 rounded-lg bg-board-foreground/10 px-2.5 py-1.5 text-xs leading-relaxed"
                    >
                      <p className="min-w-0 wrap-anywhere" dir="auto">
                        <span className="font-bold text-glow">{note.author}: </span>
                        <span className="text-espresso-foreground">{note.text}</span>
                      </p>
                      {(isAdmin || note.userId === currentUserId) && (
                        <button
                          type="button"
                          onClick={() => onDeleteNote(note.id)}
                          aria-label="مسح من السبورة"
                          title="مسح من السبورة"
                          className="shrink-0 cursor-pointer text-board-foreground/60 hover:text-destructive-foreground"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </li>
                  ))}
                  {boardDuas.map((dua) => (
                    <li
                      key={dua.title}
                      className="rounded-lg bg-board-foreground/10 px-2.5 py-1.5 text-xs leading-relaxed"
                    >
                      <span className="font-bold text-glow">{dua.title}: </span>
                      <span className="text-espresso-foreground">{dua.text}</span>
                    </li>
                  ))}
                </ul>


                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    addBoardNote();
                  }}
                  className="grid grid-cols-[minmax(0,1fr)_auto] gap-1.5"
                >
                  <input
                    type="text"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    maxLength={120}
                    aria-label="نوتة جديدة على السبورة"
                    placeholder="اكتب نوتة أو دعاءً..."
                    className="min-w-0 rounded-full border border-board-foreground/30 bg-board-foreground/10 px-3 py-1.5 text-xs text-espresso-foreground outline-hidden placeholder:text-board-foreground/55 focus-visible:border-glow"
                  />
                  <button
                    type="submit"
                    className="flex cursor-pointer items-center gap-1 rounded-full bg-glow px-3 py-1.5 text-xs font-bold text-espresso transition-colors hover:bg-glow/90"
                  >
                    <Send className="size-3.5" />
                    تعليق
                  </button>
                </form>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
