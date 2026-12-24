"use client";

import type { DisposalWithCopies } from "@poniglif/db";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useIsReady } from "../account/use-is-ready";
import { Button } from "../button";
import { cardHref } from "../card-href";
import { RemoveSale } from "./remove-sale";

type RemoveSaleFromEditProps = {
  sale: DisposalWithCopies;
  remove: (saleId: string) => Promise<void>;
};

/** Below the form for changing a sale. */
export const RemoveSaleFromEdit = ({
  sale,
  remove,
}: RemoveSaleFromEditProps) => {
  const router = useRouter();
  const [isAsking, setIsAsking] = useState(false);
  const isReady = useIsReady();

  return (
    <div className="mt-6.5 border-t-2 border-panel pt-5.5">
      {isAsking ? (
        <RemoveSale
          sale={sale}
          remove={remove}
          onClose={() => setIsAsking(false)}
          onRemoved={() => router.replace(cardHref(sale.printingId))}
        />
      ) : (
        <Button
          variant="secondary"
          onClick={() => setIsAsking(true)}
          disabled={!isReady}
        >
          Remove this sale
        </Button>
      )}
    </div>
  );
};
