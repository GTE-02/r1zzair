/**
 * Development helper flags (quick link + sandbox payment).
 *
 * These helpers bypass real ownership / payment checks, so in production they
 * stay OFF unless the matching SERVER-ONLY variable is explicitly set to "true".
 * NEXT_PUBLIC_* variables are intentionally NOT trusted for this decision
 * (they are baked into the client bundle and are easy to copy by accident from
 * .env.example).
 */
function isProd(): boolean {
  return process.env.NODE_ENV === "production";
}

export function allowQuickLink(): boolean {
  return !isProd() || process.env.ALLOW_QUICK_LINK === "true";
}

export function allowSandboxPayment(): boolean {
  return !isProd() || process.env.ALLOW_SANDBOX_PAYMENT === "true";
}

/** What the browser is allowed to know about the dev helpers. */
export function flags() {
  return { quickLink: allowQuickLink(), sandboxPayment: allowSandboxPayment() };
}
