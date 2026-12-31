import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { GraduationCap, Timer, Trophy, Users } from "lucide-react";
import { useEffect } from "react";

import classroomWall from "@/assets/classroom-wall.webp";
import { supabase } from "@/integrations/supabase/client";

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
  // Signed-in students (and those arriving from an email link) go straight to the room.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/room", replace: true });
    });
  }, [navigate]);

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
