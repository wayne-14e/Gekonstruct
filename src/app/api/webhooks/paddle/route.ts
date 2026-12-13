import { NextResponse } from "next/server";
import { handlePaddleWebhook } from "@/lib/billing/paddle";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request) {
  const rawBody = await request.text();

  try {
    await handlePaddleWebhook(
      rawBody,
      request.headers.get("paddle-signature"),
    );
    return NextResponse.json({ received: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Webhook failed.";
    console.error("Paddle webhook error", error);

    if (/signature/i.test(message)) {
      return NextResponse.json(
        { received: false, error: "Invalid signature." },
        { status: 401 },
      );
    }

    if (/not valid json|body is invalid/i.test(message)) {
      return NextResponse.json(
        { received: false, error: "Invalid payload." },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { received: false, error: "Webhook processing failed." },
      { status: 500 },
    );
  }
}
