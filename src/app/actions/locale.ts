"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { writeLocaleCookie } from "@/lib/i18n/cookie";

export type LocaleActionResult = { ok: true } | { ok: false; error: string };

const LocaleSchema = z.enum(["en", "ru"]);

/**
 * Signed-out language switch for the landing and pricing headers. The signed-in toggle
 * uses `setPreferredLanguageAction`, which also updates `users/{uid}`.
 */
export async function setGuestLanguageAction(input: unknown): Promise<LocaleActionResult> {
  const parsed = LocaleSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Unsupported language." };
  }

  try {
    await writeLocaleCookie(parsed.data);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    console.error("setGuestLanguageAction failed", error);
    return { ok: false, error: "We couldn't save your language. Please try again." };
  }
}
