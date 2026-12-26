import type { Metadata } from "next";
import { CreateDeck } from "../../../components/decks/create-deck";
import { DeckHeader } from "../../../components/decks/deck-header";
import { DeckShelf } from "../../../components/decks/deck-shelf";
import { decksHref } from "../../../components/decks/hrefs";
import { EmptyMessage } from "../../../components/messages";
import { requireCollector } from "../../../server/app-auth";
import {
  copyDeck,
  createDeck,
  deleteDeck,
  renameDeck,
} from "../../../server/deck-actions";

export const metadata: Metadata = { title: "My decks" };

const DecksPage = async () => {
  const { collection } = await requireCollector(decksHref);
  const decks = await collection.decks.list();

  if (decks.length === 0) {
    return (
      <EmptyMessage
        title="No decks yet"
        text="Pick a Leader and add 50 cards that fit. You can stop halfway and finish later."
        actions={<CreateDeck create={createDeck} />}
      />
    );
  }

  return (
    <>
      <DeckHeader
        title="My decks"
        actions={<CreateDeck create={createDeck} />}
      />
      <div className="page-width pt-1.5 md:pt-7.5">
        <DeckShelf
          decks={decks}
          rename={renameDeck}
          copy={copyDeck}
          remove={deleteDeck}
        />
      </div>
    </>
  );
};

export default DecksPage;
