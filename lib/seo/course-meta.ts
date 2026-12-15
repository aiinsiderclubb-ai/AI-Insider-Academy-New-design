/**
 * Short meta descriptions for course pages (≤160 characters).
 *
 * `fullDescription` is shown on the page as visible text, so it can't be cut
 * for search snippets. These strings go only into <meta name="description">.
 * Wording is taken from the course content (courses.json), nothing new.
 * Ukrainian falls back to the Russian string until a translation exists.
 */
export const COURSE_META_DESCRIPTION: Record<string, { ru: string; en: string }> = {
  "ai-for-productivity": {
    ru: "Бесплатный мини-курс «Минус 3 часа в неделю»: три урока о том, как отдать AI почту, документы и встречи. Без кода, с готовыми промптами.",
    en: 'Free mini-course "Minus 3 hours a week": 3 lessons on handing email, documents and meetings to AI. No code, ready-made prompts.',
  },
  "first-automation-n8n": {
    ru: "Бесплатный курс: соберите первую AI-автоматизацию в n8n с Google Sheets и Telegram. Три урока, без кода.",
    en: "Free hands-on course: build your first AI automation in n8n with Google Sheets and Telegram. 3 lessons, no code.",
  },
  "ai-insider-accelerator": {
    ru: "Бесплатный курс по заявке: 12 уроков, 9 направлений AI на практике. К финалу — выбранный путь и рабочая AI-система. Задания проверяет куратор.",
    en: "Free course by application: 12 lessons, 9 AI directions hands-on. You finish with your path chosen and a working AI system.",
  },
  "ai-content-creator": {
    ru: "Курс для создателей контента: тексты, визуал, видео и контент-план через AI. 10 уроков: Canva, Midjourney, Runway, Kling, Veo.",
    en: "Course for content creators: copy, visuals, video and content planning with AI. 10 lessons: Canva, Midjourney, Runway, Kling, Veo.",
  },
  "ai-automation-engineer": {
    ru: "Курс на 12 уроков: автоматизации в n8n, webhooks и API, Telegram и WhatsApp, CRM, AI-агент поддержки и надёжные workflow.",
    en: "12-lesson course: n8n automations, webhooks and APIs, Telegram/WhatsApp, CRM, an AI support agent and reliable production workflows.",
  },
  "ai-agent-engineer": {
    ru: "Курс на 12 уроков: AI-агенты с tool calling, MCP, RAG и LangGraph, деплой и мониторинг. Нужен опыт n8n или базовый Python.",
    en: "12-lesson course: AI agents with tool calling, MCP, RAG and LangGraph, plus deployment. Needs n8n experience or basic Python.",
  },
};

/** Meta description for a course page, or null when the course has no short one. */
export function courseMetaDescription(slug: string, locale: string): string | null {
  const entry = COURSE_META_DESCRIPTION[slug];
  if (!entry) return null;
  return locale === "en" ? entry.en : entry.ru;
}
