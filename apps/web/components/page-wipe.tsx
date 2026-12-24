"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";

const STRIPE_MS = 760;
const NEXT_STRIPE_MS = 70;
const COVERED_AFTER_MS = 430; // The stripes hide the page from here on.

const SWEEP: Keyframe[] = [
  { transform: "translateX(-120%) skewX(-14deg)" },
  { transform: "translateX(0) skewX(-14deg)", offset: 0.45 },
  { transform: "translateX(0) skewX(-14deg)", offset: 0.55 },
  { transform: "translateX(120%) skewX(-14deg)" },
];

/** Opens the page behind the stripes, or returns false if it shouldn't play. */
type WipeTo = (href: string) => boolean;

const WipeContext = createContext<WipeTo>(() => false);

export const usePageWipe = () => useContext(WipeContext);

type PageWipeProps = {
  children: ReactNode;
};

/** Three colored stripes that cross the screen when a link changes the page. */
export const PageWipe = ({ children }: PageWipeProps) => {
  const pathname = usePathname();
  const router = useRouter();
  const stripes = useRef<HTMLDivElement>(null);
  const pageChange = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The back button can change the page before the stripes have.
  useEffect(() => () => clearTimeout(pageChange.current), [pathname]);

  const wipeTo = useCallback<WipeTo>(
    (href) => {
      clearTimeout(pageChange.current);
      const prefersStillness = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const isSamePage = href.split(/[?#]/)[0] === pathname;
      if (prefersStillness || isSamePage || !stripes.current) return false;

      [...stripes.current.children].forEach((stripe, index) => {
        stripe.getAnimations().forEach((animation) => animation.cancel());
        stripe.animate(SWEEP, {
          duration: STRIPE_MS,
          delay: index * NEXT_STRIPE_MS,
          easing: "cubic-bezier(.6,0,.3,1)",
        });
      });
      pageChange.current = setTimeout(
        () => router.push(href),
        COVERED_AFTER_MS,
      );
      return true;
    },
    [pathname, router],
  );

  return (
    <WipeContext value={wipeTo}>
      {children}
      <div
        ref={stripes}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
      >
        <span className="wipe-stripe bg-stripe-gold" />
        <span className="wipe-stripe bg-stripe-sky" />
        <span className="wipe-stripe bg-primary" />
      </div>
    </WipeContext>
  );
};
