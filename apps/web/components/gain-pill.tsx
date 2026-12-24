import { formatSignedUsd } from "@poniglif/core";
import type { ReactNode } from "react";

const LOOKS = {
  gain: { color: "bg-gain", arrow: "M8 2l6 10H2z" },
  loss: { color: "bg-loss", arrow: "M8 14L2 4h12z" },
  neither: { color: "bg-neutral", arrow: "M3 8h10" },
};

const lookOf = (cents: number | null) => {
  if (!cents) return LOOKS.neither;
  return cents > 0 ? LOOKS.gain : LOOKS.loss;
};

type GainPillProps = {
  /** Null when it isn't known. Then say why in `children`. */
  cents: number | null;
  /** The words, if not simply the amount with its sign. */
  children?: ReactNode;
};

/** A gain is green with an up arrow, and a loss orange with a down arrow. */
export const GainPill = ({ cents, children }: GainPillProps) => {
  const { color, arrow } = lookOf(cents);

  return (
    <span
      className={`inline-flex min-h-7.5 max-w-full items-center gap-1.75 rounded-full px-3 text-[15px] font-extrabold tabular-nums ${color}`}
    >
      <svg
        width="13"
        height="13"
        viewBox="0 0 16 16"
        aria-hidden="true"
        className="flex-none fill-ink stroke-ink stroke-2"
        strokeLinejoin="round"
      >
        <path d={arrow} />
      </svg>
      <span className="min-w-0">
        {children ?? (cents === null ? "Unknown" : formatSignedUsd(cents))}
      </span>
    </span>
  );
};
