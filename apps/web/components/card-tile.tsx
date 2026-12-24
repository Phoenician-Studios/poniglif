import type { CatalogPrinting } from "@poniglif/db";
import { CardPicture } from "./card-picture";

const LONG_NAME = 28; // Longer names get smaller letters, so they fit the card.
const PLAIN_VARIANTS = ["Regular", "Reprint"];

type CardTileProps = {
  printing: CatalogPrinting;
  /** Copies owned. Hidden when there are none. */
  quantity?: number;
  /** Ready to show, such as "$52.32". */
  price?: string;
};

/** One printing of a card, as search and My collection show it. */
export const CardTile = ({ printing, quantity = 0, price }: CardTileProps) => {
  const { cardNumber, name, rarity, variant, setName, imageUrl } = printing;

  return (
    <article className="group/tile relative">
      <CardPicture
        imageUrl={imageUrl}
        description={`${name}, ${cardNumber}, ${variant}`}
        cardNumber={cardNumber}
        isFoil={!PLAIN_VARIANTS.includes(variant)}
      >
        <h3
          className={`card-name display ${name.length > LONG_NAME ? "card-name-long" : ""}`}
        >
          {name}
        </h3>
        <p className="card-details">
          <span>{cardNumber}</span> <span>{rarity}</span>
        </p>
      </CardPicture>
      {quantity > 0 && (
        <p className="display absolute -top-2.75 -right-1.5 z-2 grid h-10 min-w-10 rotate-9 place-items-center rounded-full bg-primary px-2 text-[17px] text-white transition-transform duration-400 ease-spring group-hover/tile:scale-120 group-hover/tile:-rotate-8 md:-right-2.25 md:h-11.5 md:min-w-11.5">
          <span aria-hidden="true">x{quantity}</span>
          <span className="sr-only">
            {quantity === 1 ? "1 copy" : `${quantity} copies`}
          </span>
        </p>
      )}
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
    </article>
  );
};
