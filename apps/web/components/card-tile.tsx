import type { CatalogPrinting } from "@poniglif/db";
import type { ReactNode } from "react";
import { AppLink } from "./app-link";
import { cardHref } from "./card-href";
import { CardPicture } from "./card-picture";

const LONG_NAME = 28; // Longer names get smaller letters, so they fit the card.
const PLAIN_VARIANTS = ["Regular", "Reprint"];

export const isFoil = ({ variant }: Pick<CatalogPrinting, "variant">) =>
  !PLAIN_VARIANTS.includes(variant);

type CardCaptionProps = {
  printing: Pick<CatalogPrinting, "name" | "cardNumber" | "rarity">;
  isHeading?: boolean;
};

/** The words on the dark band of a card's picture. */
export const CardCaption = ({
  printing: { name, cardNumber, rarity },
  isHeading = false,
}: CardCaptionProps) => {
  const Name = isHeading ? "h3" : "p";
  return (
    <>
      <Name
        className={`card-name display ${name.length > LONG_NAME ? "card-name-long" : ""}`}
      >
        {name}
      </Name>
      <p className="card-details">
        <span>{cardNumber}</span> <span>{rarity}</span>
      </p>
    </>
  );
};

const copiesOf = (quantity: number) =>
  quantity === 1 ? "1 copy" : `${quantity} copies`;

type QuantityBadgeProps = { quantity: number };

/** How many copies there are, on the corner of a card's picture. */
export const QuantityBadge = ({ quantity }: QuantityBadgeProps) => (
  <p className="display absolute -top-2.75 -right-1.5 z-2 grid h-10 min-w-10 rotate-9 place-items-center rounded-full bg-primary px-2 text-[17px] text-white transition-transform duration-400 ease-spring group-hover/tile:scale-120 group-hover/tile:-rotate-8 md:-right-2.25 md:h-11.5 md:min-w-11.5">
    <span aria-hidden="true">x{quantity}</span>
    <span className="sr-only">{copiesOf(quantity)}</span>
  </p>
);

type CardTileProps = {
  printing: CatalogPrinting;
  /** Copies owned. Hidden when there are none. */
  quantity?: number;
  /** Ready to show, such as "$52.32". */
  price?: string;
  /** Where the tile leads, if not simply to the card's own page. */
  href?: string;
  /** More about the card, below its name. Screen readers hear `moreLabel`. */
  more?: ReactNode;
  moreLabel?: string;
};

/** One printing of a card, as search and My collection show it. */
export const CardTile = ({
  printing,
  quantity = 0,
  price,
  href = cardHref(printing.id),
  more,
  moreLabel,
}: CardTileProps) => {
  const { cardNumber, name, variant, setName, imageUrl } = printing;
  const label = [
    `${name}, ${cardNumber}, ${variant}`,
    quantity > 0 && copiesOf(quantity),
    price,
    moreLabel,
  ].filter(Boolean);

  return (
    <article>
      <AppLink
        href={href}
        aria-label={label.join(", ")}
        className="group/tile relative block rounded-xl"
      >
        <CardPicture
          imageUrl={imageUrl}
          description={`${name}, ${cardNumber}, ${variant}`}
          cardNumber={cardNumber}
          isFoil={isFoil(printing)}
        >
          <CardCaption printing={printing} isHeading />
        </CardPicture>
        {quantity > 0 && <QuantityBadge quantity={quantity} />}
        {price && (
          <p className="display mt-3 text-[19px] tabular-nums md:mt-4 md:text-[23px]">
            {price}
          </p>
        )}
        <p
          className={`text-sm text-ink-muted md:text-[15px] ${price ? "mt-1" : "mt-3 md:mt-4"}`}
        >
          <span className={price ? "" : "font-extrabold text-ink"}>
            {variant}
          </span>
          <br />
          {setName}
        </p>
        {more}
      </AppLink>
    </article>
  );
};
