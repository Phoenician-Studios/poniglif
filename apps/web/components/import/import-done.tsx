import type { CatalogPrinting } from "@poniglif/db";
import { TextLink } from "../account/text-link";
import { Box, BoxHeading } from "../box";
import { ButtonLink, ButtonRow } from "../button";
import { CardFace } from "../card-frame";
import { Foil } from "../foil";
import { purchaseHref } from "../purchases/hrefs";
import { copiesText } from "../purchases/wording";
import { ProblemRows } from "./import-rows";
import type { CheckedFile } from "./use-import";
import { rowsText } from "./wording";

const MOST_WITHOUT_COST = 10;

/** How each card is held, for one, two or three of them. The last is on top. */
const PLACES = [
  [""],
  ["-translate-x-9 rotate-[-9deg]", "translate-x-9 rotate-[9deg]"],
  ["-translate-x-7 rotate-[-15deg]", "translate-x-7 rotate-[15deg]", ""],
];

type AddedCardsProps = { printings: CatalogPrinting[] };

const AddedCards = ({ printings }: AddedCardsProps) => {
  const cards = [...new Map(printings.map((card) => [card.id, card])).values()];
  const shown = cards.slice(0, 3);

  return (
    <div aria-hidden="true" className="relative h-62.5 animate-rise text-left">
      {shown.map((printing, index) => (
        <div
          key={printing.id}
          className={`absolute top-2 left-1/2 -ml-18.75 w-37.5 origin-[50%_130%] ${PLACES[shown.length - 1]![index]}`}
        >
          <CardFace printing={printing} />
        </div>
      ))}
    </div>
  );
};

type WithoutCost = { printing: CatalogPrinting; purchaseId: string };

const NoCost = ({ purchases }: { purchases: WithoutCost[] }) => {
  const [first] = purchases;
  if (purchases.length === 1) {
    const { printing, purchaseId } = first!;
    return (
      <Box>
        <BoxHeading>1 card has no Cost</BoxHeading>
        <p>
          {printing.name}, {printing.cardNumber} {printing.variant}, is left out
          of your profit or loss until you add what you paid.
        </p>
        <ButtonRow>
          <ButtonLink
            variant="secondary"
            href={purchaseHref(printing.id, purchaseId)}
          >
            Add the Cost
          </ButtonLink>
        </ButtonRow>
      </Box>
    );
  }

  const more = purchases.length - MOST_WITHOUT_COST;
  return (
    <Box>
      <BoxHeading>
        {purchases.length.toLocaleString("en-US")} Purchases have no Cost
      </BoxHeading>
      <p>
        They’re left out of your profit or loss until you add what you paid.
      </p>
      <ul>
        {purchases
          .slice(0, MOST_WITHOUT_COST)
          .map(({ printing, purchaseId }) => (
            <li key={purchaseId}>
              <TextLink href={purchaseHref(printing.id, purchaseId)}>
                {printing.name}, {printing.cardNumber} {printing.variant}
              </TextLink>
            </li>
          ))}
      </ul>
      {more > 0 && (
        <p className="text-ink-muted">
          And {more.toLocaleString("en-US")} more, on their cards’ pages.
        </p>
      )}
    </Box>
  );
};

type ImportDoneProps = {
  file: CheckedFile;
  /** In the order of the file's ready rows. */
  purchaseIds: string[];
};

export const ImportDone = ({ file, purchaseIds }: ImportDoneProps) => {
  const { name, ready, problems } = file;
  const copies = ready.reduce((sum, { details }) => sum + details.quantity, 0);
  const withoutCost = ready.flatMap(({ details, printing }, index) =>
    details.costCents === null
      ? [{ printing, purchaseId: purchaseIds[index]! }]
      : [],
  );

  return (
    <>
      <header className="relative pt-22 pb-17.5 text-center [clip-path:polygon(0_0,100%_0,100%_calc(100%-58px),0_100%)] md:pt-30.5 md:pb-23">
        <Foil />
        <div className="page-width relative grid justify-items-center wrap-anywhere">
          <div className="w-full">
            <AddedCards printings={ready.map(({ printing }) => printing)} />
          </div>
          <div role="status">
            <h1 className="display text-[clamp(34px,4.7vw,58px)]">
              {copiesText(copies)} added
            </h1>
            <p className="mt-3 text-[17px] font-semibold md:text-[18px]">
              {rowsText(ready.length)} from {name}{" "}
              {ready.length === 1 ? "is" : "are"} now in your collection.
            </p>
          </div>
          <div className="mt-6">
            <ButtonLink href="/collection">See my collection</ButtonLink>
          </div>
        </div>
      </header>
      <div className="page-width grid items-start gap-4.5 pt-5 has-[>:nth-child(2)]:md:grid-cols-2 md:gap-7 md:pt-7.5">
        {withoutCost.length > 0 && <NoCost purchases={withoutCost} />}
        {problems.length > 0 && (
          <Box>
            <div>
              <BoxHeading>Not imported</BoxHeading>
              <p className="mt-2 text-ink-muted">
                Add these by hand when you’re ready. If you correct them in a
                file instead, import only these rows, so the others aren’t added
                twice.
              </p>
              <ProblemRows problems={problems} />
              <TextLink href="/search">Search for a card to add</TextLink>
            </div>
          </Box>
        )}
      </div>
    </>
  );
};
