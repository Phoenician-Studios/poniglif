"use client";

import type { DeckFormat, DeckRules } from "@poniglif/core";
import { useId } from "react";
import { formatText } from "./wording";

const FORMATS: DeckFormat[] = ["standard", "extra"];

type FormatFieldProps = {
  format: DeckFormat;
  rules: DeckRules | undefined;
  today: string;
  isDisabled: boolean;
  onPick: (format: DeckFormat) => void;
};

/** Which cards are allowed depends on the format. */
export const FormatField = ({
  format,
  rules,
  today,
  isDisabled,
  onPick,
}: FormatFieldProps) => {
  const id = useId();

  return (
    <div className="grid min-w-0 gap-1.75">
      <label htmlFor={id} className="font-bold">
        Format
      </label>
      <div className="relative">
        <select
          id={id}
          value={format}
          disabled={isDisabled}
          onChange={({ target }) => {
            const picked = FORMATS.find((option) => option === target.value);
            if (picked) onPick(picked);
          }}
          className="min-h-14.5 w-full appearance-none rounded-[18px] border-3 border-ink bg-surface pr-11.5 pl-4.5 text-[18px] font-semibold text-ellipsis max-[345px]:text-base md:max-[69rem]:text-base"
        >
          {FORMATS.map((option) => (
            <option key={option} value={option}>
              {formatText(option, rules, today)}
            </option>
          ))}
        </select>
        <svg
          viewBox="0 0 20 20"
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 fill-none stroke-ink stroke-[3.2]"
        >
          <path d="M4 7l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
};
