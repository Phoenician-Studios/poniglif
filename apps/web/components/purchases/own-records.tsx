"use client";

import { formatDate, saleProfitOf } from "@poniglif/core";
import type { DisposalWithCopies, PurchaseWithSales } from "@poniglif/db";
import { type ReactNode, useRef, useState } from "react";
import type { RemovalResult } from "../../server/purchase-actions";
import { TextButton, TextLink } from "../account/text-link";
import { useIsReady } from "../account/use-is-ready";
import { Box, BoxHeading } from "../box";
import { GainPill } from "../gain-pill";
import { firstSaleHref, saleHref } from "../sales/href";
import { RemoveSale } from "../sales/remove-sale";
import { realizedText, saleNote, saleTitle } from "../sales/wording";
import { purchaseHref } from "./hrefs";
import { RemovePurchase } from "./remove-purchase";
import { Toast } from "./toast";
import { purchaseNote, purchaseTitle } from "./wording";

type RecordRowProps = {
  id: string;
  title: string;
  note: string;
  /** Such as "Mar 3, 2026 Purchase", to tell the rows' links apart. */
  name: string;
  editHref: string;
  onRemove: () => void;
  /** Goes below the note. */
  extra?: ReactNode;
  /** The question before it's removed, while it's asked. */
  question?: ReactNode;
};

const RecordRow = ({
  id,
  title,
  note,
  name,
  editHref,
  onRemove,
  extra,
  question,
}: RecordRowProps) => {
  const isReady = useIsReady();

  return (
    <li className="py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-x-4.5 gap-y-1">
        <div>
          <strong className="font-extrabold">{title}</strong>
          <p className="text-[15px] text-ink-muted">{note}</p>
          {extra && <div className="mt-2">{extra}</div>}
        </div>
        <div className="flex gap-4.5">
          <TextLink href={editHref} aria-label={`Edit the ${name}`}>
            Edit
          </TextLink>
          <TextButton
            id={`remove-${id}`}
            onClick={onRemove}
            disabled={!isReady}
            aria-label={`Remove the ${name}`}
          >
            Remove
          </TextButton>
        </div>
      </div>
      {question}
    </li>
  );
};

type OwnRecordsProps = {
  printingId: string;
  purchases: PurchaseWithSales[];
  sales: DisposalWithCopies[];
  removePurchase: (purchaseId: string) => Promise<RemovalResult>;
  removeSale: (saleId: string) => Promise<void>;
};

/** What a collector bought and sold of one printing. */
export const OwnRecords = ({
  printingId,
  purchases,
  sales,
  removePurchase,
  removeSale,
}: OwnRecordsProps) => {
  const [askedId, setAskedId] = useState<string>();
  const [removed, setRemoved] = useState<"Purchase" | "Sale">();
  const box = useRef<HTMLDivElement>(null);

  const ask = (id: string) => {
    setAskedId(id);
    setRemoved(undefined);
  };
  const close = (id: string) => {
    setAskedId(undefined);
    document.getElementById(`remove-${id}`)?.focus();
  };
  const finish = (what: typeof removed) => {
    setAskedId(undefined);
    setRemoved(what);
    box.current?.focus();
  };

  if (purchases.length === 0 && !removed) return null;

  const hasSales = sales.length > 0;
  const purchaseList = (
    <ul className="divide-y-2 divide-panel">
      {purchases.map((purchase) => {
        const { id, purchasedOn } = purchase;
        return (
          <RecordRow
            key={id}
            id={id}
            title={purchaseTitle(purchase)}
            note={purchaseNote(purchase)}
            name={`${formatDate(purchasedOn)} Purchase`}
            editHref={purchaseHref(printingId, id)}
            onRemove={() => ask(id)}
            question={
              askedId === id && (
                <RemovePurchase
                  purchase={purchase}
                  saleHref={firstSaleHref(id, sales)}
                  remove={removePurchase}
                  onClose={() => close(id)}
                  onRemoved={() => finish("Purchase")}
                />
              )
            }
          />
        );
      })}
    </ul>
  );

  return (
    <Box>
      <div ref={box} tabIndex={-1} className="outline-none">
        <BoxHeading>
          {hasSales ? "Your Purchases and sales" : "Your Purchases"}
        </BoxHeading>
        <div className="mt-3">
          <Toast>{removed && `${removed} removed.`}</Toast>
        </div>
        {hasSales ? (
          <div className="grid items-start gap-7 lg:grid-cols-2">
            <div className="min-w-0">
              <h3 className="mt-2 font-bold">Purchases</h3>
              {purchaseList}
            </div>
            <div className="min-w-0">
              <h3 className="mt-2 font-bold">Sold</h3>
              <ul className="divide-y-2 divide-panel">
                {sales.map((sale) => {
                  const { id, soldOn } = sale;
                  const { profitCents } = saleProfitOf(sale);
                  return (
                    <RecordRow
                      key={id}
                      id={id}
                      title={saleTitle(sale)}
                      note={saleNote(sale)}
                      name={`${formatDate(soldOn)} sale`}
                      editHref={saleHref(printingId, id)}
                      onRemove={() => ask(id)}
                      extra={
                        <GainPill cents={profitCents}>
                          {realizedText(profitCents)}
                        </GainPill>
                      }
                      question={
                        askedId === id && (
                          <RemoveSale
                            sale={sale}
                            remove={removeSale}
                            onClose={() => close(id)}
                            onRemoved={() => finish("Sale")}
                          />
                        )
                      }
                    />
                  );
                })}
              </ul>
            </div>
          </div>
        ) : (
          purchaseList
        )}
      </div>
    </Box>
  );
};
