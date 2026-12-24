/** Everything that can go wrong, for the forms to explain. */
export type Problem =
  | "bot"
  | "failed"
  | "not-sent"
  | "old-link"
  | "old-session"
  | "too-many"
  | "unconfirmed"
  | "wrong-password";

export type Answer<Data> =
  { data: Data; problem?: undefined } | { data?: undefined; problem: Problem };

const PROBLEMS: Record<string, Problem> = {
  BOT_CHECK_FAILED: "bot",
  EMAIL_NOT_SENT: "not-sent",
  EMAIL_NOT_VERIFIED: "unconfirmed",
  INVALID_EMAIL_OR_PASSWORD: "wrong-password",
  INVALID_TOKEN: "old-link",
  SESSION_EXPIRED: "old-session",
};

/** Sends one step of signing in or up to the server. */
export const askServer = async <Data = unknown>(
  path: string,
  body: object = {},
  botAnswer?: string,
): Promise<Answer<Data>> => {
  try {
    const response = await fetch(`/api/auth${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(botAnswer && { "x-captcha-response": botAnswer }),
      },
      body: JSON.stringify(body),
    });
    if (response.status === 429) return { problem: "too-many" };

    const data = (await response.json()) as Data & { code?: string };
    if (response.ok) return { data };
    return { problem: PROBLEMS[data.code ?? ""] ?? "failed" };
  } catch {
    return { problem: "failed" };
  }
};

/**
 * Loads a page from the start, so nothing is left from before signing in or
 * out. Never finishes, which keeps the button busy until the page is there.
 */
export const openFresh = (page: string): Promise<never> => {
  window.location.assign(page);
  return new Promise(() => {});
};
