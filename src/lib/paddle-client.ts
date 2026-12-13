"use client";

import { paddleEnvironmentForClient } from "@/lib/billing/environment";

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
    pwCustomer?: { id: string };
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
let initializedCustomerId: string | null = null;

function validPaddleCustomerId(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && trimmed.startsWith("ctm_") ? trimmed : null;
}

function clientToken(): string {
  const token = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN?.trim();
  if (!token) throw new Error("NEXT_PUBLIC_PADDLE_CLIENT_TOKEN is not configured.");
  return token;
}

function environment(token: string): "sandbox" | "production" {
  return (
    paddleEnvironmentForClient(token, process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT) ??
    "production"
  );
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

async function initPaddle(paddleCustomerId?: string | null): Promise<PaddleInstance> {
  const token = clientToken();
  await loadScript();

  const paddle = window.Paddle;
  if (!paddle) throw new Error("Paddle.js did not load.");

  // Live ("production") is Paddle.js's default; only set Environment for sandbox.
  if (environment(token) === "sandbox") {
    paddle.Environment.set("sandbox");
  }

  const customerId = validPaddleCustomerId(paddleCustomerId);
  paddle.Initialize({
    token,
    ...(customerId ? { pwCustomer: { id: customerId } } : {}),
  });
  initializedCustomerId = customerId;
  return paddle;
}

function paddleInstance(paddleCustomerId?: string | null): Promise<PaddleInstance> {
  const nextCustomerId = validPaddleCustomerId(paddleCustomerId);
  if (loader && nextCustomerId && nextCustomerId !== initializedCustomerId) {
    loader = null;
  }

  loader ??= initPaddle(nextCustomerId).catch((error: unknown) => {
    loader = null;
    initializedCustomerId = null;
    throw error;
  });
  return loader;
}

/** Initialize Paddle.js (used by Retain when a signed-in user has a Paddle customer id). */
export async function ensurePaddleInitialized(
  paddleCustomerId?: string | null,
): Promise<void> {
  await paddleInstance(paddleCustomerId);
}

export async function openPaddleCheckout(input: {
  transactionId: string;
  successUrl: string;
  paddleCustomerId?: string | null;
}): Promise<void> {
  const paddle = await paddleInstance(input.paddleCustomerId);
  paddle.Checkout.open({
    transactionId: input.transactionId,
    settings: {
      displayMode: "overlay",
      theme: "light",
      successUrl: input.successUrl,
    },
  });
}
