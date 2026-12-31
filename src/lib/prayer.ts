import { CalculationMethod, Coordinates, PrayerTimes } from "adhan";

export interface PrayerMoment {
  key: string;
  nameAr: string;
  atMs: number;
}

/** Default location when the device gives none: Cairo, Egypt. */
export const CAIRO_COORDS = new Coordinates(30.0444, 31.2357);

const PRAYERS = [
  { key: "fajr", nameAr: "الفجر" },
  { key: "dhuhr", nameAr: "الظهر" },
  { key: "asr", nameAr: "العصر" },
  { key: "maghrib", nameAr: "المغرب" },
  { key: "isha", nameAr: "العشاء" },
] as const;

/** The five prayer times for the day of `date`, Egyptian calculation method. */
export function prayerTimesToday(date: Date, coords: Coordinates = CAIRO_COORDS): PrayerMoment[] {
  const times = new PrayerTimes(coords, date, CalculationMethod.Egyptian());
  const byKey: Record<string, Date> = {
    fajr: times.fajr,
    dhuhr: times.dhuhr,
    asr: times.asr,
    maghrib: times.maghrib,
    isha: times.isha,
  };
  return PRAYERS.map(({ key, nameAr }) => ({ key, nameAr, atMs: byKey[key]!.getTime() }));
}

/** A prayer stays announceable for this long after its time passes. */
export const ANNOUNCE_WINDOW_MS = 30 * 60_000;

/** Prayers that have arrived within the window and were not announced yet. */
export function duePrayers(
  times: PrayerMoment[],
  nowMs: number,
  announced: ReadonlySet<string>,
): PrayerMoment[] {
  return times.filter(
    (t) => !announced.has(t.key) && nowMs >= t.atMs && nowMs - t.atMs < ANNOUNCE_WINDOW_MS,
  );
}

/** Local-day key, so each day's prayers are announced once. */
export function dayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
