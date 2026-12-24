import type { ComponentProps, ReactNode } from "react";

type ChoiceProps = Omit<ComponentProps<"input">, "className" | "type"> & {
  children: ReactNode;
};

/** One of several answers in a form. Put them in a fieldset. */
export const Choice = ({ children, ...input }: ChoiceProps) => (
  <label className="flex min-h-14 cursor-pointer items-center gap-3.25 rounded-[18px] border-3 border-outline bg-surface px-4 py-2.25 font-bold transition duration-300 ease-spring hover:translate-x-1.25 has-checked:border-ink">
    <input
      {...input}
      type="radio"
      className="size-5.5 flex-none accent-primary"
    />
    <span className="min-w-0">{children}</span>
  </label>
);
