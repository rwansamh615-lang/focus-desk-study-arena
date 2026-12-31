import { useEffect, useRef } from "react";

import { dayKey, duePrayers, prayerTimesToday } from "@/lib/prayer";

/**
 * Checks every 20 seconds for a prayer time that has just arrived and calls
 * `onPrayer` once per prayer, per day.
 */
export function usePrayerAnnouncer(onPrayer: (nameAr: string) => void): void {
  const onPrayerRef = useRef(onPrayer);
  onPrayerRef.current = onPrayer;

  useEffect(() => {
    const announced = new Set<string>();
    let currentDay = "";
    const check = () => {
      const now = new Date();
      const day = dayKey(now);
      if (day !== currentDay) {
        currentDay = day;
        announced.clear();
      }
      for (const prayer of duePrayers(prayerTimesToday(now), now.getTime(), announced)) {
        announced.add(prayer.key);
        onPrayerRef.current(prayer.nameAr);
      }
    };
    check();
    const timer = window.setInterval(check, 20_000);
    return () => window.clearInterval(timer);
  }, []);
}
