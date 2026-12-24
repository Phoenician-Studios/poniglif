import type { ComponentProps, ReactNode } from "react";
import { AppLink } from "./app-link";

type ButtonVariant = "primary" | "secondary" | "danger";

const SHAPE =
  "inline-flex min-h-13.5 items-center justify-center gap-2.5 rounded-full px-5.5 text-[17px] font-extrabold whitespace-nowrap transition duration-150 hover:-translate-y-0.5 active:translate-y-1.25 disabled:pointer-events-none disabled:opacity-50 md:px-6.5";

const COLORS: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-white shadow-[0_5px_0_var(--color-primary-shadow)] hover:bg-primary-hover hover:shadow-[0_7px_0_var(--color-primary-shadow)] active:shadow-[0_0_0_var(--color-primary-shadow)]",
  danger:
    "bg-danger text-white shadow-[0_5px_0_var(--color-primary-shadow)] hover:shadow-[0_7px_0_var(--color-primary-shadow)] active:shadow-[0_0_0_var(--color-primary-shadow)]",
  secondary:
    "bg-surface text-ink shadow-[0_5px_0_var(--color-ink),inset_0_0_0_2.5px_var(--color-ink)] hover:shadow-[0_7px_0_var(--color-ink),inset_0_0_0_2.5px_var(--color-ink)] active:shadow-[0_0_0_var(--color-ink),inset_0_0_0_2.5px_var(--color-ink)]",
};

type Look = {
  /** Use one primary button per screen. Danger is for deleting for good. */
  variant?: ButtonVariant;
};

const lookOf = ({ variant = "primary" }: Look) => `${SHAPE} ${COLORS[variant]}`;

type ButtonProps = Omit<ComponentProps<"button">, "className"> & Look;

export const Button = ({ variant, type = "button", ...props }: ButtonProps) => (
  <button {...props} type={type} className={lookOf({ variant })} />
);

type ButtonLinkProps = Omit<ComponentProps<typeof AppLink>, "className"> & Look;

/** Looks like a button and opens another page of the site. */
export const ButtonLink = ({ variant, ...props }: ButtonLinkProps) => (
  <AppLink {...props} className={lookOf({ variant })} />
);

type DownloadLinkProps = Omit<ComponentProps<"a">, "className"> & Look;

/** Looks like a button and saves one of the site's files. */
export const DownloadLink = ({ variant, ...props }: DownloadLinkProps) => (
  <a download {...props} className={lookOf({ variant })} />
);

type ButtonRowProps = {
  children: ReactNode;
};

/** Keeps buttons that belong together on one line. Phones share it equally. */
export const ButtonRow = ({ children }: ButtonRowProps) => (
  <div className="flex items-center gap-3 max-md:has-[>:nth-child(2)]:grid max-md:has-[>:nth-child(2)]:w-full max-md:has-[>:nth-child(2)]:max-w-88.5 max-md:has-[>:nth-child(2)]:auto-cols-fr max-md:has-[>:nth-child(2)]:grid-flow-col max-md:has-[>:nth-child(2)]:*:px-1 max-md:has-[>:nth-child(2)]:*:text-base max-[345px]:has-[>:nth-child(2)]:*:text-sm md:gap-3.5">
    {children}
  </div>
);
