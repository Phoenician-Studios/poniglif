"use client";

import { useId, useState } from "react";

const MOST = 99; // The form with all details takes more.

const STEP =
  "size-11.5 rounded-[14px] bg-panel text-2xl font-extrabold transition-transform duration-200 active:scale-86 disabled:opacity-50";

export const CopiesStepper = () => {
  const [copies, setCopies] = useState(1);
  const labelId = useId();

  return (
    <div className="grid content-start gap-1.75">
      <span id={labelId} className="font-bold">
        Copies
      </span>
      <div
        role="group"
        aria-labelledby={labelId}
        className="flex min-h-14.5 items-center justify-between rounded-[18px] border-3 border-ink px-1.25"
      >
        <input type="hidden" name="quantity" value={copies} />
        <button
          type="button"
          aria-label="One less"
          aria-disabled={copies === 1}
          onClick={() => setCopies(Math.max(1, copies - 1))}
          className={STEP}
        >
          −
        </button>
        <output className="display text-2xl tabular-nums">{copies}</output>
        <button
          type="button"
          aria-label="One more"
          aria-disabled={copies === MOST}
          onClick={() => setCopies(Math.min(MOST, copies + 1))}
          className={STEP}
        >
          +
        </button>
      </div>
    </div>
  );
};
