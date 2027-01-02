/** Database error messages students may hit, translated to Arabic. */
const ARABIC_ERRORS: Record<string, string> = {
  "That desk is already taken": "هذا المكتب محجوز حاليًا — اختر مكتبًا آخر",
  "No such desk": "هذا المكتب غير موجود",
  "Owner only": "هذه الصلاحية للمالكة فقط",
  "Invalid time": "الوقت المُدخل غير صحيح",
  "No such student": "هذا الطالب غير موجود",
  "Name required": "يرجى كتابة الاسم",
  "Not signed in": "انتهت جلستك — سجّل الدخول من جديد",
};

/** Picks a friendly Arabic message for a database error, else the fallback. */
export function arabicError(error: unknown, fallback: string): string {
  const message =
    typeof error === "object" && error !== null && "message" in error
      ? String((error as { message: unknown }).message)
      : "";
  return ARABIC_ERRORS[message] ?? fallback;
}
