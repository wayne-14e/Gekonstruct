"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/firebase/client";
import { signInAction } from "@/app/actions/auth";
import { useTranslation } from "@/lib/i18n/client";
import type { Translate } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { safeNextPath } from "@/lib/nav";

export function GoogleSignInButton({
  next,
  className,
  size = "lg",
  label,
}: {
  next?: string;
  className?: string;
  size?: "default" | "lg" | "sm";
  label?: string;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const [status, setStatus] = useState<"idle" | "working">("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setError(null);
    setStatus("working");
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const credential = await signInWithPopup(auth, provider);
      const idToken = await credential.user.getIdToken();

      const result = await signInAction({ idToken });
      if (!result.ok) {
        await signOut(auth).catch(() => undefined);
        setError(result.error);
        setStatus("idle");
        return;
      }

      router.replace(safeNextPath(next));
      router.refresh();
    } catch (caught) {
      const code = errorCode(caught);
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        setStatus("idle");
        return;
      }
      setError(messageForCode(code, t));
      setStatus("idle");
    }
  }

  return (
    <div className={cn("space-y-2", className)}>
      <Button
        type="button"
        size={size}
        className="w-full"
        onClick={handleClick}
        disabled={status === "working"}
        aria-busy={status === "working"}
      >
        {status === "working" ? (
          <>
            <Loader2 className="animate-spin" aria-hidden="true" />
            {t("login.signingIn")}
          </>
        ) : (
          (label ?? t("login.google"))
        )}
      </Button>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function errorCode(caught: unknown): string {
  if (typeof caught === "object" && caught !== null && "code" in caught) {
    return String((caught as { code: unknown }).code);
  }
  return "unknown";
}

function messageForCode(code: string, t: Translate): string {
  switch (code) {
    case "auth/popup-blocked":
      return t("login.popupBlocked");
    case "auth/unauthorized-domain":
      return t("login.unauthorizedDomain");
    case "auth/network-request-failed":
      return t("login.networkError");
    case "auth/operation-not-allowed":
      return t("login.notEnabled");
    default:
      return t("login.failed");
  }
}
