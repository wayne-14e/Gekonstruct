/**
 * Paddle environment detection, shared by the server gate and Paddle.js.
 *
 * Paddle API keys are prefixed `pdl_sdbx_` (sandbox) or `pdl_live_`
 * (production); client-side tokens are prefixed `test_` or `live_`. Deriving
 * the environment from both values means a half-finished sandbox → live swap
 * can be detected instead of creating a transaction in one environment and
 * opening checkout in the other.
 *
 * Kept free of `server-only` so the browser loader can use the same rules and
 * the logic can be unit tested.
 */

export type PaddleEnvironment = "sandbox" | "production";

export function paddleEnvironmentForKey(
  apiKey: string | null | undefined,
): PaddleEnvironment | null {
  if (!apiKey) return null;
  if (apiKey.startsWith("pdl_sdbx_")) return "sandbox";
  if (apiKey.startsWith("pdl_live_")) return "production";
  return null;
}

/**
 * The environment Paddle.js runs in: the explicit override wins (matching
 * `NEXT_PUBLIC_PADDLE_ENVIRONMENT` in the client loader); otherwise it follows
 * the token prefix. An unrecognized override is ignored.
 */
export function paddleEnvironmentForClient(
  token: string | null | undefined,
  override: string | null | undefined,
): PaddleEnvironment | null {
  const configured = override?.trim();
  if (configured === "sandbox" || configured === "production") return configured;
  if (!token) return null;
  if (token.startsWith("test_")) return "sandbox";
  if (token.startsWith("live_")) return "production";
  return null;
}

/**
 * True only when both credentials are recognized and point at the same
 * environment. Callers fail closed on `false`.
 */
export function paddleEnvironmentsMatch(
  apiKey: string | null | undefined,
  clientToken: string | null | undefined,
  override: string | null | undefined,
): boolean {
  const server = paddleEnvironmentForKey(apiKey);
  const client = paddleEnvironmentForClient(clientToken, override);
  return server !== null && client !== null && server === client;
}
