"use client";

import { LONGEST_DECK_NAME } from "@poniglif/core";
import { unstable_rethrow } from "next/navigation";
import { type SubmitEvent, useState, useTransition } from "react";
import { Field } from "../account/fields";
import { Button, ButtonRow } from "../button";
import { FormProblem } from "../purchases/form-problem";
import { textIn } from "./text-in";
import { Sheet } from "../sheet";

/** What went wrong, or nothing. */
type RenameProblem = { error?: string; outcome?: "missing" | "failed" };

type RenameDeckProps = {
  name: string;
  /** Gives nothing back when it worked. */
  rename: (name: string) => Promise<RenameProblem | undefined>;
  onClose: () => void;
};

export const RenameDeck = ({ name, rename, onClose }: RenameDeckProps) => {
  const [problem, setProblem] = useState<RenameProblem>();
  const [isSaving, startSaving] = useTransition();

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const newName = textIn(form, "name");
    const show = (found: RenameProblem) => {
      setProblem(found);
      if (found.error) form.querySelector("input")?.focus();
    };
    if (!newName) return show({ error: "Give your deck a name." });

    startSaving(async () => {
      try {
        const found = await rename(newName);
        if (found) show(found);
        else onClose();
      } catch (error) {
        unstable_rethrow(error); // Going to another page, such as sign in.
        show({ outcome: "failed" });
      }
    });
  };

  return (
    <Sheet title="Rename this deck" onClose={onClose}>
      <form noValidate method="post" onSubmit={submit} className="grid gap-5">
        <FormProblem outcome={problem?.outcome} subject="deck" />
        <Field
          label="Deck name"
          name="name"
          defaultValue={name}
          maxLength={LONGEST_DECK_NAME}
          autoComplete="off"
          error={problem?.error}
        />
        <ButtonRow>
          <Button type="submit" disabled={isSaving}>
            {isSaving ? "Saving…" : "Save name"}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
        </ButtonRow>
      </form>
    </Sheet>
  );
};
