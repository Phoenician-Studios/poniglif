// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EmptyMessage, ErrorMessage, LoadingMessage } from "./messages";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const wait = (milliseconds: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });

describe("the loading message", () => {
  it("tells screen readers what is loading, once it has taken 0.3 seconds", async () => {
    render(<LoadingMessage title="Counting your cards" />);
    const status = screen.getByRole("status");

    await wait(250);
    expect(status.textContent).toBe("");

    await wait(100);
    expect(status.textContent).toBe("Counting your cards");
  });
});

describe("the nothing here yet message", () => {
  it("shows the page's own words and buttons, and announces the words", async () => {
    render(
      <EmptyMessage
        title="Your first pull goes here"
        text="Search for a card."
        actions={<a href="/search">Search cards</a>}
      />,
    );
    await wait(100);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Your first pull goes here",
      }),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "Search cards" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe(
      "Your first pull goes here. Search for a card.",
    );
  });
});

describe("the something went wrong message", () => {
  it("announces the page's own words straight away", () => {
    render(<ErrorMessage title="No luck" text="Your cards are safe." />);

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("No luck");
    expect(alert.textContent).toContain("Your cards are safe.");
  });

  it("has no button when trying again can't help", () => {
    render(<ErrorMessage title="No luck" text="Your cards are safe." />);

    expect(screen.queryByRole("button")).toBeNull();
  });

  it("repeats what failed and shows the loading message meanwhile", async () => {
    let finish = () => {};
    const retry = vi.fn(
      () => new Promise<void>((resolve) => (finish = resolve)),
    );
    render(
      <main id="content" tabIndex={-1}>
        <ErrorMessage
          text="Check your connection."
          loadingTitle="Shuffling again"
          onRetry={retry}
        />
      </main>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await wait(400);

    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("Shuffling again");
    // The button is gone, so the keyboard must not be sent back to the top.
    expect(document.activeElement).toBe(screen.getByRole("main"));

    finish();
    await wait(0);
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });
});
