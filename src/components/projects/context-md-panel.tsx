"use client";

import { useState, useTransition } from "react";
import { Download, FileText, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { generateContextMd } from "@/app/actions/projects";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n/client";
import { intlLocale } from "@/lib/i18n/types";

function downloadName(projectTitle: string): string {
  const slug = projectTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
  return `${slug || "project"}-CONTEXT.md`;
}

export function ContextMdPanel({
  projectId,
  projectTitle,
  initialContent,
  initialGeneratedAt,
  className,
}: {
  projectId: string;
  projectTitle: string;
  initialContent: string | null;
  initialGeneratedAt: number | null;
  className?: string;
}) {
  const { lang, t } = useTranslation();
  const [content, setContent] = useState<string | null>(initialContent);
  const [generatedAt, setGeneratedAt] = useState<number | null>(initialGeneratedAt);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  function generate() {
    setMessage(null);
    startTransition(async () => {
      const result = await generateContextMd(projectId);
      if (!result.ok) {
        setMessage({ error: true, text: result.error });
        return;
      }
      setContent(result.content);
      setGeneratedAt(Date.now());
      setPreviewOpen(true);
      setMessage({
        error: false,
        text: t("context.ready"),
      });
    });
  }

  function download() {
    if (!content) return;
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = downloadName(projectTitle);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }

  return (
    <section
      aria-labelledby="context-md-heading"
      className={
        className ??
        "rounded-2xl border border-[#1e5033] bg-[#0e2a1c] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[#1e5033] bg-[#0a2117] text-primary">
            <FileText className="size-[18px]" aria-hidden="true" />
          </span>
          <div>
            <p className="label-mono">{t("context.plan")}</p>
            <h3 id="context-md-heading" className="mt-1 text-lg font-semibold text-foreground">
              {t("context.title")}
            </h3>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-[#a9cbb8]">
              {t("context.body")}
            </p>
          </div>
        </div>
        <Sparkles className="size-4 shrink-0 text-primary" aria-hidden="true" />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" onClick={generate} disabled={pending}>
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : content ? (
            <RefreshCw aria-hidden="true" />
          ) : (
            <FileText aria-hidden="true" />
          )}
          {pending
            ? t("context.writing")
            : content
              ? t("context.regenerate")
              : t("context.generate")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={download}
          disabled={!content}
          className="border-[#1e5033] text-[#c9f0b8] hover:border-[#2a6a45] hover:bg-[#123822]"
        >
          <Download aria-hidden="true" />
          {t("context.download")}
        </Button>
        {content ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setPreviewOpen((open) => !open)}
            aria-expanded={previewOpen}
          >
            {previewOpen ? t("context.hidePreview") : t("context.preview")}
          </Button>
        ) : null}
      </div>

      {content && generatedAt ? (
        <p className="mt-3 font-mono text-[0.6875rem] text-[#8db59c]">
          {t("context.generated", {
            date: new Date(generatedAt).toLocaleDateString(intlLocale(lang)),
            count: content.split(/\s+/).length,
          })}
        </p>
      ) : null}

      {message ? (
        <p
          className={`mt-3 text-sm ${message.error ? "text-destructive" : "text-[#c9f0b8]"}`}
          role={message.error ? "alert" : "status"}
        >
          {message.text}
        </p>
      ) : null}

      {content && previewOpen ? (
        <pre className="mt-3 max-h-96 overflow-auto rounded-xl border border-[#1e5033] bg-[#08140f] p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-[#c9ddcd]">
          {content}
        </pre>
      ) : null}
    </section>
  );
}
