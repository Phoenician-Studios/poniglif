"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { usePageWipe } from "./page-wipe";

type AppLinkProps = Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> & {
  href: string;
};

/** A link to another page of the site. Use it instead of next/link. */
export const AppLink = ({ href, ...props }: AppLinkProps) => {
  const wipeTo = usePageWipe();

  return (
    <Link
      {...props}
      href={href}
      onNavigate={(event) => {
        if (wipeTo(href)) event.preventDefault();
      }}
    />
  );
};
