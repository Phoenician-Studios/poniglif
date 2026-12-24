import { type ReactNode, useState } from "react";
import { TextButton } from "../account/text-link";
import { CONDITION_NAMES, purchaseTitle } from "../purchases/wording";
import type { RowProblem } from "./read-file";
import type { ReadyRow } from "./use-import";
import { dateText } from "./wording";

const FIRST_ROWS = 50;

type LongListProps<Item> = {
  items: Item[];
  children: (item: Item) => ReactNode;
};

/** Starts with the first rows, because a file can have thousands. */
const LongList = <Item,>({ items, children }: LongListProps<Item>) => {
  const [isWhole, setIsWhole] = useState(false);
  const shown = isWhole ? items : items.slice(0, FIRST_ROWS);

  return (
    <div className="@container">
      <ul className="divide-y-2 divide-panel">{shown.map(children)}</ul>
      {shown.length < items.length && (
        <TextButton onClick={() => setIsWhole(true)}>
          Show all {items.length.toLocaleString("en-US")} rows
        </TextButton>
      )}
    </div>
  );
};

type FileRowProps = {
  row: number;
  picture: ReactNode;
  name: string;
  about: string;
  children: ReactNode;
};

const FileRow = ({ row, picture, name, about, children }: FileRowProps) => (
  <li className="grid grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-x-4.5 gap-y-1 py-3.5 @md:grid-cols-[52px_minmax(0,1.1fr)_minmax(0,1.3fr)_auto]">
    <span
      aria-hidden="true"
      className="row-span-2 grid aspect-[63/88] w-13 place-items-center self-start overflow-hidden rounded-lg border-3 border-ink bg-neutral text-[22px] font-extrabold @md:row-span-1"
    >
      {picture}
    </span>
    <div className="wrap-anywhere">
      <strong className="font-extrabold">{name || about}</strong>
      {name && <p className="text-[15px] text-ink-muted">{about}</p>}
    </div>
    <div className="col-span-2 col-start-2 row-start-2 wrap-anywhere @md:col-span-1 @md:col-start-3 @md:row-start-1">
      {children}
    </div>
    <span className="col-start-3 row-start-1 text-sm text-ink-muted @md:col-start-4">
      Row {row}
    </span>
  </li>
);

type ProblemRowsProps = { problems: RowProblem[] };

/** Rows that can't be imported, each with the reason. */
export const ProblemRows = ({ problems }: ProblemRowsProps) => (
  <LongList items={problems}>
    {({ row, name, cardNumber, reason }) => (
      <FileRow
        key={row}
        row={row}
        picture="?"
        name={name}
        about={cardNumber || "No card number"}
      >
        {reason}
      </FileRow>
    )}
  </LongList>
);

type ReadyRowsProps = { rows: ReadyRow[] };

/** Rows that match one printing, as they'll be saved. */
export const ReadyRows = ({ rows }: ReadyRowsProps) => (
  <LongList items={rows}>
    {({ details, printing }) => (
      <FileRow
        key={details.row}
        row={details.row}
        picture={
          printing.imageUrl && (
            // next/image adds inline styles, and Cloudflare would charge to resize.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={printing.imageUrl}
              alt=""
              loading="lazy"
              className="size-full object-cover"
            />
          )
        }
        name={printing.name}
        about={`${printing.cardNumber}, ${printing.variant}`}
      >
        {purchaseTitle(details)}
        <p className="text-[15px] text-ink-muted">
          {[
            dateText(details.purchasedOn),
            ...(details.condition === "near_mint"
              ? []
              : [CONDITION_NAMES[details.condition]]),
          ].join(". ")}
        </p>
      </FileRow>
    )}
  </LongList>
);
