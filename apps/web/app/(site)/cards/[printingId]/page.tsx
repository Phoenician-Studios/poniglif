import { holdingOf } from "@poniglif/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { AppLink } from "../../../../components/app-link";
import { ButtonLink, ButtonRow } from "../../../../components/button";
import { Box, BoxHeading } from "../../../../components/box";
import { cardHref } from "../../../../components/card-href";
import { CardFrame } from "../../../../components/card-frame";
import {
  collectionHref,
  parseSort,
} from "../../../../components/collection-href";
import { PriceChart } from "../../../../components/price-chart";
import {
  lowDataLabel,
  priceLabel,
  priceSource,
} from "../../../../components/price-text";
import { OwnThisCard } from "../../../../components/account/invite";
import { HoldingSummary } from "../../../../components/purchases/holding-summary";
import { OwnRecords } from "../../../../components/purchases/own-records";
import { QuickAdd } from "../../../../components/purchases/quick-add";
import { saleHref } from "../../../../components/sales/href";
import { SalesList } from "../../../../components/sales-list";
import { searchHref } from "../../../../components/search-href";
import { getCollector } from "../../../../server/app-auth";
import { getDb } from "../../../../server/db";
import { firstOf, parsePage } from "../../../../server/page-number";
import {
  type PrintingDetails,
  getPrintingDetails,
} from "../../../../server/printing-details";
import {
  addPurchase,
  removePurchase,
} from "../../../../server/purchase-actions";
import { removeSale } from "../../../../server/sale-actions";

type CardPageProps = PageProps<"/cards/[printingId]">;

/** The title and the page both need it, so it's read once for each request. */
const loadDetails = cache((printingId: string) =>
  getPrintingDetails(getDb(), printingId),
);

export const generateMetadata = async ({
  params,
}: CardPageProps): Promise<Metadata> => {
  const details = await loadDetails((await params).printingId);
  if (!details) return {};
  const { name, cardNumber, variant } = details.printing;
  return { title: `${name}, ${cardNumber}, ${variant}` };
};

type CurrentPriceProps = Pick<PrintingDetails, "price" | "updatedOn">;

const CurrentPrice = ({ price, updatedOn }: CurrentPriceProps) => {
  const lowData = lowDataLabel(price);

  return (
    <>
      <h2 className="font-bold">Current Price</h2>
      <p
        className={`display tabular-nums ${price ? "text-[clamp(42px,13.6vw,54px)] lg:text-[clamp(54px,6.6vw,84px)]" : "text-[clamp(34px,10vw,44px)] lg:text-[56px]"}`}
      >
        {priceLabel(price)}
      </p>
      {lowData && (
        <p className="mt-2.5 inline-flex min-h-7.5 items-center rounded-full bg-neutral px-3 text-[15px] font-extrabold">
          {lowData}
        </p>
      )}
      <p className="mt-2.5 font-semibold">{priceSource(price, updatedOn)}</p>
    </>
  );
};

type OtherPrintingsProps = Pick<PrintingDetails, "otherPrintings">;

const OtherPrintings = ({ otherPrintings }: OtherPrintingsProps) => (
  <Box>
    <BoxHeading>Other printings of this card</BoxHeading>
    <ul className="divide-y-2 divide-panel">
      {otherPrintings.map(({ id, variant, setName, imageUrl, price }) => (
        <li key={id}>
          <AppLink
            href={cardHref(id)}
            className="group flex items-center gap-3.5 rounded-lg py-3.5"
          >
            <span className="grid aspect-63/88 w-13 flex-none place-items-center overflow-hidden rounded-lg border-3 border-ink bg-neutral">
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl}
                  alt=""
                  loading="lazy"
                  className="size-full object-cover"
                />
              ) : (
                <span aria-hidden="true" className="display text-xl">
                  ?
                </span>
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-extrabold underline-offset-3 group-hover:underline">
                {variant}
              </span>
              <span className="block text-[15px] text-ink-muted">
                {setName}
              </span>
            </span>
            <span className="display text-right text-xl tabular-nums">
              {priceLabel(price)}
            </span>
          </AppLink>
        </li>
      ))}
    </ul>
  </Box>
);

const CardPage = async ({ params, searchParams }: CardPageProps) => {
  const details = await loadDetails((await params).printingId);
  if (!details) notFound();

  const { printing, price, sales, history, otherPrintings, updatedOn } =
    details;
  const { name, cardNumber, variant, setName, rarity } = printing;
  const from = await searchParams;
  const fromPage = parsePage(firstOf(from.page) ?? "1");
  const back =
    firstOf(from.from) === "collection"
      ? {
          href: collectionHref(parseSort(firstOf(from.sort)), fromPage),
          label: "Back to My collection",
        }
      : {
          href: searchHref(firstOf(from.q) ?? "", fromPage),
          label: "Back to search",
        };
  const collector = await getCollector();
  const [purchases, ownSales] = collector
    ? await Promise.all([
        collector.collection.listPurchasesOf(printing.id),
        collector.collection.listDisposalsOf(printing.id),
      ])
    : [undefined, []];
  const holding = holdingOf(purchases ?? []);
  const hasHistory = history.some(({ priceCents }) => priceCents !== null);

  return (
    <CardFrame
      printing={printing}
      back={back}
      panel={
        <>
          <h1 className="display text-[clamp(24px,8vw,32px)] wrap-anywhere md:text-[34px] lg:text-[44px]">
            {name}
          </h1>
          <p className="mt-2 mb-5 text-ink-muted">
            {cardNumber}, {variant}. {setName}, {rarity}
          </p>
          <CurrentPrice price={price} updatedOn={updatedOn} />
          <div className="mt-6 grid gap-6.5">
            {purchases ? (
              <>
                <HoldingSummary
                  holding={holding}
                  priceCents={price?.isCurrent ? price.priceCents : null}
                />
                <ButtonRow>
                  <QuickAdd
                    printing={printing}
                    send={addPurchase.bind(null, printing.id)}
                  />
                  {holding.copies > 0 && (
                    <ButtonLink
                      variant="secondary"
                      href={saleHref(printing.id)}
                    >
                      Record a sale
                    </ButtonLink>
                  )}
                </ButtonRow>
              </>
            ) : (
              <OwnThisCard returnTo={cardHref(printing.id)} />
            )}
          </div>
        </>
      }
    >
      {purchases && (
        <OwnRecords
          printingId={printing.id}
          purchases={purchases}
          sales={ownSales}
          removePurchase={removePurchase.bind(null, printing.id)}
          removeSale={removeSale.bind(null, printing.id)}
        />
      )}
      {price ? (
        <div
          className={`grid items-start gap-4.5 md:gap-7 ${hasHistory ? "lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]" : ""}`}
        >
          {hasHistory && (
            <Box>
              <BoxHeading>Price history</BoxHeading>
              <PriceChart history={history} sales={sales} />
            </Box>
          )}
          <SalesList sales={sales} today={updatedOn} />
        </div>
      ) : (
        otherPrintings.length > 0 && (
          <OtherPrintings otherPrintings={otherPrintings} />
        )
      )}
    </CardFrame>
  );
};

export default CardPage;
