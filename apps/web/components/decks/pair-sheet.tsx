"use client";

import type { CatalogCard } from "@poniglif/db";
import { Sheet } from "../sheet";
import { MiniPicture } from "./card-line";

type PairSheetProps = {
  /** Two cards that can't be in the same deck. */
  pair: CatalogCard[];
  onKeep: (card: CatalogCard) => void;
  onClose: () => void;
};

export const PairSheet = ({ pair, onKeep, onClose }: PairSheetProps) => (
  <Sheet
    title="Which one stays?"
    text="These two can’t be in the same deck. Every copy of the other one comes out."
    onClose={onClose}
  >
    <div className="grid gap-2.5">
      {pair.map((card) => (
        <button
          key={card.number}
          type="button"
          onClick={() => onKeep(card)}
          className="flex w-full items-center gap-3 rounded-[22px] border-3 border-outline px-3.5 py-2.25 text-left transition duration-300 ease-spring hover:translate-x-1.25 hover:border-ink"
        >
          <MiniPicture imageUrl={card.imageUrl} />
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold wrap-anywhere">
              Keep {card.name}
            </span>{" "}
            <span className="block text-[15px] text-ink-muted">
              {card.type === "leader" ? `Leader, ${card.number}` : card.number}
            </span>
          </span>
        </button>
      ))}
    </div>
  </Sheet>
);
