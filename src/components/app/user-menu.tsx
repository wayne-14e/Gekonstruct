"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  LogOut,
  LayoutDashboard,
  UserRound,
  FolderGit2,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PlanBadge } from "@/components/billing/plan-badge";
import { signOutAction } from "@/app/actions/auth";
import type { SessionUser } from "@/lib/auth/session";
import type { UserPlan } from "@/lib/domain/user";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

export function UserMenu({
  user,
  plan = "free",
}: {
  user: SessionUser;
  plan?: UserPlan;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleSignOut() {
    startTransition(async () => {
      await signOutAction();
      router.push("/");
      router.refresh();
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex items-center gap-2 rounded-full border border-border bg-card py-1 pr-2.5 pl-1 text-sm font-medium transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        aria-label={`Account menu for ${user.displayName}`}
      >
        <span className="grid size-7 place-items-center rounded-full bg-secondary text-[0.6875rem] font-semibold tracking-wide text-secondary-foreground uppercase">
          {initials(user.displayName)}
        </span>
        <span className="hidden max-w-32 truncate sm:block">{user.displayName}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="space-y-0.5">
          <span className="flex items-center justify-between gap-2">
            <span className="block truncate text-sm font-medium text-foreground">
              {user.displayName}
            </span>
            <PlanBadge plan={plan} />
          </span>
          <span className="block truncate text-xs font-normal text-muted-foreground">
            {user.email ?? "Signed in with Google"}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => router.push("/dashboard")}>
          <LayoutDashboard aria-hidden="true" />
          Dashboard
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => router.push("/projects")}>
          <FolderGit2 aria-hidden="true" />
          Projects
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            router.push("/profile");
          }}
        >
          <UserRound aria-hidden="true" />
          My profile
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => router.push("/pricing")}>
          <Sparkles aria-hidden="true" />
          {plan === "free" ? "Upgrade plan" : "Manage plan"}
          <ArrowUpRight className="ml-auto size-3.5" aria-hidden="true" />
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" disabled={pending} onSelect={handleSignOut}>
          <LogOut aria-hidden="true" />
          {pending ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
