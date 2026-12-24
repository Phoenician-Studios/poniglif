import { formatSignedUsd } from "@poniglif/core";
import type { ReactNode } from "react";

type GainPillProps = {
  /** Null when it isn't known. Say why in `children`. */
  cents: number | null;
  /** Instead of just the amount. */
  children?: ReactNode;
};

const lookOf = (cents: number | null) => {
  if (!cents) return { color: "bg-neutral", mark: "M3 8h10" };
  return cents > 0
    ? { color: "bg-gain", mark: "M8 2l6 10H2z" }
    : { color: "bg-loss", mark: "M8 14L2 4h12z" };
};

/** A gain or a loss, with an arrow so it doesn't depend on the color. */
export const GainPill = ({ cents, children }: GainPillProps) => {
  const { color, mark } = lookOf(cents);

  return (
    <span
      className={`inline-flex min-h-7.5 items-center gap-1.75 rounded-full px-3 text-[15px] font-extrabold whitespace-nowrap tabular-nums ${color}`}
    >
      <svg
        viewBox="0 0 16 16"
        aria-hidden="true"
        className="size-3.25 flex-none fill-ink stroke-ink stroke-2"
      >
        <path d={mark} strokeLinejoin="round" />
      </svg>
      {children ?? (cents === null ? "Unknown" : formatSignedUsd(cents))}
    </span>
  );
};
