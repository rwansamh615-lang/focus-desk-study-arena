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
import type { RoomProfile, RoomSeat } from "@/hooks/use-room";
import { firstEmptySeat, pageOfSeat, PAGE_COUNT, seatsOnPage } from "@/lib/seat-grid";
import { playChime } from "@/lib/sounds";
import { rankLeaderboard, SEAT_COUNT } from "@/lib/study";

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
  onKick?: (userId: string, name: string) => void;
  onOpenProfileEdit?: () => void;
}

interface BoardNote {
  id: string;
  author: string;
  text: string;
}

interface TodoItem {
  id: string;
  text: string;
  done: boolean;
}

const DEFAULT_NOTES: BoardNote[] = [
  {
    id: "dua-start",
    author: "دعاء بدء المذاكرة",
    text: "اللهم إني أسألك فهم النبيين وحفظ المرسلين والملائكة المقربين 🤲",
  },
  {
    id: "dua-end",
    author: "دعاء تثبيت الحفظ",
    text: "اللهم إني أستودعك ما قرأت وما حفظت فردّه إليّ عند حاجتي إليه ✨",
  },
];

function getBadge(totalSeconds: number): string {
  const hours = totalSeconds / 3600;
  if (hours >= 10) return "أسطورة الفصل 🥇";
  if (hours >= 5) return "دحيح 🥈";
  if (hours >= 1) return "مجتهد 🥉";
  return "مبتدئ 🌱";
}

function pageLabel(page: number): string {
  const from = page * 96 + 1;
  const to = Math.min((page + 1) * 96, SEAT_COUNT);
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
  onKick,
  onOpenProfileEdit,
}: RoomSceneProps) {
  const [page, setPage] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null);

  const [boardNotes, setBoardNotes] = useState<BoardNote[]>(() => {
    try {
      const saved = localStorage.getItem("study_arena_board_notes");
      return saved ? JSON.parse(saved) : DEFAULT_NOTES;
    } catch {
      return DEFAULT_NOTES;
    }
  });
  const [newNote, setNewNote] = useState("");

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
      localStorage.setItem("study_arena_board_notes", JSON.stringify(boardNotes));
    } catch {}
  }, [boardNotes]);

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
    const item: BoardNote = {
      id: Date.now().toString(),
      author: myProfile?.display_name ?? "طالب",
      text: clean.slice(0, 120),
    };
    setBoardNotes((prev) => [item, ...prev].slice(0, 6));
    setNewNote("");
  };

  const removeBoardNote = (id: string) => {
    setBoardNotes((prev) => prev.filter((n) => n.id !== id));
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
  return (
    <div className="room-floor min-h-full">
      <div
        className="relative bg-cover bg-center border-b border-espresso/20 px-3 py-5"
        style={{ backgroundImage: "url(" + classroomWall + ")" }}
      >
        <div className="mx-auto max-w-4xl flex flex-col items-center gap-3">
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1.5 rounded-full bg-emerald-950/90 px-3 py-1 text-xs font-bold text-emerald-300 shadow">
                <Users className="size-3.5 text-emerald-400" />
                يذاكر الآن: {seats.length}
              </span>
              {myProfile && (
                <span className="rounded-full bg-amber-950/90 px-3 py-1 text-xs font-bold text-amber-300 shadow">
                  {getBadge(myProfile.total_seconds)}
                </span>
              )}
            </div>

            {onOpenProfileEdit && (
              <button
                type="button"
                onClick={onOpenProfileEdit}
                className="flex items-center gap-1.5 rounded-full bg-espresso/95 px-3 py-1.5 text-xs font-bold text-espresso-foreground shadow hover:bg-espresso cursor-pointer"
              >
                <Settings className="size-3.5" />
                تعديل بياناتي {isAdmin ? "(المالكة 👑)" : ""}
              </button>
            )}
          </div>

          <Leaderboard entries={board} currentUserId={currentUserId} />

          <div className="w-full rounded-2xl border-4 border-amber-900/90 bg-emerald-950/95 p-3.5 text-emerald-50 shadow-lg">
            <div className="mb-2 flex items-center justify-between border-b border-emerald-800/70 pb-1.5">
              <span className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Sparkles className="size-4" />
                سبورة الفصل ونوتة التحفيز
              </span>
              <span className="text-[10px] text-emerald-300/80">
                علّق دعاءً أو نصيحة لزملائك
              </span>
            </div>

            <div className="space-y-1.5 max-h-28 overflow-y-auto mb-2.5 pr-1">
              {boardNotes.map((note) => (
                <div
                  key={note.id}
                  className="flex items-start justify-between gap-2 rounded-lg bg-emerald-900/50 px-2.5 py-1.5 text-xs"
                >
                  <div>
                    <span className="font-bold text-amber-300">{note.author}: </span>
                    <span className="text-emerald-50">{note.text}</span>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => removeBoardNote(note.id)}
                      title="مسح من السبورة"
                      className="text-emerald-300/60 hover:text-red-300 cursor-pointer shrink-0"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                addBoardNote();
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                maxLength={120}
                placeholder="اكتب نوتة أو دعاءً ليظهر على السبورة..."
                className="flex-1 rounded-full bg-emerald-900/80 px-3 py-1.5 text-xs text-white placeholder:text-emerald-300/60 outline-hidden border border-emerald-700/60"
              />
              <button
                type="submit"
                className="flex items-center gap-1 rounded-full bg-amber-500 px-3 py-1.5 text-xs font-bold text-emerald-950 hover:bg-amber-400 cursor-pointer"
              >
                <Send className="size-3.5" />
                تعليق
              </button>
            </form>
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-2 pb-10 sm:px-6 pt-3">
        <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTool(activeTool === "pomo" ? "none" : "pomo")}
            className={
              activeTool === "pomo"
                ? "flex items-center gap-1.5 rounded-full bg-espresso px-3 py-1.5 text-xs font-bold text-espresso-foreground shadow cursor-pointer"
                : "flex items-center gap-1.5 rounded-full bg-floor-deep/80 px-3 py-1.5 text-xs font-bold text-espresso hover:bg-floor-deep cursor-pointer"
            }
          >
            <Clock className="size-3.5" />
            مؤقت بومودورو ({pomoMins}:{pomoSecs})
          </button>

          <button
            type="button"
            onClick={() => setActiveTool(activeTool === "todo" ? "none" : "todo")}
            className={
              activeTool === "todo"
                ? "flex items-center gap-1.5 rounded-full bg-espresso px-3 py-1.5 text-xs font-bold text-espresso-foreground shadow cursor-pointer"
                : "flex items-center gap-1.5 rounded-full bg-floor-deep/80 px-3 py-1.5 text-xs font-bold text-espresso hover:bg-floor-deep cursor-pointer"
            }
          >
            <ListTodo className="size-3.5" />
            مهامي ({todos.filter((t) => t.done).length}/{todos.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTool(activeTool === "note" ? "none" : "note")}
            className={
              activeTool === "note"
                ? "flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1.5 text-xs font-bold text-espresso shadow cursor-pointer"
                : "flex items-center gap-1.5 rounded-full bg-amber-200/90 px-3 py-1.5 text-xs font-bold text-espresso hover:bg-amber-200 cursor-pointer"
            }
          >
            <StickyNote className="size-3.5" />
            ملاحظاتي الصفراء
          </button>
        </div>

        {activeTool === "pomo" && (
          <div className="mx-auto mb-4 max-w-md rounded-2xl border border-espresso/20 bg-card p-3.5 text-center shadow">
            <p className="font-mono text-2xl font-bold text-espresso" dir="ltr">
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
                  className={
                    pomoMinutes === m
                      ? "rounded-full bg-espresso px-2.5 py-1 text-xs font-bold text-espresso-foreground cursor-pointer"
                      : "rounded-full bg-espresso/10 px-2.5 py-1 text-xs font-bold text-espresso cursor-pointer"
                  }
                >
                  {m} دقيقة
                </button>
              ))}
            </div>
            <div className="mt-3 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setPomoRunning(!pomoRunning)}
                className="flex items-center gap-1 rounded-full bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground cursor-pointer"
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
                className="flex items-center gap-1 rounded-full bg-espresso/10 px-3 py-1.5 text-xs font-bold text-espresso cursor-pointer"
              >
                <RotateCcw className="size-3.5" />
                إعادة
              </button>
            </div>
          </div>
        )}

        {activeTool === "todo" && (
          <div className="mx-auto mb-4 max-w-md rounded-2xl border border-espresso/20 bg-card p-3.5 shadow">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addTodo();
              }}
              className="mb-2 flex gap-1.5"
            >
              <input
                type="text"
                value={todoInput}
                onChange={(e) => setTodoInput(e.target.value)}
                placeholder="اكتب مهمة مذاكرة جديدة..."
                className="flex-1 rounded-full border border-espresso/20 bg-background px-3 py-1 text-xs outline-hidden"
              />
              <button
                type="submit"
                className="rounded-full bg-espresso px-3 py-1 text-xs font-bold text-espresso-foreground cursor-pointer"
              >
                إضافة
              </button>
            </form>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {todos.length === 0 && (
                <p className="text-center text-[11px] text-espresso/60">
                  لا توجد مهام بعد — أضف أهداف جلستك الآن!
                </p>
              )}
              {todos.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-lg bg-espresso/5 px-2.5 py-1 text-xs"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setTodos((prev) =>
                        prev.map((t) => (t.id === item.id ? { ...t, done: !t.done } : t)),
                      )
                    }
                    className="flex items-center gap-1.5 text-right cursor-pointer"
                  >
                    <CheckSquare
                      className={item.done ? "size-3.5 text-emerald-600" : "size-3.5 text-espresso/40"}
                    />
                    <span className={item.done ? "line-through opacity-60" : ""}>{item.text}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTodos((prev) => prev.filter((t) => t.id !== item.id))}
                    className="text-espresso/40 hover:text-destructive cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTool === "note" && (
          <div className="mx-auto mb-4 max-w-md rounded-2xl border-2 border-amber-400 bg-amber-100 p-3 shadow">
            <p className="mb-1 text-[11px] font-bold text-amber-900">
              ورقة ملاحظاتك السريعة (تُحفظ تلقائياً على جهازك):
            </p>
            <textarea
              value={stickyText}
              onChange={(e) => setStickyText(e.target.value)}
              rows={3}
              placeholder="اكتب هنا أي قانون، قاعدة، أو تلخيص سريع أثناء المذاكرة..."
              className="w-full rounded-lg bg-amber-50/90 p-2 text-xs text-espresso outline-hidden"
            />
          </div>
        )}

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-floor/70 px-3 py-2 backdrop-blur-sm">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              aria-label="الصفحة السابقة من المكاتب"
              className="cursor-pointer rounded-full bg-espresso p-1.5 text-espresso-foreground transition-colors hover:bg-espresso/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight className="size-4" />
            </button>
            <select
              value={page}
              onChange={(e) => setPage(Number(e.target.value))}
              aria-label="اختر صفحة المكاتب"
              className="cursor-pointer rounded-full border border-floor-deep bg-espresso px-3 py-1.5 text-xs font-bold text-espresso-foreground outline-hidden"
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
              className="cursor-pointer rounded-full bg-espresso p-1.5 text-espresso-foreground transition-colors hover:bg-espresso/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="size-4" />
            </button>
            {mySeatPage !== null && page !== mySeatPage && (
              <button
                type="button"
                onClick={() => setPage(mySeatPage)}
                className="cursor-pointer rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                مكتبك ({mySeat.seat_number})
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={jumpToEmpty}
            disabled={iAmSeated}
            className={
              iAmSeated
                ? "flex cursor-not-allowed items-center gap-1.5 rounded-full bg-espresso-foreground/10 px-3 py-1.5 text-xs font-bold text-espresso-foreground/50"
                : "flex cursor-pointer items-center gap-1.5 rounded-full bg-glow px-3 py-1.5 text-xs font-bold text-espresso transition-colors hover:bg-glow/90"
            }
          >
            <Crosshair className="size-4" />
            {iAmSeated ? "أنت جالس بالفعل" : "اقفز إلى أول مكتب فارغ"}
          </button>
        </div>

        <div
          ref={gridRef}
          className="grid grid-cols-4 gap-x-1.5 gap-y-4 sm:grid-cols-6 sm:gap-x-4 lg:grid-cols-8 lg:gap-y-6"
        >
          {visibleSeats.map((seatNumber) => {
            const seat = seatByNumber.get(seatNumber);
            const profile = seat ? profileById.get(seat.user_id) : undefined;
            const occupant: DeskOccupant | null = seat
              ? {
                  userId: seat.user_id,
                  name: profile?.display_name ?? "طالب",
                  subject: profile?.subject ?? "—",
                  statusNote: profile?.status_note?.trim()
                    ? profile.status_note.trim()
                    : null,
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
                onKick={onKick}
              />
            );
          })}
        </div>

        <p className="mt-6 text-center text-xs text-espresso-foreground/60">
          {SEAT_COUNT} مكتباً موزعة على {PAGE_COUNT} صفحات — استخدم زر القفز للوصول لأول مكتب فارغ بسرعة.
        </p>
      </div>
    </div>
  );
}
