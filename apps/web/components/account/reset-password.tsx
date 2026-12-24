"use client";

import { useState } from "react";
import { AuthBox, AuthFooter } from "./auth-box";
import { EmailField } from "./fields";
import { Form } from "./form";
import { ProblemNotice } from "./problem-notice";
import { askServer } from "./request";
import { checkEmail } from "./rules";
import { OutsideLink, TextLink } from "./text-link";
import { useBotCheck } from "./use-bot-check";
import { useForm } from "./use-form";

type ResetPasswordProps = {
  siteKey: string;
};

export const ResetPassword = ({ siteKey }: ResetPasswordProps) => {
  const { botCheck, getBotAnswer } = useBotCheck(siteKey);
  const [problem, setProblem] = useState<"bot" | "too-many" | "failed">();
  const [sentTo, setSentTo] = useState<string>();

  const { errors, isSending, onSubmit } = useForm(
    ({ email }) => ({ email: checkEmail(email) }),
    async ({ email }) => {
      setProblem(undefined);
      const answer = await getBotAnswer();
      if (!answer) return setProblem("bot");

      const { problem: found } = await askServer(
        "/request-password-reset",
        { email },
        answer,
      );
      if (!found) return setSentTo(email);
      setProblem(found === "bot" || found === "too-many" ? found : "failed");
    },
  );

  const footer = (
    <AuthFooter>
      <TextLink href="/sign-in">Back to sign in</TextLink>
      <OutsideLink href="https://support.google.com/accounts">
        Can’t get into your Google account?
      </OutsideLink>
    </AuthFooter>
  );

  if (sentTo) {
    return (
      <AuthBox
        title="Check your email"
        text={
          <span role="status">
            If <strong>{sentTo}</strong> has an account, we sent it a link to
            choose a new password.
          </span>
        }
      >
        {footer}
      </AuthBox>
    );
  }

  return (
    <AuthBox
      title="Reset your password"
      text="Enter your email and we’ll send you a link to choose a new one."
    >
      <Form
        onSubmit={onSubmit}
        submit="Send the link"
        submitting="Sending…"
        isSending={isSending}
      >
        {problem && <ProblemNotice problem={problem} />}
        <EmailField error={errors.email} />
        {botCheck}
      </Form>
      {footer}
    </AuthBox>
  );
};
