"use client";

import { useFormStatus } from "react-dom";
import { Button, ButtonLink, ButtonRow } from "../button";
import { generateHref } from "./hrefs";

type CreateDeckProps = { create: () => Promise<void> };

/**
 * The two ways to a new deck. Building by hand makes an empty one and opens
 * it, without JavaScript too.
 */
export const CreateDeck = ({ create }: CreateDeckProps) => (
  <form
    action={create}
    className="max-md:w-[min(22rem,calc(100vw-3rem))] max-[345px]:*:grid-flow-row!"
  >
    <ButtonRow>
      <ButtonLink href={generateHref}>Generate a deck</ButtonLink>
      <CreateButton />
    </ButtonRow>
  </form>
);

const CreateButton = () => {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="secondary" disabled={pending}>
      Build by hand
    </Button>
  );
};
