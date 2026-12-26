import type { DeckVerdict } from "@poniglif/core";

type VerdictPillProps = {
  verdict: DeckVerdict;
  /** What to say when there's something to fix. */
  children: string;
};

const LOOKS: Record<DeckVerdict, string> = {
  ready: "bg-gain",
  draft: "bg-neutral",
  "not-legal": "bg-problem",
  unchecked: "bg-neutral",
};

/** Says whether a deck can be played, in a word or two. */
export const VerdictPill = ({ verdict, children }: VerdictPillProps) => (
  <p
    className={`inline-flex min-h-7.5 items-center gap-1.75 rounded-full px-3 text-[15px] font-extrabold whitespace-nowrap ${LOOKS[verdict]}`}
  >
    {verdict === "ready" && (
      <svg
        viewBox="0 0 18 18"
        aria-hidden="true"
        className="size-3.75 fill-none stroke-ink stroke-[3.4]"
      >
        <path d="M3 9.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )}
    {verdict === "ready" && "Ready to play"}
    {verdict === "unchecked" && "Not fully checked"}
    {(verdict === "draft" || verdict === "not-legal") && children}
  </p>
);
