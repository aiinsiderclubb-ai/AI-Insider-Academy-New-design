import type { Metadata } from "next";
import type { BlogPost } from "@/lib/api/public";
import { resolveSiteUrl } from "@/lib/api/origin";
import { defaultLocale, htmlLang, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";

/**
 * Search-engine plumbing for the journal: which URL is the original of an
 * article, which languages it exists in, and the structured data Google reads
 * to show it as an article (date, author, image) in results.
 */

const by = <T,>(locale: Locale, ru: T, en: T, ukr: T): T => (locale === "en" ? en : locale === "ukr" ? ukr : ru);

export const blogPath = (locale: Locale, slug?: string) => `/${locale}/community/blog${slug ? `/${slug}` : ""}`;

export function siteName(locale: Locale) {
  const d = getDictionary(locale);
  return `${d.brand.name} ${d.brand.sub}`;
}

/** SEO title and description of the journal index, per locale. */
export function blogIndexCopy(locale: Locale) {
  return {
    title: by(
      locale,
      "Блог об ИИ: нейросети и автоматизация",
      "AI blog: models, agents and automation",
      "Блог про ШІ: нейромережі та автоматизація",
    ),
    description: by(
      locale,
      "Разборы новых нейросетей и AI-инструментов, пошаговые гайды по агентам, n8n и автоматизации бизнеса — без воды, с примерами, которые можно повторить.",
      "Breakdowns of new AI models and tools, step-by-step guides to agents, n8n and business automation — practical, with examples you can repeat.",
      "Розбори нових нейромереж і AI-інструментів, покрокові гайди з агентів, n8n та автоматизації бізнесу — без води, з прикладами, які можна повторити.",
    ),
  };
}

/**
 * The locale that holds the original of an article. A Russian article opened
 * under /ukr is the same text, so it points search engines at /ru instead of
 * competing with it.
 */
export function canonicalLocale(post: BlogPost, locale: Locale): Locale {
  if (post.indexable.includes(locale)) return locale;
  return post.indexable[0] ?? (post.lang === "ukr" ? "ukr" : defaultLocale);
}

/** Stable address of a share card (see the og.png routes). */
export const ogImagePath = (locale: Locale, slug?: string) => `${blogPath(locale, slug)}/og.png`;

const ogImage = (url: string, alt: string) => [{ url, width: 1200, height: 630, alt, type: "image/png" }];

/** Longest page title Google shows whole, minus the " · AI Insider Academy" suffix. */
const TITLE_LIMIT = 44;
const DESCRIPTION_LIMIT = 160;

/** Cuts at the last word that fits and marks the cut with an ellipsis. */
function clip(text: string, limit: number) {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > limit * 0.5 ? cut.slice(0, space) : cut).replace(/[\s,;:—–-]+$/, "")}…`;
}

/**
 * Search-result title of an article. The headline on the page stays whole; the
 * <title> keeps the part before the first dash, which is the subject, and only
 * falls back to a word-boundary cut when that part is still too long.
 */
export function seoTitle(title: string) {
  if (title.length <= TITLE_LIMIT) return title;
  const head = title.split(/\s[—–|]\s/)[0].trim();
  return clip(head, TITLE_LIMIT);
}

/** Meta description of at most 160 characters; the point sits in the first sentence. */
export function seoDescription(text: string) {
  return clip(text.trim(), DESCRIPTION_LIMIT);
}

export function postMetadata(post: BlogPost, locale: Locale): Metadata {
  const indexed = post.indexable.includes(locale);
  // /ukr shows the Russian text of a Russian article (and the other way round):
  // a duplicate, so the canonical alone points at the original. A page with no
  // text at all is kept out of the index instead.
  const duplicate = !indexed && locale !== "en" && post.indexable.includes(post.lang);
  const canonical = blogPath(canonicalLocale(post, locale), post.slug);
  const languages = Object.fromEntries(post.indexable.map((l) => [htmlLang[l], blogPath(l, post.slug)]));
  if (post.indexable.length > 1) languages["x-default"] = blogPath(post.indexable[0], post.slug);
  const description = seoDescription(post.excerpt);

  return {
    title: seoTitle(post.title),
    description,
    keywords: post.tags.length ? post.tags : undefined,
    alternates: { canonical, languages: post.indexable.length ? languages : undefined },
    // Leads without a text stay reachable for readers but out of the index.
    robots: indexed || duplicate ? undefined : { index: false, follow: true },
    openGraph: {
      type: "article",
      siteName: siteName(locale),
      locale: htmlLang[locale],
      url: canonical,
      title: post.title,
      description,
      publishedTime: post.date,
      modifiedTime: post.updated ?? post.date,
      section: post.category,
      tags: post.tags.length ? post.tags : undefined,
      images: ogImage(ogImagePath(locale, post.slug), post.title),
    },
    twitter: { card: "summary_large_image", title: post.title, description, images: [ogImagePath(locale, post.slug)] },
  };
}

export function indexMetadata(locale: Locale, filtered: boolean): Metadata {
  const { title, description } = blogIndexCopy(locale);
  const languages = Object.fromEntries((["ru", "ukr", "en"] as const).map((l) => [htmlLang[l], blogPath(l)]));
  return {
    title,
    description,
    // Category views are the same list, filtered: the index is the one to rank.
    alternates: { canonical: blogPath(locale), languages: { ...languages, "x-default": blogPath(defaultLocale) } },
    robots: filtered ? { index: false, follow: true } : undefined,
    openGraph: {
      type: "website",
      siteName: siteName(locale),
      locale: htmlLang[locale],
      url: blogPath(locale),
      title,
      description,
      images: ogImage(ogImagePath(locale), title),
    },
    twitter: { card: "summary_large_image", title, description, images: [ogImagePath(locale)] },
  };
}

const absolute = (href: string) => new URL(href, resolveSiteUrl()).toString();

function organization(locale: Locale) {
  return {
    "@type": "Organization",
    name: siteName(locale),
    url: absolute(`/${locale}`),
    logo: { "@type": "ImageObject", url: absolute("/og-image.png") },
  };
}

/** BlogPosting + breadcrumbs, as one JSON-LD graph. */
export function postJsonLd(post: BlogPost, locale: Locale, labels: { blog: string; home: string }) {
  const url = absolute(blogPath(canonicalLocale(post, locale), post.slug));
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": `${url}#article`,
        mainEntityOfPage: url,
        headline: post.title,
        description: post.excerpt,
        image: absolute(ogImagePath(canonicalLocale(post, locale), post.slug)),
        datePublished: post.date,
        dateModified: post.updated ?? post.date,
        inLanguage: htmlLang[canonicalLocale(post, locale)],
        articleSection: post.category,
        keywords: post.tags.length ? post.tags.join(", ") : undefined,
        wordCount: post.body ? post.body.split(/\s+/).filter(Boolean).length : undefined,
        author: organization(locale),
        publisher: organization(locale),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: labels.home, item: absolute(`/${locale}`) },
          { "@type": "ListItem", position: 2, name: labels.blog, item: absolute(blogPath(locale)) },
          { "@type": "ListItem", position: 3, name: post.title, item: url },
        ],
      },
    ],
  };
}

/** The journal as a Blog with its indexed articles. */
export function indexJsonLd(posts: BlogPost[], locale: Locale) {
  const { title, description } = blogIndexCopy(locale);
  return {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": `${absolute(blogPath(locale))}#blog`,
    url: absolute(blogPath(locale)),
    name: title,
    description,
    inLanguage: htmlLang[locale],
    publisher: organization(locale),
    blogPost: posts
      .filter((post) => post.indexable.includes(locale))
      .slice(0, 20)
      .map((post) => ({
        "@type": "BlogPosting",
        headline: post.title,
        url: absolute(blogPath(locale, post.slug)),
        datePublished: post.date,
        dateModified: post.updated ?? post.date,
      })),
  };
}

/** Serialises JSON-LD for a <script> tag; `<` is escaped so text cannot close the tag. */
export function jsonLdHtml(data: unknown) {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}
