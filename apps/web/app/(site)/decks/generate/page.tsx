import { findLeader } from "@poniglif/db";
import type { Metadata } from "next";
import { DeckGenerator } from "../../../../components/decks/deck-generator";
import {
  parseChoices,
  suggestionHref,
  wishesOf,
} from "../../../../components/decks/suggestion-choices";
import { PageHeader } from "../../../../components/page-header";
import { requireCollector } from "../../../../server/app-auth";
import { getDb } from "../../../../server/db";
import { acceptDeck } from "../../../../server/deck-actions";
import { loadDeckRules } from "../../../../server/deck-check";
import {
  getFirstLeaders,
  getSuggestion,
} from "../../../../server/deck-suggestion";
import { firstOf } from "../../../../server/page-number";

export const metadata: Metadata = { title: "Generate a deck" };

/** The choices are in the address. Without a Leader, there's only the form. */
const GeneratePage = async ({ searchParams }: PageProps<"/decks/generate">) => {
  const params = await searchParams;
  const choices = parseChoices((name) => firstOf(params[name]));
  const { collection } = await requireCollector(suggestionHref(choices));
  const db = getDb();
  const [leader, official] = await Promise.all([
    choices.leaderNumber ? findLeader(db, choices.leaderNumber) : undefined,
    loadDeckRules(),
  ]);
  const wishes = wishesOf(choices);
  const [leaders, suggestion] = await Promise.all([
    getFirstLeaders(db, collection, leader),
    leader && wishes
      ? getSuggestion(
          db,
          collection,
          { leader, format: choices.format, wishes },
          official,
        )
      : undefined,
  ]);

  return (
    <>
      <PageHeader
        title="Generate a deck"
        text="Pick a Leader and a play style. You can change any card afterwards."
      />
      <DeckGenerator
        choices={{ ...choices, leaderNumber: leader?.number }}
        leader={leader}
        leaders={leaders}
        suggestion={suggestion}
        rules={official.rules}
        today={official.today}
        accept={acceptDeck}
      />
    </>
  );
};

export default GeneratePage;
