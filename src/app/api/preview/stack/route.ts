import { NextResponse } from "next/server";
import { z } from "zod";
import { StackPreviewError, previewRepoStack } from "@/lib/pipeline/stack-preview";
import { createFixedWindowRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 30;

const BodySchema = z.object({
  repoUrl: z.string().trim().min(1).max(300),
});

const ipLimiter = createFixedWindowRateLimiter({ windowMs: 60_000, max: 10 });
const globalLimiter = createFixedWindowRateLimiter({ windowMs: 60_000, max: 120 });

function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "anonymous";
}

function json(body: unknown, init?: ResponseInit) {
  return NextResponse.json(body, {
    ...init,
    headers: {
      "Cache-Control": "no-store",
      ...(init?.headers ?? {}),
    },
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, code: "invalid-url" }, { status: 400 });
  }

  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return json({ ok: false, code: "invalid-url" }, { status: 400 });
  }

  const ipDecision = ipLimiter.check(clientKey(request));
  const globalDecision = globalLimiter.check("global");
  if (!ipDecision.allowed || !globalDecision.allowed) {
    const retryAfter = ipDecision.allowed
      ? globalDecision.allowed
        ? 1
        : globalDecision.retryAfterSeconds
      : ipDecision.retryAfterSeconds;
    return json(
      { ok: false, code: "rate-limited" },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }

  try {
    const preview = await previewRepoStack(parsed.data.repoUrl);
    return json({ ok: true, ...preview });
  } catch (error) {
    if (error instanceof StackPreviewError) {
      return json({ ok: false, code: error.code }, { status: error.httpStatus });
    }
    console.error("stack preview failed", error);
    return json({ ok: false, code: "github-error" }, { status: 500 });
  }
}
