"use client";

import { useState, useTransition } from "react";
import { Download, Loader2 } from "lucide-react";
import { exportToPdf } from "@/app/actions/projects";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n/client";

function downloadBase64Pdf(base64: string, filename: string): void {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export function ExportPdfButton({
  projectId,
  kind,
}: {
  projectId: string;
  kind: "overview" | "learn";
}) {
  const { t } = useTranslation();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  function exportPdf() {
    setMessage(null);
    startTransition(async () => {
      const result = await exportToPdf(projectId, kind);
      if (!result.ok) {
        setMessage({ error: true, text: result.error });
        return;
      }

      downloadBase64Pdf(result.base64, result.filename);
      setMessage({
        error: false,
        text: result.cached ? t("pdf.cached") : t("pdf.downloaded"),
      });
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button type="button" size="sm" variant="outline" onClick={exportPdf} disabled={pending}>
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : (
          <Download aria-hidden="true" />
        )}
        {pending ? t("pdf.building") : t("pdf.export")}
      </Button>
      {message ? (
        <p
          className={`max-w-56 text-right text-xs ${message.error ? "text-destructive" : "text-muted-foreground"}`}
          role={message.error ? "alert" : "status"}
        >
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
