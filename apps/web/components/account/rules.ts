import { z } from "zod";

/* Shared by the forms and the server, so they always agree. */

export const PASSWORD_MIN = 8;
/** Long enough for any password manager. */
export const PASSWORD_MAX = 128;

const emailSchema = z.email();

/** What is wrong with an email, in the words the form shows. */
export const checkEmail = (email: string): string | undefined => {
  if (!email) return "Enter your email.";
  if (!emailSchema.safeParse(email).success) {
    return "Enter a full email address, like name@example.com.";
  }
};

export const checkPassword = (password: string): string | undefined =>
  password ? undefined : "Enter a password.";

export const checkNewPassword = (password: string): string | undefined => {
  if (password.length < PASSWORD_MIN) {
    return `Use at least ${PASSWORD_MIN} characters.`;
  }
  if (password.length > PASSWORD_MAX) {
    return `Use ${PASSWORD_MAX} characters or fewer.`;
  }
};

const HOME = "/collection";

/** Where to go after signing in. Only ever a page of this site. */
export const safeReturnTo = (path: unknown): string => {
  if (typeof path !== "string" || !path.startsWith("/")) return HOME;
  const base = "https://this-site.invalid";
  const url = URL.canParse(path, base) ? new URL(path, base) : undefined;
  // Browsers read "//example.com" and "/\example.com" as another site.
  return url?.origin === base ? url.pathname + url.search : HOME;
};
