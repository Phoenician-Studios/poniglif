"use client";

import { type ReactNode, useLayoutEffect, useRef } from "react";

type ModalProps = {
  /** The id of its heading. */
  labelledBy: string;
  onClose: () => void;
  className: string;
  children: ReactNode;
};

/** Covers the page while it's shown. Escape closes it, and the focus returns. */
export const Modal = ({
  labelledBy,
  onClose,
  className,
  children,
}: ModalProps) => {
  const dialog = useRef<HTMLDialogElement>(null);

  // A layout effect closes it while it's still on the page. Once it's gone, the
  // browser no longer gives the focus back.
  useLayoutEffect(() => {
    const shown = dialog.current;
    shown?.showModal();
    return () => shown?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // A click on the dialog itself, not on something in it, is outside.
      onClick={({ target, currentTarget }) => {
        if (target === currentTarget) onClose();
      }}
      className={`text-ink backdrop:bg-ink/72 ${className}`}
    >
      {children}
    </dialog>
  );
};
