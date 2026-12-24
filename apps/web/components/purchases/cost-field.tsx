"use client";

import { useState } from "react";
import { Field } from "../account/fields";
import { Choice } from "./choice";

const KINDS = [
  { value: "paid", label: "I paid for it" },
  { value: "free", label: "Free: a gift or a pull" },
  { value: "unknown", label: "I don’t know" },
] as const;

type CostKind = (typeof KINDS)[number]["value"];

const kindOf = (costCents: number | null | undefined): CostKind => {
  if (costCents === null) return "unknown";
  return costCents === 0 ? "free" : "paid";
};

type CostFieldProps = {
  /** Per copy. Null means unknown. Leave it out for a new purchase. */
  costCents?: number | null;
  error?: string;
};

export const CostField = ({ costCents, error }: CostFieldProps) => {
  const [kind, setKind] = useState(kindOf(costCents));
  // Kept here, so trying another choice doesn't lose what was typed.
  const [price, setPrice] = useState(
    costCents ? (costCents / 100).toFixed(2) : "",
  );

  return (
    <>
      <fieldset className="grid min-w-0 gap-2.25">
        <legend className="mb-2.25 font-bold">Cost</legend>
        {KINDS.map(({ value, label }) => (
          <Choice
            key={value}
            name="costKind"
            value={value}
            checked={kind === value}
            onChange={() => setKind(value)}
          >
            {label}
          </Choice>
        ))}
      </fieldset>
      {kind === "paid" && (
        <Field
          label="Price paid per copy, in $"
          name="costCents"
          inputMode="decimal"
          autoComplete="off"
          hint="Include shipping and tax."
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          error={error}
        />
      )}
      {kind === "unknown" && (
        <p className="text-ink-muted">
          These copies count toward your total value, but not your profit or
          loss.
        </p>
      )}
    </>
  );
};
