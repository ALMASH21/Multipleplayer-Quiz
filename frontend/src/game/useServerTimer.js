import { useEffect, useRef, useState } from "react";
function remainingFor(endsAt) {
  if (!endsAt) return 0;
  const end = Date.parse(endsAt);
  if (!Number.isFinite(end)) return 0;
  return Math.max(0, end - Date.now());
}
function useServerTimer(endsAt, totalMs, active = true) {
  const [secondsLeft, setSecondsLeft] = useState(
    () => (active && endsAt ? Math.ceil(remainingFor(endsAt) / 1e3) : 0)
  );
  const barRef = useRef(null);
  useEffect(() => {
    if (!active || !endsAt) {
      return;
    }
    let frame = 0;
    let lastSecond = -1;
    const total = Math.max(1, totalMs);
    const tick = () => {
      const remaining = remainingFor(endsAt);
      const ratio = Math.max(0, Math.min(1, remaining / total));
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${ratio})`;
      }
      const seconds = Math.ceil(remaining / 1e3);
      if (seconds !== lastSecond) {
        lastSecond = seconds;
        setSecondsLeft(seconds);
      }
      if (remaining > 0) {
        frame = window.requestAnimationFrame(tick);
      }
    };
    tick();
    return () => window.cancelAnimationFrame(frame);
  }, [endsAt, totalMs, active]);
  const shownSeconds = active && endsAt ? secondsLeft : 0;
  return {
    secondsLeft: shownSeconds,
    barRef,
    isTimeUp: shownSeconds <= 0
  };
}
function useLocalCountdown(durationMs, resetKey) {
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const barRef = useRef(null);
  useEffect(() => {
    if (resetKey === null) return;
    let frame = 0;
    let lastSecond = -1;
    const startedAt = Date.now();
    const tick = () => {
      const remaining = Math.max(0, durationMs - (Date.now() - startedAt));
      const seconds = Math.ceil(remaining / 1e3);
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${remaining / Math.max(1, durationMs)})`;
      }
      if (seconds !== lastSecond) {
        lastSecond = seconds;
        setRemainingMs(remaining);
      }
      if (remaining > 0) frame = window.requestAnimationFrame(tick);
    };
    tick();
    return () => window.cancelAnimationFrame(frame);
  }, [durationMs, resetKey]);
  return { remainingMs, secondsLeft: Math.ceil(remainingMs / 1e3), barRef };
}
export {
  useLocalCountdown,
  useServerTimer
};
