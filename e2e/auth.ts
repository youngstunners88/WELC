import type { BrowserContext } from "@playwright/test";
import { IDS, PORT, ownerUser } from "./mock-supabase.mjs";

export const APP_URL = `http://localhost:${process.env.E2E_PORT || 3210}`;
export const SUPABASE_URL = `http://localhost:${PORT}`;

const b64url = (s: string) => Buffer.from(s).toString("base64url");

/**
 * Sign the browser in as the owner by writing the session cookie
 * @supabase/ssr reads (sb-<host>-auth-token, "base64-" + base64url(JSON)).
 * The JWT is unsigned on purpose: only the mock server ever sees it.
 */
export async function signInAsOwner(
  context: BrowserContext,
  locale: "ko" | "en" = "en"
) {
  const exp = Math.floor(Date.now() / 1000) + 24 * 60 * 60;
  const jwt = [
    b64url(JSON.stringify({ alg: "HS256", typ: "JWT" })),
    b64url(
      JSON.stringify({
        sub: IDS.owner,
        aud: "authenticated",
        role: "authenticated",
        aal: "aal1",
        exp,
        email: "owner@example.test",
      })
    ),
    b64url("e2e-unsigned"),
  ].join(".");

  const session = {
    access_token: jwt,
    token_type: "bearer",
    expires_in: 24 * 60 * 60,
    expires_at: exp,
    refresh_token: "e2e-refresh",
    user: ownerUser(),
  };

  await context.addCookies([
    {
      name: "sb-localhost-auth-token",
      value: "base64-" + b64url(JSON.stringify(session)),
      url: APP_URL,
    },
    { name: "welc_locale", value: locale, url: APP_URL },
  ]);
}
