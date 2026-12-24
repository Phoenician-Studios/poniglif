import { PRINTINGS_PER_PAGE, searchPrintings } from "@poniglif/db";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Invite } from "../../../components/account/invite";
import { Announcement } from "../../../components/announcement";
import { ButtonLink, ButtonRow } from "../../../components/button";
import { cardHref } from "../../../components/card-href";
import { CardTile } from "../../../components/card-tile";
import { PageHeader } from "../../../components/page-header";
import { SearchBox } from "../../../components/search-box";
import { searchHref } from "../../../components/search-href";
import { getDb } from "../../../server/db";
import { looksSignedIn } from "../../../server/looks-signed-in";
import { firstOf, parsePage } from "../../../server/page-number";

export const metadata: Metadata = { title: "Search" };

const describeCount = (total: number) => {
  if (total === 0) return "No cards found";
  return total === 1 ? "1 card" : `${total.toLocaleString("en-US")} cards`;
};

const SearchPage = async ({ searchParams }: PageProps<"/search">) => {
  const params = await searchParams;
  const query = (firstOf(params.q) ?? "").trim();
  const page = parsePage(firstOf(params.page) ?? "1");
  if (!page) notFound();

  const [{ printings, total }, isSignedIn] = await Promise.all([
    searchPrintings(getDb(), { query, page }),
    looksSignedIn(),
  ]);
  if (printings.length === 0 && page > 1) notFound();

  const found = describeCount(total);
  const lastPage = Math.ceil(total / PRINTINGS_PER_PAGE);

  return (
    <>
      <PageHeader title="Find any card">
        <SearchBox query={query} />
      </PageHeader>
      {!isSignedIn && (
        <div className="page-width pt-5 md:pt-7.5">
          <Invite />
        </div>
      )}
      <section aria-labelledby="results" className="page-width">
        <Announcement text={query ? `${found} for ${query}` : found} />
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 pt-5.5 pb-6 md:pt-8.5">
          <h2 id="results" className="display text-[26px] md:text-[32px]">
            {found}
          </h2>
          {lastPage > 1 && (
            <p className="font-semibold text-ink-muted">
              Page {page} of {lastPage}
            </p>
          )}
        </div>
        {total === 0 && (
          <p className="text-[18px]">
            Check the spelling, or try the number printed on the card.
          </p>
        )}
        <ul className="card-grid">
          {printings.map((printing) => (
            <li key={printing.id}>
              <CardTile
                printing={printing}
                href={cardHref(printing.id, { query, page })}
              />
            </li>
          ))}
        </ul>
        {lastPage > 1 && (
          <nav aria-label="Pages" className="mt-12 grid justify-items-center">
            <ButtonRow>
              {page > 1 && (
                <ButtonLink
                  variant="secondary"
                  href={searchHref(query, page - 1)}
                >
                  Previous
                </ButtonLink>
              )}
              {page < lastPage && (
                <ButtonLink
                  variant="secondary"
                  href={searchHref(query, page + 1)}
                >
                  Next
                </ButtonLink>
              )}
            </ButtonRow>
          </nav>
        )}
      </section>
    </>
  );
};

export default SearchPage;
