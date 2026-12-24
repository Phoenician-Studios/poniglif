import { afterEach, describe, expect, it, vi } from "vitest";
import { createEmailSender } from "./index";
import { readLatestEmail } from "./local";
import { confirmEmailMessage, resetPasswordMessage } from "./messages";

const link = "https://cards.example.com/confirm-email?token=abc&x=1";
const message = confirmEmailMessage(link);
const to = "collector@example.com";

const mailbox = () => {
  const saved = new Map<string, string>();
  return {
    get: async (key: string) => saved.get(key) ?? null,
    put: async (key: string, value: string) => void saved.set(key, value),
  };
};

const answerWith = (answer: () => Promise<Response>) => {
  const fetch = vi.fn<typeof globalThis.fetch>(answer);
  vi.stubGlobal("fetch", fetch);
  return fetch;
};

afterEach(() => vi.unstubAllGlobals());

describe("on your machine", () => {
  it("keeps emails instead of sending them, even with real keys", async () => {
    const fetch = answerWith(async () => Response.json({ success: true }));
    const LOCAL_EMAILS = mailbox();
    const send = createEmailSender({
      LOCAL_EMAILS,
      PLUNK_SECRET_KEY: "sk_real",
      EMAIL_FROM: "hello@cards.example.com",
    });
    await send(to, message);

    expect(await readLatestEmail(LOCAL_EMAILS, to)).toEqual(message);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("with Plunk", () => {
  const send = createEmailSender({
    PLUNK_SECRET_KEY: "sk_test",
    EMAIL_FROM: "hello@cards.example.com",
  });

  it("sends the email without adding anyone to a mailing list", async () => {
    const fetch = answerWith(async () => Response.json({ success: true }));
    await send(to, message);

    const [url, request] = fetch.mock.calls[0]!;
    expect(url).toBe("https://next-api.useplunk.com/v1/send");
    expect(request?.headers).toMatchObject({ authorization: "Bearer sk_test" });
    expect(JSON.parse(String(request?.body))).toEqual({
      to,
      from: { name: "Poniglif", email: "hello@cards.example.com" },
      subject: message.subject,
      body: message.html,
      subscribed: false,
    });
  });

  it.each([
    [
      "refuses it",
      async () => new Response(`${to} ${link}`, { status: 422 }),
      "Email not sent: Plunk answered 422",
    ],
    [
      "can't be reached",
      async () => {
        throw new Error(`${to} ${link}`);
      },
      "Email not sent: Plunk didn't answer",
    ],
  ])(
    "gives a reason without the address or link when Plunk %s",
    async (_, answer, reason) => {
      answerWith(answer);
      const error = await send(to, message).catch((caught: unknown) => caught);

      expect(String(error)).toBe(`EmailNotSent: ${reason}`);
      expect((error as Error).cause).toBeUndefined();
    },
  );
});

describe("without keys", () => {
  it("says so instead of pretending to send", async () => {
    await expect(createEmailSender({})(to, message)).rejects.toThrow(
      "no keys yet",
    );
  });
});

describe("the messages", () => {
  it.each([
    [confirmEmailMessage(link), "Confirm your email for Poniglif"],
    [resetPasswordMessage(link), "Reset your Poniglif password"],
  ])("have the link and say how long it works", (email, subject) => {
    expect(email.subject).toBe(subject);
    expect(email.html).toContain(`href="${link.replaceAll("&", "&amp;")}"`);
    expect(email.html).toContain("works once and expires in 1 hour");
  });
});
