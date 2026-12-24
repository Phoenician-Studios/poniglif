import type { ReactNode } from "react";

type ToastProps = {
  children?: ReactNode;
};

/**
 * A short message about something that just worked. Keep it on the page while
 * it's empty, because screen readers only notice text that changes.
 */
export const Toast = ({ children }: ToastProps) => (
  <div role="status">
    {children && (
      <p className="animate-rise rounded-[20px] bg-ink px-5 py-3.75 font-bold text-white">
        {children}
      </p>
    )}
  </div>
);
