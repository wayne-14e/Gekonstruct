import { AppHeader } from "@/components/app/app-header";
import { AppNav } from "@/components/app/app-nav";
import { LanguagePicker } from "@/components/app/language-picker";
import { SiteFooter } from "@/components/app/site-footer";
import { requireUser } from "@/lib/auth/session";
import { getUserProfile } from "@/lib/auth/users";
import { effectivePlan } from "@/lib/domain/user";
import { LocaleProvider } from "@/lib/i18n/client";
import { getRequestLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n";

/**
 * Shell for every signed-in route. The guard lives here so no page can forget it, and
 * the header always has a real user to render.
 *
 * Language resolution: the profile choice wins, then the `geko_locale` cookie (so a
 * visitor who picked a language before signing in keeps it), then English.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const profile = await getUserProfile(user.uid);
  const headerUser = {
    ...user,
    displayName: profile?.displayName ?? user.displayName,
  };
  const lang = profile?.preferredLanguage ?? (await getRequestLocale());
  const { t } = getDictionary(lang);

  return (
    <LocaleProvider lang={lang}>
      <div className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:shadow"
        >
          {t("common.skipToContent")}
        </a>
        <AppHeader user={headerUser} nav={<AppNav />} plan={effectivePlan(profile)} />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </div>
      {profile?.preferredLanguage === null ? <LanguagePicker /> : null}
    </LocaleProvider>
  );
}
