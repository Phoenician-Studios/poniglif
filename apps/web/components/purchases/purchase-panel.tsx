import type { CatalogPrinting } from "@poniglif/db";
import type { ReactNode } from "react";
import { cardHref } from "../card-href";
import { CardFrame } from "../card-frame";

type PurchasePanelProps = {
  title: string;
  printing: CatalogPrinting;
  children: ReactNode;
};

/** The page for adding or changing a purchase, beside the card's picture. */
export const PurchasePanel = ({
  title,
  printing,
  children,
}: PurchasePanelProps) => (
  <CardFrame
    printing={printing}
    back={{ href: cardHref(printing.id), label: "Back to the card" }}
    panel={
      <>
        <h1 className="display text-[clamp(24px,8vw,32px)] md:text-[34px] lg:text-[44px]">
          {title}
        </h1>
        <p className="mt-2 mb-5 text-ink-muted">
          {printing.name}, {printing.cardNumber}, {printing.variant}
        </p>
        {children}
      </>
    }
  />
);
