import { cookies } from "next/headers";

/** The end of its name. The start depends on whether the site is secure. */
const SESSION_COOKIE = "poniglif.session_token";

/**
 * Only for picking what to show, because anyone can make a cookie.
 * Every private page checks who is signed in with requireCollector.
 */
export const looksSignedIn = async () =>
  (await cookies()).getAll().some(({ name }) => name.endsWith(SESSION_COOKIE));
