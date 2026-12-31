import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { GraduationCap } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import deskFemale from "@/assets/desk-female.webp";
import deskMale from "@/assets/desk-male.webp";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { arabicError } from "@/lib/messages";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "تسجيل الدخول — Study Arena" },
      { name: "description", content: "سجّل الدخول أو أنشئ ملفك الدراسي لتحجز مكتبًا في Study Arena." },
      { property: "og:title", content: "تسجيل الدخول — Study Arena" },
      { property: "og:description", content: "سجّل الدخول أو أنشئ ملفك الدراسي لتحجز مكتبًا في Study Arena." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";
type Avatar = "male" | "female";

const AVATARS: { value: Avatar; label: string; src: string }[] = [
  { value: "female", label: "طالبة", src: deskFemale },
  { value: "male", label: "طالب", src: deskMale },
];

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [subject, setSubject] = useState("");
  const [avatar, setAvatar] = useState<Avatar>("female");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/room", replace: true });
    });
  }, [navigate]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        await navigate({ to: "/room", replace: true });
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: displayName.trim(), subject: subject.trim(), avatar },
          },
        });
        if (error) throw error;
        if (data.session) await navigate({ to: "/room", replace: true });
        else setNotice("خطوة أخيرة — افتح بريدك الإلكتروني واضغط على الرابط لتأكيد حسابك.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setNotice("إذا كان لهذا البريد حساب، فسيصلك رابط إعادة التعيين قريبًا.");
      }
    } catch (error) {
      toast.error(arabicError(error, "حدث خطأ ما. حاول مرة أخرى."));
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "signin" ? "أهلًا بعودتك" : mode === "signup" ? "انضم إلى الغرفة" : "إعادة تعيين كلمة المرور";

  return (
    <main className="flex min-h-dvh items-center justify-center bg-secondary px-4 py-8">
      <div className="w-full max-w-md rounded-3xl border bg-card p-6 shadow-badge sm:p-8">
        <Link to="/" className="flex items-center justify-center gap-2 text-primary">
          <GraduationCap className="size-7" />
          <span className="font-display text-xl font-semibold text-foreground">Study Arena</span>
        </Link>
        <h1 className="mt-4 text-center text-3xl font-semibold">{title}</h1>

        {mode !== "forgot" && (
          <div className="mt-5 grid grid-cols-2 rounded-full bg-muted p-1 text-sm font-bold" role="tablist">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m);
                  setNotice(null);
                }}
                className={cn(
                  "cursor-pointer rounded-full py-2 transition-colors",
                  mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {m === "signin" ? "تسجيل الدخول" : "حساب جديد"}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={submit} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">البريد الإلكتروني</Label>
            <Input
              id="email"
              type="email"
              dir="ltr"
              className="text-end"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          {mode !== "forgot" && (
            <div className="space-y-1.5">
              <Label htmlFor="password">كلمة المرور</Label>
              <Input
                id="password"
                type="password"
                dir="ltr"
                className="text-end"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}

          {mode === "signup" && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="displayName">الاسم الظاهر</Label>
                <Input
                  id="displayName"
                  required
                  maxLength={40}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="الاسم الذي يراه أصدقاؤك"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="studySubject">المادة أو الهدف الدراسي</Label>
                <Input
                  id="studySubject"
                  required
                  maxLength={60}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="مثال: GIT، التشريح"
                />
              </div>
              <fieldset className="space-y-1.5">
                <legend className="text-sm leading-none font-medium">شخصيتك</legend>
                <div className="grid grid-cols-2 gap-3">
                  {AVATARS.map((a) => (
                    <button
                      key={a.value}
                      type="button"
                      aria-pressed={avatar === a.value}
                      onClick={() => setAvatar(a.value)}
                      className={cn(
                        "cursor-pointer overflow-hidden rounded-2xl border-2 bg-secondary p-2 text-sm font-bold transition-colors",
                        avatar === a.value ? "border-primary bg-accent" : "border-transparent hover:border-border",
                      )}
                    >
                      <img src={a.src} alt="" width={560} height={560} className="mx-auto aspect-square w-full max-w-28 object-contain" />
                      {a.label}
                    </button>
                  ))}
                </div>
              </fieldset>
            </>
          )}

          {notice && (
            <p role="status" className="rounded-xl bg-accent px-3 py-2 text-sm text-accent-foreground">
              {notice}
            </p>
          )}

          <Button type="submit" size="lg" disabled={busy} className="w-full rounded-full">
            {busy
              ? "لحظة…"
              : mode === "signin"
                ? "تسجيل الدخول"
                : mode === "signup"
                  ? "أنشئ ملفي"
                  : "أرسل رابط إعادة التعيين"}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm">
          {mode === "forgot" ? (
            <button type="button" onClick={() => setMode("signin")} className="cursor-pointer font-bold text-primary hover:underline">
              العودة لتسجيل الدخول
            </button>
          ) : (
            mode === "signin" && (
              <button
                type="button"
                onClick={() => {
                  setMode("forgot");
                  setNotice(null);
                }}
                className="cursor-pointer font-bold text-primary hover:underline"
              >
                نسيت كلمة المرور؟
              </button>
            )
          )}
        </p>
      </div>
    </main>
  );
}
