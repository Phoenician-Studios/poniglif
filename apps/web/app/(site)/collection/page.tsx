import type { Metadata } from "next";
import { PageHeader } from "../../../components/page-header";
import { requireCollector } from "../../../server/app-auth";

export const metadata: Metadata = { title: "My collection" };

const CollectionPage = async () => {
  await requireCollector("/collection");

  return (
    <PageHeader
      title="My collection"
      text="The cards you own will show here."
    />
  );
};

export default CollectionPage;
