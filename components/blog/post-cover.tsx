import { cn } from "@/lib/utils";

/**
 * Generative cover art for journal cards.
 *
 * Posts carry no images, and a grid of identical text boxes reads as a list,
 * not a magazine. Each article gets a drawing instead: the motif follows its
 * topic (a network for agents, a horizon grid for automation, a waveform for
 * voice, orbits for models), and the details — glow position, rotation, node
 * layout — come from a hash of the slug, so every cover is different yet
 * stable between renders. Colours are the theme's tokens, so the art follows
 * light and dark.
 */

type Motif = "network" | "horizon" | "wave" | "orbit" | "stack";

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Small deterministic generator, so a cover is the same on every render. */
function rng(seed: number) {
  let s = seed || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 10000) / 10000;
  };
}

function motifFor(category: string, seed: number): Motif {
  const c = category.toLowerCase();
  if (/агент|agent/.test(c)) return "network";
  if (/автомат|automat|crm|інтеграц|integrat|n8n|бизнес|бізнес|business|лідоген|lead/.test(c)) return "horizon";
  if (/voice|голос/.test(c)) return "wave";
  if (/нейросет|model|кастомн|custom|mcp|skill/.test(c)) return "orbit";
  if (/контент|content|чатбот|chatbot|academy/.test(c)) return "stack";
  return (["network", "horizon", "wave", "orbit", "stack"] as const)[seed % 5];
}

const W = 400;
const H = 250;

export function PostCover({
  slug,
  category,
  index,
  className,
  size = "md",
  image,
  alt = "",
}: {
  /** A real lead image, when the article has one; the drawing is the fallback. */
  image?: string | null;
  alt?: string;
  slug: string;
  category: string;
  /** Issue number shown in the corner, like a magazine. */
  index?: number;
  className?: string;
  size?: "md" | "lg";
}) {
  const seed = hash(slug);
  const rand = rng(seed);
  const motif = motifFor(category, seed);
  const id = `c${seed.toString(36)}`;

  if (image) {
    return (
      <div className={cn("relative isolate overflow-hidden bg-surface-inset", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt={alt} width={1600} height={900} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_60%,color-mix(in_oklab,var(--surface-inset)_70%,transparent))]" />
        {typeof index === "number" && (
          <span className="absolute top-4 right-4 rounded-full bg-black/55 px-2 py-0.5 font-mono text-[10.5px] tracking-[0.18em] text-white/85 tabular-nums backdrop-blur">
            №{String(index).padStart(3, "0")}
          </span>
        )}
      </div>
    );
  }
  const gx = 20 + rand() * 60;
  const gy = 15 + rand() * 50;

  return (
    <div
      aria-hidden
      className={cn("relative isolate overflow-hidden bg-surface-inset", className)}
      style={{
        backgroundImage: `radial-gradient(circle at ${gx}% ${gy}%, color-mix(in oklab, var(--accent) 34%, transparent), transparent 58%)`,
      }}
    >
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id={`${id}-fade`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="1" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
          <pattern id={`${id}-dots`} width="16" height="16" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="0.9" fill="var(--line-3)" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill={`url(#${id}-dots)`} opacity="0.55" />
        {motif === "network" && <Network rand={rand} />}
        {motif === "horizon" && <Horizon rand={rand} fade={`${id}-fade`} />}
        {motif === "wave" && <Wave rand={rand} />}
        {motif === "orbit" && <Orbit rand={rand} />}
        {motif === "stack" && <Stack rand={rand} />}
      </svg>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_55%,color-mix(in_oklab,var(--surface-inset)_85%,transparent))]" />
      {typeof index === "number" && (
        <span
          className={cn(
            "absolute top-4 right-4 font-mono tracking-[0.18em] text-ink-3 tabular-nums",
            size === "lg" ? "text-[12px]" : "text-[10.5px]",
          )}
        >
          №{String(index).padStart(3, "0")}
        </span>
      )}
    </div>
  );
}

function Network({ rand }: { rand: () => number }) {
  const nodes = Array.from({ length: 11 }, () => ({ x: 30 + rand() * 340, y: 25 + rand() * 200, r: 2 + rand() * 3 }));
  const hub = { x: 140 + rand() * 120, y: 90 + rand() * 70 };
  return (
    <g>
      {nodes.map((n, i) => (
        <line key={`h${i}`} x1={hub.x} y1={hub.y} x2={n.x} y2={n.y} stroke="var(--line-3)" strokeWidth="0.8" />
      ))}
      {nodes.slice(0, 6).map((n, i) => {
        const m = nodes[(i * 3 + 4) % nodes.length];
        return <line key={`e${i}`} x1={n.x} y1={n.y} x2={m.x} y2={m.y} stroke="var(--accent)" strokeOpacity="0.35" strokeWidth="0.8" strokeDasharray="3 4" />;
      })}
      {nodes.map((n, i) => (
        <circle key={i} cx={n.x} cy={n.y} r={n.r} fill="var(--surface-3)" stroke="var(--ink-3)" strokeWidth="0.8" />
      ))}
      <circle cx={hub.x} cy={hub.y} r="22" fill="none" stroke="var(--accent)" strokeOpacity="0.35" />
      <circle cx={hub.x} cy={hub.y} r="9" fill="var(--accent)" />
    </g>
  );
}

function Horizon({ rand, fade }: { rand: () => number; fade: string }) {
  const horizon = 120 + rand() * 30;
  const vx = 120 + rand() * 160;
  const sun = 26 + rand() * 18;
  return (
    <g>
      <circle cx={vx} cy={horizon} r={sun} fill={`url(#${fade})`} opacity="0.9" />
      {Array.from({ length: 5 }, (_, i) => (
        <rect key={`s${i}`} x={vx - sun} y={horizon - sun * 0.55 + i * sun * 0.13} width={sun * 2} height={1.6 + i * 0.6} fill="var(--surface-inset)" />
      ))}
      <line x1="0" y1={horizon} x2={W} y2={horizon} stroke="var(--line-3)" />
      {Array.from({ length: 15 }, (_, i) => {
        const x = -200 + i * 57;
        return <line key={`v${i}`} x1={vx} y1={horizon} x2={x} y2={H} stroke="var(--line-3)" strokeWidth="0.8" />;
      })}
      {Array.from({ length: 6 }, (_, i) => {
        const y = horizon + Math.pow((i + 1) / 6, 2) * (H - horizon);
        return <line key={`h${i}`} x1="0" y1={y} x2={W} y2={y} stroke="var(--line-3)" strokeWidth="0.8" />;
      })}
    </g>
  );
}

function Wave({ rand }: { rand: () => number }) {
  const bars = 46;
  const phase = rand() * 6;
  return (
    <g>
      {Array.from({ length: bars }, (_, i) => {
        const t = i / (bars - 1);
        const env = Math.sin(t * Math.PI);
        const h = 8 + env * (40 + 70 * Math.abs(Math.sin(i * 0.55 + phase) * Math.cos(i * 0.21)));
        const x = 22 + i * ((W - 44) / (bars - 1));
        const hot = Math.abs(t - 0.5) < 0.12;
        return (
          <rect
            key={i}
            x={x - 1.8}
            y={H / 2 - h / 2}
            width="3.6"
            height={h}
            rx="1.8"
            fill={hot ? "var(--accent)" : "var(--ink-3)"}
            opacity={hot ? 1 : 0.35 + env * 0.4}
          />
        );
      })}
    </g>
  );
}

function Orbit({ rand }: { rand: () => number }) {
  const cx = 150 + rand() * 100;
  const cy = 110 + rand() * 30;
  const tilt = -30 + rand() * 60;
  return (
    <g>
      {[40, 70, 102, 136].map((r, i) => (
        <ellipse
          key={r}
          cx={cx}
          cy={cy}
          rx={r * 1.35}
          ry={r * 0.52}
          fill="none"
          stroke={i === 2 ? "var(--accent)" : "var(--line-3)"}
          strokeOpacity={i === 2 ? 0.7 : 1}
          strokeWidth="0.9"
          transform={`rotate(${tilt} ${cx} ${cy})`}
        />
      ))}
      <circle cx={cx} cy={cy} r="20" fill="var(--surface-3)" stroke="var(--ink-3)" strokeWidth="0.8" />
      <circle cx={cx} cy={cy} r="7" fill="var(--accent)" />
      {[0.2, 0.55, 0.85].map((p, i) => {
        const a = (p + rand() * 0.1) * Math.PI * 2;
        const r = [70, 102, 136][i];
        const x = r * 1.35 * Math.cos(a);
        const y = r * 0.52 * Math.sin(a);
        const rad = (tilt * Math.PI) / 180;
        return (
          <circle
            key={i}
            cx={cx + x * Math.cos(rad) - y * Math.sin(rad)}
            cy={cy + x * Math.sin(rad) + y * Math.cos(rad)}
            r={i === 1 ? 4.5 : 3}
            fill={i === 1 ? "var(--accent)" : "var(--ink-2)"}
          />
        );
      })}
    </g>
  );
}

function Stack({ rand }: { rand: () => number }) {
  const ox = 110 + rand() * 120;
  return (
    <g>
      {Array.from({ length: 5 }, (_, i) => {
        const y = 40 + i * 30;
        const w = 150 - i * 6;
        const x = ox + i * 10 - (rand() * 8 - 4);
        const top = i === 4;
        return (
          <g key={i} opacity={0.35 + i * 0.16}>
            <rect x={x} y={y} width={w} height="78" rx="8" fill="var(--surface-2)" stroke={top ? "var(--accent)" : "var(--line-3)"} />
            <rect x={x + 14} y={y + 16} width={w * 0.5} height="6" rx="3" fill={top ? "var(--accent)" : "var(--line-3)"} />
            <rect x={x + 14} y={y + 30} width={w * 0.72} height="4" rx="2" fill="var(--line-3)" />
            <rect x={x + 14} y={y + 40} width={w * 0.62} height="4" rx="2" fill="var(--line-3)" />
          </g>
        );
      })}
    </g>
  );
}
