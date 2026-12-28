import type { CookieOptions } from "@supabase/ssr";

/** Set when someone ticks "Keep me signed in". Without it, every login cookie ends with the browser session. */
export const STAY_COOKIE = "miq_stay";
export const STAY_SECONDS = 60 * 86400;
const secure = process.env.NODE_ENV === "production" && !(process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("http://");
export const cookieBase = { path: "/", sameSite: "lax", httpOnly: true, secure } as const;

/** Login cookies are out of reach of page scripts, and last only as long as the person chose. Deletions pass through unchanged. */
export function sessionCookie(value: string, options: CookieOptions, stay: boolean): CookieOptions {
  if (!value || options.maxAge === 0) return { ...options, ...cookieBase };
  const { maxAge: _maxAge, expires: _expires, ...rest } = options;
  return { ...rest, ...cookieBase, ...(stay ? { maxAge: STAY_SECONDS } : {}) };
}
