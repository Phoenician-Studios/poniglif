import type { ReactNode } from "react";

type BoxProps = {
  title: string;
  children: ReactNode;
};

/** A white box with a heading, for one part of a page. */
export const Box = ({ title, children }: BoxProps) => (
  <section className="min-w-0 animate-rise rounded-box bg-surface px-5 py-6 md:px-8 md:py-7.5">
    <h2 className="display mb-2.5 text-[21px] md:text-2xl">{title}</h2>
    {children}
  </section>
);
