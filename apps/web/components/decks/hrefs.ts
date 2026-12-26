export const decksHref = "/decks";

export const generateHref = "/decks/generate";

export const deckHref = (id: string) => `/decks/${encodeURIComponent(id)}`;
