"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteProjectAction } from "@/app/actions/projects";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "@/lib/i18n/client";

export function DeleteProjectButton({
  projectId,
  projectTitle,
  isRemixed = false,
}: {
  projectId: string;
  projectTitle: string;
  isRemixed?: boolean;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function deleteProject() {
    setError(null);
    startTransition(async () => {
      const result = await deleteProjectAction(projectId);
      if (!result.ok) {
        setError(result.error);
        return;
      }

      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!pending) {
          setOpen(nextOpen);
          if (!nextOpen) setError(null);
        }
      }}
    >
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={pending}
        className="grid size-9 shrink-0 place-items-center rounded-md border border-border text-muted-foreground transition-colors hover:border-destructive/60 hover:bg-destructive/10 hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        aria-label={t("project.deleteAria", { name: projectTitle })}
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </button>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("project.deleteTitle", { name: projectTitle })}</DialogTitle>
          <DialogDescription>
            {isRemixed ? t("project.deleteBodyRemixed") : t("project.deleteBody")}
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => setOpen(false)}
          >
            {t("common.cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={deleteProject}
          >
            {pending ? t("project.deleting") : t("project.delete")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
