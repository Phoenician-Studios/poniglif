import { DECK_SIZE, type MainDeckType } from "@poniglif/core";

/** Such as "red and green". */
export const colorsText = (colors: string[]) =>
  colors.map((color) => color.toLowerCase()).join(" and ");

export const cardsText = (count: number) =>
  count === 1 ? "1 card" : `${count.toLocaleString("en-US")} cards`;

export const countText = (count: number) => `${count} of ${DECK_SIZE}`;

export const TYPE_NAMES: Record<MainDeckType, string> = {
  character: "Characters",
  event: "Events",
  stage: "Stages",
};
