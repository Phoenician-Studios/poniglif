"use client";

import { type SubmitEvent, useState, useTransition } from "react";

export type FieldErrors = { email?: string; password?: string };

type Values = { email: string; password: string };

/**
 * Checks the fields, then sends them. What someone typed stays in the form,
 * and the first field with a problem gets the focus.
 */
export const useForm = (
  check: (values: Values) => FieldErrors,
  send: (
    values: Values,
    showErrors: (errors: FieldErrors) => void,
  ) => Promise<void>,
) => {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSending, startSending] = useTransition();

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSending) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const values = {
      email: String(data.get("email") ?? "").trim(),
      password: String(data.get("password") ?? ""),
    };
    const found = check(values);
    setErrors(found);
    const firstWrong = (["email", "password"] as const).find(
      (name) => found[name],
    );
    if (firstWrong) {
      form.querySelector<HTMLInputElement>(`[name=${firstWrong}]`)?.focus();
      return;
    }

    startSending(() => send(values, setErrors));
  };

  return { errors, isSending, onSubmit };
};
