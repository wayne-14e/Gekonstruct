import { isBadgeId, type BadgeId } from "@/lib/badges";
import type { AnalyticsEventDoc } from "@/lib/domain/event";
import { getDictionary, type MessageKey, type Translate } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/types";

export type ActivityIcon = "project" | "pipeline" | "lesson" | "xp" | "badge" | "debug" | "return";

export type ActivityDescription = {
  title: string;
  details: string[];
  icon: ActivityIcon;
};

const BADGE_NAME_KEYS: Record<BadgeId, MessageKey> = {
  "map-reader": "badges.map-reader.name",
  "foundation-builder": "badges.foundation-builder.name",
  "bug-whisperer": "badges.bug-whisperer.name",
};

function numberMeta(meta: AnalyticsEventDoc["meta"], key: string): number {
  const value = meta[key];
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
}

function stringMeta(meta: AnalyticsEventDoc["meta"], key: string): string | null {
  const value = meta[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

function badgeName(value: string | null, t: Translate): string | null {
  return value && isBadgeId(value) ? t(BADGE_NAME_KEYS[value]) : null;
}

function humanize(value: string): string {
  return value
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function rewardDetails(
  meta: AnalyticsEventDoc["meta"],
  bonusField: string | null,
  awardedBadge: BadgeId,
  t: Translate,
): string[] {
  const totalXp = Math.floor(numberMeta(meta, "xpAwarded"));
  const bonusXp = Math.min(
    totalXp,
    bonusField ? Math.floor(numberMeta(meta, bonusField)) : 0,
  );
  const baseXp = totalXp - bonusXp;
  const details: string[] = [];

  if (baseXp > 0) details.push(t("activity.earnedXp", { xp: baseXp }));
  if (bonusXp > 0) details.push(t("activity.earnedBonusXp", { xp: bonusXp }));
  if (meta.badgeAwarded === true) {
    details.push(t("activity.earnedBadge", { name: t(BADGE_NAME_KEYS[awardedBadge]) }));
  }

  return details;
}

/** Converts stored analytics events into concise, localized activity copy. */
export function describeActivity(
  event: AnalyticsEventDoc,
  language: Locale = "en",
): ActivityDescription | null {
  const { meta, type } = event;
  const { t } = getDictionary(language);

  switch (type) {
    case "project_created": {
      const remixedFromOwnerName = stringMeta(meta, "remixedFromOwnerName");
      if (remixedFromOwnerName) {
        return {
          title: t("activity.projectRemixed"),
          details: [t("activity.fromOwner", { name: remixedFromOwnerName })],
          icon: "project",
        };
      }
      return { title: t("activity.projectConnected"), details: [], icon: "project" };
    }
    case "stage_completed": {
      const stage = stringMeta(meta, "stage");
      const title =
        stage === "ingested"
          ? t("activity.scanned")
          : stage === "architecture"
            ? t("activity.mapped")
            : stage === "lessons1" || stage === "lessons2"
              ? t("activity.lessons")
              : t("activity.stepCompleted");
      return { title, details: [], icon: "pipeline" };
    }
    case "analysis_ready":
      return null;
    case "overview_section_viewed":
      return null;
    case "lesson_viewed": {
      const lessonId = stringMeta(meta, "lessonId");
      return {
        title: t("activity.lessonOpened"),
        details: lessonId
          ? [t("activity.lessonLabel", { name: humanize(lessonId) })]
          : [],
        icon: "lesson",
      };
    }
    case "quiz_passed": {
      const details: string[] = [];
      const lessonId = stringMeta(meta, "lessonId");
      if (lessonId) details.push(t("activity.lessonLabel", { name: humanize(lessonId) }));
      details.push(...rewardDetails(meta, "bonusXp", "foundation-builder", t));
      if (meta.pathwayComplete === true) details.push(t("activity.pathwayCompleted"));
      if (numberMeta(meta, "xpAwarded") === 0) details.push(t("activity.noNewXp"));
      return {
        title: t("activity.lessonCompleted"),
        details,
        icon: "lesson",
      };
    }
    case "quiz_failed": {
      const score = numberMeta(meta, "score");
      return {
        title: t("activity.quizTried"),
        details: [t("activity.score", { score: Math.round(score * 100) })],
        icon: "lesson",
      };
    }
    case "pathway_completed": {
      const name = badgeName(stringMeta(meta, "badge"), t);
      if (stringMeta(meta, "pathway") === "architecture" && name) {
        return { title: t("activity.badgeEarned", { name }), details: [], icon: "badge" };
      }
      return null;
    }
    case "debug_created":
      return { title: t("activity.debugStarted"), details: [], icon: "debug" };
    case "debug_completed": {
      const passed = meta.passed === true;
      const details = rewardDetails(meta, null, "bug-whisperer", t);
      const score = numberMeta(meta, "score");
      if (!passed && score > 0) details.push(t("activity.score", { score: Math.round(score * 100) }));
      if (passed && details.length === 0) details.push(t("activity.noNewXp"));
      return {
        title: passed ? t("activity.debugCompleted") : t("activity.debugTried"),
        details,
        icon: passed ? "xp" : "debug",
      };
    }
    case "return_visit":
      return { title: t("activity.returned"), details: [], icon: "return" };
  }
}
