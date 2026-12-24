import { findPrinting } from "@poniglif/db";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PurchasePanel } from "../../../../../../components/purchases/purchase-panel";
import { saleHref } from "../../../../../../components/sales/href";
import { RecordSale } from "../../../../../../components/sales/record-sale";
import { requireCollector } from "../../../../../../server/app-auth";
import { getDb } from "../../../../../../server/db";
import { recordSale } from "../../../../../../server/sale-actions";

export const metadata: Metadata = { title: "Record a sale" };

const NewSalePage = async ({
  params,
}: PageProps<"/cards/[printingId]/sales/new">) => {
  const { printingId } = await params;
  const { collection } = await requireCollector(saleHref(printingId));
  const [printing, owned] = await Promise.all([
    findPrinting(getDb(), printingId),
    collection.listCopiesToSell(printingId),
  ]);
  if (!printing) notFound();

  return (
    <PurchasePanel title="Record a sale" printing={printing}>
      <RecordSale
        printingId={printing.id}
        owned={owned}
        send={recordSale.bind(null, printing.id)}
      />
    </PurchasePanel>
  );
};

export default NewSalePage;
