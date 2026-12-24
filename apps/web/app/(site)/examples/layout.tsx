import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Examples",
  robots: { index: false },
};

type ExamplesLayoutProps = {
  children: ReactNode;
};

/**
 * Shows the shared messages on demand, so people can check them. Wrangler sets
 * SHOW_EXAMPLES everywhere except on the public site.
 */
const ExamplesLayout = async ({ children }: ExamplesLayoutProps) => {
  await connection(); // The setting belongs to the server, not to the build.
  const areShown =
    process.env.SHOW_EXAMPLES === "true" ||
    process.env.NODE_ENV === "development";
  if (!areShown) notFound();

  return children;
};

export default ExamplesLayout;
