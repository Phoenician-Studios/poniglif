import { COLLECTION_SORTS, type CollectionSort } from "@poniglif/core";
import { AppLink } from "../app-link";
import { collectionHref } from "../collection-href";

const NAMES: Record<CollectionSort, { long: string; short: string }> = {
  value: { long: "Most valuable", short: "Value" },
  gain: { long: "Biggest gain", short: "Gain" },
  newest: { long: "Newest", short: "Newest" },
  name: { long: "Name", short: "Name" },
};

export const sortName = (sort: CollectionSort) => NAMES[sort].long;

type SortLinksProps = {
  sort: CollectionSort;
};

/** Links, so an order has its own address and works without JavaScript. */
export const SortLinks = ({ sort }: SortLinksProps) => (
  <div
    role="group"
    aria-label="Sort by"
    className="flex gap-1.25 max-md:w-full min-[346px]:gap-2"
  >
    {COLLECTION_SORTS.map((name) => (
      <AppLink
        key={name}
        href={collectionHref(name)}
        scroll={false}
        aria-current={name === sort ? "true" : undefined}
        className={`inline-flex min-h-11.5 items-center justify-center rounded-full border-2 border-ink px-1 text-[12.5px] font-bold whitespace-nowrap transition duration-200 hover:-translate-y-0.75 max-md:flex-auto min-[346px]:px-2 min-[346px]:text-[14.5px] md:px-4.5 md:text-base ${name === sort ? "bg-ink text-white" : ""}`}
      >
        <span className="md:hidden">{NAMES[name].short}</span>
        <span className="max-md:hidden">{NAMES[name].long}</span>
      </AppLink>
    ))}
  </div>
);
