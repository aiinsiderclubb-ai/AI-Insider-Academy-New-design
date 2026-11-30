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

export function ArticleBody({ blocks, locale }: { blocks: Block[]; locale: Locale }) {
  return (
    <div className="prose-body mt-8 flex flex-col gap-5 text-[16.5px]">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "h2":
            return (
              <h2
                key={index}
                id={block.id}
                className="mt-6 scroll-mt-24 text-[clamp(1.4rem,2.6vw,1.75rem)] leading-tight tracking-[-0.02em] text-ink"
              >
                {block.text}
              </h2>
            );
          case "h3":
            return (
              <h3 key={index} id={block.id} className="mt-2 scroll-mt-24 text-[19px] leading-snug text-ink">
                {block.text}
              </h3>
            );
          case "ul":
          case "ol": {
            const List = block.type === "ul" ? "ul" : "ol";
            return (
              <List
                key={index}
                className={`flex flex-col gap-2.5 pl-5 marker:text-accent ${block.type === "ul" ? "list-disc" : "list-decimal"}`}
              >
                {block.items.map((item, i) => (
                  <li key={i} className="pl-1">
                    <Inline text={item} locale={locale} />
                  </li>
                ))}
              </List>
            );
          }
          case "quote":
            return (
              <blockquote key={index} className="border-l-[3px] border-accent pl-5 text-[17px] text-ink">
                <Inline text={block.text} locale={locale} />
              </blockquote>
            );
          default:
            return (
              <p key={index}>
                <Inline text={block.text} locale={locale} />
              </p>
            );
        }
      })}
    </div>
  );
}

export function TableOfContents({ blocks, label }: { blocks: Block[]; label: string }) {
  const headings = blocks.filter((block): block is Extract<Block, { id: string }> => block.type === "h2");
  if (headings.length < 3) return null;
  return (
    <nav aria-label={label} className="mt-8 rounded-lg border border-line bg-surface p-5">
      <p className="eyebrow">{label}</p>
      <ol className="mt-3 flex list-decimal flex-col gap-1.5 pl-5 text-[14.5px] marker:text-muted">
        {headings.map((heading) => (
          <li key={heading.id}>
            <a href={`#${heading.id}`} className="text-ink-2 hover:text-accent">
              {heading.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
