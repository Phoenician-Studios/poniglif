"use client";

import {
  type ComponentProps,
  type ReactNode,
  useSyncExternalStore,
} from "react";
import { Button } from "../button";

const never = () => () => {};

/** False until the page's scripts can handle the form. */
export const useIsReady = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

type FormProps = Pick<ComponentProps<"form">, "onSubmit"> & {
  children: ReactNode;
  submit: string;
  /** What the button says while the form is being sent. */
  submitting: string;
  isSending: boolean;
};

/**
 * A form can't be sent before its scripts are ready. A browser would send it by
 * itself otherwise, and `post` makes sure a password never gets in the address.
 */
export const Form = ({
  onSubmit,
  children,
  submit,
  submitting,
  isSending,
}: FormProps) => {
  const isReady = useIsReady();

  return (
    <form
      noValidate
      method="post"
      onSubmit={onSubmit}
      className="grid min-w-0 gap-5"
    >
      {children}
      <Button type="submit" disabled={!isReady || isSending}>
        {isSending ? submitting : submit}
      </Button>
    </form>
  );
};
