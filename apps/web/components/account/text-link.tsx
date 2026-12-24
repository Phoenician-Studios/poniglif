import type { ComponentProps } from "react";
import { AppLink } from "../app-link";

const LOOK =
  "inline-flex min-h-11 items-center text-left font-bold underline underline-offset-3 transition-colors hover:text-danger disabled:opacity-50";

type TextLinkProps = Omit<ComponentProps<typeof AppLink>, "className">;

export const TextLink = (props: TextLinkProps) => (
  <AppLink {...props} className={LOOK} />
);

type TextButtonProps = Omit<ComponentProps<"button">, "className" | "type">;

/** Looks like a link, but does something instead of opening a page. */
export const TextButton = (props: TextButtonProps) => (
  <button {...props} type="button" className={LOOK} />
);

type OutsideLinkProps = Omit<ComponentProps<"a">, "className">;

export const OutsideLink = (props: OutsideLinkProps) => (
  <a {...props} className={LOOK} />
);
