"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { useIsReady } from "../account/use-is-ready";
import { DotsIcon } from "./icons";

type MenuAction = { name: string; icon: ReactNode; run: () => void };

type DeckMenuProps = {
  label: string;
  actions: MenuAction[];
};

/** The round button on a deck, and the short list of actions it opens. */
export const DeckMenu = ({ label, actions }: DeckMenuProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const isReady = useIsReady();
  const menu = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    menu.current?.querySelector<HTMLElement>(":scope li button")?.focus();
    const closeOutside = ({ target }: Event) => {
      if (!menu.current?.contains(target as Node)) setIsOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [isOpen]);

  /** The focus goes back to the button, and from there into a pop-up. */
  const close = () => {
    opener.current?.focus();
    setIsOpen(false);
  };

  return (
    <div
      ref={menu}
      onKeyDown={({ key }) => {
        if (key === "Escape" && isOpen) close();
      }}
      className="relative"
    >
      <button
        ref={opener}
        type="button"
        aria-label={label}
        aria-expanded={isOpen}
        disabled={!isReady}
        onClick={() => setIsOpen(!isOpen)}
        className="grid size-13.5 place-items-center rounded-full bg-panel transition duration-350 ease-spring hover:rotate-90 hover:bg-ink hover:text-white disabled:opacity-50 aria-expanded:bg-ink aria-expanded:text-white"
      >
        <DotsIcon />
      </button>
      {isOpen && (
        <ul className="absolute right-0 bottom-full z-6 mb-3 grid w-55 origin-bottom-right animate-pop rounded-3xl bg-ink p-2 text-white shadow-[0_18px_40px_-8px_#1c243380] after:absolute after:right-4.5 after:-bottom-1.75 after:size-4.5 after:rotate-45 after:rounded-sm after:bg-ink">
          {actions.map(({ name, icon, run }) => (
            <li key={name} className="z-1">
              <button
                type="button"
                onClick={() => {
                  close();
                  run();
                }}
                className="flex min-h-12.5 w-full items-center gap-3 rounded-[17px] px-3.5 text-left font-bold hover:bg-white/12 focus-visible:-outline-offset-4 focus-visible:outline-white"
              >
                {icon}
                {name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
