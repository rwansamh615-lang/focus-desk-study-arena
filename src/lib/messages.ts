/** Arabic wording for the English messages the sign-in service and the database send back. */
const KNOWN: [RegExp, string][] = [
  [/desk is already taken/i, "هذا المكتب مشغول بالفعل"],
  [/no such desk/i, "هذا المكتب غير موجود"],
  [/not signed in/i, "سجّل الدخول أولًا"],
  [/invalid login credentials/i, "البريد الإلكتروني أو كلمة المرور غير صحيحة"],
  [/already registered|already been registered/i, "يوجد حساب بهذا البريد الإلكتروني بالفعل"],
  [/email not confirmed/i, "لم يتم تأكيد بريدك الإلكتروني بعد"],
  [/password should be at least/i, "كلمة المرور يجب ألا تقل عن 6 أحرف"],
  [/weak|pwned|easy to guess/i, "كلمة المرور ضعيفة، اختر كلمة أقوى"],
  [/different from the old password/i, "اختر كلمة مرور مختلفة عن القديمة"],
  [/invalid format|invalid email|is invalid/i, "البريد الإلكتروني غير صحيح"],
  [/rate limit|security purposes|too many/i, "محاولات كثيرة، انتظر قليلًا ثم حاول مرة أخرى"],
  [/failed to fetch|network/i, "تعذّر الاتصال، تحقق من الإنترنت وحاول مرة أخرى"],
];

export function arabicError(error: unknown, fallback: string): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String(error.message)
        : "";
  for (const [pattern, text] of KNOWN) {
    if (pattern.test(message)) return text;
  }
  return fallback;
}
