import type { ReactNode } from "react";
import { SiteFrame } from "../../components/site-frame";

type SiteLayoutProps = {
  children: ReactNode;
};

/** Every page with the menu goes in this folder. */
const SiteLayout = ({ children }: SiteLayoutProps) => (
  <SiteFrame>{children}</SiteFrame>
);

export default SiteLayout;
