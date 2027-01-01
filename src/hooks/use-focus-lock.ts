import { useEffect, useRef } from "react";

export function useFocusLock(
  active: boolean,
  _onExpire: (deadlineMs: number) => void,
  onReturn?: () => void,
  _paused: boolean = false,
): number | null {
  const onReturnRef = useRef(onReturn);
  onReturnRef.current = onReturn;

  useEffect(() => {
    if (!active) return;

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        onReturnRef.current?.();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [active]);

  return null;
}
