"use client";

import { useCallback, useEffect, useRef } from "react";

type Turnstile = {
  render: (
    element: HTMLElement,
    options: {
      sitekey: string;
      execution: "execute";
      appearance: "interaction-only";
      size: "flexible";
      callback: (answer: string) => void;
      "error-callback": () => boolean;
    },
  ) => string;
  execute: (id: string) => void;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SCRIPT =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let loading: Promise<Turnstile> | undefined;

const loadTurnstile = () => {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = () =>
      window.turnstile ? resolve(window.turnstile) : reject();
    script.onerror = () => reject();
    document.head.append(script);
  }).catch((error: unknown) => {
    loading = undefined; // So the next try loads it again.
    throw error;
  });
  return loading;
};

/**
 * Cloudflare Turnstile, which checks that a person is using the form. Put
 * `botCheck` in the form. It stays empty unless Turnstile has a question.
 * `getBotAnswer` gives an answer for one request, or nothing if it failed.
 */
export const useBotCheck = (siteKey: string) => {
  const place = useRef<HTMLDivElement>(null);
  const widget = useRef<string>(undefined);
  const settle = useRef<(answer?: string) => void>(undefined);

  useEffect(() => {
    // Early, so sending the form doesn't have to wait. A failure shows then.
    loadTurnstile().catch(() => {});
    return () => {
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = undefined;
    };
  }, []);

  const getBotAnswer = useCallback(async () => {
    const turnstile = await loadTurnstile().catch(() => undefined);
    if (!turnstile || !place.current) return undefined;

    return new Promise<string | undefined>((resolve) => {
      settle.current = resolve;
      if (widget.current) {
        turnstile.reset(widget.current); // Each answer works only once.
      } else {
        widget.current = turnstile.render(place.current!, {
          sitekey: siteKey,
          execution: "execute",
          appearance: "interaction-only",
          size: "flexible",
          callback: (answer) => settle.current?.(answer),
          "error-callback": () => {
            settle.current?.();
            return true;
          },
        });
      }
      turnstile.execute(widget.current);
    });
  }, [siteKey]);

  return {
    botCheck: <div ref={place} className="empty:hidden" />,
    getBotAnswer,
  };
};
