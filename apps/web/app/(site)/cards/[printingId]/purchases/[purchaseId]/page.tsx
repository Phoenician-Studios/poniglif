import { findPrinting } from "@poniglif/db";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { purchaseHref } from "../../../../../../components/purchases/hrefs";
import { PurchaseForm } from "../../../../../../components/purchases/purchase-form";
import { PurchasePanel } from "../../../../../../components/purchases/purchase-panel";
import { RemoveFromEdit } from "../../../../../../components/purchases/remove-from-edit";
import { firstSaleHref } from "../../../../../../components/sales/href";
import { requireCollector } from "../../../../../../server/app-auth";
import { getDb } from "../../../../../../server/db";
import {
  changePurchase,
  removePurchase,
} from "../../../../../../server/purchase-actions";

export const metadata: Metadata = { title: "Edit this Purchase" };

const EditPurchasePage = async ({
  params,
}: PageProps<"/cards/[printingId]/purchases/[purchaseId]">) => {
  const { printingId, purchaseId } = await params;
  const { collection } = await requireCollector(
    purchaseHref(printingId, purchaseId),
  );
  const [printing, purchase] = await Promise.all([
    findPrinting(getDb(), printingId),
    collection.findPurchase(purchaseId),
  ]);
  if (!printing || purchase?.printingId !== printing.id) notFound();
  const sales = purchase.firstSoldOn
    ? await collection.listDisposalsOf(printing.id)
    : [];

  return (
    <PurchasePanel title="Edit this Purchase" printing={printing}>
      <PurchaseForm
        printing={printing}
        purchase={purchase}
        send={changePurchase.bind(null, printing.id, purchase.id)}
      />
      <RemoveFromEdit
        purchase={purchase}
        saleHref={firstSaleHref(purchase.id, sales)}
        remove={removePurchase.bind(null, printing.id)}
      />
    </PurchasePanel>
  );
};

export default EditPurchasePage;
