import {
  type CardColor,
  type MainDeckType,
  costCurve,
  countByColor,
  countByType,
  countCards,
} from "@poniglif/core";
import type { ReactNode } from "react";
import type { Draft } from "./draft-store";
import { Meter } from "./meter";
import { TYPE_NAMES, cardsText } from "./wording";

const COLOR_FILLS: Record<CardColor, string> = {
  Red: "fill-card-red",
  Green: "fill-card-green",
  Blue: "fill-card-blue",
  Purple: "fill-card-purple",
  Black: "fill-card-black",
  Yellow: "fill-card-yellow",
};

const TYPE_FILLS: Record<MainDeckType, string> = {
  character: "fill-ink",
  event: "fill-mark",
  stage: "fill-stripe-gold",
};

type NumbersBoxProps = { title: string; children: ReactNode };

const NumbersBox = ({ title, children }: NumbersBoxProps) => (
  <section className="grid animate-rise grid-cols-[minmax(0,1fr)] gap-4 rounded-box bg-surface px-5 py-6 md:px-6 min-[69rem]:px-8">
    <h2 className="display text-[21px] md:text-2xl">{title}</h2>
    {children}
  </section>
);

type DeckNumbersProps = Pick<Draft, "cards">;

/** How many cards there are of each play cost. */
export const CostCurve = ({ cards }: DeckNumbersProps) => {
  const curve = costCurve(cards);
  const most = Math.max(1, ...curve.map(({ count }) => count));

  return (
    <NumbersBox title="Cards by play cost">
      <ol className="flex items-end gap-1 min-[69rem]:gap-2.5">
        {curve.map(({ cost, count }) => (
          <li key={cost} className="min-w-0 flex-1">
            <span className="sr-only">
              Play cost {cost}: {cardsText(count)}
            </span>
            <span
              aria-hidden="true"
              className="grid text-center text-[15px] leading-tight font-bold"
            >
              <CostBar count={count} share={count / most} />
              <span className="mt-1.5">{cost}</span>
            </span>
          </li>
        ))}
      </ol>
    </NumbersBox>
  );
};

/** How many cards there are of each play cost, color and type. */
export const DeckNumbers = ({ cards }: DeckNumbersProps) => {
  const total = countCards(cards);

  return (
    <>
      <CostCurve cards={cards} />
      <NumbersBox title="Cards by color and type">
        {total === 0 ? (
          <p className="text-ink-muted">Add a card to see the split.</p>
        ) : (
          <div className="grid grid-cols-2 gap-4.5 min-[69rem]:gap-6.5">
            <Split
              title="Colors"
              total={total}
              rows={countByColor(cards).map(({ color, count }) => ({
                name: color,
                count,
                fill: COLOR_FILLS[color],
              }))}
            />
            <Split
              title="Types"
              total={total}
              rows={countByType(cards).map(({ type, count }) => ({
                name: TYPE_NAMES[type],
                count,
                fill: TYPE_FILLS[type],
              }))}
            />
          </div>
        )}
      </NumbersBox>
    </>
  );
};

const BAR_HEIGHT = 72;
const NUMBER_HEIGHT = 20;

type CostBarProps = { count: number; share: number };

/** The number sits right on top of its bar. */
const CostBar = ({ count, share }: CostBarProps) => {
  const height = Math.max(4, share * BAR_HEIGHT);
  const top = NUMBER_HEIGHT + BAR_HEIGHT - height;

  return (
    <svg className="w-full" height={NUMBER_HEIGHT + BAR_HEIGHT}>
      <text x="50%" y={top - 6} textAnchor="middle" className="fill-ink">
        {count}
      </text>
      <rect
        y={top}
        width="100%"
        height={height}
        rx={Math.min(6, height / 2)}
        className="fill-primary"
      />
    </svg>
  );
};

type SplitProps = {
  title: string;
  total: number;
  rows: { name: string; count: number; fill: string }[];
};

const Split = ({ title, total, rows }: SplitProps) => (
  <div>
    <h3 className="mb-2 font-extrabold">{title}</h3>
    <dl className="grid gap-2.5">
      {rows.map(({ name, count, fill }) => (
        <div
          key={name}
          className="grid grid-cols-[1fr_auto] gap-y-1 text-[15px] font-bold"
        >
          <dt>{name}</dt>
          <dd className="tabular-nums">{count}</dd>
          <dd aria-hidden="true" className="col-span-2 flex">
            <Meter share={count / total} color={fill} />
          </dd>
        </div>
      ))}
    </dl>
  </div>
);
