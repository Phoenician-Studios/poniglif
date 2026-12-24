import type { ReactNode } from "react";
import { AppLink } from "./app-link";
import { MainMenu } from "./main-menu";
import { PageWipe } from "./page-wipe";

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

type SiteFrameProps = {
  children: ReactNode;
};

/** What every page with the menu sits in. */
export const SiteFrame = ({ children }: SiteFrameProps) => (
  <PageWipe>
    <div className="relative min-h-dvh overflow-clip pb-(--page-end)">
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
          <MainMenu />
        </div>
      </header>
      <main id="content" tabIndex={-1}>
        {children}
      </main>
    </div>
  </PageWipe>
);
