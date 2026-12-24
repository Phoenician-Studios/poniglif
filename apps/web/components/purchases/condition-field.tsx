import type { CardCondition } from "@poniglif/db";
import { useId } from "react";
import { CONDITION_NAMES } from "./wording";

type ConditionFieldProps = {
  condition?: CardCondition;
};

export const ConditionField = ({
  condition = "near_mint",
}: ConditionFieldProps) => {
  const id = useId();

  return (
    <div className="grid min-w-0 gap-1.75">
      <label htmlFor={id} className="font-bold">
        Condition (optional)
      </label>
      <div className="relative">
        <select
          id={id}
          name="condition"
          defaultValue={condition}
          aria-describedby={`${id}-about`}
          className="min-h-14.5 w-full appearance-none rounded-[18px] border-3 border-ink bg-surface pr-11.5 pl-4.5 text-[18px] font-semibold"
        >
          {Object.entries(CONDITION_NAMES).map(([value, name]) => (
            <option key={value} value={value}>
              {name}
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
      <p id={`${id}-about`} className="text-[15px] text-ink-muted">
        For your records. It doesn’t change the price.
      </p>
    </div>
  );
};
