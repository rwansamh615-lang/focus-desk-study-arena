import { useEffect, useRef, useState } from "react";

import { FOCUS_GRACE_MS, hasExpired, isAway, secondsLeft } from "@/lib/focus-lock";
import { startAlarm } from "@/lib/sounds";

/**
 * While `active` (the student is seated), leaving the tab or window starts a 10 second
 * warning with an alarm. Coming back in time cancels it; otherwise `onExpire` runs once
 * with the moment the grace period ended.
 * `paused` suppresses the lock entirely (e.g. during a 10 minute prayer break) — it
 * also cancels a countdown that is already running.
 * Returns the seconds left in the warning, or null when there is none.
 */
export function useFocusLock(
  active: boolean,
  onExpire: (deadlineMs: number) => void,
  onReturn?: () => void,
  paused: boolean = false,
): number | null {
  const [deadline, setDeadline] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const onExpireRef = useRef(onExpire);
  const onReturnRef = useRef(onReturn);
  onExpireRef.current = onExpire;
  onReturnRef.current = onReturn;

  useEffect(() => {
    if (!active || paused) return;
    let current: number | null = null;
    let expired = false;
    let timer: number | undefined;
    let stopAlarm: (() => void) | null = null;

    const clear = () => {
      current = null;
      setDeadline(null);
      stopAlarm?.();
      stopAlarm = null;
      if (timer !== undefined) window.clearInterval(timer);
      timer = undefined;
    };
    const tick = () => {
      if (current === null) return;
      const now = Date.now();
      setNowMs(now);
      if (hasExpired(now, current)) {
        const at = current;
        expired = true;
        clear();
        onExpireRef.current(at);
      }
    };
    const start = () => {
      if (current !== null || expired) return;
      current = Date.now() + FOCUS_GRACE_MS;
      setDeadline(current);
      setNowMs(Date.now());
      stopAlarm = startAlarm(FOCUS_GRACE_MS / 1000);
      timer = window.setInterval(tick, 250);
    };
    const check = () => {
      if (isAway(document.visibilityState, document.hasFocus())) {
        start();
      } else if (current !== null) {
        if (hasExpired(Date.now(), current)) {
          tick();
        } else {
          clear();
          onReturnRef.current?.();
        }
      }
    };

    document.addEventListener("visibilitychange", check);
    window.addEventListener("blur", start);
    window.addEventListener("focus", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("blur", start);
      window.removeEventListener("focus", check);
      clear();
    };
  }, [active, paused]);

  return deadline === null ? null : secondsLeft(nowMs, deadline);
}
