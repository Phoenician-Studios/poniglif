"use client";

import { type ReactNode, useId } from "react";
import { Modal } from "./modal";

type SheetProps = {
  title: string;
  /** One line under the title. */
  text?: string;
  onClose: () => void;
  children: ReactNode;
};

/**
 * A pop-up for a short task. It slides up from the bottom of a phone, close to
 * the thumb, and sits in the middle of anything wider.
 */
export const Sheet = ({ title, text, onClose, children }: SheetProps) => {
  const titleId = useId();

  return (
    <Modal
      labelledBy={titleId}
      onClose={onClose}
      className="mx-auto mt-auto w-full max-w-155 animate-sheet rounded-t-[30px] bg-surface md:my-auto md:animate-rise md:rounded-[38px]"
    >
      <div className="grid gap-5 px-5 pt-6.5 pb-7 md:px-9 md:pt-7.5 md:pb-9">
        <div className="pr-14">
          <h2 id={titleId} className="display text-[26px] md:text-[32px]">
            {title}
          </h2>
          {text && <p className="mt-1 text-ink-muted">{text}</p>}
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute top-5.5 right-5.5 grid size-12 place-items-center rounded-full bg-panel transition-transform duration-350 ease-spring hover:rotate-90"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="size-5.5 stroke-ink stroke-[3.4]"
          >
            <path d="M5 5l14 14M19 5L5 19" strokeLinecap="round" />
          </svg>
        </button>
        {children}
      </div>
    </Modal>
  );
};
