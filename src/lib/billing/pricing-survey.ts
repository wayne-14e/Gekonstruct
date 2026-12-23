import { z } from "zod";
import { PRODUCT_IDS, type ProductId } from "@/lib/billing/catalog";

export const WILLINGNESS_OPTIONS = [
  { id: "yes", label: "Yes, I would pay" },
  { id: "maybe", label: "Maybe, depending on price" },
  { id: "no", label: "No, Free is enough" },
] as const;

export type WillingnessChoice = (typeof WILLINGNESS_OPTIONS)[number]["id"];

export const SURVEY_REASONS = [
  { id: "slots", label: "More project slots" },
  { id: "debug", label: "More debug sessions" },
  { id: "context-pdf", label: "CONTEXT.md & PDF export" },
  { id: "support-founder", label: "Just cheering you on" },
] as const;

export type SurveyReasonId = (typeof SURVEY_REASONS)[number]["id"];

export function isValidSurveyEmail(value: string): boolean {
  return z.string().email().safeParse(value.trim()).success;
}

/**
 * Resolve the address that will be notified when paid plans open: the explicit
 * waitlist email wins, otherwise a signed-in account's email is enough.
 */
export function resolveWaitlistEmail(
  notifyEmail: string | null | undefined,
  accountEmail: string | null | undefined,
): string | null {
  const candidate = (notifyEmail ?? accountEmail ?? "").trim();
  return candidate.length > 0 && isValidSurveyEmail(candidate) ? candidate : null;
}

export const PricingSurveyInputSchema = z.object({
  productId: z.enum(PRODUCT_IDS as [ProductId, ...ProductId[]]),
  wouldPay: z.enum(["yes", "maybe", "no"]),
  reason: z.enum(["slots", "debug", "context-pdf", "support-founder"]).nullable().default(null),
  note: z
    .string()
    .trim()
    .max(300, "Keep the note under 300 characters.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  notifyEmail: z
    .string()
    .trim()
    .max(120)
    .optional()
    .refine((v) => !v || isValidSurveyEmail(v), {
      message: "Enter a valid email address.",
    })
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export type PricingSurveyInput = z.input<typeof PricingSurveyInputSchema>;
export type ParsedPricingSurveyInput = z.output<typeof PricingSurveyInputSchema>;
