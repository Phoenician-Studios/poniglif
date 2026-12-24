import type { ReactNode } from "react";
import { Foil } from "./foil";

type PageHeaderProps = {
  title: string;
  text?: string;
  /** Goes below the heading, such as a search box. */
  children?: ReactNode;
};

/** The top of a page: its heading, on the colored background. */
export const PageHeader = ({ title, text, children }: PageHeaderProps) => (
  <header className="relative pt-22 pb-17.5 [clip-path:polygon(0_0,100%_0,100%_calc(100%-58px),0_100%)] md:pt-30.5 md:pb-23">
    <Foil />
    <div className="page-width relative">
      <h1 className="display text-[clamp(34px,4.7vw,58px)]">{title}</h1>
      {text && (
        <p className="mt-2.5 max-w-[56ch] text-[17px] font-semibold md:mt-3.5 md:text-[18px]">
          {text}
        </p>
      )}
      {children && <div className="mt-5 md:mt-6.5">{children}</div>}
    </div>
  </header>
);
