"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { GitFork, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { remixProjectAction } from "@/app/actions/projects";
import { Button } from "@/components/ui/button";

export function RemixProjectButton({ shareId }: { shareId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleRemix() {
    if (pending) return;
    setError(null);
    startTransition(async () => {
      const result = await remixProjectAction(shareId);
      if (!result.ok) {
        if (result.existingProjectId) {
          router.push(`/projects/${result.existingProjectId}`);
          return;
        }
        setError(result.error);
        toast.error(result.error);
        return;
      }

      toast.success(
        result.alreadyExisted
          ? "Opening your existing remix."
          : "Project remixed! Start learning anytime.",
      );
      router.push(`/projects/${result.projectId}`);
      router.refresh();
    });
  }

  return (
    <div>
      <Button type="button" size="lg" disabled={pending} onClick={handleRemix}>
        {pending ? (
          <>
            <Loader2 className="animate-spin" aria-hidden="true" />
            Remixing…
          </>
        ) : (
          <>
            <GitFork aria-hidden="true" />
            Remix into my projects
          </>
        )}
      </Button>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
