import type { CatalogPrinting } from "@poniglif/db";
import type { ReactNode } from "react";
import { AppLink } from "./app-link";
import { CardPicture } from "./card-picture";
import { CardCaption, isFoil } from "./card-tile";
import { Foil } from "./foil";

type CardFaceProps = {
  printing: CatalogPrinting;
};

/** A card's picture on its own, beside words that already say its name. */
export const CardFace = ({ printing }: CardFaceProps) => {
  const { name, cardNumber, variant, imageUrl } = printing;

  return (
    <CardPicture
      imageUrl={imageUrl}
      description={`${name}, ${cardNumber}, ${variant}`}
      cardNumber={cardNumber}
      isFoil={isFoil(printing)}
    >
      {/* The same words are in the text beside the picture. */}
      <div aria-hidden="true">
        <CardCaption printing={printing} />
      </div>
    </CardPicture>
  );
};

type CardFrameProps = {
  printing: CatalogPrinting;
  back: { href: string; label: string };
  /** Goes in the white box beside the card. Start it with the page's h1. */
  panel: ReactNode;
  /** Boxes below the card, one under the other. */
  children?: ReactNode;
};

/** The layout of every page about one card: its picture and a white box. */
export const CardFrame = ({
  printing,
  back,
  panel,
  children,
}: CardFrameProps) => (
  <div className="relative pt-18 md:pt-26">
    <div className="card-page-foil">
      <Foil />
    </div>
    <div className="page-width relative">
      <AppLink
        href={back.href}
        className="mb-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-surface pr-4.5 pl-3 font-extrabold transition-transform duration-300 ease-spring hover:-translate-x-1.5"
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M15 5l-7 7 7 7" />
        </svg>
        {back.label}
      </AppLink>
      <div className="grid items-start gap-6.5 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)] md:gap-7 lg:grid-cols-[minmax(0,390px)_minmax(0,1fr)] lg:gap-14">
        <div className="w-59 justify-self-center md:w-full">
          <CardFace printing={printing} />
        </div>
        <div className="min-w-0 animate-rise rounded-box bg-surface px-5 py-6.5 md:p-7 lg:px-9 lg:py-8.5">
          {panel}
        </div>
      </div>
      {children && (
        <div className="mt-4.5 grid gap-4.5 *:min-w-0 md:mt-7 md:gap-7">
          {children}
        </div>
      )}
    </div>
  </div>
);
