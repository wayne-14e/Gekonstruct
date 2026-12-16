import type { Metadata } from "next";
import { BadgeShelf } from "@/components/app/badge-shelf";
import { LanguageToggle } from "@/components/app/language-toggle";
import { AccountActions, ProfileActions } from "@/components/app/profile-actions";
import { ShareProgressButton } from "@/components/app/share-progress-button";
import { XpBadge } from "@/components/app/xp-badge";
import { PlanSummary } from "@/components/billing/plan-summary";
import { getUserProfile } from "@/lib/auth/users";
import { requireUser } from "@/lib/auth/session";
import { effectivePlan, planUntil } from "@/lib/domain/user";
import { getDictionary } from "@/lib/i18n";
import { getLocaleForUser } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: "My profile",
};

export default async function ProfilePage() {
  const user = await requireUser("/profile");
  const profile = await getUserProfile(user.uid);
  const lang = await getLocaleForUser(profile?.preferredLanguage);
  const { t } = getDictionary(lang);

  const displayName = profile?.displayName ?? user.displayName;
  const badges = profile?.badges ?? [];
  const plan = effectivePlan(profile);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="label-mono">{t("profile.eyebrow")}</p>
          <h1 className="mt-2 text-3xl sm:text-4xl">{t("profile.title")}</h1>
          <p className="mt-2 max-w-xl text-muted-foreground">{t("profile.body")}</p>
        </div>
        <XpBadge totalXp={profile?.totalXp ?? 0} />
      </header>

      <div className="mt-8 grid gap-8">
        <PlanSummary
          plan={plan}
          planUntil={planUntil(profile)}
          extraProjectSlots={profile?.extraProjectSlots ?? 0}
          builderStatus={profile?.builderStatus ?? null}
        />

        <section
          aria-labelledby="language-heading"
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6"
        >
          <div className="max-w-2xl">
            <p className="label-mono">{t("profile.language.eyebrow")}</p>
            <h2 id="language-heading" className="mt-2 text-xl">
              {t("profile.language.title")}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {t("profile.language.body")}
            </p>
          </div>
          <LanguageToggle signedIn />
        </section>

        <ProfileActions initialDisplayName={displayName} />

        <section
          aria-labelledby="profile-badges-heading"
          className="rounded-2xl border border-border bg-card p-5 sm:p-6"
        >
          <h2 id="profile-badges-heading" className="sr-only">
            {t("profile.badgesAria")}
          </h2>
          <BadgeShelf badges={badges} />
        </section>

        <ShareProgressButton
          displayName={displayName}
          totalXp={profile?.totalXp ?? 0}
          badges={badges}
        />

        <AccountActions />
      </div>
    </div>
  );
}
