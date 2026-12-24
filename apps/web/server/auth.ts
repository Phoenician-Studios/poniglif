import {
  type Database,
  account,
  rateLimit,
  session,
  user,
  verification,
} from "@poniglif/db";
import { APIError, type BetterAuthOptions, betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthEndpoint, createAuthMiddleware } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { PASSWORD_MAX, PASSWORD_MIN } from "../components/account/rules";
import type { IsHuman } from "./bot-check";
import { EmailNotSent, type SendEmail } from "./email/email";
import { confirmEmailMessage, resetPasswordMessage } from "./email/messages";
import type { Settings } from "./settings";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** How long the links in our emails work. The emails say 1 hour. */
const LINK_LIFETIME = HOUR;

/** Forms that anyone can send, so they need Turnstile's answer. */
const BOT_CHECKED = [
  "/sign-up/email",
  "/sign-in/email",
  "/request-password-reset",
  "/send-verification-email",
];

/** Parts of Better Auth we don't use, so there is less to attack. */
const TURNED_OFF = [
  "/verify-email",
  "/change-email",
  "/change-password",
  "/update-user",
  "/update-session",
  "/unlink-account",
  "/get-access-token",
  "/refresh-token",
  "/account-info",
];

const confirmLinkId = (token: string) => `confirm-email:${token}`;

const createToken = () =>
  Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");

export type AuthParts = {
  db: Database;
  settings: Settings;
  sendEmail: SendEmail;
  isHuman: IsHuman;
  /** Lets work finish after the answer is sent. */
  runLater: (work: Promise<unknown>) => void;
};

export const createAuth = ({
  db,
  settings,
  sendEmail,
  isHuman,
  runLater,
}: AuthParts) => {
  const { appUrl, authSecret, google } = settings;

  const linkTo = (page: string, token: string) =>
    `${appUrl}${page}?${new URLSearchParams({ token })}`;

  /**
   * Nobody has proved that an unconfirmed address is theirs. Removing it stops
   * someone from holding a stranger's address, or choosing its password.
   */
  const releaseUnconfirmed = (email: string) =>
    db
      .delete(user)
      .where(
        and(eq(user.email, email.toLowerCase()), eq(user.emailVerified, false)),
      );

  const logUnsent = (error: unknown) =>
    console.error(
      error instanceof EmailNotSent ? error.message : "Email not sent",
    );

  /**
   * Better Auth's own confirmation links can be used again until they expire.
   * These are kept in the database and deleted when used, so they work once.
   */
  const confirmEmail = createAuthEndpoint(
    "/confirm-email",
    { method: "POST", body: z.object({ token: z.string().min(1).max(200) }) },
    async (ctx) => {
      const { internalAdapter } = ctx.context;
      const link = await internalAdapter.consumeVerificationValue(
        confirmLinkId(ctx.body.token),
      );
      const collector =
        link && link.expiresAt > new Date()
          ? await internalAdapter.findUserById(link.value)
          : null;
      if (!collector || collector.emailVerified) {
        throw new APIError("BAD_REQUEST", {
          code: "INVALID_TOKEN",
          message: "This link no longer works",
        });
      }

      const confirmed = await internalAdapter.updateUser(collector.id, {
        emailVerified: true,
      });
      await setSessionCookie(ctx, {
        session: await internalAdapter.createSession(collector.id),
        user: confirmed,
      });
      return ctx.json({ status: true });
    },
  );

  const auth = betterAuth({
    appName: "Poniglif",
    baseURL: appUrl,
    secret: authSecret,
    trustedOrigins: [appUrl],
    disabledPaths: TURNED_OFF,
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema: { user, session, account, verification, rateLimit },
    }),
    plugins: [{ id: "confirm-email", endpoints: { confirmEmail } }],

    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      resetPasswordTokenExpiresIn: LINK_LIFETIME,
      revokeSessionsOnPasswordReset: true,
      // Sent after the answer, so its timing doesn't show who has an account.
      sendResetPassword: async ({ user: { email }, token }) =>
        runLater(
          sendEmail(
            email,
            resetPasswordMessage(linkTo("/choose-password", token)),
          ).catch(logUnsent),
        ),
      onPasswordReset: async ({ user: { id } }) => {
        // Opening the link proved the address is theirs. Older links stop.
        await db
          .update(user)
          .set({ emailVerified: true })
          .where(eq(user.id, id));
        await db.delete(verification).where(eq(verification.value, id));
      },
    },

    emailVerification: {
      sendOnSignUp: true,
      sendVerificationEmail: async ({ user: { id, email } }) => {
        const token = createToken();
        const { internalAdapter } = await auth.$context;
        await internalAdapter.createVerificationValue({
          identifier: confirmLinkId(token),
          value: id,
          expiresAt: new Date(Date.now() + LINK_LIFETIME * 1000),
        });
        try {
          await sendEmail(
            email,
            confirmEmailMessage(linkTo("/confirm-email", token)),
          );
        } catch (error) {
          logUnsent(error);
          throw new APIError("SERVICE_UNAVAILABLE", {
            code: "EMAIL_NOT_SENT",
            message: "The email couldn't be sent",
          });
        }
      },
    },

    socialProviders: google && {
      google: {
        ...google,
        prompt: "select_account",
        mapProfileToUser: async ({ email, email_verified: confirmed }) => {
          if (confirmed) await releaseUnconfirmed(email);
          // We don't show names or pictures, so we don't keep them.
          return { name: "", image: undefined };
        },
      },
    },

    account: {
      updateAccountOnSignIn: false,
      // An address that already has a password must sign in with it first.
      accountLinking: { disableImplicitLinking: true },
    },

    user: { deleteUser: { enabled: true } },
    session: { expiresIn: 7 * DAY, updateAge: DAY, freshAge: DAY },
    verification: { storeIdentifier: "hashed" },

    databaseHooks: {
      user: {
        create: {
          before: async ({ emailVerified }, ctx) => {
            if (ctx?.path !== "/sign-up/email" && !emailVerified) {
              throw new APIError("FORBIDDEN", {
                code: "email_not_verified",
                message: "Google hasn't confirmed this address",
              });
            }
          },
        },
      },
      session: {
        create: {
          before: async (data) => ({
            data: { ...data, ipAddress: null, userAgent: null },
          }),
        },
      },
      account: {
        create: { before: async (data) => ({ data: withoutTokens(data) }) },
        update: { before: async (data) => ({ data: withoutTokens(data) }) },
      },
    },

    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (!BOT_CHECKED.includes(ctx.path)) return;

        const answer = ctx.headers?.get("x-captcha-response") ?? "";
        const ip = ctx.headers?.get("cf-connecting-ip") ?? undefined;
        if (!answer || !(await isHuman(answer, ip))) {
          throw new APIError("FORBIDDEN", {
            code: "BOT_CHECK_FAILED",
            message: "The bot check failed",
          });
        }

        if (ctx.path === "/sign-up/email") {
          const newAccount = signUpBody.safeParse(ctx.body);
          if (newAccount.success) {
            await releaseUnconfirmed(newAccount.data.email);
          }
        }
      }),
    },

    rateLimit: {
      enabled: true,
      storage: "database",
      window: MINUTE,
      max: 60,
      customRules: {
        "/sign-in/email": { window: 10 * MINUTE, max: 10 },
        "/sign-in/social": { window: 10 * MINUTE, max: 20 },
        "/sign-up/email": { window: 10 * MINUTE, max: 5 },
        "/request-password-reset": { window: 10 * MINUTE, max: 5 },
        "/send-verification-email": { window: 10 * MINUTE, max: 5 },
        "/confirm-email": { window: 10 * MINUTE, max: 20 },
        "/reset-password": { window: 10 * MINUTE, max: 10 },
      },
    },

    advanced: {
      cookiePrefix: "poniglif",
      // Better Auth turns these off by itself in tests, so say it here.
      disableOriginCheck: false,
      disableCSRFCheck: false,
      useSecureCookies: appUrl.startsWith("https:"),
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
      database: { generateId: () => crypto.randomUUID() },
    },
    telemetry: { enabled: false },
  } satisfies BetterAuthOptions);

  return auth;
};

export type Auth = ReturnType<typeof createAuth>;

/** Whose password a reset link is for, or nothing if it no longer works. */
export const emailForResetLink = async (auth: Auth, token: string) => {
  const { internalAdapter } = await auth.$context;
  const link = await internalAdapter.findVerificationValue(
    `reset-password:${token}`,
  );
  if (!link || link.expiresAt < new Date()) return undefined;
  return (await internalAdapter.findUserById(link.value))?.email;
};

const signUpBody = z.object({
  email: z.email(),
  password: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX),
});

const withoutTokens = <Data extends object>(data: Data) => ({
  ...data,
  accessToken: null,
  refreshToken: null,
  idToken: null,
  accessTokenExpiresAt: null,
  refreshTokenExpiresAt: null,
});
