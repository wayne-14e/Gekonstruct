"use client";

import { useState, useTransition } from "react";
import { Check, Copy, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { shareProjectAction } from "@/app/actions/projects";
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
import { useTranslation } from "@/lib/i18n/client";

export function ShareProjectButton({
  projectId,
  projectTitle,
  initialShareId,
}: {
  projectId: string;
  projectTitle: string;
  initialShareId: string | null;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [shareId, setShareId] = useState<string | null>(initialShareId);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const shareUrl =
    typeof window !== "undefined" && shareId
      ? `${window.location.origin}/remix/${shareId}`
      : shareId
        ? `/remix/${shareId}`
        : "";

  async function copyUrl(url: string, showToast: boolean) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      if (showToast) toast.success(t("project.shareCopied"));
    } catch {
      // Clipboard may be blocked after an async transition; the dialog input stays available.
    }
  }

  function handleOpen() {
    setError(null);
    setCopied(false);

    if (shareId) {
      setOpen(true);
      const url = `${window.location.origin}/remix/${shareId}`;
      void copyUrl(url, false);
      return;
    }

    startTransition(async () => {
      const result = await shareProjectAction(projectId);
      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
        return;
      }

      setShareId(result.shareId);
      setOpen(true);
      const url = `${window.location.origin}${result.sharePath}`;
      void copyUrl(url, false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={handleOpen}
        aria-label={t("project.shareAria", { name: projectTitle })}
      >
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : (
          <Share2 aria-hidden="true" />
        )}
        {t("project.share")}
      </Button>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("project.shareTitle", { name: projectTitle })}</DialogTitle>
          <DialogDescription>{t("project.shareBody")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-xl border border-border bg-[#0e141b] p-3 text-xs leading-relaxed text-muted-foreground">
            {t("project.shareIncludes")}
          </div>

          <div className="flex items-center gap-2">
            <Input
              readOnly
              value={shareUrl}
              aria-label={t("project.shareLinkAria")}
              className="font-mono text-xs"
              onFocus={(event) => event.currentTarget.select()}
            />
            <Button
              type="button"
              size="sm"
              onClick={() => void copyUrl(shareUrl, true)}
              disabled={!shareUrl}
            >
              {copied ? (
                <>
                  <Check aria-hidden="true" />
                  {t("common.copied")}
                </>
              ) : (
                <>
                  <Copy aria-hidden="true" />
                  {t("common.copy")}
                </>
              )}
            </Button>
          </div>

          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            {t("common.done")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
