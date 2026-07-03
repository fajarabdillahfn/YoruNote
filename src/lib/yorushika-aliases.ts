// Server-independent Yorushika artist aliases. Lives in its own module
// (no node:fs) so it can be imported from client components without
// dragging the JSON store loader into the client bundle.

export const YORUSHIKA_ALIASES = ["Yorushika", "YORUSHIKA", "ヨルシカ"];

export function isYorushikaArtist(artist: string | null | undefined): boolean {
  if (!artist) return false;
  const target = artist.trim().toLowerCase();
  return YORUSHIKA_ALIASES.some((alias) => alias.toLowerCase() === target);
}