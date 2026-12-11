"use client";

import { useState } from "react";
import { Bot, Check, ChevronDown, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * One-click hand-off from Gekonstruct to the vibe-coder's own coding agent
 * (Cursor, Claude Code, Copilot, Codex). Collapsed by default so the session page
 * stays scannable; expanding shows the exact prompt that gets copied.
 */
export function DebugAgentPrompt({ prompt }: { prompt: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      toast.success("Agent prompt copied — paste it into your coding agent.");
    } catch {
      setOpen(true);
      toast.error("Couldn't copy automatically. Select the prompt text and copy it manually.");
    }
  }

  return (
    <section
      aria-labelledby="agent-prompt-heading"
      className="mt-8 overflow-hidden rounded-2xl border border-border bg-[#090e13]"
    >
      <div className="relative border-b border-border/70 px-5 py-4 sm:px-6">
        <div aria-hidden className="field-grid pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-[#1e5033] bg-[#0e2a1c] text-primary">
              <Bot className="size-4" aria-hidden="true" />
            </span>
            <div>
              <p className="label-mono text-muted-foreground">Fix it in your coding agent</p>
              <h2 id="agent-prompt-heading" className="mt-1 text-lg font-semibold text-foreground">
                Copy this bug report into Cursor, Claude Code or Copilot
              </h2>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
                The prompt names your real files, ranks the suspects by confidence and gives an
                ordered fix plan — so your agent can fix it in one pass without rewriting neighbouring files.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" onClick={() => void handleCopy()} className="gap-1.5">
              {copied ? (
                <>
                  <Check aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy aria-hidden="true" />
                  Copy prompt
                </>
              )}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setOpen((value) => !value)}
              aria-expanded={open}
              aria-controls="agent-prompt-body"
              className="gap-1.5"
            >
              <ChevronDown
                aria-hidden="true"
                className={cn("transition-transform", open && "rotate-180")}
              />
              {open ? "Hide prompt" : "Show prompt"}
            </Button>
          </div>
        </div>
      </div>

      {open ? (
        <div className="px-5 py-4 sm:px-6">
          <pre
            id="agent-prompt-body"
            className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-[#0e141b] p-4 font-mono text-[0.75rem] leading-relaxed text-[#c2dfcd]"
          >
            {prompt}
          </pre>
          <p className="mt-3 font-mono text-[0.6875rem] text-muted-foreground">
            {prompt.split("\n").length} lines · select manually if copying is blocked
          </p>
        </div>
      ) : null}
    </section>
  );
}
