import type { ReactNode } from "react";

type NoticeProps = {
  title: string;
  text: ReactNode;
  /** One button or link that helps. */
  action?: ReactNode;
  /** Good news is read out calmly. Problems are read out right away. */
  isProblem?: boolean;
};

/** A message at the top of a box, about something that happened. */
export const Notice = ({ title, text, action, isProblem }: NoticeProps) => (
  <div
    role={isProblem ? "alert" : "status"}
    className="grid animate-rise justify-items-start gap-2 rounded-[22px] bg-panel p-5"
  >
    <p className="display text-[22px]">{title}</p>
    <p className="wrap-anywhere">{text}</p>
    {action}
  </div>
);
