import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import blog from "@/content/data/blog.json";
import { anchorId, parseBody, plainText, readingMinutes } from "@/lib/blog/markdown";

/**
 * The journal is what search engines read most of the site by. These checks
 * keep every published article renderable and every link in it pointing
 * somewhere real.
 */
type Post = (typeof blog.blogPosts)[number] & { content?: string; contentEn?: string; tags?: string[]; tagsEn?: string[]; cover?: string };
const inPublic = (src: string) => existsSync(path.join(process.cwd(), "public", src));
const posts = blog.blogPosts as Post[];
const written = posts.filter((post) => post.content || post.contentEn);

describe("blog body format", () => {
  it("parses headings, lists, quotes and paragraphs", () => {
    const blocks = parseBody("Intro **bold**.\n\n## What it is\n\n### Sub\n\n- one\n- two\n\n1. first\n2. second\n\n> quoted\n> on two lines");
    expect(blocks.map((block) => block.type)).toEqual(["p", "h2", "h3", "ul", "ol", "quote"]);
    expect(blocks[1]).toMatchObject({ text: "What it is", id: "what-it-is" });
    expect(blocks[5]).toMatchObject({ text: "quoted on two lines" });
  });

  it("makes Cyrillic anchors and counts reading time on plain text", () => {
    expect(anchorId("Что такое Gemini 4 Carbon")).toBe("что-такое-gemini-4-carbon");
    expect(plainText("[link](https://x.y) and **bold**")).toBe("link and bold");
    expect(readingMinutes(Array(900).fill("слово").join(" "))).toBe(5);
  });
});

describe("published articles", () => {
  it("exist and have unique slugs", () => {
    expect(written.length).toBeGreaterThan(0);
    expect(new Set(posts.map((post) => post.slug)).size).toBe(posts.length);
  });

  it("covers point at files that ship", () => {
    for (const post of written) if (post.cover) expect(inPublic(post.cover), post.cover).toBe(true);
  });

  it.each(written.map((post) => [post.slug, post] as const))("%s is ready for search", (_, post) => {
    for (const [body, title, excerpt, tags] of [
      [post.content, post.title, post.excerpt, post.tags],
      [post.contentEn, post.titleEn, post.excerptEn, post.tagsEn],
    ] as const) {
      if (!body) continue;
      expect(title.length, "title").toBeLessThanOrEqual(75);
      expect(excerpt.length, "description").toBeGreaterThanOrEqual(80);
      expect(excerpt.length, "description").toBeLessThanOrEqual(170);
      expect(tags?.length ?? 0, "tags").toBeGreaterThan(0);
      const blocks = parseBody(body);
      expect(blocks.filter((block) => block.type === "h2").length, "sections").toBeGreaterThanOrEqual(3);
      expect(blocks.some((block) => block.type === "h2" && block.text === title), "h1 is not repeated").toBe(false);
      expect(plainText(body).split(/\s+/).length, "words").toBeGreaterThan(500);
      const ids = blocks.flatMap((block) => ("id" in block ? [block.id] : []));
      expect(new Set(ids).size, "unique anchors").toBe(ids.length);
      for (const block of blocks) {
        if (block.type !== "img") continue;
        expect(inPublic(block.src), block.src).toBe(true);
        expect(block.alt.length, "image alt").toBeGreaterThan(10);
      }
      for (const [, href] of body.replace(/!\[[^\]]*\]\([^)]*\)/g, "").matchAll(/\]\(([^)\s]+)\)/g)) {
        expect(href, "links are absolute https or site paths").toMatch(/^(https:\/\/|\/(store|learn|community|plans|mentors)\b)/);
      }
    }
  });
});
