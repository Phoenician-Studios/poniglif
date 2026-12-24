"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type FormEvent } from "react";
import { searchHref } from "./search-href";

const TYPING_PAUSE_MS = 250;

type SearchBoxProps = {
  /** What the page is showing results for, from its address. */
  query: string;
};

/** Searches while typing. Without JavaScript, Enter opens the same address. */
export const SearchBox = ({ query }: SearchBoxProps) => {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const nextSearch = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Results can arrive while someone is still typing. Only an address this box
  // didn't ask for, such as from the back button, may replace their text.
  const asked = useRef([query]);

  useEffect(() => {
    if (asked.current.includes(query)) {
      if (asked.current.at(-1) === query) asked.current = [query];
      return;
    }
    clearTimeout(nextSearch.current);
    asked.current = [query];
    if (input.current) input.current.value = query;
  }, [query]);

  const search = () => {
    clearTimeout(nextSearch.current);
    const text = input.current?.value.trim() ?? "";
    if (text === asked.current.at(-1)) return;
    asked.current.push(text);
    router.replace(searchHref(text), { scroll: false });
  };

  const searchAfterPause = () => {
    clearTimeout(nextSearch.current);
    nextSearch.current = setTimeout(search, TYPING_PAUSE_MS);
  };

  useEffect(() => {
    // Someone may have typed before this code was running.
    if (input.current?.value !== input.current?.defaultValue) search();
    return () => clearTimeout(nextSearch.current);
    // Only once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    search();
  };

  return (
    <form
      role="search"
      action="/search"
      onSubmit={submit}
      className="relative max-w-205"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-5 size-7 -translate-y-1/2 fill-none stroke-ink stroke-[3.2] md:left-7"
        strokeLinecap="round"
      >
        <circle cx="10.5" cy="10.5" r="7" />
        <path d="M16 16l5.5 5.5" />
      </svg>
      <input
        ref={input}
        type="search"
        name="q"
        defaultValue={query}
        onChange={searchAfterPause}
        aria-label="Card name or number"
        placeholder="Luffy or OP05-119"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={100}
        enterKeyHint="search"
        className="min-h-15.5 w-full appearance-none rounded-full border-4 border-ink bg-surface pr-5 pl-14.5 text-[18px] font-semibold placeholder:text-ink-muted md:min-h-19 md:pr-7 md:pl-18.5 md:text-[22px]"
      />
    </form>
  );
};
