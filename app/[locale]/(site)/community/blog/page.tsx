import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Newspaper } from "lucide-react";
import { Badge, ChipLink } from "@/components/primitives/badge";
import { ButtonLink } from "@/components/primitives/button";
import { Breadcrumbs } from "@/components/primitives/navigation";
import { Container } from "@/components/primitives/surface";
import { Reveal, RevealGroup } from "@/components/motion/reveal";
import { EmptyState } from "@/components/primitives/states";
import { PostCover } from "@/components/blog/post-cover";
import { getBlogPosts, type BlogPost } from "@/lib/api/public";
import { formatDate, getDictionary, path, plural, type Locale } from "@/lib/i18n";
import { blogIndexCopy, indexJsonLd, indexMetadata, jsonLdHtml } from "@/lib/blog/seo";
import { coursesPublic } from "@/lib/visibility";
import { cn } from "@/lib/utils";

export const revalidate = 600;

const by = <T,>(locale: Locale, ru: T, en: T, ukr: T): T => (locale === "en" ? en : locale === "ukr" ? ukr : ru);

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ category?: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const { category } = await searchParams;
  return indexMetadata(locale as Locale, Boolean(category));
}

export default async function BlogPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ category?: string }>;
}) {
  const { locale: raw } = await params;
  const { category } = await searchParams;
  const locale = raw as Locale;
  const d = getDictionary(locale);

  // The header's language switcher is the way to other languages; the
  // journal lists only what is written in the one being read.
  const all = await getBlogPosts(locale);
  const counts = new Map<string, number>();
  for (const post of all) counts.set(post.category, (counts.get(post.category) ?? 0) + 1);
  const categories = [...counts.keys()];
  const posts = category ? all.filter((post) => post.category === category) : all;
  const [lead, ...rest] = posts;
  const wide = rest.slice(0, 2);
  const grid = rest.slice(2);
  /** Issue number: the oldest article is №001. */
  const issue = (post: BlogPost) => all.length - all.indexOf(post);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(indexJsonLd(all, locale))} />

      <section className="relative isolate overflow-hidden border-b border-line">
        <div
          aria-hidden
          className="hairline-grid pointer-events-none absolute inset-0 -z-10 opacity-40 [mask-image:radial-gradient(70%_80%_at_75%_0%,black,transparent)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -top-40 right-[-10%] -z-10 h-[520px] w-[620px] rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--accent)_22%,transparent),transparent)] blur-2xl"
        />
        <Container size="wide" className="pt-8">
          <Breadcrumbs
            label={d.common.breadcrumb}
            items={[{ label: d.brand.name, href: path("/", locale) }, { label: d.community.blogTitle }]}
          />
        </Container>
        <Container size="wide" className="grid gap-10 pt-10 pb-14 lg:grid-cols-[1fr_auto] lg:items-end lg:pb-16">
          <div>
            <p className="eyebrow">{d.community.blogTitle}</p>
            <h1 className="mt-5 max-w-4xl text-[clamp(2.5rem,7vw,5.25rem)] leading-[1.02] tracking-[-0.045em]">
              {by(locale, "Журнал об ИИ", "The AI journal,", "Журнал про ШІ")}{" "}
              <span className="mark">{by(locale, "без воды", "no fluff", "без води")}</span>
            </h1>
            <p className="mt-6 max-w-2xl text-[16.5px] leading-relaxed text-ink-2">{blogIndexCopy(locale).description}</p>
          </div>
          {all.length > 0 && (
            <div>
              <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-line bg-line lg:w-[360px]">
                {[
                  [String(all.length), plural(all.length, locale, by(locale, ["материал", "материала", "материалов"], ["article", "articles", "articles"], ["матеріал", "матеріали", "матеріалів"]))],
                  [String(categories.length), plural(categories.length, locale, by(locale, ["тема", "темы", "тем"], ["topic", "topics", "topics"], ["тема", "теми", "тем"]))],
                  [formatDate(all[0].date, locale, { day: "numeric", month: "short" }), by(locale, "свежий выпуск", "latest issue", "свіжий випуск")],
                ].map(([value, label]) => (
                  <div key={label} className="bg-surface/80 px-4 py-4 backdrop-blur">
                    <dt className="text-[11.5px] leading-tight text-muted">{label}</dt>
                    <dd className="mt-1.5 font-display text-[22px] font-extrabold tracking-tight whitespace-nowrap text-ink tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </Container>
      </section>

      {posts.length === 0 ? (
        <Container size="wide" className="py-20">
          <EmptyState
            icon={<Newspaper className="h-5 w-5" aria-hidden />}
            title={d.states.emptyTitle}
            body={by(
              locale,
              "В этой теме пока нет материалов — загляните в другие.",
              "Nothing in this topic yet — have a look at the others.",
              "У цій темі поки немає матеріалів — зазирніть в інші.",
            )}
          />
        </Container>
      ) : (
        <>
          <Container size="wide" className="pt-8 pb-10">
            <nav aria-label={by(locale, "Темы", "Topics", "Теми")} className="scroll-x no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
              <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
                <ChipLink href={path("/community/blog", locale)} active={!category} count={all.length}>
                  {d.common.all}
                </ChipLink>
                {categories.map((item) => (
                  <ChipLink
                    key={item}
                    href={path(`/community/blog?category=${encodeURIComponent(item)}`, locale)}
                    active={category === item}
                    count={counts.get(item)}
                  >
                    {item}
                  </ChipLink>
                ))}
              </div>
            </nav>
          </Container>

          {lead && (
            <Container size="wide" className="pb-6">
              <Reveal>
                <article className="group relative grid overflow-hidden rounded-xl border border-line bg-surface shadow-sm transition-[border-color,box-shadow] duration-300 hover:border-line-3 hover:shadow-lg lg:grid-cols-[1.25fr_1fr]">
                  <PostCover
                    image={lead.cover}
                    alt={lead.coverAlt ?? ""}
                    slug={lead.slug}
                    category={lead.category}
                    index={issue(lead)}
                    size="lg"
                    className="aspect-[16/10] transition-transform duration-700 ease-[var(--ease-out-quart)] group-hover:scale-[1.03] lg:aspect-auto lg:min-h-[440px]"
                  />
                  <div className="relative flex flex-col bg-surface p-7 sm:p-10">
                    <div className="flex items-center gap-3">
                      <Badge tone="accent">{lead.category}</Badge>
                      {!category && (
                        <span className="text-[12px] font-medium tracking-[0.14em] text-muted uppercase">
                          {by(locale, "Главное", "Featured", "Головне")}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-6 text-[clamp(1.75rem,3.2vw,2.6rem)] leading-[1.05] tracking-[-0.03em]">
                      <Link href={path(`/community/blog/${lead.slug}`, locale)} className="after:absolute after:inset-0 after:content-['']">
                        {lead.title}
                      </Link>
                    </h2>
                    <p className="mt-5 text-[15.5px] leading-relaxed text-ink-2">{lead.excerpt}</p>
                    <div className="mt-auto flex items-center justify-between gap-4 pt-8">
                      <Meta post={lead} locale={locale} minRead={d.common.minRead} />
                      <span className="inline-flex items-center gap-2 text-[14px] font-medium text-ink transition-colors group-hover:text-accent">
                        {by(locale, "Читать", "Read", "Читати")}
                        <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
                      </span>
                    </div>
                  </div>
                </article>
              </Reveal>
            </Container>
          )}

          {wide.length > 0 && (
            <Container size="wide" className="pb-6">
              <RevealGroup className="grid gap-6 md:grid-cols-2">
                {wide.map((item) => (
                  <PostCard key={item.id} post={item} issue={issue(item)} locale={locale} minRead={d.common.minRead} size="lg" />
                ))}
              </RevealGroup>
            </Container>
          )}

          {grid.length > 0 && (
            <Container size="wide" className="pb-20">
              <RevealGroup className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {grid.map((item) => (
                  <PostCard key={item.id} post={item} issue={issue(item)} locale={locale} minRead={d.common.minRead} />
                ))}
              </RevealGroup>
            </Container>
          )}
        </>
      )}

      <Container size="wide" className="pb-24">
        <Reveal>
          <div className="relative isolate overflow-hidden rounded-xl border border-line bg-surface px-7 py-12 sm:px-12 sm:py-16">
            <div aria-hidden className="hairline-grid absolute inset-0 -z-10 opacity-40 [mask-image:radial-gradient(60%_90%_at_100%_100%,black,transparent)]" />
            <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
              <div>
                <p className="eyebrow">{by(locale, "От чтения к делу", "From reading to doing", "Від читання до справи")}</p>
                <h2 className="mt-4 max-w-2xl text-[clamp(1.7rem,3.4vw,2.6rem)] leading-[1.05] tracking-[-0.03em]">
                  {by(
                    locale,
                    "Хотите не читать про ИИ, а внедрять его?",
                    "Rather build with AI than read about it?",
                    "Хочете не читати про ШІ, а впроваджувати його?",
                  )}
                </h2>
                <p className="mt-4 max-w-xl text-[15.5px] leading-relaxed text-ink-2">
                  {by(
                    locale,
                    "Курсы, готовые агенты, воркфлоу и скиллы для Claude — всё, что мы описываем в журнале, можно взять и запустить у себя.",
                    "Courses, ready-made agents, workflows and Claude skills — everything this journal covers, ready to run on your side.",
                    "Курси, готові агенти, воркфлоу та скіли для Claude — усе, про що пишемо в журналі, можна взяти й запустити у себе.",
                  )}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                {coursesPublic() && (
                  <ButtonLink href={path("/learn", locale)} size="lg">
                    {d.nav.catalog}
                  </ButtonLink>
                )}
                <ButtonLink href={path("/store", locale)} size="lg" variant={coursesPublic() ? "secondary" : "primary"}>
                  {d.nav.store}
                </ButtonLink>
              </div>
            </div>
          </div>
        </Reveal>
      </Container>
    </>
  );
}

function Meta({ post, locale, minRead, className }: { post: BlogPost; locale: Locale; minRead: string; className?: string }) {
  return (
    <p className={cn("flex items-center gap-3 text-[12.5px] text-muted tabular-nums", className)}>
      <time dateTime={post.date}>{formatDate(post.date, locale, { day: "numeric", month: "short", year: "numeric" })}</time>
      <span className="h-3 w-px bg-line-2" aria-hidden />
      <span>
        {post.readMinutes} {minRead}
      </span>
    </p>
  );
}

function PostCard({
  post,
  issue,
  locale,
  minRead,
  size = "md",
}: {
  post: BlogPost;
  issue: number;
  locale: Locale;
  minRead: string;
  size?: "md" | "lg";
}) {
  const large = size === "lg";
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-xs transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-line-3 hover:shadow-md">
      <div className="overflow-hidden">
        <PostCover
          image={post.cover}
          alt={post.coverAlt ?? ""}
          slug={post.slug}
          category={post.category}
          index={issue}
          className={cn(
            "transition-transform duration-700 ease-[var(--ease-out-quart)] group-hover:scale-[1.04]",
            large ? "aspect-[16/8]" : "aspect-[16/9]",
          )}
        />
      </div>
      <div className={cn("flex flex-1 flex-col", large ? "p-7" : "p-5")}>
        <p className="eyebrow">{post.category}</p>
        <h3 className={cn("mt-3 leading-snug tracking-[-0.015em]", large ? "text-[22px]" : "text-[17.5px]")}>
          <Link href={path(`/community/blog/${post.slug}`, locale)} className="after:absolute after:inset-0 after:content-['']">
            {post.title}
          </Link>
        </h3>
        <p className={cn("mt-3 leading-relaxed text-ink-3", large ? "line-clamp-3 text-[14.5px]" : "line-clamp-2 text-[13.5px]")}>
          {post.excerpt}
        </p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-6">
          <Meta post={post} locale={locale} minRead={minRead} />
          <ArrowUpRight
            className="h-4 w-4 shrink-0 text-line-3 transition-[color,transform] duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
            aria-hidden
          />
        </div>
      </div>
    </article>
  );
}
