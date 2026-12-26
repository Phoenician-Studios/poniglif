"use client";

import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, ButtonRow } from "../button";
import { FormProblem } from "../purchases/form-problem";
import { Sheet } from "../sheet";

type DeleteDeckProps = {
  name: string;
  remove: () => Promise<void>;
  onClose: () => void;
};

export const DeleteDeck = ({ name, remove, onClose }: DeleteDeckProps) => {
  const [hasFailed, setHasFailed] = useState(false);
  const [isDeleting, startDeleting] = useTransition();

  const confirm = () =>
    startDeleting(async () => {
      try {
        await remove();
      } catch (error) {
        unstable_rethrow(error); // Going to another page, such as sign in.
        setHasFailed(true);
      }
    });

  return (
    <Sheet
      title={`Delete ${name}?`}
      text="You can’t get the deck list back. The cards in your collection aren’t touched."
      onClose={onClose}
    >
      {hasFailed && <FormProblem outcome="failed" />}
      <ButtonRow>
        <Button variant="danger" onClick={confirm} disabled={isDeleting}>
          {isDeleting ? "Deleting…" : "Delete deck"}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Keep deck
        </Button>
      </ButtonRow>
    </Sheet>
  );
};
