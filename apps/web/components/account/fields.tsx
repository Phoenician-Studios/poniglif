"use client";

import { type ComponentProps, type ReactNode, useId, useState } from "react";
import { PASSWORD_MIN } from "./rules";

const INPUT =
  "w-full min-w-0 rounded-[18px] border-3 border-ink bg-surface font-semibold aria-invalid:border-danger";
const TEXT_INPUT = `${INPUT} min-h-14.5 px-4.5 text-[18px]`;
const FILE_INPUT = `${INPUT} px-2 py-1.75 text-base file:mr-3.5 file:min-h-9.5 file:cursor-pointer file:rounded-full file:border-0 file:bg-ink file:px-4.5 file:text-[15px] file:font-extrabold file:text-white`;

type FieldProps = Omit<ComponentProps<"input">, "className" | "id"> & {
  label: string;
  hint?: string;
  error?: string;
  /** Sits on top of the end of the field. */
  end?: ReactNode;
};

export const Field = ({ label, hint, error, end, ...input }: FieldProps) => {
  const id = useId();
  // The error says the same as the hint, and more.
  const shownHint = error ? undefined : hint;
  const look = input.type === "file" ? FILE_INPUT : TEXT_INPUT;

  return (
    <div className="grid min-w-0 gap-1.75">
      <label htmlFor={id} className="font-bold">
        {label}
      </label>
      <div className="relative">
        <input
          {...input}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || shownHint ? `${id}-about` : undefined}
          className={end ? `${look} pr-22` : look}
        />
        {end}
      </div>
      {shownHint && (
        <p id={`${id}-about`} className="text-[15px] text-ink-muted">
          {shownHint}
        </p>
      )}
      {error && (
        <p
          id={`${id}-about`}
          role="alert"
          className="text-[15px] font-bold text-danger"
        >
          {error}
        </p>
      )}
    </div>
  );
};

type EmailFieldProps = { error?: string; defaultValue?: string };

export const EmailField = (props: EmailFieldProps) => (
  <Field
    {...props}
    label="Email"
    name="email"
    type="email"
    autoComplete="email"
    inputMode="email"
    autoCapitalize="none"
    spellCheck={false}
  />
);

type PasswordFieldProps = { error?: string; isNew?: boolean; label?: string };

export const PasswordField = ({
  isNew,
  label = "Password",
  error,
}: PasswordFieldProps) => {
  const [isShown, setIsShown] = useState(false);

  return (
    <Field
      label={label}
      name="password"
      type={isShown ? "text" : "password"}
      autoComplete={isNew ? "new-password" : "current-password"}
      autoCapitalize="none"
      spellCheck={false}
      hint={isNew ? `Use at least ${PASSWORD_MIN} characters.` : undefined}
      error={error}
      end={
        <button
          type="button"
          onClick={() => setIsShown(!isShown)}
          aria-label={isShown ? "Hide password" : "Show password"}
          className="absolute top-1.5 right-1.5 h-11.5 min-w-17.5 rounded-[13px] bg-panel font-extrabold"
        >
          {isShown ? "Hide" : "Show"}
        </button>
      }
    />
  );
};
