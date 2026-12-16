"use client";

import Link from "next/link";
import { BookOpen, Bug, Map } from "lucide-react";
import { useTranslation } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export type PathwayKey = "map" | "learn" | "debug";

const ITEMS: Array<{
  key: PathwayKey;
  path: string;
  icon: typeof Map;
}> = [
  { key: "map", path: "overview", icon: Map },
  { key: "learn", path: "learn", icon: BookOpen },
  { key: "debug", path: "debug", icon: Bug },
];

/**
 * Shared pathway switcher for the project hub and every pathway page. A client component
 * with an explicit `active` prop keeps the pages server-rendered (no `usePathname` island).
 */
export function PathwayNav({
  projectId,
  active,
  isRemixed = false,
  className,
}: {
  projectId: string;
  active: PathwayKey | null;
  isRemixed?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const visibleItems = isRemixed ? ITEMS.filter((item) => item.key !== "debug") : ITEMS;

  return (
    <nav
      aria-label={t("pathway.navAria")}
      className={cn(
        "flex w-full max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-border bg-card p-1 [scrollbar-width:none] sm:w-fit [&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      {visibleItems.map((item) => {
        const Icon = item.icon;
        const selected = item.key === active;
        const label =
          item.key === "map"
            ? t("pathway.map")
            : item.key === "learn"
              ? t("pathway.learn")
              : t("pathway.debug");

        return (
          <Link
            key={item.key}
            href={`/projects/${projectId}/${item.path}`}
            aria-current={selected ? "page" : undefined}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors",
              selected
                ? "bg-secondary text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
                : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
