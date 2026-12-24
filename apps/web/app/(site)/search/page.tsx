import type { Metadata } from "next";
import { PageHeader } from "../../../components/page-header";

export const metadata: Metadata = { title: "Search" };

const SearchPage = () => (
  <PageHeader
    title="Find any card"
    text="You’ll be able to search every card here."
  />
);

export default SearchPage;
