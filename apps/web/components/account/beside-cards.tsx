import type { ReactNode } from "react";
import { CardFan } from "./card-fan";

type BesideCardsProps = {
  children: ReactNode;
};

/** On wide screens, says what the app is for next to the box. */
export const BesideCards = ({ children }: BesideCardsProps) => (
  <div className="mx-auto grid w-full max-w-294 items-center gap-16 min-[1101px]:grid-cols-[minmax(0,1fr)_480px]">
    <div className="max-[1100px]:hidden">
      <h2 className="display text-[clamp(38px,4.4vw,58px)]">
        Know what your cards are worth
      </h2>
      <p className="mt-4 mb-5.5 max-w-[36ch] text-[19px] font-semibold">
        Add the One Piece cards you own and what you paid. See their value from
        real eBay sales.
      </p>
      <CardFan />
    </div>
    {children}
  </div>
);
