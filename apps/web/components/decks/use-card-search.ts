"use client";

import type { CatalogCard, DeckCardSearchResult } from "@poniglif/db";
import { useEffect, useRef, useState } from "react";

const TYPING_PAUSE_MS = 250;

type CardSearch = {
  query: string;
  types: readonly string[];
  /** Without it, every color. */
  colors?: string[];
  /** Only the cards that the collector owns. */
  isOwned?: boolean;
};

const addressOf = ({ query, types, colors, isOwned }: CardSearch) => {
  const params = new URLSearchParams({ q: query, type: types.join(",") });
  if (colors) params.set("color", colors.join(","));
  if (isOwned) params.set("owned", "true");
  return `/api/v1/cards?${params}`;
};

const load = async (
  address: string,
  signal?: AbortSignal,
): Promise<DeckCardSearchResult> => {
  const response = await fetch(address, { signal });
  if (!response.ok) throw new Error(`The card search gave ${response.status}`);
  return response.json();
};

type Found = DeckCardSearchResult & { address: string; pages: number };

/** Finds cards while someone types. The last ones stay until new ones come. */
export const useCardSearch = (search: CardSearch) => {
  const address = addressOf(search);
  const [found, setFound] = useState<Found>();
  const [failedAddress, setFailedAddress] = useState<string>();
  const [tries, setTries] = useState(0);
  const lastQuery = useRef(search.query);
  const { query } = search;

  useEffect(() => {
    const request = new AbortController();
    const start = async () => {
      try {
        const result = await load(address, request.signal);
        if (request.signal.aborted) return;
        setFound({ ...result, address, pages: 1 });
        setFailedAddress(undefined);
      } catch {
        if (!request.signal.aborted) setFailedAddress(address);
      }
    };
    // Only typing waits. A button shows its cards right away.
    const isTyping = lastQuery.current !== query;
    lastQuery.current = query;
    const timer = setTimeout(start, isTyping ? TYPING_PAUSE_MS : 0);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [address, query, tries]);

  const hasFailed = failedAddress === address;
  const cards: CatalogCard[] = found?.cards ?? [];

  return {
    cards,
    /** Undefined until the first answer. */
    total: found?.total,
    isLoading: !hasFailed && found?.address !== address,
    hasFailed,
    tryAgain: () => {
      setFailedAddress(undefined);
      setTries(tries + 1);
    },
    showMore: async () => {
      if (!found) return;
      try {
        const page = found.pages + 1;
        const { cards: more } = await load(`${found.address}&page=${page}`);
        setFound((now) =>
          // Someone may have searched for something else, or pressed twice.
          now?.address === found.address && now.pages === found.pages
            ? { ...now, cards: [...now.cards, ...more], pages: page }
            : now,
        );
      } catch {
        setFailedAddress(found.address);
      }
    },
  };
};

export type FoundCards = ReturnType<typeof useCardSearch>;
