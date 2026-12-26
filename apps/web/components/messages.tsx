"use client";

import { useTransition, type ReactNode } from "react";
import { Announcement } from "./announcement";
import { Button, ButtonLink, ButtonRow } from "./button";
import { Foil } from "./foil";

const LOADING_DELAY_MS = 300; // The same as --animate-appear-late.

type MessageScreenProps = {
  children: ReactNode;
};

/** Fills the page behind a message, up to the frame around it. */
const MessageScreen = ({ children }: MessageScreenProps) => (
  <>
    <Foil />
    <div className="relative grid justify-items-center px-6 pt-30 pb-15 text-center md:pt-37.5">
      {children}
    </div>
  </>
);

const HEADING = "display max-w-[14ch] text-[clamp(36px,5vw,60px)] text-balance";

type CardOutlinesProps = {
  mark?: "?" | "?!";
};

export const CardOutlines = ({ mark }: CardOutlinesProps) => {
  const outline =
    "absolute top-2.5 left-1/2 -ml-19.75 h-55.25 w-39.5 origin-[50%_120%] animate-sway rounded-2xl border-4 border-dashed border-ink";

  return (
    <div aria-hidden="true" className="relative mb-10 h-62.5 w-90 max-w-[88vw]">
      <span className={`${outline} rotate-[-20deg] bg-white/50`} />
      <span className={`${outline} rotate-[20deg] bg-white/50`} />
      <span className={`${outline} bg-surface`} />
      {mark && (
        <span className="display absolute inset-x-0 top-19.5 text-7xl">
          {mark}
        </span>
      )}
    </div>
  );
};

type WordsProps = {
  title: string;
  text: string;
  role?: "alert";
};

const Words = ({ title, text, role }: WordsProps) => (
  <div role={role} className="grid justify-items-center gap-3.5">
    <h1 className={HEADING}>{title}</h1>
    <p className="max-w-[42ch] text-[18px] font-semibold">{text}</p>
  </div>
);

type LoadingMessageProps = {
  /** One line that says what is loading. */
  title?: string;
};

/** Appears only after 0.3 seconds, so quick pages don't flash. */
export const LoadingMessage = ({
  title = "Shuffling your cards",
}: LoadingMessageProps) => {
  const card =
    "card-back absolute inset-0 animate-shuffle rounded-2xl border-9 border-ink";

  return (
    <MessageScreen>
      <Announcement text={title} delayMs={LOADING_DELAY_MS} />
      <div
        aria-hidden="true"
        className="grid animate-appear-late justify-items-center"
      >
        <div className="relative mb-13 h-59.5 w-42.5">
          <span className={card} />
          <span className={`${card} [animation-delay:0.5s]`} />
          <span className={`${card} [animation-delay:1s]`} />
        </div>
        <p className={HEADING}>{title}</p>
      </div>
    </MessageScreen>
  );
};

type EmptyMessageProps = {
  title: string;
  /** One sentence on what to do. */
  text: string;
  /** One or two buttons. */
  actions?: ReactNode;
  mark?: CardOutlinesProps["mark"];
};

/** For when loading worked and there is nothing to show. */
export const EmptyMessage = ({
  title,
  text,
  actions,
  mark,
}: EmptyMessageProps) => (
  <MessageScreen>
    <Announcement text={`${title}. ${text}`} />
    <div className="grid w-full animate-rise justify-items-center">
      <CardOutlines mark={mark} />
      <Words title={title} text={text} />
      {actions && (
        <div className="mt-6 grid w-full justify-items-center">
          <ButtonRow>{actions}</ButtonRow>
        </div>
      )}
    </div>
  </MessageScreen>
);

type ErrorMessageProps = {
  title?: string;
  /** One sentence on what to do, in plain words, without codes or details. */
  text: string;
  /** Repeats what failed. Leave it out if trying again can't help. */
  onRetry?: () => void | Promise<void>;
  /** What the loading message says while trying again. */
  loadingTitle?: string;
};

export const ErrorMessage = ({
  title = "We dropped the deck",
  text,
  onRetry,
  loadingTitle,
}: ErrorMessageProps) => {
  const [isRetrying, startRetry] = useTransition();

  if (isRetrying) return <LoadingMessage title={loadingTitle} />;

  const tryAgain = () => {
    // The button is about to go, and the keyboard would lose its place.
    document.getElementById("content")?.focus({ preventScroll: true });
    startRetry(() => onRetry?.());
  };

  return (
    <MessageScreen>
      <div className="grid w-full animate-rise justify-items-center">
        <CardOutlines mark="?!" />
        <Words role="alert" title={title} text={text} />
        {onRetry && (
          <div className="mt-6">
            <Button onClick={tryAgain}>Try again</Button>
          </div>
        )}
      </div>
    </MessageScreen>
  );
};

export const NotFoundMessage = () => (
  <EmptyMessage
    mark="?"
    title="This page isn’t in the deck"
    text="The link may be old or mistyped."
    actions={<ButtonLink href="/collection">Go to My collection</ButtonLink>}
  />
);
