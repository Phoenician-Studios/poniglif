"use client";

import { useState } from "react";
import { AuthBox, AuthFooter } from "./auth-box";
import { EmailField, PasswordField } from "./fields";
import { Form } from "./form";
import { GoogleSignIn } from "./google-button";
import { ProblemNotice } from "./problem-notice";
import { askServer } from "./request";
import { checkEmail, checkNewPassword } from "./rules";
import { SendAgain } from "./send-again";
import { TextButton, TextLink } from "./text-link";
import { useBotCheck } from "./use-bot-check";
import { useForm } from "./use-form";

type SignUpProps = {
  siteKey: string;
  hasGoogle: boolean;
};

export const SignUp = ({ siteKey, hasGoogle }: SignUpProps) => {
  const [sentTo, setSentTo] = useState<string>();

  if (sentTo) {
    return (
      <AuthBox
        title="Check your email"
        text={
          <>
            We sent a link to <strong>{sentTo}</strong>. Open it to finish
            creating your account.
          </>
        }
      >
        <p>Nothing there? Look in your spam folder, or send it again.</p>
        <SendAgain email={sentTo} siteKey={siteKey} />
        <AuthFooter>
          <TextButton onClick={() => setSentTo(undefined)}>
            Use a different email
          </TextButton>
          {/* We don't say when an address already has an account. */}
          <TextLink href="/sign-in">Already have an account? Sign in</TextLink>
        </AuthFooter>
      </AuthBox>
    );
  }

  return (
    <AuthBox
      title="Create an account"
      text="Your collection is saved, and only you can see it."
    >
      {hasGoogle && <GoogleSignIn returnTo="/collection" />}
      <SignUpForm siteKey={siteKey} onSent={setSentTo} />
      <AuthFooter>
        <span className="flex flex-wrap items-center gap-x-2">
          Already have an account?
          <TextLink href="/sign-in">Sign in</TextLink>
        </span>
      </AuthFooter>
    </AuthBox>
  );
};

type SignUpFormProps = {
  siteKey: string;
  onSent: (email: string) => void;
};

const SignUpForm = ({ siteKey, onSent }: SignUpFormProps) => {
  const { botCheck, getBotAnswer } = useBotCheck(siteKey);
  const [problem, setProblem] = useState<"bot" | "too-many" | "failed">();

  const { errors, isSending, onSubmit } = useForm(
    ({ email, password }) => ({
      email: checkEmail(email),
      password: checkNewPassword(password),
    }),
    async ({ email, password }) => {
      setProblem(undefined);
      const answer = await getBotAnswer();
      if (!answer) return setProblem("bot");

      const { problem: found } = await askServer(
        "/sign-up/email",
        { email, password, name: "" },
        answer,
      );
      if (!found) return onSent(email);
      setProblem(found === "bot" || found === "too-many" ? found : "failed");
    },
  );

  return (
    <Form
      onSubmit={onSubmit}
      submit="Create account"
      submitting="Creating your account…"
      isSending={isSending}
    >
      {problem && <ProblemNotice problem={problem} />}
      <EmailField error={errors.email} />
      <PasswordField isNew error={errors.password} />
      {botCheck}
    </Form>
  );
};
