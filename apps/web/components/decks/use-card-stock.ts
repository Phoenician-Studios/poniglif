"use client";

import type { CardStock } from "@poniglif/core";
import { useCallback, useEffect, useRef, useState } from "react";
import type { NumberedStock } from "../../server/card-stock";

const MOST_PER_REQUEST = 100; // What the API takes at once.

const load = async (numbers: string[]): Promise<NumberedStock[]> => {
  const parts = Array.from(
    { length: Math.ceil(numbers.length / MOST_PER_REQUEST) },
    (_, index) =>
      numbers.slice(index * MOST_PER_REQUEST, (index + 1) * MOST_PER_REQUEST),
  );
  const answers = await Promise.all(
    parts.map(async (part) => {
      const params = new URLSearchParams({ number: part.join(",") });
      const response = await fetch(`/api/v1/collection/cards?${params}`);
      if (!response.ok) {
        throw new Error(`Looking up owned cards gave ${response.status}`);
      }
      return ((await response.json()) as { cards: NumberedStock[] }).cards;
    }),
  );
  return answers.flat();
};

type Known = ReadonlyMap<string, CardStock>;

const withStock = (known: Known, stock: NumberedStock[]): Known =>
  new Map([
    ...known,
    ...stock.map((card): [string, CardStock] => [card.number, card]),
  ]);

/**
 * How many copies the collector has of the cards on the screen, and what
 * another one costs. It starts with what came with the page, and looks up other
 * cards when they're asked for.
 */
export const useCardStock = (fromPage: NumberedStock[]) => {
  const [known, setKnown] = useState<Known>(() =>
    withStock(new Map(), fromPage),
  );
  const [failed, setFailed] = useState<string[]>([]);
  const asked = useRef(new Set(fromPage.map(({ number }) => number)));

  // The page was loaded again, so its numbers are newer.
  const [lastFromPage, setLastFromPage] = useState(fromPage);
  if (fromPage !== lastFromPage) {
    setLastFromPage(fromPage);
    setKnown(withStock(known, fromPage));
  }

  const lookUp = useCallback(async (numbers: string[]) => {
    numbers.forEach((number) => asked.current.add(number));
    try {
      const stock = await load(numbers);
      setKnown((now) => withStock(now, stock));
      setFailed((now) => now.filter((number) => !numbers.includes(number)));
    } catch {
      setFailed((now) => [...new Set([...now, ...numbers])]);
    }
  }, []);

  /** Looks up the cards that weren't asked for before. */
  const ask = useCallback(
    (numbers: string[]) => {
      const unasked = numbers.filter((number) => !asked.current.has(number));
      if (unasked.length > 0) void lookUp(unasked);
    },
    [lookUp],
  );

  // Someone may have added or sold a copy in another tab, or gone back to a
  // page that the browser kept.
  useEffect(() => {
    const lookAgain = () => {
      if (document.visibilityState === "visible" && asked.current.size > 0) {
        void lookUp([...asked.current]);
      }
    };
    const afterReturn = ({ persisted }: PageTransitionEvent) => {
      if (persisted) lookAgain();
    };
    document.addEventListener("visibilitychange", lookAgain);
    window.addEventListener("pageshow", afterReturn);
    return () => {
      document.removeEventListener("visibilitychange", lookAgain);
      window.removeEventListener("pageshow", afterReturn);
    };
  }, [lookUp]);

  return {
    stockOf: (number: string) => known.get(number),
    ask,
    hasFailed: (number: string) => failed.includes(number),
    tryAgain: () => void lookUp(failed),
  };
};
