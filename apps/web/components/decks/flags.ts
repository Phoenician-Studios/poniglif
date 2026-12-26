import type { DeckProblem } from "@poniglif/core";

/** A few words for each card that needs fixing, by card number. */
export type Flags = ReadonlyMap<string, string>;

const flagOf = ({ kind, keep }: DeckProblem): string | undefined => {
  switch (kind) {
    case "no-leader":
    case "deck-size":
      return undefined;
    case "banned":
      return "Banned";
    case "limited":
      return `Limited to ${keep}`;
    case "banned-pair":
      return "Banned pair";
    case "copies":
      return "Too many";
    case "color":
    case "leader-rule":
      return "Doesn’t fit";
    case "block":
      return "Block too low";
  }
};

/** A card can break several rules. It's marked with the first one. */
export const flagsFor = (problems: DeckProblem[]): Flags => {
  const flags = new Map<string, string>();
  for (const problem of problems) {
    const flag = flagOf(problem);
    for (const number of problem.cardNumbers) {
      if (flag && !flags.has(number)) flags.set(number, flag);
    }
  }
  return flags;
};
