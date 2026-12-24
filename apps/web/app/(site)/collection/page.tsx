import { type CollectionSort, sortHoldings } from "@poniglif/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Announcement } from "../../../components/announcement";
import { ButtonLink, ButtonRow } from "../../../components/button";
import { collectionHref, parseSort } from "../../../components/collection-href";
import { HoldingTile } from "../../../components/collection/holding-tile";
import { ProfitTotals } from "../../../components/collection/profit-totals";
import { ShuffleGrid } from "../../../components/collection/shuffle-grid";
import { SortLinks, sortName } from "../../../components/collection/sort-links";
import { TopCards } from "../../../components/collection/top-cards";
import { TotalValue } from "../../../components/collection/total-value";
import { Foil } from "../../../components/foil";
import { importHref } from "../../../components/import/hrefs";
import { EmptyMessage } from "../../../components/messages";
import { Pager } from "../../../components/pager";
import { NO_PRICE } from "../../../components/purchases/holding-summary";
import { copiesText } from "../../../components/purchases/wording";
import { leftOutTexts, soldOutText } from "../../../components/sales/wording";
import { requireCollector } from "../../../server/app-auth";
import {
  type CollectionDetails,
  HOLDINGS_PER_PAGE,
  getCollectionDetails,
} from "../../../server/collection-details";
import { firstOf, parsePage } from "../../../server/page-number";

export const metadata: Metadata = { title: "My collection" };

const StartButtons = () => (
  <>
    <ButtonLink href="/search">Add a card</ButtonLink>
    <ButtonLink variant="secondary" href={importHref}>
      Import a CSV
    </ButtonLink>
  </>
);

type CollectionTopProps = CollectionDetails & {
  from: { sort: CollectionSort; page: number };
};

const CollectionTop = ({
  holdings,
  valueCents,
  unrealized,
  realized,
  from,
}: CollectionTopProps) => {
  const best = sortHoldings(
    holdings.map((holding) => ({ ...holding, valueCents: holding.priceCents })),
    "value",
  );

  return (
    <header className="relative pt-19.5 pb-16.5 [clip-path:polygon(0_0,100%_0,100%_calc(100%-58px),0_100%)] md:pt-29.5 md:pb-23">
      <Foil />
      <div className="page-width relative grid items-center gap-1.5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:gap-8">
        <div className="min-w-0">
          <h1 className="display text-[22px] md:text-[30px]">
            Your cards are worth
          </h1>
          <div className="mt-1.5 mb-4 md:mb-5">
            {valueCents === null ? (
              <p className="display text-[clamp(34px,10.6vw,40px)] md:text-[clamp(40px,5.7vw,72px)]">
                {NO_PRICE}
              </p>
            ) : (
              <TotalValue cents={valueCents} />
            )}
          </div>
          <div className="mb-5 md:mb-7">
            <ProfitTotals unrealized={unrealized} realized={realized} />
          </div>
          <ButtonRow>
            <StartButtons />
          </ButtonRow>
        </div>
        <TopCards
          printings={best.slice(0, 3).map(({ printing }) => printing)}
          from={from}
        />
      </div>
    </header>
  );
};

const CollectionPage = async ({ searchParams }: PageProps<"/collection">) => {
  const params = await searchParams;
  const sort = parseSort(firstOf(params.sort));
  const page = parsePage(firstOf(params.page) ?? "1");
  const { collection } = await requireCollector(collectionHref(sort, page));
  if (!page) notFound();

  const details = await getCollectionDetails(collection, sort);
  const { holdings, copies, unrealized, realized, hasSales } = details;
  if (holdings.length === 0 && hasSales) {
    return (
      <EmptyMessage
        title="You sold every card"
        text={soldOutText(realized)}
        actions={<StartButtons />}
      />
    );
  }
  if (holdings.length === 0) {
    return (
      <EmptyMessage
        title="Your first pull goes here"
        text="Find a card you own and add what you paid, or import a list you already keep. We’ll track what it’s worth."
        actions={<StartButtons />}
      />
    );
  }

  const lastPage = Math.ceil(holdings.length / HOLDINGS_PER_PAGE);
  if (page > lastPage) notFound();

  const cards =
    holdings.length === 1
      ? "1 card"
      : `${holdings.length.toLocaleString("en-US")} cards`;
  const count = `${cards}, ${copiesText(copies)}`;
  const start = (page - 1) * HOLDINGS_PER_PAGE;

  return (
    <>
      <CollectionTop {...details} from={{ sort, page }} />
      <section aria-labelledby="cards" className="page-width">
        <Announcement text={`${count}. Sorted by: ${sortName(sort)}`} />
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3.5 pt-5.5 pb-6 md:pt-8.5">
          <div>
            <h2 id="cards" className="display text-[26px] md:text-[32px]">
              {count}
            </h2>
            {lastPage > 1 && (
              <p className="mt-1 font-semibold text-ink-muted">
                Page {page} of {lastPage}
              </p>
            )}
          </div>
          <SortLinks sort={sort} />
        </div>
        <ShuffleGrid
          tiles={holdings
            .slice(start, start + HOLDINGS_PER_PAGE)
            .map((holding) => ({
              id: holding.printing.id,
              tile: <HoldingTile holding={holding} from={{ sort, page }} />,
            }))}
        />
        <Pager
          page={page}
          lastPage={lastPage}
          hrefOf={(number) => collectionHref(sort, number)}
        />
        <div className="mt-8 grid gap-1.5 font-semibold text-ink-muted">
          {leftOutTexts(unrealized, realized).map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
      </section>
    </>
  );
};

export default CollectionPage;
