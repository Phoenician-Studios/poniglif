// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ErrorPage from "./error";

afterEach(cleanup);

it("hides the technical details and tries the page again", () => {
  const retry = vi.fn();
  render(
    <ErrorPage error={new Error("D1_ERROR: no such table")} retry={retry} />,
  );

  expect(document.body.textContent).not.toContain("D1_ERROR");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalledTimes(1);
});
