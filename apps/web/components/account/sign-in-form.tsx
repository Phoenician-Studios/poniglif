"use client";

import { type ReactNode, useState } from "react";
import { EmailField, PasswordField } from "./fields";
import { Form } from "./form";
import { GoogleSignIn } from "./google-button";
import { Notice } from "./notice";
import { ProblemNotice } from "./problem-notice";
import { type Problem, askServer, openFresh } from "./request";
import { checkEmail, checkPassword } from "./rules";
import { SendAgain } from "./send-again";
import { TextLink } from "./text-link";
import { useBotCheck } from "./use-bot-check";
import { useForm } from "./use-form";

type SignInFormProps = {
  siteKey: string;
  hasGoogle: boolean;
  returnTo: string;
  /** Why someone landed here, such as after signing out. */
  children?: ReactNode;
};

export const SignInForm = ({
  siteKey,
  hasGoogle,
  returnTo,
  children,
}: SignInFormProps) => {
  const { botCheck, getBotAnswer } = useBotCheck(siteKey);
  const [problem, setProblem] = useState<Problem>();
  const [email, setEmail] = useState("");

  const { errors, isSending, onSubmit } = useForm(
    (values) => ({
      email: checkEmail(values.email),
      password: checkPassword(values.password),
    }),
    async (values, showErrors) => {
      setProblem(undefined);
      setEmail(values.email);
      const answer = await getBotAnswer();
      if (!answer) return setProblem("bot");

      const { problem: found } = await askServer(
        "/sign-in/email",
        values,
        answer,
      );
      if (!found) {
        return openFresh(returnTo);
      }
      if (found === "wrong-password") {
        return showErrors({
          password:
            "That email and password don’t match. Try again, or reset your password.",
        });
      }
      setProblem(found);
    },
  );

  return (
    <>
      {problem ? (
        <SignInProblem problem={problem} email={email} siteKey={siteKey} />
      ) : (
        children
      )}
      {hasGoogle && <GoogleSignIn returnTo={returnTo} />}
      <Form
        onSubmit={onSubmit}
        submit="Sign in"
        submitting="Signing in…"
        isSending={isSending}
      >
        <EmailField error={errors.email} />
        <PasswordField error={errors.password} />
        {botCheck}
      </Form>
    </>
  );
};

type SignInProblemProps = {
  problem: Problem;
  email: string;
  siteKey: string;
};

const SignInProblem = ({ problem, email, siteKey }: SignInProblemProps) => {
  switch (problem) {
    case "unconfirmed":
      return (
        <Notice
          isProblem
          title="Confirm your email first"
          text={`We sent a link to ${email} when you signed up. Open it, then sign in.`}
          action={<SendAgain email={email} siteKey={siteKey} />}
        />
      );
    case "too-many":
      return (
        <Notice
          isProblem
          title="Wait a few minutes"
          text="There were too many tries to sign in. Your account is safe. You can also reset your password."
          action={<TextLink href="/reset-password">Reset my password</TextLink>}
        />
      );
    case "wrong-password":
      return null; // The form shows this one below the password.
    default:
      return <ProblemNotice problem={problem} />;
  }
};
