import { findPrinting } from "@poniglif/db";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PurchasePanel } from "../../../../../../components/purchases/purchase-panel";
import { saleHref } from "../../../../../../components/sales/href";
import { RemoveSaleFromEdit } from "../../../../../../components/sales/remove-sale-from-edit";
import { SaleForm } from "../../../../../../components/sales/sale-form";
import { requireCollector } from "../../../../../../server/app-auth";
import { getDb } from "../../../../../../server/db";
import { changeSale, removeSale } from "../../../../../../server/sale-actions";

export const metadata: Metadata = { title: "Edit this sale" };

const EditSalePage = async ({
  params,
}: PageProps<"/cards/[printingId]/sales/[saleId]">) => {
  const { printingId, saleId } = await params;
  const { collection } = await requireCollector(saleHref(printingId, saleId));
  const [printing, sale, owned] = await Promise.all([
    findPrinting(getDb(), printingId),
    collection.findDisposal(saleId),
    collection.listCopiesToSell(printingId, saleId),
  ]);
  if (!printing || sale?.printingId !== printing.id) notFound();

  return (
    <PurchasePanel title="Edit this sale" printing={printing}>
      <SaleForm
        printingId={printing.id}
        owned={owned}
        sale={sale}
        send={changeSale.bind(null, printing.id, sale.id)}
      />
      <RemoveSaleFromEdit
        sale={sale}
        remove={removeSale.bind(null, printing.id)}
      />
    </PurchasePanel>
  );
};

export default EditSalePage;
