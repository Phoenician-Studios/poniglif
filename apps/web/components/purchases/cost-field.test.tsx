// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { CostField } from "./cost-field";

afterEach(cleanup);

it("keeps the typed price when another choice is tried", () => {
  render(<CostField costCents={500} />);
  const price = () => screen.getByLabelText<HTMLInputElement>(/^Price paid/);
  expect(price().value).toBe("5.00");

  fireEvent.change(price(), { target: { value: "10" } });
  fireEvent.click(screen.getByLabelText("I don’t know"));
  expect(screen.queryByLabelText(/^Price paid/)).toBeNull();
  fireEvent.click(screen.getByLabelText("I paid for it"));

  expect(price().value).toBe("10");
});
