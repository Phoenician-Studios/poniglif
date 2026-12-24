import type { CollectionSort } from "@poniglif/core";
import type { CatalogPrinting } from "@poniglif/db";
import { AppLink } from "../app-link";
import { cardHref } from "../card-href";
import { CardFace } from "../card-frame";

/** For the first, second and third card. The first is in the middle. */
const PLACES = [
  "z-3 hover:-translate-y-5.5 hover:scale-104",
  "z-1 -translate-x-7.5 rotate-[-17deg] hover:-translate-x-16 hover:-translate-y-4 hover:rotate-[-19deg]",
  "z-2 translate-x-7.5 rotate-[17deg] hover:translate-x-16 hover:-translate-y-4 hover:rotate-[19deg]",
];

type TopCardsProps = {
  /** At most three, the best first. */
  printings: CatalogPrinting[];
  from: { sort: CollectionSort; page: number };
};

/** Someone's best cards, held like a hand. */
export const TopCards = ({ printings, from }: TopCardsProps) => (
  <ul
    aria-label="Your best cards"
    className="relative h-65.5 animate-rise max-md:order-first lg:h-80 xl:h-100"
  >
    {printings.slice(0, PLACES.length).map((printing, index) => (
      <li
        key={printing.id}
        className={`absolute top-3 left-1/2 -ml-19.75 w-39.5 origin-[50%_130%] transition duration-550 ease-spring focus-within:z-4 md:-ml-17 md:w-34 lg:-ml-22.5 lg:w-45 xl:top-5.5 xl:-ml-29.75 xl:w-59.5 ${PLACES[index]}`}
      >
        <AppLink
          href={cardHref(printing.id, from)}
          aria-label={`${printing.name}, ${printing.cardNumber}, ${printing.variant}`}
          className="block rounded-xl"
        >
          <CardFace printing={printing} />
        </AppLink>
      </li>
    ))}
  </ul>
);
