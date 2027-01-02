/** Duas shown on the class board; two at a time, changing every few minutes. */
export const BOARD_DUAS: { title: string; text: string }[] = [
  { title: "دعاء بدء المذاكرة", text: "اللهم إني أسألك فهم النبيين وحفظ المرسلين والملائكة المقربين 🤲" },
  { title: "دعاء تثبيت الحفظ", text: "اللهم إني أستودعك ما قرأت وما حفظت فردّه إليّ عند حاجتي إليه ✨" },
  { title: "دعاء طلب العلم", text: "ربِّ زدني علماً" },
  { title: "دعاء تيسير الفهم", text: "ربِّ اشرح لي صدري ويسِّر لي أمري واحلل عقدةً من لساني يفقهوا قولي" },
  { title: "دعاء العلم النافع", text: "اللهم انفعني بما علّمتني، وعلّمني ما ينفعني، وزدني علماً" },
  { title: "دعاء عند الصعوبة", text: "اللهم لا سهل إلا ما جعلته سهلاً، وأنت تجعل الحَزْن إذا شئت سهلاً" },
  { title: "دعاء البركة", text: "اللهم إني أسألك علماً نافعاً، ورزقاً طيباً، وعملاً متقبَّلاً" },
  { title: "دعاء التوكل", text: "حسبي الله لا إله إلا هو، عليه توكلت وهو رب العرش العظيم" },
];

/** Short adhkar that pop up now and then for everyone in the room. */
export const ADHKAR: string[] = [
  "سبحان الله وبحمده، سبحان الله العظيم",
  "أستغفر الله وأتوب إليه",
  "لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير",
  "اللهم صلِّ وسلِّم على نبينا محمد",
  "لا حول ولا قوة إلا بالله",
  "سبحان الله، والحمد لله، ولا إله إلا الله، والله أكبر",
  "الحمد لله رب العالمين",
  "ربِّ زدني علماً",
];

/** How often the board shows the next duas. */
export const DUA_ROTATE_MS = 5 * 60_000;
/** How often a dhikr reminder pops up. */
export const DHIKR_EVERY_MS = 10 * 60_000;

/** Which period the clock is in; everyone in the room shares it, so they see the same text. */
export function rotationSlot(nowMs: number, everyMs: number): number {
  return Math.floor(nowMs / everyMs);
}

/** `count` consecutive items for a slot, wrapping around the list. */
export function pickRotating<T>(items: readonly T[], slot: number, count = 1): T[] {
  if (items.length === 0) return [];
  const start = (((slot * count) % items.length) + items.length) % items.length;
  const picked: T[] = [];
  for (let i = 0; i < Math.min(count, items.length); i++) {
    const item = items[(start + i) % items.length];
    if (item !== undefined) picked.push(item);
  }
  return picked;
}
