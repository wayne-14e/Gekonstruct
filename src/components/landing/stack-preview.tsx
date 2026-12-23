"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, FolderGit2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Stack } from "@/lib/domain/project";
import type { MessageKey } from "@/lib/i18n";
import { useTranslation } from "@/lib/i18n/client";

type StackPreviewResult = {
  ok: true;
  repoUrl: string;
  owner: string;
  repo: string;
  stack: Stack;
  chips: string[];
};

type StackPreviewResponse = StackPreviewResult | { ok: false; code: string };

const ERROR_KEYS: Record<string, MessageKey> = {
  "invalid-url": "hero.preview.errorInvalid",
  "repo-not-found": "hero.preview.errorNotFound",
  "repo-empty": "hero.preview.errorUnavailable",
  "repo-unavailable": "hero.preview.errorUnavailable",
  "empty-snapshot": "hero.preview.errorUnavailable",
  "stack-not-recognized": "hero.preview.errorStack",
  "github-rate-limited": "hero.preview.errorRateLimited",
  "rate-limited": "hero.preview.errorRateLimited",
  "github-network": "hero.preview.errorNetwork",
  "github-error": "hero.preview.errorGeneric",
};

export function StackPreview() {
  const { t } = useTranslation();
  const [url, setUrl] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<StackPreviewResult | null>(null);
  const [errorKey, setErrorKey] = useState<MessageKey | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = url.trim();
    if (!trimmed || pending) return;

    setPending(true);
    setResult(null);
    setErrorKey(null);

    try {
      const response = await fetch("/api/preview/stack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl: trimmed }),
      });
      let data: StackPreviewResponse | null = null;
      try {
        data = (await response.json()) as StackPreviewResponse;
      } catch {
        data = null;
      }

      if (!response.ok || !data || !data.ok) {
        const code = data && !data.ok ? data.code : "github-error";
        setErrorKey(ERROR_KEYS[code] ?? "hero.preview.errorGeneric");
        return;
      }

      setResult(data);
    } catch {
      setErrorKey("hero.preview.errorNetwork");
    } finally {
      setPending(false);
    }
  }

  const loginHref = result
    ? `/login?next=${encodeURIComponent(`/dashboard?repo=${encodeURIComponent(result.repoUrl)}`)}`
    : null;

  return (
    <div className="animate-rise mt-8 w-full max-w-xl [animation-delay:150ms]">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-2 rounded-2xl border border-border bg-card/80 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:flex-row sm:items-center"
      >
        <label htmlFor="hero-repo-url" className="sr-only">
          {t("hero.preview.aria")}
        </label>
        <div className="relative min-w-0 flex-1">
          <FolderGit2
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="hero-repo-url"
            name="hero-repo-url"
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder={t("hero.preview.placeholder")}
            value={url}
            onChange={(event) => {
              setUrl(event.target.value);
              setResult(null);
              setErrorKey(null);
            }}
            disabled={pending}
            aria-invalid={Boolean(errorKey)}
            className="h-10 border-transparent bg-[#0e141b] pl-9 font-mono text-sm"
          />
        </div>
        <Button
          type="submit"
          variant="secondary"
          disabled={pending || url.trim().length === 0}
          className="sm:shrink-0"
        >
          {pending ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" />
              {t("hero.preview.loading")}
            </>
          ) : (
            t("hero.preview.cta")
          )}
        </Button>
      </form>

      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        {t("hero.preview.hint")}
      </p>

      {errorKey ? (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-[#65302d] bg-[#211413] px-3 py-2 text-left text-xs text-[#ffb4ad]"
        >
          {t(errorKey)}
        </p>
      ) : null}

      {result && loginHref ? (
        <div
          role="status"
          className="mt-3 rounded-2xl border border-[#1e5033] bg-[#0c1a12] p-4 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
        >
          <p className="label-mono !text-[#8ce85f]">
            {t("hero.preview.detected", { repo: `${result.owner}/${result.repo}` })}
          </p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {result.chips.map((chip) => (
              <li
                key={chip}
                className="rounded-md border border-border bg-[#0e141b] px-2 py-0.5 font-mono text-[0.6875rem] text-[#a9bccb]"
              >
                {chip}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t("hero.preview.continueHint")}
            </p>
            <Button asChild size="sm" className="sm:shrink-0">
              <Link href={loginHref}>
                {t("hero.preview.continue")}
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
