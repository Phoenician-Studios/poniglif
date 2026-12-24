import type { Metadata } from "next";
import { importHref } from "../../../../components/import/hrefs";
import { ImportScreen } from "../../../../components/import/import-screen";
import { requireCollector } from "../../../../server/app-auth";

export const metadata: Metadata = { title: "Import a CSV" };

const ImportPage = async () => {
  await requireCollector(importHref);

  return <ImportScreen />;
};

export default ImportPage;
