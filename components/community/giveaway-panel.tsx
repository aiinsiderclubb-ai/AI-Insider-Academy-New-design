"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Clock, Copy, Link2, RefreshCw, Send, Share2, Ticket, Users } from "lucide-react";
import { Badge } from "@/components/primitives/badge";
import { Button, ButtonLink } from "@/components/primitives/button";
import { useToast } from "@/components/primitives/toast";
import { chanceValues, giveawayIsOpen } from "@/content/community";
import { pick } from "@/content/locale";
import type { Dictionary } from "@/lib/i18n";
import { path, type Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

export interface GiveawayState {
  slug: string;
  entered: boolean;
  telegramConnected: boolean;
  channelSubscribed: boolean;
  shared: boolean;
  referralCount: number;
  chances: number;
  participantCount: number;
  endsAt: string;
  status: "active" | "finished" | "draft";
  telegramInviteUrl: string;
}

/** Where a friend's code waits while the visitor signs up and comes back to enter. */
const FROM_KEY = "aia-giveaway-from";

/** Participants are only social proof once there are enough of them. */
const PROOF_THRESHOLD = 25;

function useCountdown(target: string) {
  const [left, setLeft] = React.useState(() => new Date(target).getTime() - Date.now());

  React.useEffect(() => {
    const timer = window.setInterval(() => setLeft(new Date(target).getTime() - Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [target]);

  const clamped = Math.max(0, left);
  return {
    days: Math.floor(clamped / 86_400_000),
    hours: Math.floor((clamped % 86_400_000) / 3_600_000),
    minutes: Math.floor((clamped % 3_600_000) / 60_000),
    seconds: Math.floor((clamped % 60_000) / 1000),
    over: clamped === 0,
  };
}

export function GiveawayPanel({
  locale,
  d,
  state,
  signedIn,
  shareUrl,
}: {
  locale: Locale;
  d: Dictionary;
  state: GiveawayState;
  signedIn: boolean;
  shareUrl: string;
}) {
  const router = useRouter();
  const { push } = useToast();
  const countdown = useCountdown(state.endsAt);
  const closed = !giveawayIsOpen(state.status, state.endsAt) || countdown.over;
  const [busy, setBusy] = React.useState<string | null>(null);

  // A link like ?from=CODE names the friend who sent it. Keep it through sign-up, then send it on entry.
  React.useEffect(() => {
    try {
      const from = new URLSearchParams(window.location.search).get("from");
      if (from && /^[A-Za-z0-9-]{2,64}$/.test(from)) window.localStorage.setItem(FROM_KEY, `${state.slug}:${from}`);
    } catch {
      /* storage unavailable: the entry goes in without a referrer */
    }
  }, [state.slug]);

  async function call(action: "enter" | "share" | "verify-telegram", key: string = action) {
    setBusy(key);
    try {
      let referralCode: string | undefined;
      if (action === "enter") {
        try {
          const [slug, code] = (window.localStorage.getItem(FROM_KEY) ?? "").split(":");
          if (slug === state.slug && code) referralCode = code;
        } catch {
          /* no stored code */
        }
      }
      const response = await fetch(`/api/giveaways/${encodeURIComponent(state.slug)}/${action}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(referralCode ? { referralCode } : {}),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        errorRu?: string;
        error?: string;
        subscribed?: boolean;
      };
      if (!response.ok) throw new Error(pick(locale, payload.errorRu ?? payload.error ?? "", payload.error ?? ""));
      // The check answers 200 either way; "not subscribed" is a result to show, not a success.
      if (action === "verify-telegram" && !payload.subscribed) {
        throw new Error(
          pick(
            locale,
            payload.errorRu || "Подписка на канал AI Insider не найдена. Подпишитесь и проверьте ещё раз.",
            "No subscription to the AI Insider channel found. Join it and check again.",
          ),
        );
      }
      push({
        tone: "success",
        title:
          action === "verify-telegram"
            ? pick(locale, "Подписка подтверждена", "Subscription confirmed")
            : action === "enter"
              ? pick(locale, "Вы участвуете в розыгрыше", "You are in the draw")
              : pick(locale, `+${chanceValues.share} шанса за то, что поделились`, `+${chanceValues.share} chances for sharing`),
      });
      router.refresh();
    } catch (error) {
      push({ tone: "warning", title: (error as Error).message || d.errors.generic });
    } finally {
      setBusy(null);
    }
  }

  const [linkOpened, setLinkOpened] = React.useState(false);

  /** One-time link to the bot: opening it connects this account to the person's Telegram. */
  async function connectTelegram() {
    setBusy("connect");
    // Opened before the request, so the browser treats it as the click's own window and does not block it.
    const tab = window.open("", "_blank");
    try {
      const response = await fetch("/api/telegram/link-token", { method: "POST" });
      const payload = (await response.json().catch(() => ({}))) as { url?: string | null; errorRu?: string; error?: string };
      if (!response.ok || !payload.url) throw new Error(payload.errorRu ?? payload.error ?? "");
      if (tab) tab.location.href = payload.url;
      else window.location.href = payload.url;
      setLinkOpened(true);
    } catch (error) {
      tab?.close();
      push({ tone: "warning", title: (error as Error).message || d.errors.generic });
    } finally {
      setBusy(null);
    }
  }

  /** The entrant's own link: it carries their code, so friends who enter by it count for them. */
  async function copyLink() {
    try {
      try {
        await navigator.clipboard.writeText(shareUrl);
      } catch {
        // Older browsers and in-app webviews (Telegram, Instagram) refuse the async clipboard.
        const field = document.createElement("textarea");
        field.value = shareUrl;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        const ok = document.execCommand("copy");
        field.remove();
        if (!ok) throw new Error("copy refused");
      }
      push({ tone: "success", title: d.common.copied });
    } catch {
      push({ tone: "warning", title: pick(locale, "Не удалось скопировать — выделите ссылку вручную", "Could not copy: select the link by hand") });
    }
  }

  /** The first share of any kind earns the share bonus; later ones only send the link. */
  function markShared() {
    if (state.entered && !state.shared && busy !== "share") void call("share", "share");
  }

  const inviteText = pick(
    locale,
    "Разыгрываем подписку Claude Pro — участие бесплатное. Заходи по моей ссылке:",
    "There's a Claude Pro giveaway, free to enter. Join by my link:",
  );
  const shareTargets = [
    { id: "telegram", label: "Telegram", href: `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(inviteText)}` },
    { id: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(`${inviteText} ${shareUrl}`)}` },
    { id: "x", label: "X", href: `https://x.com/intent/post?text=${encodeURIComponent(inviteText)}&url=${encodeURIComponent(shareUrl)}` },
  ];

  /** The phone's share sheet where there is one, the clipboard elsewhere; either way the share counts. */
  async function sharePage() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ url: shareUrl, text: inviteText, title: pick(locale, "Розыгрыш Claude Pro", "Claude Pro giveaway") });
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
        await copyLink();
      }
    } else {
      await copyLink();
    }
    markShared();
  }

  const afterEntry = pick(locale, "Откроется после участия", "Opens once you have entered");
  const readyToEnter = state.telegramConnected && state.channelSubscribed;
  const steps = [
    {
      id: "telegram",
      done: state.telegramConnected,
      title: pick(locale, "Подключите Telegram-бота", "Connect the Telegram bot"),
      note: state.telegramConnected
        ? pick(locale, "Бот подключён к вашему аккаунту", "The bot is linked to your account")
        : linkOpened
          ? pick(locale, "Нажмите «Start» в боте, затем вернитесь сюда", "Press Start in the bot, then come back here")
          : pick(locale, "Через него проверяем подписку и сообщаем о победе", "We check the subscription and announce the win through it"),
    },
    {
      id: "channel",
      done: state.channelSubscribed,
      title: pick(locale, "Подпишитесь на канал AI Insider", "Join the AI Insider channel"),
      note: state.channelSubscribed
        ? pick(locale, "Подписка подтверждена", "Subscription confirmed")
        : pick(locale, "Откройте канал, подпишитесь и нажмите «Проверить»", "Open the channel, join, then press Check"),
    },
  ];

  const units = [
    { value: countdown.days, label: pick(locale, "дн", "d") },
    { value: countdown.hours, label: pick(locale, "ч", "h") },
    { value: countdown.minutes, label: pick(locale, "мин", "m") },
    { value: countdown.seconds, label: pick(locale, "сек", "s") },
  ];

  const bonuses = [
    {
      id: "base",
      value: chanceValues.base,
      title: pick(locale, "Базовое участие", "Base entry"),
      note: pick(locale, "Один шанс за регистрацию в розыгрыше", "One chance for entering"),
      done: state.entered,
      action: null,
    },
    {
      id: "telegram",
      value: chanceValues.telegram,
      title: pick(locale, "Telegram-канал", "Telegram channel"),
      note: pick(locale, "Подписка на канал AI Insider", "Subscribe to the AI Insider channel"),
      done: state.channelSubscribed,
      action:
        !closed && state.entered && state.telegramConnected && !state.channelSubscribed
          ? { label: pick(locale, "Проверить подписку", "Check subscription"), run: () => call("verify-telegram", "telegram") }
          : null,
    },
    {
      id: "referral",
      value: chanceValues.referral,
      title: pick(locale, "Пригласи друга", "Invite a friend"),
      note:
        state.referralCount > 0
          ? `${state.referralCount} × +${chanceValues.referral}`
          : pick(locale, "За каждого друга, который примет участие по вашей ссылке", "For every friend who enters by your link"),
      done: state.referralCount > 0,
      locked: !state.entered,
      action:
        !closed && state.entered
          ? {
              label: pick(locale, "Скопировать мою ссылку", "Copy my link"),
              run: async () => {
                await copyLink();
                markShared();
              },
            }
          : null,
    },
    {
      id: "share",
      value: chanceValues.share,
      title: pick(locale, "Поделись страницей", "Share the page"),
      note: pick(locale, "Отправьте ссылку в соцсети или чат", "Post the link to a chat or feed"),
      done: state.shared,
      locked: !state.entered,
      action:
        !closed && state.entered && !state.shared
          ? { label: d.common.share, run: sharePage }
          : null,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* --------------------------------- status -------------------------------- */}
      <div className="rounded-lg border border-line bg-surface p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <p className="eyebrow">{closed ? pick(locale, "Итоги", "Results") : pick(locale, "До итогов", "Until the draw")}</p>
          {state.entered && (
            <Badge tone="success">
              <Check className="h-3 w-3" aria-hidden />
              {pick(locale, "вы участвуете", "you are in")}
            </Badge>
          )}
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2">
          {units.map((unit) => (
            <div key={unit.label} className="rounded-md border border-line bg-surface-2 p-2.5 text-center">
              <span
                suppressHydrationWarning
                className="block font-display text-[1.5rem] leading-none font-extrabold tabular-nums text-ink"
              >
                {String(unit.value).padStart(2, "0")}
              </span>
              <span className="mt-1.5 block font-mono text-[10px] tracking-[0.1em] text-muted uppercase">{unit.label}</span>
            </div>
          ))}
        </div>

        <dl className="mt-5 flex items-center justify-between gap-4 border-t border-line pt-4">
          <div>
            <dt className="flex items-center gap-1.5 text-[12px] text-muted">
              <Ticket className="h-3.5 w-3.5" aria-hidden />
              {d.community.chances}
            </dt>
            <dd className="mt-1 font-display text-[1.5rem] leading-none font-extrabold tabular-nums text-ink">
              {state.chances}
            </dd>
          </div>
          {state.participantCount >= PROOF_THRESHOLD && (
            <div className="text-right">
              <dt className="flex items-center justify-end gap-1.5 text-[12px] text-muted">
                <Users className="h-3.5 w-3.5" aria-hidden />
                {pick(locale, "участников", "entrants")}
              </dt>
              <dd className="mt-1 font-mono text-[16px] tabular-nums text-ink-2">{state.participantCount}</dd>
            </div>
          )}
        </dl>

        {closed ? (
          <p className="mt-5 rounded-md border border-line bg-surface-2 px-4 py-3 text-center text-[13.5px] leading-relaxed text-ink-2">
            {pick(locale, "Розыгрыш завершён. Новые заявки не принимаем.", "This giveaway has ended. New entries are closed.")}
          </p>
        ) : !signedIn ? (
          <ButtonLink
            href={path(`/register?next=${encodeURIComponent(path(`/community/giveaways/${state.slug}`, locale))}`, locale)}
            size="lg"
            className="mt-5"
            full
          >
            {d.community.enterGiveaway}
          </ButtonLink>
        ) : !state.entered ? (
          <div className="mt-5">
            <ol className="flex flex-col gap-2.5">
              {steps.map((step, index) => (
                <li
                  key={step.id}
                  className={cn(
                    "rounded-md border p-3.5",
                    step.done ? "border-success/35 bg-success-soft" : "border-line bg-surface-2",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-[11px]",
                        step.done ? "bg-success text-white" : "bg-surface text-accent-ink",
                      )}
                    >
                      {step.done ? <Check className="h-3 w-3" aria-hidden /> : index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] font-medium text-ink">{step.title}</span>
                      <span className="mt-0.5 block text-[12.5px] leading-snug text-ink-3">{step.note}</span>
                    </span>
                  </div>

                  {step.id === "telegram" && !step.done && (
                    <div className="mt-3 flex flex-wrap gap-2 pl-9">
                      <Button size="sm" loading={busy === "connect"} onClick={() => void connectTelegram()}>
                        <Send className="h-3.5 w-3.5" aria-hidden />
                        {pick(locale, "Подключить Telegram", "Connect Telegram")}
                      </Button>
                      {linkOpened && (
                        <Button variant="secondary" size="sm" onClick={() => router.refresh()}>
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                          {pick(locale, "Я подключил", "Done, check")}
                        </Button>
                      )}
                    </div>
                  )}

                  {step.id === "channel" && !step.done && (
                    <div className="mt-3 flex flex-wrap gap-2 pl-9">
                      <ButtonLink
                        href={state.telegramInviteUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        variant="secondary"
                        size="sm"
                      >
                        {pick(locale, "Открыть канал", "Open the channel")}
                      </ButtonLink>
                      <Button
                        size="sm"
                        disabled={!state.telegramConnected}
                        loading={busy === "verify"}
                        onClick={() => void call("verify-telegram", "verify")}
                      >
                        {pick(locale, "Проверить", "Check")}
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ol>
            <Button
              size="lg"
              className="mt-4"
              full
              disabled={!readyToEnter}
              loading={busy === "enter"}
              onClick={() => void call("enter")}
            >
              {d.community.enterGiveaway}
            </Button>
            {!readyToEnter && (
              <p className="mt-2 text-center text-[12px] text-muted">
                {pick(locale, "Кнопка включится после шагов 1 и 2", "The button turns on after steps 1 and 2")}
              </p>
            )}
          </div>
        ) : (
          <div className="mt-5">
            <p className="text-[13.5px] font-medium text-ink">{pick(locale, "Пригласите друзей", "Invite friends")}</p>
            <p className="mt-0.5 text-[12.5px] leading-snug text-ink-3">
              {pick(
                locale,
                `+${chanceValues.referral} шанса за каждого друга, который примет участие по вашей ссылке. Первая отправка — ещё +${chanceValues.share}.`,
                `+${chanceValues.referral} chances for every friend who enters by your link. Your first share adds +${chanceValues.share}.`,
              )}
            </p>

            <div className="mt-3 grid grid-cols-3 gap-2">
              {shareTargets.map((target) => (
                <a
                  key={target.id}
                  href={target.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  onClick={markShared}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md border border-line bg-surface-2 text-[13px] font-medium text-ink transition-colors hover:border-accent/50 hover:text-accent-ink"
                >
                  {target.id === "telegram" && <Send className="h-3.5 w-3.5" aria-hidden />}
                  {target.label}
                </a>
              ))}
            </div>

            <p className="mt-4 flex items-center gap-1.5 text-[12px] text-muted">
              <Link2 className="h-3.5 w-3.5" aria-hidden />
              {pick(locale, "Ваша ссылка", "Your link")}
            </p>
            <div className="mt-1.5 flex gap-2">
              <input
                readOnly
                value={shareUrl}
                aria-label={pick(locale, "Ваша ссылка для друзей", "Your link for friends")}
                onFocus={(event) => event.currentTarget.select()}
                className="min-w-0 flex-1 truncate rounded-md border border-line bg-surface-2 px-3 py-2 font-mono text-[12px] text-ink-2"
              />
              <Button
                variant="secondary"
                size="sm"
                aria-label={pick(locale, "Копировать ссылку", "Copy the link")}
                onClick={() => {
                  void copyLink();
                  markShared();
                }}
              >
                <Copy className="h-3.5 w-3.5" aria-hidden />
                {pick(locale, "Копировать", "Copy")}
              </Button>
            </div>
            <Button size="lg" className="mt-3" full loading={busy === "share"} onClick={() => void sharePage()}>
              <Share2 className="h-4 w-4" aria-hidden />
              {pick(locale, "Поделиться в другом приложении", "Share in another app")}
            </Button>
          </div>
        )}

        <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-muted">
          <Clock className="h-3.5 w-3.5" aria-hidden />
          {closed
            ? pick(locale, "Приём заявок закрыт", "Entry is closed")
            : pick(locale, "Участие бесплатное", "Free to enter")}
        </p>
      </div>

      {/* -------------------------------- bonuses -------------------------------- */}
      <div className="rounded-lg border border-line bg-surface p-5">
        <p className="eyebrow">{pick(locale, "Дополнительные шансы", "Extra chances")}</p>
        <ul className="mt-4 flex flex-col gap-2.5">
          {bonuses.map((bonus) => (
            <li
              key={bonus.id}
              className={cn(
                "flex items-start gap-3 rounded-md border p-3.5",
                bonus.done ? "border-success/35 bg-success-soft" : "border-line bg-surface-2",
              )}
            >
              <span
                className={cn(
                  "mt-0.5 flex h-6 shrink-0 items-center justify-center rounded-md px-1.5 font-mono text-[11px] tabular-nums",
                  bonus.done ? "bg-success text-white" : "bg-surface text-accent-ink",
                )}
              >
                {bonus.done ? <Check className="h-3 w-3" aria-hidden /> : `+${bonus.value}`}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-medium text-ink">{bonus.title}</span>
                <span className="mt-0.5 block text-[12.5px] leading-snug text-ink-3">{bonus.note}</span>
                {"locked" in bonus && bonus.locked && !closed && (
                  <span className="mt-1 block text-[12px] text-muted">{afterEntry}</span>
                )}
                {bonus.action && (
                  <Button
                    variant="link"
                    size="sm"
                    className="mt-1.5"
                    loading={busy === bonus.id}
                    onClick={() => void bonus.action?.run()}
                  >
                    {bonus.action.label}
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>

        {!signedIn && !closed && (
          <ButtonLink
            href={state.telegramInviteUrl}
            target="_blank"
            rel="noreferrer noopener"
            variant="secondary"
            size="sm"
            className="mt-4"
            full
          >
            <Send className="h-3.5 w-3.5" aria-hidden />
            {pick(locale, "Открыть канал", "Open the channel")}
          </ButtonLink>
        )}
      </div>
    </div>
  );
}
