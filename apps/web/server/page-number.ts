/** Reads a page number from an address. Undefined if it isn't one. */
export const parsePage = (text: string): number | undefined =>
  /^[1-9]\d{0,5}$/.test(text) ? Number(text) : undefined;

/** An address can repeat a name, such as ?q=a&q=b. Only the first counts. */
export const firstOf = (
  value: string | string[] | undefined,
): string | undefined => (Array.isArray(value) ? value[0] : value);
