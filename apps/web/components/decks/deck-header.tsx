import type { ReactNode } from "react";
import { Foil } from "../foil";

type DeckHeaderProps = {
  title: string;
  /** A small button right after the title. */
  beside?: ReactNode;
  /** Buttons at the end of the line, or below the title on phones. */
  actions: ReactNode;
};

/** The top of the deck pages. */
export const DeckHeader = ({ title, beside, actions }: DeckHeaderProps) => (
  <header className="relative pt-22 pb-17.5 [clip-path:polygon(0_0,100%_0,100%_calc(100%-58px),0_100%)] md:pt-30.5 md:pb-23">
    <Foil />
    <div className="page-width relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-7">
      <div className="flex min-w-0 items-center gap-3.5 max-md:justify-between">
        <h1 className="display min-w-0 text-[clamp(34px,4.7vw,58px)] wrap-anywhere">
          {title}
        </h1>
        {beside}
      </div>
      <div className="md:flex-none">{actions}</div>
    </div>
  </header>
);
