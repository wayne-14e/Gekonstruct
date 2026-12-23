"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, HeartHandshake, Loader2 } from "lucide-react";
import { submitPricingSurveyAction } from "@/app/actions/pricing-survey";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PRODUCTS, formatUsd, type ProductId } from "@/lib/billing/catalog";
import {
  SURVEY_REASONS,
  WILLINGNESS_OPTIONS,
  isValidSurveyEmail,
  type SurveyReasonId,
  type WillingnessChoice,
} from "@/lib/billing/pricing-survey";
import { useTranslation } from "@/lib/i18n/client";
import { localizedProductName } from "@/lib/i18n/plans";
import { cn } from "@/lib/utils";

const REASON_KEYS: Record<SurveyReasonId, "survey.reason.slots" | "survey.reason.debug" | "survey.reason.contextPdf" | "survey.reason.support"> = {
  slots: "survey.reason.slots",
  debug: "survey.reason.debug",
  "context-pdf": "survey.reason.contextPdf",
  "support-founder": "survey.reason.support",
};

export function PricingSurveyDialog({
  productId,
  signedIn,
  onClose,
}: {
  productId: ProductId | null;
  signedIn: boolean;
  onClose: () => void;
}) {
  const translator = useTranslation();
  const { t } = translator;
  const [wouldPay, setWouldPay] = useState<WillingnessChoice | null>(null);
  const [reason, setReason] = useState<SurveyReasonId | null>(null);
  const [note, setNote] = useState("");
  const [notifyEmail, setNotifyEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const product = productId ? PRODUCTS[productId] : null;
  const priceLabel = product
    ? `${formatUsd(product.amountCents)}${
        product.interval === "monthly"
          ? t("pricing.monthlyShort")
          : product.interval === "annual"
            ? t("pricing.annualShort")
            : t("pricing.oneTimeSuffix")
      }`
    : "";

  function resetAndClose() {
    setWouldPay(null);
    setReason(null);
    setNote("");
    setNotifyEmail("");
    setError(null);
    setSubmitted(false);
    onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!productId || !wouldPay) {
      setError(t("survey.pickOption"));
      return;
    }

    if (!signedIn) {
      const trimmedEmail = notifyEmail.trim();
      if (!trimmedEmail) {
        setError(t("survey.emailRequired"));
        return;
      }
      if (!isValidSurveyEmail(trimmedEmail)) {
        setError(t("survey.emailInvalid"));
        return;
      }
    }

    setSubmitting(true);
    setError(null);

    const result = await submitPricingSurveyAction({
      productId,
      wouldPay,
      reason,
      note,
      notifyEmail: signedIn ? undefined : notifyEmail.trim(),
    });

    setSubmitting(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSubmitted(true);
  }

  return (
    <Dialog
      open={productId !== null}
      onOpenChange={(open) => {
        if (!open) resetAndClose();
      }}
    >
      <DialogContent className="border border-border bg-card p-5 text-card-foreground sm:max-w-md">
        {submitted ? (
          <div className="space-y-4 py-2">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <DialogTitle className="text-base font-semibold">
                  {t("survey.thanksTitle")}
                </DialogTitle>
                <DialogDescription className="mt-1.5 leading-relaxed">
                  {t("survey.thanksBody")}
                </DialogDescription>
              </div>
            </div>
            <DialogFooter className="-mx-5 -mb-5 border-border bg-[#0e141b] px-5 py-3">
              <Button type="button" size="sm" onClick={resetAndClose}>
                {t("survey.backToPricing")}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <DialogHeader>
              <div className="inline-flex w-fit items-center gap-1.5 rounded border border-[#1e5033] bg-[#0e2a1c] px-2 py-0.5 font-mono text-[0.625rem] tracking-[0.08em] text-[#8ce85f] uppercase">
                <HeartHandshake className="size-3" aria-hidden="true" />
                {t("survey.eyebrow")}
              </div>
              <DialogTitle className="mt-1 text-base font-semibold">
                {product
                  ? t("survey.title", {
                      name: localizedProductName(product, translator),
                      price: priceLabel,
                    })
                  : t("survey.titleFallback")}
              </DialogTitle>
              <DialogDescription className="leading-relaxed">
                {t("survey.body")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              <p className="text-xs font-medium text-foreground">
                {t("survey.wouldPay")}
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                {WILLINGNESS_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      setWouldPay(option.id);
                      setError(null);
                    }}
                    aria-pressed={wouldPay === option.id}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors",
                      wouldPay === option.id
                        ? "border-primary bg-[#142b1b] text-foreground"
                        : "border-border bg-[#0e141b] text-muted-foreground hover:border-input hover:text-foreground",
                    )}
                  >
                    {t(`survey.willing.${option.id}`)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-foreground">
                {t("survey.reason")}{" "}
                <span className="text-muted-foreground">{t("survey.reasonOptional")}</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SURVEY_REASONS.map((item) => {
                  const active = reason === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setReason(active ? null : item.id)}
                      aria-pressed={active}
                      className={cn(
                        "rounded-md border px-2.5 py-1 text-xs transition-colors",
                        active
                          ? "border-primary bg-[#142b1b] text-foreground"
                          : "border-border bg-[#0e141b] text-muted-foreground hover:border-input hover:text-foreground",
                      )}
                    >
                      {t(REASON_KEYS[item.id])}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={300}
                placeholder={t("survey.notePlaceholder")}
                aria-label={t("survey.noteAria")}
                className="h-9 bg-[#0e141b] text-xs"
              />
              {!signedIn ? (
                <Input
                  type="email"
                  required
                  autoComplete="email"
                  value={notifyEmail}
                  onChange={(e) => {
                    setNotifyEmail(e.target.value);
                    setError(null);
                  }}
                  maxLength={120}
                  placeholder={t("survey.emailPlaceholder")}
                  aria-label={t("survey.emailAria")}
                  className="h-9 bg-[#0e141b] text-xs"
                />
              ) : null}
            </div>

            {error ? (
              <p role="alert" className="text-xs text-[#ffb4ad]">
                {error}
              </p>
            ) : null}

            <DialogFooter className="-mx-5 -mb-5 border-border bg-[#0e141b] px-5 py-3">
              <Button type="button" size="sm" variant="ghost" onClick={resetAndClose}>
                {t("survey.cancel")}
              </Button>
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                {submitting ? t("survey.sending") : t("survey.send")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
