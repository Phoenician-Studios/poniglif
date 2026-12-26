import {
  DECK_SIZE,
  type DeckFormat,
  type DeckRules,
  type MainDeckType,
  lowestBlockIn,
} from "@poniglif/core";

export { colorsText } from "@poniglif/core";

export const cardsText = (count: number) =>
  count === 1 ? "1 card" : `${count.toLocaleString("en-US")} cards`;

export const countText = (count: number) => `${count} of ${DECK_SIZE}`;

export const thingsText = (count: number) =>
  count === 1 ? "1 thing to fix" : `${count} things to fix`;

export const FORMAT_NAMES: Record<DeckFormat, string> = {
  standard: "Standard",
  extra: "Extra",
};

/** Such as "Standard, block 2+". */
export const formatText = (
  format: DeckFormat,
  rules: DeckRules | undefined,
  today: string,
) => {
  const lowest = rules && lowestBlockIn(format, rules, today);
  if (lowest === undefined) return FORMAT_NAMES[format];
  return lowest === null
    ? `${FORMAT_NAMES[format]}, every block`
    : `${FORMAT_NAMES[format]}, block ${lowest}+`;
};

export const TYPE_NAMES: Record<MainDeckType, string> = {
  character: "Characters",
  event: "Events",
  stage: "Stages",
};
