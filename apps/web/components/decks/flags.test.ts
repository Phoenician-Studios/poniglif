import type { DeckProblem } from "@poniglif/core";
import { expect, it } from "vitest";
import { flagsFor } from "./flags";

const problem = (
  kind: DeckProblem["kind"],
  cardNumbers: string[],
  keep: number | null = null,
): DeckProblem => ({
  kind,
  title: "",
  reason: "",
  cardNumbers,
  keep,
  source: null,
});

it("marks each card with the first rule that it breaks", () => {
  const flags = flagsFor([
    problem("deck-size", []),
    problem("banned", ["A"], 0),
    problem("color", ["A"], 0),
    problem("limited", ["B"], 1),
    problem("banned-pair", ["B", "C"]),
  ]);
  expect(Object.fromEntries(flags)).toEqual({
    A: "Banned",
    B: "Limited to 1",
    C: "Banned pair",
  });
});
