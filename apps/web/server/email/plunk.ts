import { EmailNotSent, type SendEmail } from "./email";

/*
 * Everything that is particular to Plunk. To use another email service, write
 * a file like this one and use it in index.ts.
 */

const SEND_URL = "https://next-api.useplunk.com/v1/send";

type PlunkOptions = { secretKey: string; from: string };

export const createPlunkSender =
  ({ secretKey, from }: PlunkOptions): SendEmail =>
  async (to, { subject, html }) => {
    const response = await fetch(SEND_URL, {
      method: "POST",
      headers: {
        authorization: `Bearer ${secretKey}`,
        "content-type": "application/json",
      },
      // Account emails don't add anyone to a mailing list.
      body: JSON.stringify({
        to,
        from: { name: "Poniglif", email: from },
        subject,
        body: html,
        subscribed: false,
      }),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => {
      throw new EmailNotSent("Plunk didn't answer");
    });

    if (!response.ok) {
      throw new EmailNotSent(`Plunk answered ${response.status}`);
    }
  };
