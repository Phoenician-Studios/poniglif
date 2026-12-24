"use client";

import { useState } from "react";
import { Button } from "../button";
import { ProblemNotice } from "./problem-notice";
import { askServer } from "./request";
import { useIsReady } from "./use-is-ready";

const GoogleLogo = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M45 24.5c0-1.6-.1-3-.4-4.5H24v8.500h11.800c-.5 2.700-2.100 5-4.400 6.600v5.500h7.100C42.700 36.800 45 31.200 45 24.5z"
    />
    <path
      fill="#34A853"
      d="M24 46c5.900 0 10.900-2 14.500-5.300l-7.100-5.500c-2 1.300-4.500 2.100-7.400 2.100-5.700 0-10.600-3.900-12.300-9.100H4.300v5.700C7.900 41.100 15.400 46 24 46z"
    />
    <path
      fill="#FBBC05"
      d="M11.700 28.200a13.200 13.200 0 0 1 0-8.400v-5.700H4.300a22 22 0 0 0 0 19.800z"
    />
    <path
      fill="#EA4335"
      d="M24 10.700c3.200 0 6.100 1.100 8.400 3.300l6.300-6.300C34.900 4.100 29.900 2 24 2 15.400 2 7.900 6.900 4.300 14.100l7.400 5.700c1.700-5.200 6.600-9.100 12.300-9.100z"
    />
  </svg>
);

/** Asks where to go at Google, and goes there. Gives back a problem if not. */
export const goToGoogle = async (
  start: "/sign-in/social" | "/link-social",
  returnTo: string,
  returnToAfterProblem: string,
) => {
  const { data } = await askServer<{ url: string }>(start, {
    provider: "google",
    callbackURL: returnTo,
    errorCallbackURL: returnToAfterProblem,
    disableRedirect: true,
  });
  if (data) window.location.assign(data.url);
  return Boolean(data);
};

type GoogleSignInProps = {
  returnTo: string;
};

export const GoogleSignIn = ({ returnTo }: GoogleSignInProps) => {
  const isReady = useIsReady();
  const [hasFailed, setHasFailed] = useState(false);

  const start = async () => {
    setHasFailed(false);
    setHasFailed(
      !(await goToGoogle("/sign-in/social", returnTo, "/google-conflict")),
    );
  };

  return (
    <>
      {hasFailed && <ProblemNotice problem="failed" />}
      <Button variant="secondary" onClick={start} disabled={!isReady}>
        <GoogleLogo />
        Continue with Google
      </Button>
      <p className="flex items-center gap-3.5 font-semibold text-ink-muted before:h-0.5 before:flex-1 before:bg-panel after:h-0.5 after:flex-1 after:bg-panel">
        or use your email
      </p>
    </>
  );
};
