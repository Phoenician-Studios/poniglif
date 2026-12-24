import type { ReactNode } from "react";

type AuthBoxProps = {
  title: string;
  text?: ReactNode;
  children?: ReactNode;
};

/** The white box in the middle of every page for signing in. */
export const AuthBox = ({ title, text, children }: AuthBoxProps) => (
  <div className="mx-auto grid w-full max-w-120 min-w-0 animate-rise gap-5 rounded-box bg-surface px-5 py-6 md:rounded-[36px] md:p-9">
    <div>
      <h1 className="display text-[clamp(26px,7.6vw,34px)]">{title}</h1>
      {text && <p className="mt-2.5 wrap-anywhere">{text}</p>}
    </div>
    {children}
  </div>
);

type AuthFooterProps = {
  children: ReactNode;
};

/** The quieter links at the end of the box. */
export const AuthFooter = ({ children }: AuthFooterProps) => (
  <div className="grid justify-items-start border-t-2 border-panel pt-3">
    {children}
  </div>
);
