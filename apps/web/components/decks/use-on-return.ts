"use client";

import { useEffect } from "react";

/**
 * Runs when someone comes back to the tab, or to a page that the browser kept.
 * The collection may have changed in the meantime.
 */
export const useOnReturn = (run: () => void) => {
  useEffect(() => {
    const whenVisible = () => {
      if (document.visibilityState === "visible") run();
    };
    const whenKept = ({ persisted }: PageTransitionEvent) => {
      if (persisted) run();
    };
    document.addEventListener("visibilitychange", whenVisible);
    window.addEventListener("pageshow", whenKept);
    return () => {
      document.removeEventListener("visibilitychange", whenVisible);
      window.removeEventListener("pageshow", whenKept);
    };
  }, [run]);
};
