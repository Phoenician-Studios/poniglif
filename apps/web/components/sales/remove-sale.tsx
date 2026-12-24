"use client";

import { saleProfitOf } from "@poniglif/core";
import type { DisposalWithCopies } from "@poniglif/db";
import { RemoveQuestion } from "../remove-question";
import { removalText } from "./wording";

type RemoveSaleProps = {
  sale: DisposalWithCopies;
  remove: (saleId: string) => Promise<void>;
  onRemoved: () => void;
  onClose: () => void;
};

export const RemoveSale = ({
  sale,
  remove,
  onRemoved,
  onClose,
}: RemoveSaleProps) => (
  <RemoveQuestion
    title="Remove this sale?"
    onClose={onClose}
    onConfirm={async () => {
      await remove(sale.id);
      onRemoved();
    }}
  >
    <p>{removalText(sale.quantity, saleProfitOf(sale).profitCents)}</p>
  </RemoveQuestion>
);
