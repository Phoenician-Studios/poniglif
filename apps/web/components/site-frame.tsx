import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { AppLink } from "./app-link";
import { MainMenu } from "./main-menu";
import { PageWipe } from "./page-wipe";

/** The end of its name. The start depends on whether the site is secure. */
const SESSION_COOKIE = "poniglif.session_token";

const Logo = () => (
  <svg width="34" height="40" viewBox="0 0 34 40" aria-hidden="true">
    <rect
      x="9"
      y="3"
      width="22"
      height="32"
      rx="4"
      className="fill-primary"
      transform="rotate(12 20 19)"
    />
    <rect
      x="3"
      y="4"
      width="22"
      height="32"
      rx="4"
      className="fill-ink"
      transform="rotate(-7 14 20)"
    />
    <path
      d="M14 12l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.3 2.8 1-5.9-4.2-4.1 5.9-.8z"
      className="fill-white"
    />
  </svg>
);

/** Only picks the link. Every private page checks who is signed in itself. */
const AccountLink = async () => {
  const isSignedIn = (await cookies())
    .getAll()
    .some(({ name }) => name.endsWith(SESSION_COOKIE));

  return isSignedIn ? <YourAccount /> : <SignIn />;
};

const SignIn = () => (
  <AppLink
    href="/sign-in"
    className="inline-flex min-h-12 shrink-0 items-center rounded-full bg-surface px-4.5 font-extrabold transition-transform duration-350 ease-spring hover:scale-105 max-md:ml-auto md:min-h-14 md:px-6"
  >
    Sign in
  </AppLink>
);

const YourAccount = () => (
  <AppLink
    href="/account"
    aria-label="Your account"
    className="grid size-12 shrink-0 place-items-center rounded-full bg-surface transition-transform duration-350 ease-spring hover:scale-110 hover:rotate-8 max-md:ml-auto md:size-14"
  >
    <svg
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth="2.6"
      strokeLinecap="round"
      className="stroke-ink"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4.2" />
      <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
    </svg>
  </AppLink>
);

type SiteFrameProps = {
  children: ReactNode;
  /** Pages for signing in have only the logo. */
  hasMenu?: boolean;
};

/** What every page sits in. */
export const SiteFrame = ({ children, hasMenu = true }: SiteFrameProps) => (
  <PageWipe>
    <div
      className={`relative min-h-dvh overflow-clip ${hasMenu ? "pb-(--page-end)" : ""}`}
    >
      <a
        href="#content"
        className="absolute -top-22.5 left-5 z-60 rounded-full bg-ink px-5.5 py-3.5 font-extrabold text-white focus:top-5"
      >
        Skip to content
      </a>
      <header className="absolute inset-x-0 top-3 z-20 md:top-5">
        <div className="page-width flex items-center gap-4">
          <AppLink
            href="/collection"
            aria-label="Poniglif, go to My collection"
            className="display inline-flex min-h-13 items-center gap-2.5 text-2xl transition-transform duration-350 ease-spring hover:scale-105 hover:-rotate-3"
          >
            <Logo />
            Poniglif
          </AppLink>
          {hasMenu && (
            <>
              <MainMenu />
              <AccountLink />
            </>
          )}
        </div>
      </header>
      <main id="content" tabIndex={-1}>
        {children}
      </main>
    </div>
  </PageWipe>
);
