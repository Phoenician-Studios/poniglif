import { Toast } from "../purchases/toast";

export type Note = {
  text: string;
  action?: { name: string; run: () => void };
};

type DeckNoteProps = {
  note?: Note;
  /** The button may be gone after a press, and with it the focus. */
  afterAction?: () => void;
};

/** Says what just happened to a deck, and can offer a way back. */
export const DeckNote = ({ note, afterAction }: DeckNoteProps) => (
  <Toast>
    {note && (
      <span className="flex flex-wrap items-center gap-x-3.5">
        <span className="min-w-0 wrap-anywhere">{note.text}</span>
        {note.action && (
          <button
            type="button"
            onClick={() => {
              note.action?.run();
              afterAction?.();
            }}
            className="min-h-11 underline underline-offset-3 focus-visible:outline-white"
          >
            {note.action.name}
          </button>
        )}
      </span>
    )}
  </Toast>
);
