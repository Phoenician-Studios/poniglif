"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "../button";
import { AuthBox } from "./auth-box";
import { ProblemNotice } from "./problem-notice";
import { askServer, openFresh } from "./request";

type ConfirmEmailProps = {
  token: string;
};

/**
 * Uses the link from here instead of when the page is asked for, because mail
 * programs open links by themselves to check them, and each works only once.
 */
export const ConfirmEmail = ({ token }: ConfirmEmailProps) => {
  const router = useRouter();
  const hasStarted = useRef(false);
  const [problem, setProblem] = useState<"too-many" | "failed">();

  const confirm = useCallback(async () => {
    const { problem: found } = await askServer("/confirm-email", { token });
    if (!found) return openFresh("/collection");
    if (found === "old-link") return router.replace("/link-expired");
    setProblem(found === "too-many" ? found : "failed");
  }, [router, token]);

  useEffect(() => {
    if (hasStarted.current) return;
    hasStarted.current = true;
    void confirm();
  }, [confirm]);

  return (
    <AuthBox
      title="Confirming your email"
      text={problem ? undefined : <span role="status">One moment…</span>}
    >
      {problem && (
        <>
          <ProblemNotice problem={problem} />
          <Button
            onClick={() => {
              setProblem(undefined);
              void confirm();
            }}
          >
            Try again
          </Button>
        </>
      )}
    </AuthBox>
  );
};
