"use client";

import type { CatalogPrinting } from "@poniglif/db";
import { useId } from "react";
import { ButtonLink, ButtonRow } from "../button";
import { CardFace } from "../card-frame";
import { Foil } from "../foil";
import { Modal } from "../modal";
import { copiesText } from "./wording";

const CONFETTI = 46;
const CONFETTI_COLORS = [
  "bg-primary",
  "bg-ink",
  "bg-surface",
  "bg-stripe-gold",
  "bg-stripe-sky",
  "bg-gain",
];

/** Sends each piece its own way. Inline styles in the page aren't allowed. */
const throwPiece = (index: number) => (piece: HTMLElement | null) => {
  const angle = index * 2.4;
  const distance = 260 + ((index * 97) % 420);
  piece?.style.setProperty("--fly-x", `${Math.cos(angle) * distance}px`);
  piece?.style.setProperty(
    "--fly-y",
    `${Math.sin(angle) * distance * 0.75 + 120}px`,
  );
  piece?.style.setProperty("--spin", `${(index * 83) % 720}deg`);
};

type CardAddedProps = {
  printing: CatalogPrinting;
  copies: number;
  onClose: () => void;
};

/** Fills the screen to celebrate a card that was just added. */
export const CardAdded = ({ printing, copies, onClose }: CardAddedProps) => {
  const titleId = useId();

  return (
    <Modal
      labelledBy={titleId}
      onClose={onClose}
      className="size-full max-h-none max-w-none overflow-hidden"
    >
      <Foil />
      <div aria-hidden="true" className="added-rays" />
      <div aria-hidden="true">
        {Array.from({ length: CONFETTI }, (_, index) => (
          <span
            key={index}
            ref={throwPiece(index)}
            className={`added-confetti ${CONFETTI_COLORS[index % CONFETTI_COLORS.length]}`}
          />
        ))}
      </div>
      <div className="relative grid min-h-full grid-cols-1 content-center justify-items-center gap-5 p-5 text-center">
        <div className="w-[min(290px,58vw,34vh)] animate-flip-in">
          <CardFace printing={printing} />
        </div>
        <h2
          id={titleId}
          className="display animate-slam text-[clamp(38px,6vw,72px)]"
        >
          It’s yours!
        </h2>
        <p className="animate-rise text-[19px] font-bold">
          {copiesText(copies)} added to your collection
        </p>
        <ButtonRow>
          <ButtonLink href="/collection">See my collection</ButtonLink>
          <ButtonLink variant="secondary" href="/search">
            Add another
          </ButtonLink>
        </ButtonRow>
      </div>
    </Modal>
  );
};
