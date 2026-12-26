type MeterProps = {
  /** From 0 to 1. */
  share: number;
  /** A Tailwind fill, such as "fill-ink". */
  color: string;
  isTall?: boolean;
};

/**
 * A bar that fills up. The number is always next to it in words. It's an svg,
 * because the site refuses inline styles.
 */
export const Meter = ({ share, color, isTall }: MeterProps) => (
  <svg
    aria-hidden="true"
    className={`w-full rounded-full bg-panel ${isTall ? "h-4" : "h-3"}`}
  >
    <rect
      width={`${Math.min(1, share) * 100}%`}
      height="100%"
      rx={isTall ? 8 : 6}
      className={`transition-[width] duration-450 ease-spring ${color}`}
    />
  </svg>
);
