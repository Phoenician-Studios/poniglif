/** Reads a page number from an address. Undefined if it isn't one. */
export const parsePage = (text: string): number | undefined =>
  /^[1-9]\d{0,5}$/.test(text) ? Number(text) : undefined;
