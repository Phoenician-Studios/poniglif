"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

const SHUFFLE_MS = 620;
const NEXT_CARD_MS = 22;
const LAST_DELAY_MS = 500; // Or the end of a long page would still be moving.

type Place = { left: number; top: number };

const move = (card: HTMLElement, from: Place, to: Place, index: number) => {
  const x = from.left - to.left;
  const y = from.top - to.top;
  card.animate(
    [
      { transform: `translate(${x}px, ${y}px)` },
      {
        transform: `translate(${x * 0.3}px, ${y * 0.3 - 24}px) rotate(${index % 2 ? 7 : -7}deg)`,
        offset: 0.45,
      },
      { transform: "none" },
    ],
    {
      duration: SHUFFLE_MS,
      delay: Math.min(index * NEXT_CARD_MS, LAST_DELAY_MS),
      fill: "backwards",
      easing: "cubic-bezier(.3, .8, .3, 1)",
    },
  );
};

type ShuffleGridProps = {
  tiles: { id: string; tile: ReactNode }[];
};

/** The cards in rows. When their order changes, each moves to its new place. */
export const ShuffleGrid = ({ tiles }: ShuffleGridProps) => {
  const list = useRef<HTMLUListElement>(null);
  const places = useRef(new Map<Element, Place>());
  const order = tiles.map(({ id }) => id).join(" ");

  useLayoutEffect(() => {
    const cards = [...(list.current?.children ?? [])].filter(
      (card) => card instanceof HTMLElement,
    );
    const before = places.current;
    // Read every place first, so the browser lays the page out only once.
    places.current = new Map(
      cards.map((card) => [
        card,
        { left: card.offsetLeft, top: card.offsetTop },
      ]),
    );
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    cards.forEach((card, index) => {
      const from = before.get(card);
      const to = places.current.get(card);
      if (!from || !to) return;
      card.style.animation = "none"; // Or it would be dealt again.
      if (from.left !== to.left || from.top !== to.top) {
        move(card, from, to, index);
      }
    });
  }, [order]);

  return (
    <ul ref={list} className="card-grid">
      {tiles.map(({ id, tile }) => (
        <li key={id}>{tile}</li>
      ))}
    </ul>
  );
};
