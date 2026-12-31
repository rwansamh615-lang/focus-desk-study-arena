import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { arabicError } from "@/lib/messages";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "اختر كلمة مرور جديدة — Study Arena" },
      { name: "description", content: "عيّن كلمة مرور جديدة لحسابك في Study Arena." },
      { property: "og:title", content: "اختر كلمة مرور جديدة — Study Arena" },
      { property: "og:description", content: "عيّن كلمة مرور جديدة لحسابك في Study Arena." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  // "checking" until we know whether this visit came from a valid reset link.
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");

  useEffect(() => {
    const fromLink = window.location.hash.includes("type=recovery");
    void supabase.auth.getSession().then(({ data }) => {
      setState(data.session ? "ready" : fromLink ? "checking" : "invalid");
      if (!data.session && fromLink) {
        window.setTimeout(() => {
          void supabase.auth.getSession().then((again) => setState(again.data.session ? "ready" : "invalid"));
        }, 1500);
      }
    });
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(arabicError(error, "تعذّر حفظ كلمة المرور. حاول مرة أخرى."));
      return;
    }
    toast.success("تم تحديث كلمة المرور");
    await navigate({ to: "/room", replace: true });
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-secondary px-4 py-8">
      <div className="w-full max-w-md rounded-3xl border bg-card p-6 shadow-badge sm:p-8">
        <h1 className="text-center text-3xl font-semibold">اختر كلمة مرور جديدة</h1>
        {state === "checking" && <p className="mt-4 text-center text-sm text-muted-foreground">جارٍ التحقق من الرابط…</p>}
        {state === "invalid" && (
          <p className="mt-4 text-center text-sm text-muted-foreground">
            رابط إعادة التعيين لم يعد صالحًا.{" "}
            <Link to="/auth" className="font-bold text-primary hover:underline">
              اطلب رابطًا جديدًا
            </Link>
          </p>
        )}
        {state === "ready" && (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="newPassword">كلمة المرور الجديدة</Label>
              <Input
                id="newPassword"
                type="password"
                dir="ltr"
                className="text-end"
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button type="submit" size="lg" disabled={busy} className="w-full rounded-full">
              {busy ? "جارٍ الحفظ…" : "احفظ كلمة المرور"}
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
