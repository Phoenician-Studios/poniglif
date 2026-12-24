"use client";

import { useState } from "react";
import { ButtonLink } from "../button";
import { AuthBox } from "./auth-box";
import { PasswordField } from "./fields";
import { Form } from "./form";
import { ProblemNotice } from "./problem-notice";
import { askServer } from "./request";
import { checkNewPassword } from "./rules";
import { useForm } from "./use-form";

type ChoosePasswordProps = {
  email: string;
  token: string;
};

export const ChoosePassword = ({ email, token }: ChoosePasswordProps) => {
  const [problem, setProblem] = useState<"old-link" | "too-many" | "failed">();
  const [isDone, setIsDone] = useState(false);

  const { errors, isSending, onSubmit } = useForm(
    ({ password }) => ({ password: checkNewPassword(password) }),
    async ({ password }) => {
      setProblem(undefined);
      const { problem: found } = await askServer("/reset-password", {
        newPassword: password,
        token,
      });
      if (!found) return setIsDone(true);
      setProblem(
        found === "old-link" || found === "too-many" ? found : "failed",
      );
    },
  );

  if (isDone) {
    return (
      <AuthBox
        title="Password changed"
        text={
          <span role="status">
            You’re signed out everywhere. Use your new password to sign in.
          </span>
        }
      >
        <ButtonLink href="/sign-in">Sign in</ButtonLink>
      </AuthBox>
    );
  }

  return (
    <AuthBox title="Choose a new password" text={`This is for ${email}.`}>
      <Form
        onSubmit={onSubmit}
        submit="Save new password"
        submitting="Saving…"
        isSending={isSending}
      >
        {problem && <ProblemNotice problem={problem} />}
        {/* Tells password managers which account this is for. */}
        <input
          type="email"
          name="username"
          autoComplete="username"
          value={email}
          readOnly
          hidden
        />
        <PasswordField isNew label="New password" error={errors.password} />
      </Form>
    </AuthBox>
  );
};
