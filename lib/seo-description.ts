/**
 * Meta description limit. Search engines cut snippets at ~160 characters,
 * so the essence has to sit in the first sentence or clause.
 */
export const META_DESCRIPTION_MAX = 160;

/**
 * Shortens visible copy for `<meta name="description">` only.
 * Order of preference: whole sentence → clause boundary (`,` `;` `:` `—`) + "…" → word boundary + "…".
 */
export function metaDescription(text: string, max = META_DESCRIPTION_MAX): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;

  const head = clean.slice(0, max);

  // 1. Last full sentence that fits.
  const sentenceEnd = Math.max(head.lastIndexOf(". "), head.lastIndexOf("! "), head.lastIndexOf("? "));
  if (sentenceEnd >= 60) return head.slice(0, sentenceEnd + 1);

  // 2. Last clause boundary that leaves room for "…".
  const room = clean.slice(0, max - 1);
  const clause = Math.max(room.lastIndexOf(", "), room.lastIndexOf("; "), room.lastIndexOf(": "), room.lastIndexOf(" — "));
  if (clause >= 100) return `${room.slice(0, clause)}…`;

  // 3. Last word.
  const word = room.lastIndexOf(" ");
  const cut = word >= 60 ? room.slice(0, word) : room;
  return `${cut.replace(/[\s,;:—-]+$/, "")}…`;
}
