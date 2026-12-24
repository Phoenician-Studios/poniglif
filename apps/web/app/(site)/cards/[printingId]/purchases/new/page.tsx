import { findPrinting } from "@poniglif/db";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { purchaseHref } from "../../../../../../components/purchases/hrefs";
import { PurchaseForm } from "../../../../../../components/purchases/purchase-form";
import { PurchasePanel } from "../../../../../../components/purchases/purchase-panel";
import { requireCollector } from "../../../../../../server/app-auth";
import { getDb } from "../../../../../../server/db";
import { addPurchase } from "../../../../../../server/purchase-actions";

export const metadata: Metadata = { title: "Add a Purchase" };

const NewPurchasePage = async ({
  params,
}: PageProps<"/cards/[printingId]/purchases/new">) => {
  const { printingId } = await params;
  await requireCollector(purchaseHref(printingId));
  const printing = await findPrinting(getDb(), printingId);
  if (!printing) notFound();

  return (
    <PurchasePanel title="Add a Purchase" printing={printing}>
      <PurchaseForm
        printing={printing}
        send={addPurchase.bind(null, printing.id)}
      />
    </PurchasePanel>
  );
};

export default NewPurchasePage;
