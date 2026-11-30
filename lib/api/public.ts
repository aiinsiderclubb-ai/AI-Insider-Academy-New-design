import "server-only";
import { cache } from "react";
import blogContent from "@/content/data/blog.json";
import { field, pick } from "@/content/locale";
import type { Locale } from "@/lib/i18n/config";
import { tryApi } from "./http";
import { readingMinutes } from "@/lib/blog/markdown";
import type { OAuthConfig } from "@/lib/auth/oauth";
import type {
  ApiBlogPost,
  ApiCalendarEvent,
  ApiFeatureFlags,
  ApiForumCategory,
  ApiForumPost,
  ApiForumTopic,
  ApiGiveaway,
  ApiReview,
} from "./types";

/* --------------------------------- flags ---------------------------------- */

export const getFeatureFlags = cache(async (): Promise<ApiFeatureFlags> => {
  return tryApi<ApiFeatureFlags>(
    "/feature-flags",
    { revalidate: 60 },
    { marketplace: true, vault: true, peerReview: false, emailSequences: true },
  );
});

/* -------------------------------- assistant -------------------------------- */

/**
 * Whether the API has a model to answer with. Without one every message would
 * come back "offline", so the launcher is not shown at all until it has.
 */
export const getAssistantOnline = cache(async (): Promise<boolean> => {
  const status = await tryApi<{ online?: boolean }>("/assistant/status", { revalidate: 300, soft: true }, {});
  return status.online === true;
});

/* ---------------------------------- oauth ---------------------------------- */

/**
 * Which social sign-ins the API can verify, and the client ids it checks
 * tokens against. A button is only shown for a provider that is configured.
 */
export const getOAuthConfig = cache(async (): Promise<OAuthConfig> => {
  const config = await tryApi<Partial<OAuthConfig>>("/auth/oauth/config", { revalidate: 300 }, {});
  return {
    google: Boolean(config.google && config.googleClientId),
    apple: Boolean(config.apple && config.appleClientId),
    googleClientId: config.googleClientId ?? null,
    appleClientId: config.appleClientId ?? null,
  };
});

/* -------------------------------- reviews --------------------------------- */

export interface Review {
  id: string;
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  author: string;
  rating: number;
  text: string;
  date: string;
}

/** Seed rows from the demo database never reach a public shelf. */
const SEED_AUTHORS = new Set(["test", "test user", "test user (all access)"]);

function isSeed(review: ApiReview) {
  const author = review.userName?.trim().toLowerCase() ?? "";
  const text = review.text?.trim().toLowerCase() ?? "";
  return SEED_AUTHORS.has(author) || ["nice!", "great course", "test"].includes(text);
}

export const getReviews = cache(async (locale: Locale): Promise<Review[]> => {
  const payload = await tryApi<{ reviews?: ApiReview[] }>("/reviews", { revalidate: 300, tags: ["reviews"] }, {});
  return (payload.reviews ?? [])
    .filter((review) => !isSeed(review))
    .map((review) => ({
      id: review.id,
      courseId: review.courseId,
      courseSlug: review.courseSlug,
      courseTitle: field(review as unknown as Record<string, string>, "courseTitle", locale),
      author: review.userName,
      rating: review.rating,
      text: review.text,
      date: review.date,
    }));
});

export async function getCourseReviews(courseId: string, locale: Locale) {
  const reviews = await getReviews(locale);
  const scoped = reviews.filter((review) => review.courseId === courseId);
  const average = scoped.length ? scoped.reduce((sum, review) => sum + review.rating, 0) / scoped.length : 0;
  return { reviews: scoped, average, count: scoped.length };
}

/* ---------------------------------- blog ---------------------------------- */

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  date: string;
  readMinutes: number;
  /** Language the Russian-side fields are actually written in. */
  lang: "ru" | "ukr";
  body: string | null;
  /** Last substantive edit, when it differs from the publication date. */
  updated: string | null;
  /** Keywords the article is written around, for search engines. */
  tags: string[];
  /** Lead image (16:9, under /public), shown above the text. */
  cover: string | null;
  coverAlt: string | null;
  /**
   * Locales with a full text. Only these are indexed: a page with just a lead
   * paragraph is thin content, and search engines judge the whole site by it.
   */
  indexable: Locale[];
}

/**
 * The stored `title`/`excerpt` fields are Russian for some rows and Ukrainian
 * for others, which is why the old /ru/blog listed Ukrainian headlines. These
 * letters exist in only one of the two alphabets, so a single pass over the
 * text tells them apart reliably.
 */
function detectLang(text: string): "ru" | "ukr" {
  const ukr = (text.match(/[іїєґІЇЄҐ]/g) ?? []).length;
  const rus = (text.match(/[ыэъёЫЭЪЁ]/g) ?? []).length;
  if (ukr > rus) return "ukr";
  if (rus > ukr) return "ru";
  return /\bта\b|\bякі?\b|\bдля\b\s+\S*ння/.test(text) ? "ukr" : "ru";
}

type RawPost = ApiBlogPost & {
  lang?: string;
  content?: string;
  contentEn?: string;
  updated?: string;
  tags?: string[];
  tagsEn?: string[];
  cover?: string;
  coverAlt?: string;
  coverAltEn?: string;
};

function toPost(raw: RawPost, locale: Locale): BlogPost {
  const declared = raw.lang === "ru" || raw.lang === "ukr" ? (raw.lang as "ru" | "ukr") : null;
  const lang = declared ?? detectLang(`${raw.title} ${raw.excerpt}`);
  const body = (locale === "en" ? raw.contentEn : raw.content) || null;
  const indexable: Locale[] = [];
  if (raw.content) indexable.push(lang);
  if (raw.contentEn) indexable.push("en");
  return {
    id: raw.id,
    slug: raw.slug,
    title: field(raw as unknown as Record<string, string>, "title", locale),
    excerpt: field(raw as unknown as Record<string, string>, "excerpt", locale),
    category: field(raw as unknown as Record<string, string>, "category", locale),
    date: raw.date,
    readMinutes: body ? readingMinutes(body) : (raw.readMinutes ?? 3),
    lang,
    body,
    updated: raw.updated ?? null,
    tags: (locale === "en" ? raw.tagsEn : raw.tags) ?? [],
    cover: raw.cover ?? null,
    coverAlt: (locale === "en" ? raw.coverAltEn : raw.coverAlt) ?? null,
    indexable,
  };
}

const localPosts = blogContent.blogPosts as unknown as RawPost[];

export const getAllBlogPosts = cache(async (locale: Locale): Promise<BlogPost[]> => {
  const remote = await tryApi<RawPost[]>("/blog", { revalidate: 600, tags: ["blog"] }, []);
  const bySlug = new Map<string, RawPost>();
  for (const post of [...localPosts, ...remote]) bySlug.set(post.slug, { ...bySlug.get(post.slug), ...post });
  return [...bySlug.values()].map((post) => toPost(post, locale)).sort((a, b) => b.date.localeCompare(a.date));
});

/**
 * English reads every article (each row carries an English title); the Slavic
 * locales only get the rows actually written in their language.
 */
export const getBlogPosts = cache(async (locale: Locale): Promise<BlogPost[]> => {
  const posts = await getAllBlogPosts(locale);
  if (locale === "en") return posts;
  return posts.filter((post) => post.lang === locale);
});

export async function getBlogPost(slug: string, locale: Locale) {
  const posts = await getAllBlogPosts(locale);
  const index = posts.findIndex((post) => post.slug === slug);
  if (index < 0) return null;
  const post = posts[index];
  return {
    post,
    prev: posts[index + 1] ?? null,
    next: posts[index - 1] ?? null,
    related: posts.filter((item, i) => i !== index && item.category === post.category).slice(0, 3),
  };
}

/* ---------------------------------- forum --------------------------------- */

export const getForumCategories = cache(async (locale: Locale) => {
  const payload = await tryApi<{ categories?: ApiForumCategory[] }>("/forum/categories", { revalidate: 600 }, {});
  return (payload.categories ?? []).map((category) => ({
    id: category.id,
    label: pick(locale, category.ru, category.en),
  }));
});

/**
 * Where a visitor stands with the community.
 *
 * - `guest` — not signed in, or the session has lapsed;
 * - `outsider` — signed in but has not bought anything yet;
 * - `member` — has bought something, and can read and write.
 *
 * The API is the authority: it knows every purchase path, including the ones
 * the client never sees, so the pages ask rather than guess from the cart.
 */
export type ForumAccess = "guest" | "outsider" | "member";

export const getForumAccess = cache(async (): Promise<ForumAccess> => {
  const payload = await tryApi<{ member?: boolean } | null>("/forum/access", { auth: true, soft: true }, null);
  if (!payload) return "guest";
  return payload.member ? "member" : "outsider";
});

export async function getForumTopics(categoryId?: string) {
  const query = categoryId && categoryId !== "all" ? `?category=${encodeURIComponent(categoryId)}` : "";
  const payload = await tryApi<{ topics?: ApiForumTopic[]; total?: number } | null>(
    `/forum/topics${query}`,
    { auth: true, soft: true },
    null,
  );
  return { topics: payload?.topics ?? [], total: payload?.total ?? payload?.topics?.length ?? 0 };
}

/**
 * Cached per request: the topic page reads it for its metadata and again for
 * its body, and every read counts as a view — without `cache` each visit
 * would be recorded twice.
 */
export const getForumTopic = cache(async (slug: string) => {
  return tryApi<{ topic: ApiForumTopic; posts: ApiForumPost[] } | null>(
    `/forum/topics/${encodeURIComponent(slug)}`,
    { auth: true, soft: true },
    null,
  );
});

/* -------------------------------- giveaways -------------------------------- */

export const getGiveaways = cache(async (): Promise<ApiGiveaway[]> => {
  return tryApi<ApiGiveaway[]>("/giveaways", { auth: true, soft: true }, []);
});

export async function getGiveaway(slug: string): Promise<ApiGiveaway | null> {
  return tryApi<ApiGiveaway | null>(`/giveaways/${encodeURIComponent(slug)}`, { auth: true, soft: true }, null);
}

/* -------------------------------- calendar --------------------------------- */

export const getCalendar = cache(async (locale: Locale) => {
  const events = await tryApi<ApiCalendarEvent[]>("/calendar", { revalidate: 300, tags: ["calendar"] }, []);
  return events.map((event) => ({
    id: event.id,
    title: field(event as unknown as Record<string, string>, "title", locale),
    description: field(event as unknown as Record<string, string>, "description", locale),
    date: event.date,
    type: event.type,
  }));
});
