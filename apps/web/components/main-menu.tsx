"use client";

import { usePathname } from "next/navigation";
import { AppLink } from "./app-link";

const LINKS = [
  { href: "/collection", name: "My collection", marker: "translate-x-0" },
  { href: "/search", name: "Search", marker: "translate-x-full" },
  { href: "/decks", name: "Decks", marker: "translate-x-[200%]" },
] as const;

/** Pages with no place of their own in the menu, such as a card's page. */
const sectionOf = (pathname: string) => {
  if (pathname.startsWith("/cards/")) return "/search";
  return (
    LINKS.find(({ href }) => pathname.startsWith(`${href}/`))?.href ?? pathname
  );
};

/** At the bottom of the screen on phones, and at the top right from 768px. */
export const MainMenu = () => {
  const pathname = usePathname();
  const current = LINKS.find(({ href }) => href === sectionOf(pathname));

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-(--page-side) bottom-4 z-25 grid grid-cols-3 rounded-full bg-ink p-1.25 shadow-[0_12px_30px_#1c243366] md:relative md:inset-auto md:ml-auto md:shadow-none"
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-1.25 left-1.25 w-[calc((100%-10px)/3)] rounded-full bg-surface transition-transform duration-500 ease-spring ${current?.marker ?? "opacity-0"}`}
      />
      {LINKS.map(({ href, name }) => (
        <AppLink
          key={href}
          href={href}
          aria-current={
            href === pathname ? "page" : href === current?.href || undefined
          }
          className="relative grid min-h-13 place-items-center rounded-full px-1.5 font-bold whitespace-nowrap text-white transition-colors duration-250 focus-visible:-outline-offset-6 focus-visible:outline-white [&[aria-current]]:text-ink [&[aria-current]]:focus-visible:outline-ink max-[345px]:text-sm md:min-h-11.5 md:min-w-34 md:px-4.5"
        >
          {name}
        </AppLink>
      ))}
    </nav>
  );
};
