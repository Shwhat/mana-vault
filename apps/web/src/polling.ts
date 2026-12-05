import { useEffect, useRef, useState } from "react";

/** One request at a time, with a delay after completion and no background polling. */
export function startPolling(run: () => Promise<unknown>, delay: number | (() => number), immediate = true) {
  let stopped = false;
  let pending = false;
  let again = false;
  let timer: number | undefined;
  const schedule = () => {
    if (!stopped && document.visibilityState === "visible") {
      timer = window.setTimeout(() => { void refresh(); }, typeof delay === "function" ? delay() : delay);
    }
  };
  const refresh = async () => {
    window.clearTimeout(timer);
    if (stopped || document.visibilityState !== "visible") return;
    if (pending) { again = true; return; }
    pending = true;
    try {
      await run();
    } catch (reason) {
      console.error("Polling failed", reason);
    } finally {
      pending = false;
      if (again && !stopped && document.visibilityState === "visible") {
        again = false;
        void refresh();
      } else {
        again = false;
        schedule();
      }
    }
  };
  const visible = () => {
    window.clearTimeout(timer);
    if (document.visibilityState === "visible") void refresh();
  };
  document.addEventListener("visibilitychange", visible);
  if (immediate) void refresh();
  else schedule();
  return {
    refresh: () => { void refresh(); },
    stop: () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", visible);
    },
  };
}

export function usePolling(run: () => Promise<unknown>, delay: number, enabled = true, immediate = true) {
  const current = useRef(run);
  current.current = run;
  useEffect(() => {
    if (!enabled) return;
    const poll = startPolling(() => current.current(), delay, immediate);
    return poll.stop;
  }, [delay, enabled, immediate]);
}

export function usePageVisible() {
  const [visible, setVisible] = useState(document.visibilityState === "visible");
  useEffect(() => {
    const changed = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", changed);
    return () => document.removeEventListener("visibilitychange", changed);
  }, []);
  return visible;
}
