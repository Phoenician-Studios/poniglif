import type { ReactNode } from "react";
import { Foil } from "../../components/foil";
import { SiteFrame } from "../../components/site-frame";

type AuthLayoutProps = {
  children: ReactNode;
};

/** Every page for signing in goes in this folder. */
const AuthLayout = ({ children }: AuthLayoutProps) => (
  <SiteFrame hasMenu={false}>
    <Foil />
    <div className="page-width relative min-h-dvh pt-21 pb-10 md:pt-31 md:pb-16">
      {children}
    </div>
  </SiteFrame>
);

export default AuthLayout;
