import Link from "next/link";
import type { ReactNode } from "react";
import { path, type Locale } from "@/lib/i18n";
import type { Block } from "@/lib/blog/markdown";

const INLINE = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g;

function Inline({ text, locale }: { text: string; locale: Locale }) {
  const out: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    const at = match.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const key = `${at}`;
    if (match[1] != null) {
      out.push(
        <strong key={key} className="font-semibold text-ink">
          {match[1]}
        </strong>,
      );
    } else if (match[2] != null) {
      out.push(
        <code key={key} className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[0.9em] text-ink">
          {match[2]}
        </code>,
      );
    } else {
      const [label, href] = [match[3], match[4]];
      const className = "font-medium text-accent underline decoration-accent/40 underline-offset-[3px] hover:decoration-accent";
      out.push(
        href.startsWith("/") ? (
          <Link key={key} href={path(href, locale)} className={className}>
            {label}
          </Link>
        ) : (
          <a key={key} href={href} target="_blank" rel="noopener" className={className}>
            {label}
          </a>
        ),
      );
    }
    last = at + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

/**
 * Text runs at a comfortable reading measure (~80 characters); figures and
 * calls to action take the column's full width so the page uses the screen.
 */
const measure = "max-w-[60rem]";

export function ArticleBody({ blocks, locale }: { blocks: Block[]; locale: Locale }) {
  let h2 = 0;
  return (
    <div className="flex flex-col gap-6 text-[16.5px] leading-[1.75] text-ink-2 sm:text-[17.5px]">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "h2":
            h2 += 1;
            return (
              <h2
                key={index}
                id={block.id}
                className={`${measure} mt-10 flex scroll-mt-28 items-baseline gap-4 text-[clamp(1.6rem,2.8vw,2.25rem)] leading-[1.1] tracking-[-0.03em] text-ink`}
              >
                <span className="font-mono text-[0.5em] font-medium tracking-[0.1em] text-accent tabular-nums">
                  {String(h2).padStart(2, "0")}
                </span>
                <span>{block.text}</span>
              </h2>
            );
          case "h3":
            return (
              <h3 key={index} id={block.id} className={`${measure} mt-4 scroll-mt-28 text-[22px] leading-snug tracking-[-0.015em] text-ink`}>
                {block.text}
              </h3>
            );
          case "ul":
          case "ol": {
            const List = block.type === "ul" ? "ul" : "ol";
            return (
              <List
                key={index}
                className={`${measure} flex flex-col gap-3 pl-6 marker:text-accent ${block.type === "ul" ? "list-disc" : "list-decimal"}`}
              >
                {block.items.map((item, i) => (
                  <li key={i} className="pl-1.5">
                    <Inline text={item} locale={locale} />
                  </li>
                ))}
              </List>
            );
          }
          case "quote":
            return (
              <blockquote
                key={index}
                className={`${measure} rounded-r-lg border-l-[3px] border-accent bg-accent-soft/60 py-5 pr-6 pl-6 text-[17px] text-ink`}
              >
                <Inline text={block.text} locale={locale} />
              </blockquote>
            );
          case "img":
            return (
              <figure key={index} className="my-4">
                <div className="overflow-hidden rounded-xl border border-line bg-surface-inset shadow-md">
                  {/* Plain img: the files are pre-cut to 1600×900, so the box is reserved up front. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={block.src} alt={block.alt} width={1600} height={900} loading="lazy" decoding="async" className="aspect-video w-full object-cover" />
                </div>
                {block.caption && <figcaption className="mt-3 text-[13px] leading-snug text-muted">{block.caption}</figcaption>}
              </figure>
            );
          case "cta": {
            const external = !block.href.startsWith("/");
            const className =
              "group inline-flex items-center gap-3 self-start rounded-full bg-accent px-6 py-3 text-[15px] font-semibold text-on-accent shadow-xs transition-[background-color,box-shadow,transform] duration-200 hover:-translate-y-px hover:bg-accent-strong hover:shadow-glow";
            const arrow = (
              <span aria-hidden className="transition-transform duration-200 group-hover:translate-x-0.5">
                {external ? "↗" : "→"}
              </span>
            );
            return external ? (
              <a key={index} href={block.href} target="_blank" rel="noopener" className={className}>
                {block.label}
                {arrow}
              </a>
            ) : (
              <Link key={index} href={path(block.href, locale)} className={className}>
                {block.label}
                {arrow}
              </Link>
            );
          }
          default:
            return (
              <p key={index} className={measure}>
                <Inline text={block.text} locale={locale} />
              </p>
            );
        }
      })}
    </div>
  );
}

type Heading = Extract<Block, { id: string }>;

export function headingsOf(blocks: Block[]): Heading[] {
  return blocks.filter((block): block is Heading => block.type === "h2");
}

/** Contents list: a sticky rail beside the text on wide screens, a box above it on phones. */
export function TableOfContents({ blocks, label, variant }: { blocks: Block[]; label: string; variant: "rail" | "box" }) {
  const headings = headingsOf(blocks);
  if (headings.length < 3) return null;
  return (
    <nav aria-label={label} className={variant === "box" ? "rounded-lg border border-line bg-surface p-5" : ""}>
      <p className="eyebrow">{label}</p>
      <ol className={`mt-4 flex flex-col ${variant === "rail" ? "gap-0.5 border-l border-line" : "gap-2"}`}>
        {headings.map((heading, i) => (
          <li key={heading.id}>
            <a
              href={`#${heading.id}`}
              className={
                variant === "rail"
                  ? "-ml-px flex gap-3 border-l border-transparent py-1.5 pl-4 text-[13.5px] leading-snug text-ink-3 transition-colors hover:border-accent hover:text-ink"
                  : "flex gap-3 text-[14.5px] text-ink-2 hover:text-accent"
              }
            >
              <span className="font-mono text-[11px] leading-[1.9] text-muted tabular-nums">{String(i + 1).padStart(2, "0")}</span>
              {heading.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
