import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeckBuilder } from "../../../../components/decks/deck-builder";
import { deckHref } from "../../../../components/decks/hrefs";
import { requireCollector } from "../../../../server/app-auth";
import { cardNumbersIn, getCardStock } from "../../../../server/card-stock";
import { getDb } from "../../../../server/db";
import { saveDeck } from "../../../../server/deck-actions";
import { loadDeckRules } from "../../../../server/deck-check";

export const metadata: Metadata = { title: "Build a deck" };

const DeckPage = async ({ params }: PageProps<"/decks/[deckId]">) => {
  const { deckId } = await params;
  const { collection } = await requireCollector(deckHref(deckId));
  const [deck, { rules, today }] = await Promise.all([
    collection.decks.find(deckId),
    loadDeckRules(),
  ]);
  if (!deck) notFound();
  const stock = await getCardStock(getDb(), collection, cardNumbersIn(deck));

  return (
    <DeckBuilder
      key={deck.id}
      deck={deck}
      stock={stock}
      rules={rules}
      today={today}
      save={saveDeck.bind(null, deck.id)}
    />
  );
};

export default DeckPage;
