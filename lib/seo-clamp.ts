/** Cut text to `max` characters at a word boundary, adding "…" when shortened. */
export function clampText(text: string | undefined | null, max: number): string | undefined {
  if (!text) return undefined;
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  const base = space > max * 0.6 ? cut.slice(0, space) : cut;
  return `${base.replace(/[\s,;:.\-—–]+$/, "")}…`;
}

export const META_DESCRIPTION_MAX = 160;
export const META_TITLE_MAX = 65;
