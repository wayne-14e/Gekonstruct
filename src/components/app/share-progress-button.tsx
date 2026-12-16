"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  buildProgressShareText,
  createProgressShareImage,
} from "@/lib/share-progress";
import { useTranslation } from "@/lib/i18n/client";

type ShareProgressButtonProps = {
  displayName: string;
  totalXp: number;
  badges: readonly string[];
};

export function ShareProgressButton({
  displayName,
  totalXp,
  badges,
}: ShareProgressButtonProps) {
  const { t } = useTranslation();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  function downloadImage(file: File) {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }

  function isShareCancelled(error: unknown) {
    return error instanceof DOMException && error.name === "AbortError";
  }

  async function shareProgress() {
    setPending(true);
    setMessage(null);
    const text = buildProgressShareText({ displayName, totalXp, badges });
    let imageDownloaded = false;
    let nativeShareFailed = false;

    try {
      const image = await createProgressShareImage({ displayName, totalXp, badges });
      if (
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [image] })
      ) {
        try {
          await navigator.share({
            title: t("profile.share.title"),
            text,
            files: [image],
          });
          setMessage({ error: false, text: t("profile.share.ready") });
          return;
        } catch (error) {
          if (isShareCancelled(error)) return;
          nativeShareFailed = true;
        }
      }

      downloadImage(image);
      imageDownloaded = true;

      if (!nativeShareFailed && typeof navigator.share === "function") {
        try {
          await navigator.share({ title: t("profile.share.title"), text });
          setMessage({
            error: false,
            text: t("profile.share.downloadedSheet"),
          });
          return;
        } catch (error) {
          if (isShareCancelled(error)) {
            setMessage({
              error: false,
              text: t("profile.share.downloaded"),
            });
            return;
          }
        }
      }

      await navigator.clipboard.writeText(text);
      setMessage({
        error: false,
        text: t("profile.share.copied"),
      });
    } catch (error) {
      console.error("share progress failed", error);
      setMessage({
        error: true,
        text: imageDownloaded
          ? t("profile.share.copyFailed")
          : t("profile.share.error"),
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      aria-labelledby="share-progress-heading"
      className="rounded-2xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-2xl">
          <p className="label-mono">{t("profile.share.eyebrow")}</p>
          <h2 id="share-progress-heading" className="mt-2 text-xl font-semibold text-foreground">
            {t("profile.share.title")}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {t("profile.share.body")}
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          onClick={shareProgress}
          disabled={pending}
          className="sm:shrink-0"
        >
          <Share2 aria-hidden="true" />
          {pending ? t("profile.share.preparing") : t("profile.share.cta")}
        </Button>
      </div>
      {message ? (
        <p
          className={`mt-4 text-sm ${message.error ? "text-destructive" : "text-primary"}`}
          role={message.error ? "alert" : "status"}
        >
          {message.text}
        </p>
      ) : null}
    </section>
  );
}
