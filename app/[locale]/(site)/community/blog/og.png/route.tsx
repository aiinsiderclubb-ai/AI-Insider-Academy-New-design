import { ogCard } from "@/lib/blog/og-card";
import { blogIndexCopy, siteName } from "@/lib/blog/seo";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";

/** Share card of the journal index; see ../[slug]/og.png for why it is a route. */
export async function GET(_request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "ru";
  return ogCard({
    eyebrow: getDictionary(locale).community.blogTitle,
    title: blogIndexCopy(locale).title,
    footer: siteName(locale),
  });
}
