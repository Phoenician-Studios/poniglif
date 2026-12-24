import { Foil } from "./foil";

type PageHeaderProps = {
  title: string;
  text?: string;
};

/** The top of a page: its heading, on the colored background. */
export const PageHeader = ({ title, text }: PageHeaderProps) => (
  <header className="relative pt-22 pb-17.5 [clip-path:polygon(0_0,100%_0,100%_calc(100%-58px),0_100%)] md:pt-30.5 md:pb-23">
    <Foil />
    <div className="page-width relative">
      <h1 className="display text-[clamp(34px,4.7vw,58px)]">{title}</h1>
      {text && (
        <p className="mt-2.5 max-w-[56ch] text-[17px] font-semibold md:mt-3.5 md:text-[18px]">
          {text}
        </p>
      )}
    </div>
  </header>
);
