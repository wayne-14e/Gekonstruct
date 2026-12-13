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
    .refine((v) => !v || z.string().email().safeParse(v).success, {
      message: "Enter a valid email address or leave it blank.",
    })
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export type PricingSurveyInput = z.input<typeof PricingSurveyInputSchema>;
export type ParsedPricingSurveyInput = z.output<typeof PricingSurveyInputSchema>;
