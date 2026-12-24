"use client";

import { formatUsd } from "@poniglif/core";
import { useEffect, useRef, useState } from "react";
import { useIsReady } from "../account/use-is-ready";

const COUNT_MS = 1100;

/** Longer amounts get smaller letters, so they stay on one line. */
const sizeOf = (cents: number) => {
  if (cents >= 1_000_000_00) {
    return "text-[clamp(26px,8.2vw,34px)] md:text-[clamp(32px,4.4vw,56px)]";
  }
  if (cents >= 10_000_00) {
    return "text-[clamp(34px,10.6vw,40px)] md:text-[clamp(40px,5.7vw,72px)]";
  }
  return cents >= 1_000_00
    ? "text-[clamp(38px,12vw,47px)] md:text-[clamp(46px,6.4vw,82px)]"
    : "text-[clamp(46px,14.4vw,58px)] md:text-[clamp(56px,8vw,102px)]";
};

type TotalValueProps = {
  cents: number;
};

/** Counts up when someone comes from another page of the site. */
export const TotalValue = ({ cents }: TotalValueProps) => {
  // On the first page of a visit the amount is already on the screen, and it
  // would jump back to zero.
  const isReady = useIsReady();
  const [countsUp] = useState(isReady);
  const [shown, setShown] = useState(countsUp ? 0 : cents);
  const reached = useRef(shown);

  useEffect(() => {
    const from = reached.current;
    const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = isStill || !countsUp ? 0 : COUNT_MS;
    let start: number | undefined;
    const step = (time: number) => {
      start ??= time;
      const part = duration ? Math.min(1, (time - start) / duration) : 1;
      reached.current = Math.round(
        from + (cents - from) * (1 - (1 - part) ** 4),
      );
      setShown(reached.current);
      if (part < 1) frame = requestAnimationFrame(step);
    };
    let frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [cents, countsUp]);

  return (
    <p className={`display tabular-nums ${sizeOf(cents)}`}>
      <span aria-hidden="true">{formatUsd(shown)}</span>
      <span className="sr-only">{formatUsd(cents)}</span>
    </p>
  );
};
