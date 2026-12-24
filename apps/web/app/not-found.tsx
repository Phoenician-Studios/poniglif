import type { Metadata } from "next";
import { NotFoundMessage } from "../components/messages";
import { SiteFrame } from "../components/site-frame";

export const metadata: Metadata = { title: "Page not found" };

/** For addresses that don't exist, which no other layout covers. */
const NotFoundPage = () => (
  <SiteFrame>
    <NotFoundMessage />
  </SiteFrame>
);

export default NotFoundPage;
