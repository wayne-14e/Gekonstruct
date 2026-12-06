import { GitFork } from "lucide-react";

export function RemixedBadge({ ownerName }: { ownerName: string }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#155149] bg-[#0b2b2b] px-2.5 py-0.5 font-mono text-[0.6875rem] font-medium text-[#7ce7d8]">
      <GitFork className="size-3 shrink-0" aria-hidden="true" />
      <span className="truncate">Remixed from {ownerName}</span>
    </span>
  );
}
