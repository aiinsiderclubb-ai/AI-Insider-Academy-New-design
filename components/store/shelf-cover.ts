/** Shelf covers that have no file in /covers/shelf and use another frame instead. */
const SHELF_COVER_OVERRIDES: Record<string, string> = {
  "claude-cinematic-studio": "/marketplace/claude-cinematic-studio/hero-title.jpg",
};

/** Cover image path for a product on the store shelf. */
export function shelfCover(slug: string): string {
  return SHELF_COVER_OVERRIDES[slug] ?? `/covers/shelf/${slug}.jpg`;
}
