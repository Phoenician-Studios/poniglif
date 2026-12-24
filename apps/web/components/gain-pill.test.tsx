// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it } from "vitest";
import { GainPill } from "./gain-pill";

afterEach(cleanup);

const lookOf = (cents: number | null, children?: ReactNode) => {
  const { container } = render(<GainPill cents={cents}>{children}</GainPill>);
  const look = {
    text: container.textContent,
    arrow: container.querySelector("path")?.getAttribute("d"),
  };
  cleanup();
  return look;
};

it("tells a gain, a loss and neither apart without relying on color", () => {
  const looks = [lookOf(2214), lookOf(-300), lookOf(0)];

  expect(looks.map(({ text }) => text)).toEqual(["+$22.14", "−$3.00", "$0.00"]);
  expect(new Set(looks.map(({ arrow }) => arrow)).size).toBe(3);
});

it("takes other words", () => {
  expect(lookOf(1080, "+$10.80 realized").text).toBe("+$10.80 realized");
  expect(lookOf(null, "No Cost yet")).toEqual({
    text: "No Cost yet",
    arrow: lookOf(0).arrow,
  });
});
