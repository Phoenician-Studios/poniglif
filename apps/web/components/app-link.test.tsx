// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppLink } from "./app-link";
import { PageWipe } from "./page-wipe";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  navigate: new Map<string, (event: { preventDefault: () => void }) => void>(),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/collection",
  useRouter: () => ({ push: mocks.push }),
}));
// Next.js calls onNavigate only for plain clicks inside the app.
vi.mock("next/link", () => ({
  default: ({
    href,
    onNavigate,
  }: {
    href: string;
    onNavigate: (event: { preventDefault: () => void }) => void;
  }) => {
    mocks.navigate.set(href, onNavigate);
    return <a href={href} />;
  },
}));

const animate = vi.fn();
let reducedMotion = false;

beforeEach(() => {
  vi.useFakeTimers();
  reducedMotion = false;
  vi.stubGlobal("matchMedia", () => ({ matches: reducedMotion }));
  Element.prototype.animate = animate;
  Element.prototype.getAnimations = () => [];
  render(
    <PageWipe>
      <AppLink href="/collection">My collection</AppLink>
      <AppLink href="/search">Search</AppLink>
      <AppLink href="/examples">Examples</AppLink>
    </PageWipe>,
  );
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const click = (href: string) => {
  const preventDefault = vi.fn();
  act(() => mocks.navigate.get(href)?.({ preventDefault }));
  return { tookOver: preventDefault.mock.calls.length > 0 };
};

describe("a link inside the app", () => {
  it("changes the page while the stripes cover it", () => {
    expect(click("/search").tookOver).toBe(true);

    expect(animate).toHaveBeenCalledTimes(3);
    expect(mocks.push).not.toHaveBeenCalled();
    vi.advanceTimersByTime(500);
    expect(mocks.push).toHaveBeenCalledExactlyOnceWith("/search");
  });

  it("opens the page straight away under reduced motion", () => {
    reducedMotion = true;

    expect(click("/search").tookOver).toBe(false);
    expect(animate).not.toHaveBeenCalled();
  });

  it("doesn't play on the page it leads to", () => {
    expect(click("/collection").tookOver).toBe(false);
    expect(animate).not.toHaveBeenCalled();
  });

  it("follows only the last link when two are pressed quickly", () => {
    click("/search");
    click("/examples");
    vi.advanceTimersByTime(1000);
    expect(mocks.push).toHaveBeenCalledExactlyOnceWith("/examples");

    mocks.push.mockClear();
    click("/search");
    click("/collection");
    vi.advanceTimersByTime(1000);
    expect(mocks.push).not.toHaveBeenCalled();
  });
});
