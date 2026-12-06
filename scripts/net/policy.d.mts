export const RELAY_WORDS: string[];
export function stamp(id: string, text: string): string | null;
export function asked(url: string | undefined): { id: string | null; key: string | null };
export function seat(want: { id: string | null; key: string | null }, holder: string | null | undefined, fresh: () => string): { id: string; back: boolean };
