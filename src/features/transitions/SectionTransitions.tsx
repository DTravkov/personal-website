"use client";

import { useEffect } from "react";
import { startSectionTransitions } from "./tearController";

/**
 * Turns on the torn-edge transition between consecutive sections. Renders
 * nothing; it is off for reduced motion and forced colors.
 */
export function SectionTransitions() {
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const forced = window.matchMedia("(forced-colors: active)");
    let stop: (() => void) | null = null;

    const sync = () => {
      const enabled = !reduced.matches && !forced.matches;
      if (enabled && !stop) stop = startSectionTransitions();
      if (!enabled && stop) {
        stop();
        stop = null;
      }
    };

    sync();
    reduced.addEventListener("change", sync);
    forced.addEventListener("change", sync);

    return () => {
      reduced.removeEventListener("change", sync);
      forced.removeEventListener("change", sync);
      stop?.();
    };
  }, []);

  return null;
}
