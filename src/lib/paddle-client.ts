"use client";

/**
 * Minimal Paddle.js loader. Paddle's hosted SDK ships as a CDN script, so this
 * avoids another npm dependency while keeping checkout inside the app (the
 * overlay can redirect to our own success page).
 */

type PaddleEvent = { name: string; data?: { id?: string } };

type PaddleInstance = {
  Environment: { set(environment: "sandbox" | "production"): void };
  Initialize(options: {
    token: string;
    eventCallback?: (event: PaddleEvent) => void;
  }): void;
  Checkout: {
    open(options: {
      transactionId: string;
      settings?: {
        displayMode?: "overlay" | "inline";
        theme?: "light" | "dark";
        successUrl?: string;
      };
    }): void;
  };
};

declare global {
  interface Window {
    Paddle?: PaddleInstance;
  }
}

const SCRIPT_SRC = "https://cdn.paddle.com/paddle/v2/paddle.js";
let loader: Promise<PaddleInstance> | null = null;

function clientToken(): string {
  const token = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN?.trim();
  if (!token) throw new Error("NEXT_PUBLIC_PADDLE_CLIENT_TOKEN is not configured.");
  return token;
}

function environment(token: string): "sandbox" | "production" {
  const configured = process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT?.trim();
  if (configured === "sandbox" || configured === "production") return configured;
  return token.startsWith("test_") ? "sandbox" : "production";
}

function loadScript(): Promise<void> {
  if (window.Paddle) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${SCRIPT_SRC}"]`,
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Paddle.js failed")), {
        once: true,
      });
      return;
    }

    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Paddle.js failed"));
    document.head.appendChild(script);
  });
}

async function initPaddle(): Promise<PaddleInstance> {
  const token = clientToken();
  await loadScript();

  const paddle = window.Paddle;
  if (!paddle) throw new Error("Paddle.js did not load.");

  paddle.Environment.set(environment(token));
  paddle.Initialize({ token });
  return paddle;
}

function paddleInstance(): Promise<PaddleInstance> {
  loader ??= initPaddle().catch((error: unknown) => {
    loader = null;
    throw error;
  });
  return loader;
}

export async function openPaddleCheckout(input: {
  transactionId: string;
  successUrl: string;
}): Promise<void> {
  const paddle = await paddleInstance();
  paddle.Checkout.open({
    transactionId: input.transactionId,
    settings: {
      displayMode: "overlay",
      theme: "light",
      successUrl: input.successUrl,
    },
  });
}
