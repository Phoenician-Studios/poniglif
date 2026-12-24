// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SearchBox } from "./search-box";

const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

const box = () => screen.getByRole<HTMLInputElement>("searchbox");
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const wait = (milliseconds: number) =>
  act(() => vi.advanceTimersByTime(milliseconds));

describe("the search box", () => {
  it("has a name for screen readers and shows the current search", () => {
    render(<SearchBox query="mira" />);

    expect(screen.getByLabelText("Card name or number")).toBe(box());
    expect(box().value).toBe("mira");
  });

  it("searches once, shortly after the typing stops", () => {
    render(<SearchBox query="" />);

    type("mi");
    wait(100);
    type("mira & co");
    wait(100);
    expect(replace).not.toHaveBeenCalled();

    wait(400);
    expect(replace).toHaveBeenCalledExactlyOnceWith(
      "/search?q=mira%20%26%20co",
      { scroll: false },
    );
  });

  it("searches for what was typed before the page was ready", () => {
    const container = document.createElement("div");
    document.body.append(container);
    container.innerHTML = renderToString(<SearchBox query="" />);
    container.querySelector("input")!.value = "mira";

    render(<SearchBox query="" />, { container, hydrate: true });

    expect(replace).toHaveBeenCalledExactlyOnceWith("/search?q=mira", {
      scroll: false,
    });
    expect(box().value).toBe("mira");
  });

  it("searches straight away on Enter, and only once", () => {
    render(<SearchBox query="" />);

    type("mira");
    fireEvent.submit(screen.getByRole("search"));
    expect(replace).toHaveBeenCalledTimes(1);

    wait(1000);
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it("goes back to the whole catalog when emptied", () => {
    render(<SearchBox query="mira" />);

    type(" ");
    wait(400);

    expect(replace).toHaveBeenCalledExactlyOnceWith("/search", {
      scroll: false,
    });
  });

  it("keeps what is being typed when an earlier search arrives", () => {
    const { rerender } = render(<SearchBox query="" />);
    type("mi");
    wait(400);
    type("mira");

    rerender(<SearchBox query="mi" />);

    expect(box().value).toBe("mira");
  });

  it("follows the address when a link or the back button changes it", () => {
    const { rerender } = render(<SearchBox query="" />);
    type("mira");
    wait(400);
    rerender(<SearchBox query="mira" />);

    rerender(<SearchBox query="" />);

    expect(box().value).toBe("");
  });

  it("drops a search that hasn't started when a link changes the address", () => {
    const { rerender } = render(<SearchBox query="mira" />);
    type("tobin");

    rerender(<SearchBox query="" />);
    wait(1000);

    expect(replace).not.toHaveBeenCalled();
  });
});
