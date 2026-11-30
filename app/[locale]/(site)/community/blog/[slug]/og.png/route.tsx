import { getBlogPost } from "@/lib/api/public";
import { ogCard } from "@/lib/blog/og-card";
import { siteName } from "@/lib/blog/seo";
import { formatDate, isLocale, type Locale } from "@/lib/i18n";

/**
 * The article's share card at a stable address (…/og.png), so the Open Graph
 * tags and the JSON-LD `image` name the same URL. The file convention
 * (opengraph-image) appends a build hash, which structured data cannot know.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: raw, slug } = await params;
  const locale: Locale = isLocale(raw) ? raw : "ru";
  const data = await getBlogPost(slug, locale);
  if (!data) return new Response("Not found", { status: 404 });
  const { post } = data;
  return ogCard({
    eyebrow: post.category,
    title: post.title,
    footer: `${siteName(locale)} · ${formatDate(post.date, locale)}`,
  });
}
