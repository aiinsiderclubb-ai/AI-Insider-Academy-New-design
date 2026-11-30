/**
 * Article bodies are stored as a small, predictable subset of Markdown:
 *
 *   ## Section / ### Subsection   headings (h2 / h3, with anchors)
 *   - item / 1. item               lists
 *   > text                         a pulled quote
 *   **bold**, `code`, [text](url)  inline marks; "/store/x" links stay on the site
 *
 * Blocks are separated by a blank line. Anything else is a paragraph. This is
 * deliberately not a full Markdown parser: posts are written by the team, and
 * a closed set of blocks keeps every article on the same typographic rhythm.
 */
export type Block =
  | { type: "h2" | "h3"; text: string; id: string }
  | { type: "p" | "quote"; text: string }
  | { type: "ul" | "ol"; items: string[] };

export function anchorId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[*`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function parseBody(body: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of body.split(/\n{2,}/)) {
    const chunk = raw.trim();
    if (!chunk) continue;
    const lines = chunk.split("\n").map((line) => line.trim());
    const heading = /^(#{2,3})\s+(.+)$/.exec(chunk);
    if (heading && lines.length === 1) {
      const text = heading[2].trim();
      blocks.push({ type: heading[1].length === 2 ? "h2" : "h3", text, id: anchorId(text) });
    } else if (lines.every((line) => /^[-•]\s+/.test(line))) {
      blocks.push({ type: "ul", items: lines.map((line) => line.replace(/^[-•]\s+/, "")) });
    } else if (lines.every((line) => /^\d+[.)]\s+/.test(line))) {
      blocks.push({ type: "ol", items: lines.map((line) => line.replace(/^\d+[.)]\s+/, "")) });
    } else if (lines.every((line) => line.startsWith(">"))) {
      blocks.push({ type: "quote", text: lines.map((line) => line.replace(/^>\s?/, "")).join(" ") });
    } else {
      blocks.push({ type: "p", text: lines.join(" ") });
    }
  }
  return blocks;
}

/** Plain text of a body, for word counts and descriptions. */
export function plainText(body: string): string {
  return body
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{2,3}\s+|^[-•>]\s+|^\d+[.)]\s+/gm, "")
    .replace(/[*`]/g, "");
}

/** Reading time at ~180 words a minute, which suits Russian prose. */
export function readingMinutes(body: string): number {
  const words = plainText(body).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 180));
}
