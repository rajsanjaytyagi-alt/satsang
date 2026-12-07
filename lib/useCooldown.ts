import { useCallback, useEffect, useState } from 'react';

/** Countdown for "Resend code" buttons. `start()` begins it; `remaining`
 * ticks down to 0 once a second. */
export function useCooldown(seconds: number) {
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (endsAt <= now) return;
    const id = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(id);
  }, [endsAt, now]);

  const start = useCallback(() => {
    const t = Date.now();
    setNow(t);
    setEndsAt(t + seconds * 1000);
  }, [seconds]);

  return { remaining: Math.max(0, Math.ceil((endsAt - now) / 1000)), start };
}
