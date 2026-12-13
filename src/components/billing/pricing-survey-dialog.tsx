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
  type SurveyReasonId,
  type WillingnessChoice,
} from "@/lib/billing/pricing-survey";
import { cn } from "@/lib/utils";

export function PricingSurveyDialog({
  productId,
  signedIn,
  onClose,
}: {
  productId: ProductId | null;
  signedIn: boolean;
  onClose: () => void;
}) {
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
          ? "/mo"
          : product.interval === "annual"
            ? "/yr"
            : " one-time"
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
      setError("Pick one option above so your feedback counts.");
      return;
    }

    setSubmitting(true);
    setError(null);

    const result = await submitPricingSurveyAction({
      productId,
      wouldPay,
      reason,
      note,
      notifyEmail: signedIn ? undefined : notifyEmail,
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
                  Thanks for the support!
                </DialogTitle>
                <DialogDescription className="mt-1.5 leading-relaxed">
                  Your feedback was saved. Want early beta access to Builder features or
                  to share thoughts? Email{" "}
                  <a
                    href="mailto:support@gekonstruct.dev"
                    className="text-primary underline-offset-4 hover:underline"
                  >
                    support@gekonstruct.dev
                  </a>{" "}
                  or say hi in{" "}
                  <a
                    href="https://t.me/gekonstruct_chat"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline-offset-4 hover:underline"
                  >
                    @gekonstruct_chat
                  </a>
                  .
                </DialogDescription>
              </div>
            </div>
            <DialogFooter className="-mx-5 -mb-5 border-border bg-[#0e141b] px-5 py-3">
              <Button type="button" size="sm" onClick={resetAndClose}>
                Back to pricing
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <DialogHeader>
              <div className="inline-flex w-fit items-center gap-1.5 rounded border border-[#1e5033] bg-[#0e2a1c] px-2 py-0.5 font-mono text-[0.625rem] tracking-[0.08em] text-[#8ce85f] uppercase">
                <HeartHandshake className="size-3" aria-hidden="true" />
                Early Access Beta
              </div>
              <DialogTitle className="mt-1 text-base font-semibold">
                {product ? `${product.name} (${priceLabel})` : "Pricing feedback"}
              </DialogTitle>
              <DialogDescription className="leading-relaxed">
                Paid checkout isn&apos;t open yet — Gekonstruct is built by a 17-year-old
                solo founder, and payments launch once I turn 18. Your honest feedback
                means a lot!
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              <p className="text-xs font-medium text-foreground">
                Would you pay for this once checkout opens?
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
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-foreground">
                What made you click? <span className="text-muted-foreground">(optional)</span>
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
                      {item.label}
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
                placeholder="Any quick thoughts on pricing or features? (optional)"
                aria-label="Optional pricing feedback note"
                className="h-9 bg-[#0e141b] text-xs"
              />
              {!signedIn ? (
                <Input
                  type="email"
                  value={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.value)}
                  maxLength={120}
                  placeholder="Email to notify you when paid plans open (optional)"
                  aria-label="Email for launch notification"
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
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                {submitting ? "Sending…" : "Send feedback"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
