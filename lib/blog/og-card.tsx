import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/**
 * The share card of the journal: what a link to an article looks like in
 * Telegram, X, Slack and in Google Discover. Drawn from the article itself so
 * every post has its own card without anyone making one by hand.
 *
 * Satori reads TTF/OTF, not the woff2 the site ships, so static instances of
 * the same two families live in assets/og (made with fontTools from
 * app/fonts; OFL licences alongside).
 */
export const ogSize = { width: 1200, height: 630 };

const fonts = Promise.all([
  readFile(join(process.cwd(), "assets/og/geologica-800.ttf")),
  readFile(join(process.cwd(), "assets/og/golos-text-500.ttf")),
]);

export async function ogCard({ eyebrow, title, footer }: { eyebrow: string; title: string; footer: string }) {
  const [display, sans] = await fonts;
  const size = title.length > 70 ? 58 : title.length > 44 ? 68 : 80;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "#0a0908",
          backgroundImage: "radial-gradient(circle at 92% 8%, rgba(255,122,26,0.28), rgba(10,9,8,0) 46%)",
          color: "#ffffff",
          fontFamily: "Golos",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 28, color: "#ff7a1a", letterSpacing: 1 }}>
          <div style={{ width: 14, height: 14, borderRadius: 7, background: "#ff7a1a" }} />
          {eyebrow.toUpperCase()}
        </div>
        <div
          style={{
            display: "flex",
            fontFamily: "Geologica",
            fontSize: size,
            lineHeight: 1.04,
            letterSpacing: -2,
            maxWidth: 1040,
          }}
        >
          {title}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, color: "rgba(255,255,255,0.62)" }}>
          <span>{footer}</span>
          <span style={{ color: "#ffffff" }}>myinsideracademy.com</span>
        </div>
      </div>
    ),
    {
      ...ogSize,
      // Cards change only when a title does; crawlers and messengers may keep them a day.
      headers: { "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800" },
      fonts: [
        { name: "Geologica", data: display, weight: 800, style: "normal" },
        { name: "Golos", data: sans, weight: 500, style: "normal" },
      ],
    },
  );
}
