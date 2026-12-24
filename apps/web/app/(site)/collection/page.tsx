import type { Metadata } from "next";
import { PageHeader } from "../../../components/page-header";

export const metadata: Metadata = { title: "My collection" };

const CollectionPage = () => (
  <PageHeader title="My collection" text="The cards you own will show here." />
);

export default CollectionPage;
