"use client";

import Link from "next/link";
import { useTranslation } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { GekoBadge } from "./geko-avatar";

export function Logo({
  className,
  href = "/",
  showWordmark = true,
  size = "default",
}: {
  className?: string;
  href?: string | null;
  showWordmark?: boolean;
  size?: "default" | "lg";
}) {
  const { t } = useTranslation();
  const isLg = size === "lg";
  const content = (
    <span className={cn("inline-flex items-center", isLg ? "gap-3" : "gap-2.5", className)}>
      <GekoBadge className={isLg ? "size-13 rounded-xl" : undefined} />
      {showWordmark ? (
        <span
          className={cn(
            "font-display tracking-[-0.03em] text-foreground",
            isLg ? "text-[2rem]" : "text-[1.0625rem]",
          )}
        >
          Gekonstruct
        </span>
      ) : null}
    </span>
  );

  if (!href) return content;

  return (
    <Link
      href={href}
      className="rounded-lg outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
      aria-label={t("common.home")}
    >
      {content}
    </Link>
  );
}
