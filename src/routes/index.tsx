import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { GraduationCap, Timer, Trophy, Users } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import classroomWall from "@/assets/classroom-wall.webp";
import { supabase } from "@/integrations/supabase/client";
import { arabicError } from "@/lib/messages";

const DESCRIPTION =
  "غرفة مذاكرة افتراضية دافئة. اجلس على مكتب بجوار أصدقائك، شغّل مؤقّت المذاكرة وتصدّر لوحة أفضل 10.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Study Arena — ذاكروا معًا في فصل افتراضي دافئ" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Study Arena — ذاكروا معًا في فصل افتراضي دافئ" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const FEATURES = [
  { icon: Users, title: "اجلس مع أصدقائك", text: "اختر مكتبًا وشاهد من يذاكر معك الآن." },
  { icon: Timer, title: "حافظ على تركيزك", text: "إذا غادرت الصفحة 10 ثوانٍ ستفقد مقعدك." },
  { icon: Trophy, title: "تصدّر اللوحة", text: "كل جلسة تُضاف إلى إجمالي ساعات مذاكرتك." },
];

function Index() {
  const navigate = useNavigate();
  // A student who signed in on this device before is remembered: no email or password again,
  // only their name and one tap to enter.
  const [returning, setReturning] = useState<{ id: string; name: string } | null>(null);
  const [name, setName] = useState("");
  const [entering, setEntering] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      const userId = data.session?.user.id;
      if (!userId) return;
      const profile = await supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle();
      if (cancelled) return;
      const saved = profile.data?.display_name ?? "";
      setReturning({ id: userId, name: saved });
      setName(saved);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const enter = async (e: FormEvent) => {
    e.preventDefault();
    if (!returning) return;
    const clean = name.trim().slice(0, 40);
    if (clean === "") {
      toast.error("يرجى كتابة الاسم");
      return;
    }
    setEntering(true);
    if (clean !== returning.name) {
      const { error } = await supabase.from("profiles").update({ display_name: clean }).eq("id", returning.id);
      if (error) {
        setEntering(false);
        toast.error(arabicError(error, "تعذّر حفظ الاسم"));
        return;
      }
    }
    await navigate({ to: "/room" });
  };

  const useAnotherAccount = async () => {
    await supabase.auth.signOut();
    setReturning(null);
    await navigate({ to: "/auth" });
  };

  return (
    <main className="relative flex min-h-dvh flex-col">
      <img
        src={classroomWall}
        alt=""
        width={1904}
        height={816}
        fetchPriority="high"
        className="absolute inset-0 size-full object-cover object-[70%_center]"
      />
      <div className="absolute inset-0 bg-linear-to-b from-espresso/70 via-espresso/55 to-espresso/90" aria-hidden />
      <div className="relative mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-5 py-12 text-center text-espresso-foreground">
        <GraduationCap className="size-12 text-glow" />
        <h1 className="mt-3 text-5xl font-semibold tracking-tight sm:text-7xl">Study Arena</h1>
        <p className="mt-4 max-w-xl text-lg text-espresso-foreground/85">
          فصل صغير دافئ على الإنترنت. اجلس على مكتب، شغّل المؤقّت وذاكر جنبًا إلى جنب مع أصدقائك.
        </p>
        {returning ? (
          <form
            onSubmit={enter}
            className="mt-8 w-full max-w-sm rounded-2xl bg-card p-5 text-start text-card-foreground shadow-badge"
          >
            <p className="font-sans text-lg font-bold">أهلاً بعودتك 👋</p>
            <p className="mt-1 text-sm text-muted-foreground">
              هذا الجهاز يتذكّرك — اكتب اسمك وادخل مباشرة.
            </p>
            <label htmlFor="returningName" className="mt-4 block text-sm font-bold">
              اسمك في الغرفة
            </label>
            <input
              id="returningName"
              value={name}
              maxLength={40}
              autoComplete="nickname"
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-base outline-hidden focus-visible:border-ring"
            />
            <button
              type="submit"
              disabled={entering}
              className="mt-4 w-full cursor-pointer rounded-full bg-primary px-7 py-3 text-base font-bold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
            >
              {entering ? "جارٍ الدخول…" : "ادخل غرفة المذاكرة"}
            </button>
            <button
              type="button"
              onClick={useAnotherAccount}
              className="mt-3 w-full cursor-pointer text-center text-xs font-bold text-muted-foreground hover:text-foreground"
            >
              لست أنت؟ ادخل بحساب آخر
            </button>
          </form>
        ) : (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/room"
              className="rounded-full bg-primary px-7 py-3 text-base font-bold text-primary-foreground shadow-badge transition-colors hover:bg-primary/90"
            >
              ادخل غرفة المذاكرة
            </Link>
            <Link
              to="/auth"
              className="rounded-full border border-espresso-foreground/40 px-7 py-3 text-base font-bold transition-colors hover:bg-espresso-foreground/10"
            >
              تسجيل الدخول
            </Link>
          </div>
        )}
        <ul className="mt-12 grid w-full gap-3 sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-2xl bg-espresso/70 p-4 text-start backdrop-blur-sm">
              <Icon className="size-5 text-glow" />
              <h2 className="mt-2 font-sans text-base font-bold">{title}</h2>
              <p className="text-sm text-espresso-foreground/75">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
