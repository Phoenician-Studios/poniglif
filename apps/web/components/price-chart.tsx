"use client";

// A client component so the server sends each chart in one piece. In pieces,
// React hides them with inline styles, which our security policy refuses.

import {
  PRICE_DAYS,
  type PriceSummary,
  daysBetween,
  formatRecentDate,
  formatUsd,
} from "@poniglif/core";

type ChartProps = Pick<PriceSummary, "history" | "sales">;

type Size = { width: number; height: number };

const WIDE: Size = { width: 720, height: 300 };
const NARROW: Size = { width: 358, height: 260 };

const TOP = 26;
const BELOW = 30; // Room for the dates.
const RIGHT = 12;
const LETTER = 7.5; // About as wide as a digit at this size.
const HEADROOM = 1.08; // Keeps the highest mark off the top edge.
const MOST_ABOVE = 3; // Higher sales that don't count stop at the top.

const LINES = 3;

/** The smallest round step that reaches the highest price in three lines. */
const roundStep = (highestCents: number) => {
  let size = 1;
  for (;;) {
    for (const step of [1, 2, 4, 5]) {
      if (step * size * LINES >= highestCents) return step * size;
    }
    size *= 10;
  }
};

const shortUsd = (cents: number) => formatUsd(cents).replace(/\.00$/, "");

const describe = ({ history, sales }: ChartProps) => {
  const known = history.flatMap(({ priceCents }) => priceCents ?? []);
  const [first, last] = [known[0], known.at(-1)];
  if (first === undefined || last === undefined) return "";
  const change =
    first === last
      ? `at ${formatUsd(last)}`
      : `${last > first ? "rising" : "falling"} from ${formatUsd(first)} to ${formatUsd(last)}`;
  const count = sales.length === 1 ? "1 sale" : `${sales.length} sales`;
  return `Current Price over ${history.length - 1} days, ${change}, with ${count}. The sales are also in a list on this page.`;
};

const Chart = ({ history, sales, width, height }: ChartProps & Size) => {
  const today = history.at(-1)?.date ?? "";
  const days = history.length - 1;
  const highest = Math.max(
    ...history.map(({ priceCents }) => priceCents ?? 0),
    ...sales.map((sale) => (sale.isLeftOut ? 0 : sale.priceCents)),
    1,
  );
  const ceiling = Math.max(
    highest,
    ...sales.map(({ priceCents }) =>
      Math.min(priceCents, highest * MOST_ABOVE),
    ),
  );
  const step = roundStep(ceiling);
  const top = Math.ceil(ceiling / step) * step;
  const levels = Array.from(
    { length: top / step + 1 },
    (_, index) => index * step,
  );

  const longestLabel = Math.max(
    ...levels.map((cents) => shortUsd(cents).length),
  );
  const left = Math.max(44, longestLabel * LETTER + 14);
  const right = width - RIGHT;
  const bottom = height - BELOW;
  const xOf = (day: number) => left + ((right - left) * day) / days;
  const yOf = (cents: number) =>
    bottom - ((bottom - TOP) * cents) / (top * HEADROOM);
  const markYOf = (cents: number) => yOf(Math.min(cents, ceiling));

  // Days without a price leave a gap in the line.
  const line = history
    .map(({ priceCents }, day) => {
      if (priceCents === null) return "";
      const starts = (history[day - 1]?.priceCents ?? null) === null;
      const point = `${xOf(day).toFixed(1)} ${yOf(priceCents).toFixed(1)}`;
      return starts ? `M${point}h0` : `L${point}`;
    })
    .join("");

  const leftOut = sales.filter((sale) => sale.isLeftOut);
  const windowStart = xOf(days - PRICE_DAYS);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={describe({ history, sales })}
      className="block h-auto w-full text-[13px]"
    >
      <rect
        x={windowStart}
        y={TOP}
        width={right - windowStart}
        height={bottom - TOP}
        className="fill-panel"
      />
      <text x={windowStart} y={TOP - 9} className="fill-ink font-semibold">
        Last {PRICE_DAYS} days
      </text>
      {levels.map((cents) => (
        <g key={cents}>
          <line
            x1={left}
            x2={right}
            y1={yOf(cents)}
            y2={yOf(cents)}
            className="stroke-line"
          />
          <text
            x={left - 8}
            y={yOf(cents) + 4}
            textAnchor="end"
            className="fill-ink-muted"
          >
            {shortUsd(cents)}
          </text>
        </g>
      ))}
      <path
        d={line}
        fill="none"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-primary"
      />
      {sales.map(({ soldOn, priceCents, isLeftOut }, index) => {
        const x = xOf(days - daysBetween(soldOn, today));
        const y = markYOf(priceCents);
        return (
          <g key={index}>
            <title>
              {`${formatRecentDate(soldOn, today)}: ${formatUsd(priceCents)}${isLeftOut ? ", left out" : ""}`}
            </title>
            <circle cx={x} cy={y} r="14" fill="transparent" />
            {isLeftOut ? (
              <path
                d={`M${x - 5} ${y - 5}l10 10m0 -10l-10 10`}
                fill="none"
                strokeWidth="2.5"
                className="stroke-danger"
              />
            ) : (
              <circle
                cx={x}
                cy={y}
                r="4.5"
                strokeWidth="2"
                className="fill-mark stroke-surface"
              />
            )}
          </g>
        );
      })}
      {leftOut.length === 1 &&
        leftOut.map(({ soldOn, priceCents }) => {
          const x = xOf(days - daysBetween(soldOn, today));
          const y = markYOf(priceCents);
          const isAtLeft = x < left + 110;
          return (
            <text
              key="left-out"
              x={isAtLeft ? x - 8 : x + 8}
              y={y + 24 > bottom - 4 ? y - 14 : y + 24}
              textAnchor={isAtLeft ? "start" : "end"}
              className="fill-ink"
            >
              {shortUsd(priceCents)} left out
            </text>
          );
        })}
      {[0, 30, 60, 90].map((day) => (
        <text
          key={day}
          x={xOf(day)}
          y={height - 8}
          textAnchor={day === 0 ? "start" : day === days ? "end" : "middle"}
          className="fill-ink-muted"
        >
          {formatRecentDate(history[day]?.date ?? today, today)}
        </text>
      ))}
    </svg>
  );
};

/** The Current Price on each day, with the sales it came from. */
export const PriceChart = ({ history, sales }: ChartProps) => {
  const firstDay = history[0]?.date ?? "";
  const shown = sales.filter(({ soldOn }) => soldOn >= firstDay);
  const hasLeftOut = shown.some(({ isLeftOut }) => isLeftOut);

  return (
    <div className="@container">
      <div className="hidden @lg:block">
        <Chart history={history} sales={shown} {...WIDE} />
      </div>
      <div className="@lg:hidden">
        <Chart history={history} sales={shown} {...NARROW} />
      </div>
      <p className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5 text-[15px] text-ink-muted">
        <span>Line: Current Price each day</span>
        <span>Dot: one sale</span>
        {hasLeftOut && <span>Cross: sale left out</span>}
      </p>
    </div>
  );
};
