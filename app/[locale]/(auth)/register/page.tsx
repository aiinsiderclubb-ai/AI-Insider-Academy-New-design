import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth/auth-forms";
import { signUp } from "@/lib/auth/actions";
import { getOAuthConfig } from "@/lib/api/public";
import { OAUTH_PROVIDERS } from "@/lib/auth/oauth";
import { getDictionary, type Locale } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDictionary(locale).auth.signUp, robots: { index: false } };
}

export default async function RegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string }>;
}) {
  const { locale: raw } = await params;
  const { next } = await searchParams;
  const locale = raw as Locale;
  const config = await getOAuthConfig();
  return (
    <SignUpForm
      action={signUp}
      locale={locale}
      d={getDictionary(locale)}
      next={next}
      providers={OAUTH_PROVIDERS.filter((provider) => config[provider])}
    />
  );
}
