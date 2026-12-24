"use client";

import { useState, useTransition } from "react";
import { Button } from "../button";
import { ProblemNotice } from "./problem-notice";
import { type Problem, askServer } from "./request";
import { useBotCheck } from "./use-bot-check";

type SendAgainProps = {
  email: string;
  siteKey: string;
};

/** Sends another link that confirms the address. */
export const SendAgain = ({ email, siteKey }: SendAgainProps) => {
  const { botCheck, getBotAnswer } = useBotCheck(siteKey);
  const [result, setResult] = useState<"sent" | Problem>();
  const [isSending, startSending] = useTransition();

  const send = () =>
    startSending(async () => {
      setResult(undefined);
      const answer = await getBotAnswer();
      const { problem } = answer
        ? await askServer("/send-verification-email", { email }, answer)
        : { problem: "bot" as const };
      setResult(problem ?? "sent");
    });

  return (
    <div className="grid w-full gap-4">
      {botCheck}
      <Button variant="secondary" onClick={send} disabled={isSending}>
        {isSending ? "Sending…" : "Send it again"}
      </Button>
      <div role="status">
        {result === "sent" && (
          <p className="animate-rise rounded-[20px] bg-ink px-5 py-3.75 font-bold text-white">
            Sent again.
          </p>
        )}
      </div>
      {result &&
        result !== "sent" &&
        result !== "unconfirmed" &&
        result !== "wrong-password" && <ProblemNotice problem={result} />}
    </div>
  );
};
