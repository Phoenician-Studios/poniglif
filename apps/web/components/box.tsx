import type { ReactNode } from "react";

type BoxProps = {
  children: ReactNode;
};

/** A white box that holds one subject on a page. */
export const Box = ({ children }: BoxProps) => (
  <section className="grid min-w-0 animate-rise gap-4.5 rounded-box bg-surface px-5 py-6 md:px-8 md:py-7.5">
    {children}
  </section>
);

export const BoxHeading = ({ children }: BoxProps) => (
  <h2 className="display text-[21px] md:text-2xl">{children}</h2>
);
