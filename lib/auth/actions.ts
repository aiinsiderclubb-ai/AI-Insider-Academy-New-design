"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { api, ApiError } from "@/lib/api/http";
import { clearAdminToken, clearSessionToken, writeAdminToken, writeSessionToken } from "./cookies";
import { afterSignUp, safeNext } from "./redirects";
import type { ApiUser } from "@/lib/api/types";
import { defaultLocale, isLocale, type Locale } from "@/lib/i18n/config";
import { SOURCE_COOKIE } from "@/lib/attribution";

export interface AuthResult {
  ok: boolean;
  /** Localised message from the API, ready to render. */
  message?: string;
  /** The account exists but the address has not been confirmed yet. */
  requiresVerification?: boolean;
  email?: string;
  /**
   * HTTP status from the API, when there was one. A form that collapses every
   * failure into "wrong password" sends someone who is merely rate-limited
   * off to retype a correct password — which only extends the lockout.
   */
  status?: number;
}

function localeOf(value: FormDataEntryValue | null): Locale {
  const raw = String(value ?? "");
  return isLocale(raw) ? raw : defaultLocale;
}

function describe(error: unknown): AuthResult {
  if (error instanceof ApiError) {
    return {
      ok: false,
      message: error.messageRu ?? error.message,
      requiresVerification: error.status === 403,
      status: error.status,
    };
  }
  return { ok: false, message: "network" };
}

/* ------------------------------- sign in --------------------------------- */

export async function signIn(_prev: AuthResult | null, formData: FormData): Promise<AuthResult> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const locale = localeOf(formData.get("locale"));
  const next = safeNext(formData.get("next"), locale);

  try {
    const result = await api<{ token: string; user: ApiUser }>("/auth/login", {
      method: "POST",
      body: { email, password },
    });
    await writeSessionToken(result.token);
  } catch (error) {
    return { ...describe(error), email };
  }

  redirect(next);
}

/* ------------------------------- sign up --------------------------------- */

export async function signUp(_prev: AuthResult | null, formData: FormData): Promise<AuthResult> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const locale = localeOf(formData.get("locale"));

  try {
    const source = (await cookies()).get(SOURCE_COOKIE)?.value;
    await api("/auth/register", { method: "POST", body: { email, password, name, locale, source } });
  } catch (error) {
    return { ...describe(error), email };
  }

  // Registration always ends at verification: the API refuses login until the
  // address is confirmed, so sending people to /login would be a dead end.
  const next = formData.get("next");
  const carry = typeof next === "string" && next ? `&next=${encodeURIComponent(safeNext(next, locale))}` : "";
  redirect(`/${locale}/verify-email?email=${encodeURIComponent(email)}${carry}`);
}

/* ----------------------------- verification ------------------------------ */

export async function verifyEmail(_prev: AuthResult | null, formData: FormData): Promise<AuthResult> {
  const email = String(formData.get("email") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim();
  const locale = localeOf(formData.get("locale"));

  try {
    const result = await api<{ token?: string }>("/auth/verify-email-code", {
      method: "POST",
      body: { email, code },
    });
    if (result.token) await writeSessionToken(result.token);
  } catch (error) {
    return { ...describe(error), email };
  }

  redirect(afterSignUp(formData.get("next"), locale));
}

export async function resendCode(email: string): Promise<AuthResult> {
  try {
    await api("/auth/resend-verification-code", { method: "POST", body: { email } });
    return { ok: true };
  } catch (error) {
    return describe(error);
  }
}

/* ------------------------------- password -------------------------------- */

export async function requestPasswordReset(_prev: AuthResult | null, formData: FormData): Promise<AuthResult> {
  const email = String(formData.get("email") ?? "").trim();
  try {
    await api("/auth/forgot-password", { method: "POST", body: { email } });
  } catch {
    // A reset form must not reveal whether an address is registered.
  }
  return { ok: true, email };
}

export async function resetPassword(_prev: AuthResult | null, formData: FormData): Promise<AuthResult> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const locale = localeOf(formData.get("locale"));

  try {
    await api("/auth/reset-password", { method: "POST", body: { token, password } });
  } catch (error) {
    return describe(error);
  }

  redirect(`/${locale}/login?reset=1`);
}

/* -------------------------------- sign out -------------------------------- */

export async function signOut(locale: Locale = defaultLocale) {
  await clearSessionToken();
  redirect(`/${locale}`);
}

/* --------------------------------- admin ---------------------------------- */

export async function adminSignIn(_prev: AuthResult | null, formData: FormData): Promise<AuthResult> {
  const password = String(formData.get("password") ?? "");
  const locale = localeOf(formData.get("locale"));

  try {
    const result = await api<{ token: string; role: string }>("/admin/login", {
      method: "POST",
      body: { password },
    });
    await writeAdminToken(result.token);
  } catch (error) {
    return describe(error);
  }

  redirect(`/${locale}/studio`);
}

export async function adminSignOut(locale: Locale = defaultLocale) {
  await clearAdminToken();
  redirect(`/${locale}/studio`);
}

/* ---------------------------- change password ---------------------------- */

/**
 * Changes the password from the cabinet. The API signs out every session by
 * bumping the token version and hands back a fresh token for this one, which
 * replaces the cookie — so the person stays signed in here.
 */
/**
 * A new email starts unconfirmed: the API signs every old session out and hands
 * back a token for this one, which is stored here before the learner is sent to
 * confirm the new address.
 */
export async function changeEmail(email: string, currentPassword: string): Promise<AuthResult> {
  try {
    const result = await api<{ token?: string }>("/me/email", {
      method: "PATCH",
      auth: true,
      body: { email, currentPassword },
    });
    if (result.token) await writeSessionToken(result.token);
    return { ok: true };
  } catch (error) {
    return describe(error);
  }
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<AuthResult> {
  try {
    const result = await api<{ token?: string }>("/me/password", {
      method: "PATCH",
      auth: true,
      body: { currentPassword, newPassword },
    });
    if (result.token) await writeSessionToken(result.token);
    return { ok: true };
  } catch (error) {
    return describe(error);
  }
}
