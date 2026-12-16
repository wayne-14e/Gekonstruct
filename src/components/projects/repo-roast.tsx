"use client";

import { useState, useTransition } from "react";
import { Flame, Share2 } from "lucide-react";
import { roastProjectAction } from "@/app/actions/projects";
import { Button } from "@/components/ui/button";
import { buildRoastShareText, createRoastShareImage } from "@/lib/share-roast";
import { useTranslation } from "@/lib/i18n/client";
import type { CompletedRepoRoast } from "@/lib/domain/repo-roast";

type RepoRoastProps = {
  projectId: string;
  projectTitle: string;
  repoUrl: string;
  hasSnapshot: boolean;
  initialRoast: Pick<CompletedRepoRoast, "quote" | "file"> | null;
};

export function RepoRoast({
  projectId,
  projectTitle,
  repoUrl,
  hasSnapshot,
  initialRoast,
}: RepoRoastProps) {
  const { t } = useTranslation();
  const [roast, setRoast] = useState(initialRoast);
  const [pending, startTransition] = useTransition();
  const [sharing, setSharing] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  function roastProject() {
    setMessage(null);
    startTransition(async () => {
      const result = await roastProjectAction(projectId);
      if (!result.ok) {
        setMessage({ error: true, text: result.error });
        return;
      }
      setRoast({ quote: result.quote, file: result.file });
    });
  }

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

  async function shareRoast() {
    if (!roast) return;
    setSharing(true);
    setMessage(null);
    const text = buildRoastShareText({
      projectTitle,
      quote: roast.quote,
      file: roast.file,
      repoUrl,
    });
    let imageDownloaded = false;
    let nativeShareFailed = false;

    try {
      const image = await createRoastShareImage({
        projectTitle,
        quote: roast.quote,
        file: roast.file,
      });
      if (
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [image] })
      ) {
        try {
          await navigator.share({
            title: t("roast.shareTitle", { name: projectTitle }),
            text,
            files: [image],
          });
          setMessage({ error: false, text: t("roast.shareReady") });
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") return;
          nativeShareFailed = true;
        }
      }

      downloadImage(image);
      imageDownloaded = true;
      if (!nativeShareFailed && typeof navigator.share === "function") {
        try {
          await navigator.share({
            title: t("roast.shareTitle", { name: projectTitle }),
            text,
          });
          setMessage({ error: false, text: t("roast.downloadedSheet") });
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") {
            setMessage({ error: false, text: t("roast.downloaded") });
            return;
          }
        }
      }

      await navigator.clipboard.writeText(text);
      setMessage({ error: false, text: t("roast.copied") });
    } catch {
      setMessage({
        error: true,
        text: imageDownloaded ? t("roast.copyFailed") : t("roast.error"),
      });
    } finally {
      setSharing(false);
    }
  }

  return (
    <section
      aria-labelledby="repo-roast-heading"
      className="rounded-2xl border border-[#584211] bg-[#2b1f06] p-5"
    >
      <div className="flex items-center gap-2">
        <Flame className="size-4 text-[#ffc53d]" aria-hidden="true" />
        <p id="repo-roast-heading" className="label-mono text-[#ffc53d]">
          {t("roast.eyebrow")}
        </p>
      </div>

      {roast ? (
        <blockquote className="mt-3 text-base font-semibold leading-relaxed text-[#ffd57a]">
          “{roast.quote}”
        </blockquote>
      ) : (
        <p className="mt-3 text-sm leading-relaxed text-[#d8b96d]">
          {t("roast.emptyBody")}
        </p>
      )}
      {roast ? (
        <p className="mt-2 text-xs text-[#d8b96d]">
          {t("roast.oneOnly")}
        </p>
      ) : null}

      {roast ? (
        <a
          href={`${repoUrl.replace(/\/$/, "")}/blob/HEAD/${roast.file}`}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex max-w-full rounded-md border border-[#584211] bg-[#1d1809] px-2 py-1 font-mono text-xs text-[#ffd57a] transition-colors hover:border-[#ffc53d]"
        >
          <span className="truncate">{roast.file}</span>
        </a>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          type="button"
          onClick={roastProject}
          disabled={pending || !hasSnapshot || roast !== null}
          className="border-[#584211] bg-[#ffc53d] text-[#211707] shadow-[0_3px_0_#8a6512] hover:bg-[#ffd77a] hover:brightness-100"
        >
          <Flame aria-hidden="true" />
          {pending ? t("roast.pending") : roast ? t("roast.used") : t("roast.cta")}
        </Button>
        {roast ? (
          <Button
            type="button"
            variant="outline"
            onClick={shareRoast}
            disabled={sharing}
            className="border-[#584211] text-[#ffd57a] hover:border-[#ffc53d] hover:bg-[#3a2b0c]"
          >
            <Share2 aria-hidden="true" />
            {sharing ? t("roast.preparing") : t("roast.share")}
          </Button>
        ) : null}
      </div>

      {message ? (
        <p
          className={`mt-3 text-sm ${message.error ? "text-destructive" : "text-[#ffd57a]"}`}
          role={message.error ? "alert" : "status"}
        >
          {message.text}
        </p>
      ) : null}
    </section>
  );
}
