"use client";

import { useEffect } from "react";

// How often to ping while someone is using the app. record_activity() treats
// gaps of up to 10 minutes as continuous use, so this tolerates one missed
// ping. Keep the two in step.
const PING_INTERVAL_MS = 5 * 60 * 1000;

// Input within this window counts as "using the app" for the next ping. A
// visible tab with nobody at it stops counting after this long.
const IDLE_AFTER_MS = PING_INTERVAL_MS;

const INPUT_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

function ping() {
  // keepalive lets the request finish if the tab is closing.
  fetch("/api/activity", { method: "POST", keepalive: true }).catch(() => {
    // Best-effort: offline or blocked pings are simply not counted.
  });
}

// Records daily activity (user_activity_days) for the signed-in user: once on
// load, when the tab becomes visible again, and every few minutes while the
// tab is visible and the user has interacted recently.
export default function useActivityHeartbeat() {
  useEffect(() => {
    let lastInput = Date.now();
    const onInput = () => {
      lastInput = Date.now();
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        lastInput = Date.now();
        ping();
      }
    };

    const interval = window.setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastInput < IDLE_AFTER_MS
      ) {
        ping();
      }
    }, PING_INTERVAL_MS);

    if (document.visibilityState === "visible") ping();

    INPUT_EVENTS.forEach((e) =>
      window.addEventListener(e, onInput, { passive: true }),
    );
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.clearInterval(interval);
      INPUT_EVENTS.forEach((e) => window.removeEventListener(e, onInput));
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);
}
