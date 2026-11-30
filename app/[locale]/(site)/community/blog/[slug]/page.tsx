import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, Clock3 } from "lucide-react";
import { Badge } from "@/components/primitives/badge";
import { Breadcrumbs } from "@/components/primitives/navigation";
import { ButtonLink } from "@/components/primitives/button";
import { Container, SectionHead } from "@/components/primitives/surface";
import { Note } from "@/components/primitives/states";
import { pick } from "@/content/locale";
import { getBlogPost } from "@/lib/api/public";
import { formatDate, getDictionary, path, type Locale } from "@/lib/i18n";
import { coursesPublic } from "@/lib/visibility";
import { ArticleBody, TableOfContents, headingsOf } from "@/components/blog/article-body";
import { PostCover } from "@/components/blog/post-cover";
import { parseBody } from "@/lib/blog/markdown";
import { jsonLdHtml, postJsonLd, postMetadata } from "@/lib/blog/seo";

export const revalidate = 600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const data = await getBlogPost(slug, locale as Locale);
  if (!data) return {};
  return postMetadata(data.post, locale as Locale);
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  const d = getDictionary(locale);

  const data = await getBlogPost(slug, locale);
  if (!data) notFound();
  const { post, prev, next, related } = data;

  const mismatched = locale !== "en" && post.lang !== locale;
  const blocks = post.body ? parseBody(post.body) : [];
  const jsonLd = postJsonLd(post, locale, { blog: d.community.blogTitle, home: d.brand.name });

  const toc = pick(locale, "Содержание", "Contents");
  const hasToc = headingsOf(blocks).length >= 3;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(jsonLd)} />

      <header className="relative isolate overflow-hidden">
        <div
          aria-hidden
          className="hairline-grid pointer-events-none absolute inset-0 -z-10 opacity-35 [mask-image:radial-gradient(70%_90%_at_80%_0%,black,transparent)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -top-48 right-[-8%] -z-10 h-[560px] w-[680px] rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--accent)_20%,transparent),transparent)] blur-2xl"
        />
        <Container size="wide" className="pt-8">
          <Breadcrumbs
            label={d.common.breadcrumb}
            items={[
              { label: d.community.blogTitle, href: path("/community/blog", locale) },
              { label: post.category, href: path(`/community/blog?category=${encodeURIComponent(post.category)}`, locale) },
              { label: post.title },
            ]}
          />
        </Container>
        <Container size="wide" className="pt-10 pb-10">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-muted">
            <Badge tone="accent">{post.category}</Badge>
            <span className="flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden />
              <time dateTime={post.date}>{formatDate(post.date, locale)}</time>
            </span>
            {post.updated && post.updated !== post.date && (
              <span>
                {pick(locale, "Обновлено", "Updated")} <time dateTime={post.updated}>{formatDate(post.updated, locale)}</time>
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <Clock3 className="h-3.5 w-3.5" aria-hidden />
              {post.readMinutes} {d.common.minRead}
            </span>
            {mismatched && <Badge tone="outline">{post.lang === "ukr" ? "Українська" : "Русский"}</Badge>}
          </div>
          <h1 className="mt-7 max-w-[18ch] text-[clamp(2.4rem,6vw,5.25rem)] leading-[1.02] tracking-[-0.045em] lg:max-w-[22ch]">
            {post.title}
          </h1>
          <p className="mt-7 max-w-4xl text-[clamp(1.05rem,1.6vw,1.3rem)] leading-relaxed text-ink-2">{post.excerpt}</p>
        </Container>
      </header>

      <Container size="wide">
        {post.cover ? (
          <figure className="overflow-hidden rounded-xl border border-line bg-surface-inset shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={post.cover}
              alt={post.coverAlt ?? post.title}
              width={1600}
              height={900}
              fetchPriority="high"
              className="aspect-video w-full object-cover lg:aspect-[21/9]"
            />
          </figure>
        ) : (
          <PostCover slug={post.slug} category={post.category} size="lg" className="aspect-[16/7] rounded-xl border border-line lg:aspect-[21/7]" />
        )}
      </Container>

      <Container size="wide" className="pt-12 pb-16 lg:pt-16">
        <div className={hasToc ? "grid gap-12 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-16" : ""}>
          {hasToc && (
            <aside className="hidden lg:block">
              <div className="sticky top-28">
                <TableOfContents blocks={blocks} label={toc} variant="rail" />
                {post.tags.length > 0 && (
                  <ul className="mt-8 flex flex-wrap gap-2 border-t border-line pt-6" aria-label={pick(locale, "Темы", "Topics")}>
                    {post.tags.map((tag) => (
                      <li key={tag}>
                        <Badge tone="outline">{tag}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </aside>
          )}

          <article className="min-w-0">
            {mismatched && (
              <Note tone="warning" className="mb-8 max-w-[60rem]">
                {post.lang === "ukr"
                  ? pick(
                      locale,
                      "Материал опубликован на украинском — перевод в работе.",
                      "This piece is published in Ukrainian; a translation is in progress.",
                    )
                  : "Матеріал опубліковано російською — переклад у роботі."}
              </Note>
            )}

            {blocks.length > 0 ? (
              <>
                {hasToc && (
                  <div className="mb-10 lg:hidden">
                    <TableOfContents blocks={blocks} label={toc} variant="box" />
                  </div>
                )}
                <ArticleBody blocks={blocks} locale={locale} />
                {post.tags.length > 0 && (
                  <ul className={`mt-12 flex flex-wrap gap-2 ${hasToc ? "lg:hidden" : ""}`} aria-label={pick(locale, "Темы", "Topics")}>
                    {post.tags.map((tag) => (
                      <li key={tag}>
                        <Badge tone="outline">{tag}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <div className="max-w-[60rem] rounded-lg border border-dashed border-line-2 bg-surface-2 p-6">
                <p className="font-display text-[17px] font-extrabold tracking-tight text-ink">
                  {pick(locale, "Полный текст готовится", "The full text is in preparation")}
                </p>
                <p className="mt-2 max-w-lg text-[13.5px] leading-relaxed text-ink-3">
                  {pick(
                    locale,
                    "Материал перенесён из старой редакции: лид уже здесь, развёрнутая версия появится после редактуры.",
                    "Migrated from the previous edition: the lead is here, the long version follows after editing.",
                  )}
                </p>
                <ButtonLink
                  href={path(coursesPublic() ? "/learn" : "/store", locale)}
                  variant="secondary"
                  size="sm"
                  className="mt-5"
                >
                  {coursesPublic() ? d.nav.catalog : d.nav.store}
                </ButtonLink>
              </div>
            )}

            <nav
              className="mt-16 grid gap-4 border-t border-line pt-8 sm:grid-cols-2"
              aria-label={pick(locale, "Соседние материалы", "Adjacent articles")}
            >
              {prev ? (
                <Link
                  href={path(`/community/blog/${prev.slug}`, locale)}
                  className="group flex flex-col gap-2 rounded-lg border border-line bg-surface p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-line-3"
                >
                  <span className="flex items-center gap-2 text-[12px] tracking-[0.12em] text-muted uppercase">
                    <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden />
                    {pick(locale, "Раньше", "Earlier")}
                  </span>
                  <span className="text-[15.5px] leading-snug font-medium text-ink">{prev.title}</span>
                </Link>
              ) : (
                <span className="hidden sm:block" />
              )}
              {next && (
                <Link
                  href={path(`/community/blog/${next.slug}`, locale)}
                  className="group flex flex-col items-end gap-2 rounded-lg border border-line bg-surface p-5 text-right transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-line-3"
                >
                  <span className="flex items-center gap-2 text-[12px] tracking-[0.12em] text-muted uppercase">
                    {pick(locale, "Новее", "Newer")}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </span>
                  <span className="text-[15.5px] leading-snug font-medium text-ink">{next.title}</span>
                </Link>
              )}
            </nav>
          </article>
        </div>
      </Container>

      {related.length > 0 && (
        <Container size="wide" className="pb-24">
          <SectionHead eyebrow={post.category} title={d.store.related} as="h2" />
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <li key={item.id}>
                <Link
                  href={path(`/community/blog/${item.slug}`, locale)}
                  className="group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-line-3 hover:shadow-md"
                >
                  <div className="overflow-hidden">
                    <PostCover
                      image={item.cover}
                      slug={item.slug}
                      category={item.category}
                      className="aspect-[16/9] transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="eyebrow">{item.category}</p>
                    <p className="mt-3 text-[16.5px] leading-snug font-medium text-ink">{item.title}</p>
                    <p className="mt-auto pt-5 text-[12.5px] text-muted">
                      {formatDate(item.date, locale, { day: "numeric", month: "short", year: "numeric" })}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      )}
    </>
  );
}
