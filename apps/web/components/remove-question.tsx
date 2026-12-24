"use client";

import { unstable_rethrow } from "next/navigation";
import { type ReactNode, useId, useState, useTransition } from "react";
import { Button, ButtonRow } from "./button";

type RemoveQuestionProps = {
  title: string;
  children: ReactNode;
  /** Leave it out when it can't be removed. The text then says why. */
  onConfirm?: () => Promise<void>;
  onClose: () => void;
};

/** Asks before something is removed for good, or says why it can't be. */
export const RemoveQuestion = ({
  title,
  children,
  onConfirm,
  onClose,
}: RemoveQuestionProps) => {
  const titleId = useId();
  const [hasFailed, setHasFailed] = useState(false);
  const [isRemoving, startRemoving] = useTransition();

  const confirm = () =>
    startRemoving(async () => {
      setHasFailed(false);
      try {
        await onConfirm?.();
      } catch (error) {
        unstable_rethrow(error);
        setHasFailed(true);
      }
    });

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className="mt-1 mb-3.5 grid animate-rise gap-3 rounded-[22px] border-3 border-danger px-5 py-4.5"
    >
      <strong
        id={titleId}
        tabIndex={-1}
        ref={focusOnce}
        className="font-extrabold outline-none"
      >
        {title}
      </strong>
      {children}
      {hasFailed && (
        <p role="alert" className="font-bold text-danger">
          That didn’t work. Check your connection and try again.
        </p>
      )}
      <ButtonRow>
        {onConfirm && (
          <Button variant="danger" onClick={confirm} disabled={isRemoving}>
            {isRemoving ? "Removing…" : "Remove"}
          </Button>
        )}
        <Button variant="secondary" onClick={onClose}>
          {onConfirm ? "Keep it" : "OK"}
        </Button>
      </ButtonRow>
    </div>
  );
};

/** So the keyboard and screen readers land on the question. */
const focusOnce = (element: HTMLElement | null) => element?.focus();
