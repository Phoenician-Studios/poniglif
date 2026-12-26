"use client";

import type { CatalogCard } from "@poniglif/db";
import { type ReactNode, useState } from "react";

type MiniPictureProps = { imageUrl: string | null };

/** The card's name is always beside it, so it has no words of its own. */
export const MiniPicture = ({ imageUrl }: MiniPictureProps) => {
  const [failedUrl, setFailedUrl] = useState<string>();

  return (
    <span className="block aspect-63/88 w-10.5 flex-none overflow-hidden rounded-md border-2 border-ink bg-neutral min-[69rem]:w-13">
      {imageUrl && imageUrl !== failedUrl && (
        // next/image adds inline styles, and Cloudflare would charge to resize.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          loading="lazy"
          onError={() => setFailedUrl(imageUrl)}
          className="size-full object-cover"
        />
      )}
    </span>
  );
};

type FlagProps = { children: string };

/** Marks a card that needs fixing. */
export const Flag = ({ children }: FlagProps) => (
  <p className="mt-1.25 inline-flex min-h-6.5 items-center rounded-full bg-problem px-2.5 text-sm font-extrabold whitespace-nowrap">
    {children}
  </p>
);

type CardLineProps = {
  card: CatalogCard;
  /** Such as why it doesn't fit. */
  flag?: string;
  /** Such as how many copies are owned. */
  about?: string;
  /** Buttons at the end of the line. */
  children: ReactNode;
};

/** One card in a list, with its picture and what it costs to play. */
export const CardLine = ({ card, flag, about, children }: CardLineProps) => (
  <div className="flex items-center gap-2.5 max-[345px]:flex-wrap min-[69rem]:gap-3.5">
    <MiniPicture imageUrl={card.imageUrl} />
    <div className="min-w-0 flex-1 max-[345px]:basis-3/5">
      <p className="leading-tight font-bold wrap-anywhere">{card.name}</p>
      <p className="text-[15px] text-ink-muted">
        <span className="whitespace-nowrap">
          {card.number}
          {card.cost !== null && ","}
        </span>{" "}
        {card.cost !== null && (
          <span className="whitespace-nowrap">play cost {card.cost}</span>
        )}
      </p>
      {about && <p className="text-[15px] text-ink-muted">{about}</p>}
      {flag && <Flag>{flag}</Flag>}
    </div>
    {children}
  </div>
);

const STEP =
  "size-11 flex-none rounded-[14px] bg-panel text-2xl font-extrabold transition-transform duration-200 active:scale-86 aria-disabled:opacity-50";

type QuantityStepperProps = {
  card: CatalogCard;
  quantity: number;
  onLess: () => void;
  onMore: () => void;
};

export const QuantityStepper = ({
  card: { name, number },
  quantity,
  onLess,
  onMore,
}: QuantityStepperProps) => (
  <div className="flex flex-none items-center max-[345px]:ml-13">
    <button
      type="button"
      aria-label={`Take out one ${name}, ${number}`}
      aria-disabled={quantity === 0}
      onClick={onLess}
      className={STEP}
    >
      −
    </button>
    <span className="display min-w-6.5 text-center text-xl tabular-nums min-[69rem]:min-w-9">
      {quantity}
      <span className="sr-only"> in your deck</span>
    </span>
    <button
      type="button"
      aria-label={`Add one ${name}, ${number}`}
      onClick={onMore}
      className={STEP}
    >
      +
    </button>
  </div>
);
