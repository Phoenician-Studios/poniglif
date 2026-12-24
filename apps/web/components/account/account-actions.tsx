"use client";

import { useState, useTransition } from "react";
import { Button } from "../button";
import { Field } from "./fields";
import { goToGoogle } from "./google-button";
import { ProblemNotice } from "./problem-notice";
import { askServer, openFresh } from "./request";
import { TextButton } from "./text-link";
import { useIsReady } from "./use-is-ready";

export const ConnectGoogle = () => {
  const isReady = useIsReady();
  const [hasFailed, setHasFailed] = useState(false);

  const connect = async () => {
    setHasFailed(false);
    setHasFailed(!(await goToGoogle("/link-social", "/account", "/account")));
  };

  return (
    <>
      <TextButton onClick={connect} disabled={!isReady}>
        Connect Google
      </TextButton>
      {hasFailed && <ProblemNotice problem="failed" />}
    </>
  );
};

export const SignOut = () => {
  const isReady = useIsReady();
  const [hasFailed, setHasFailed] = useState(false);
  const [isSigningOut, startSigningOut] = useTransition();

  const signOut = () =>
    startSigningOut(async () => {
      setHasFailed(false);
      const { problem } = await askServer("/sign-out");
      if (problem) return setHasFailed(true);
      await openFresh("/sign-in?message=signed-out");
    });

  return (
    <div className="grid justify-items-start gap-4">
      {hasFailed && <ProblemNotice problem="failed" />}
      <Button
        variant="secondary"
        onClick={signOut}
        disabled={!isReady || isSigningOut}
      >
        {isSigningOut ? "Signing out…" : "Sign out"}
      </Button>
    </div>
  );
};

const DELETE_WORD = "DELETE";

export const DeleteAccount = () => {
  const isReady = useIsReady();
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState<"too-many" | "failed">();
  const [isDeleting, startDeleting] = useTransition();

  const deleteAccount = () =>
    startDeleting(async () => {
      setProblem(undefined);
      const { problem: found } = await askServer("/delete-user");
      if (!found) {
        await openFresh("/sign-in?message=deleted");
      } else if (found === "old-session") {
        await askServer("/sign-out");
        await openFresh("/sign-in?message=sign-in-again&next=/account");
      } else {
        setProblem(found === "too-many" ? found : "failed");
      }
    });

  return (
    <>
      {problem && <ProblemNotice problem={problem} />}
      <Field
        label={`Type ${DELETE_WORD} to confirm`}
        value={typed}
        disabled={!isReady}
        onChange={(event) => setTyped(event.target.value)}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
      />
      <Button
        variant="danger"
        onClick={deleteAccount}
        disabled={typed.trim() !== DELETE_WORD || isDeleting}
      >
        {isDeleting ? "Deleting…" : "Delete my account"}
      </Button>
    </>
  );
};
