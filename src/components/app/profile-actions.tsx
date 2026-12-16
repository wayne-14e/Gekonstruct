"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LogOut, RotateCcw, Save, Trash2 } from "lucide-react";
import { clearUserProgressAction, updateDisplayNameAction } from "@/app/actions/profile";
import { signOutAction } from "@/app/actions/auth";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/lib/i18n/client";

export function ProfileActions({ initialDisplayName }: { initialDisplayName: string }) {
  const router = useRouter();
  const { t } = useTranslation();
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [savedDisplayName, setSavedDisplayName] = useState(initialDisplayName);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const result = await updateDisplayNameAction(displayName);
      if (!result.ok) {
        setMessage({ error: true, text: result.error });
        return;
      }

      setDisplayName(displayName.trim());
      setSavedDisplayName(displayName.trim());
      setMessage({ error: false, text: t("profile.name.saved") });
      router.refresh();
    });
  }

  return (
    <section
      aria-labelledby="edit-name-heading"
      className="rounded-2xl border border-border bg-card p-5 sm:p-6"
    >
      <div>
        <p className="label-mono">{t("profile.name.eyebrow")}</p>
        <h2 id="edit-name-heading" className="mt-2 text-xl">
          {t("profile.name.title")}
        </h2>
      </div>
      <form onSubmit={saveName} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <label htmlFor="display-name" className="mb-1.5 block text-sm font-medium">
            {t("profile.name.label")}
          </label>
          <Input
            id="display-name"
            name="displayName"
            autoComplete="name"
            maxLength={60}
            required
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
        </div>
        <Button
          type="submit"
          variant="secondary"
          disabled={pending || !displayName.trim() || displayName.trim() === savedDisplayName}
        >
          <Save aria-hidden="true" />
          {pending ? t("common.saving") : t("profile.name.save")}
        </Button>
      </form>
      <p className="mt-2 text-xs text-muted-foreground">{t("profile.name.hint")}</p>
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

export function AccountActions() {
  const router = useRouter();
  const { t } = useTranslation();
  const [confirmation, setConfirmation] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function clearProgress() {
    setDialogError(null);
    startTransition(async () => {
      const result = await clearUserProgressAction(confirmation);
      if (!result.ok) {
        setDialogError(result.error);
        return;
      }

      setConfirmation("");
      setDialogOpen(false);
      setMessage({ error: false, text: t("profile.account.resetDone") });
      router.refresh();
    });
  }

  function signOut() {
    setMessage(null);
    startTransition(async () => {
      try {
        await signOutAction();
        router.push("/");
        router.refresh();
      } catch {
        setMessage({ error: true, text: t("profile.account.signOutFail") });
      }
    });
  }

  return (
    <section
      aria-labelledby="account-actions-heading"
      className="rounded-2xl border border-[#65302d] bg-[#211413] p-5 sm:p-6"
    >
      <p className="label-mono text-destructive">{t("profile.account.eyebrow")}</p>
      <h2 id="account-actions-heading" className="mt-2 text-xl">
        {t("profile.account.title")}
      </h2>
      <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        {t("profile.account.body")}
      </p>

      <div className="mt-5 flex flex-col gap-3 border-t border-[#65302d]/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-lg">
          <p className="text-sm font-semibold">{t("profile.account.startOver")}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {t("profile.account.startOverBody")}
          </p>
        </div>
        <Button
          type="button"
          variant="destructive"
          onClick={() => {
            setDialogError(null);
            setDialogOpen(true);
          }}
          disabled={pending}
        >
          <Trash2 aria-hidden="true" />
          {t("profile.account.reset")}
        </Button>
      </div>

      <div className="mt-5 flex flex-col gap-3 border-t border-[#65302d]/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-lg">
          <p className="text-sm font-semibold">{t("profile.account.leave")}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("profile.account.leaveBody")}
          </p>
        </div>
        <Button type="button" variant="outline" onClick={signOut} disabled={pending}>
          <LogOut aria-hidden="true" />
          {pending ? t("profile.account.wait") : t("profile.account.signOut")}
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

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!pending) {
            setDialogOpen(open);
            if (!open) {
              setConfirmation("");
              setDialogError(null);
            }
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("profile.account.resetTitle")}</DialogTitle>
            <DialogDescription>{t("profile.account.resetBody")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label htmlFor="erase-confirmation" className="text-sm font-medium">
              {t("profile.account.confirmLabel")}
            </label>
            <Input
              id="erase-confirmation"
              autoComplete="off"
              value={confirmation}
              onChange={(event) => {
                setConfirmation(event.target.value);
                setDialogError(null);
              }}
            />
          </div>
          {dialogError ? (
            <p className="text-sm text-destructive" role="alert">
              {dialogError}
            </p>
          ) : null}
          <DialogFooter className="sm:mx-0 sm:mb-0 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => {
                setDialogOpen(false);
                setConfirmation("");
                setDialogError(null);
              }}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pending || confirmation !== "DELETE"}
              onClick={clearProgress}
            >
              <RotateCcw aria-hidden="true" />
              {pending ? t("profile.account.resetting") : t("profile.account.reset")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
