"use client";

import { useFormStatus } from "react-dom";
import { Button } from "../button";

type CreateDeckProps = { create: () => Promise<void> };

/** Makes an empty deck and opens it. Works without JavaScript too. */
export const CreateDeck = ({ create }: CreateDeckProps) => (
  <form action={create} className="grid">
    <CreateButton />
  </form>
);

const CreateButton = () => {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      Build a deck
    </Button>
  );
};
