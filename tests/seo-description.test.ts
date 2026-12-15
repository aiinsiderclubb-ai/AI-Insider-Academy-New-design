import { describe, expect, it } from "vitest";
import { metaDescription } from "@/lib/seo-description";

describe("metaDescription", () => {
  it("keeps short text as is", () => {
    expect(metaDescription("Короткое описание.")).toBe("Короткое описание.");
  });

  it("never exceeds 160 characters", () => {
    const long =
      "Консультант в WhatsApp Business через официальный Cloud API: отвечает по вашему каталогу из Google Таблицы, по ходу разговора узнаёт потребность, бюджет и срок, горячего клиента передаёт менеджерам в Telegram. Проверка подписи Meta.";
    const out = metaDescription(long);
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out.endsWith("…")).toBe(true);
  });

  it("prefers a whole sentence", () => {
    const text = `${"Слово ".repeat(15)}конец первой фразы. ${"Ещё ".repeat(60)}`;
    expect(metaDescription(text)).toMatch(/конец первой фразы\.$/);
  });

  it("handles text with no spaces", () => {
    expect(metaDescription("x".repeat(400)).length).toBeLessThanOrEqual(160);
  });
});
