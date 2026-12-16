"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { LanguageToggle } from "@/components/app/language-toggle";
import { UserMenu } from "@/components/app/user-menu";
import { useTranslation } from "@/lib/i18n/client";
import type { SessionUser } from "@/lib/auth/session";
import type { UserPlan } from "@/lib/domain/user";

/**
 * Sticky top bar. `nav` items are passed in by the route that owns the context so the
 * header never has to guess where it is. Client-side only so the signed-out "Sign in"
 * label can follow the active locale.
 */
export function AppHeader({
  user,
  nav,
  plan = "free",
  children,
}: {
  user: SessionUser | null;
  nav?: React.ReactNode;
  plan?: UserPlan;
  children?: React.ReactNode;
}) {
  const { t } = useTranslation();

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-[#0b0f14]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <Logo />
          {children}
        </div>
        {nav ? (
          <nav
            aria-label={t("common.mainNavigation")}
            className="hidden items-center justify-center gap-1 sm:flex sm:justify-self-center"
          >
            {nav}
          </nav>
        ) : (
          <span className="hidden sm:block" aria-hidden="true" />
        )}
        <div className="ml-auto flex items-center gap-2 sm:ml-0 sm:justify-self-end">
          {user ? (
            <UserMenu user={user} plan={plan} />
          ) : (
            <>
              <LanguageToggle />
              <Button asChild size="sm" variant="outline">
                <Link href="/login">{t("common.signIn")}</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function HeaderLink({
  href,
  children,
  active = false,
}: {
  href: string;
  children: React.ReactNode;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={
        active
          ? "rounded-md border border-border bg-secondary px-2.5 py-1.5 text-sm font-semibold text-foreground"
          : "rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
      }
    >
      {children}
    </Link>
  );
}
