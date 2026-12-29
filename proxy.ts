import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { cookieBase, sessionCookie, STAY_COOKIE, STAY_SECONDS } from "@/lib/supabase/cookies";

/** Refreshes the session cookie and turns signed-out visitors away early. Pages and actions check access again themselves. */
export async function proxy(request: NextRequest) {
  // Email links end on the home page when Supabase does not recognise the address we asked for. Finish the job from there.
  const q = request.nextUrl.searchParams;
  if (request.nextUrl.pathname === "/" && q.has("code")) return NextResponse.redirect(new URL(`/auth/confirm?code=${encodeURIComponent(q.get("code")!)}`, request.url));
  if (request.nextUrl.pathname === "/" && q.has("error_code")) return NextResponse.redirect(new URL("/login?expired=1", request.url));
  let response = NextResponse.next({ request });
  const stay = request.cookies.has(STAY_COOKIE);
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (items, headers) => {
        items.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        items.forEach(({ name, value, options }) => response.cookies.set(name, value, sessionCookie(value, options, stay)));
        // The choice lasts as long as the login it belongs to.
        if (stay) response.cookies.set(STAY_COOKIE, "1", { ...cookieBase, maxAge: STAY_SECONDS });
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  const { pathname, search } = request.nextUrl;
  const redirect = (to: string) => {
    const res = NextResponse.redirect(new URL(to, request.url));
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  };
  if (!data?.claims && (pathname.startsWith("/app") || pathname.startsWith("/admin"))) return redirect(`/login?next=${encodeURIComponent(pathname + search)}`);
  const guest = data?.claims?.app_metadata?.guest === true;
  if (guest && pathname === "/signup") return redirect("/app/save-plan");
  // A guest may log in to an account they already have.
  if (data?.claims && (pathname === "/signup" || pathname === "/guest" || (pathname === "/login" && !guest))) return redirect("/app/dashboard");
  return response;
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sitemap.xml|api/stripe|api/cron|api/webhooks|.*\\.(?:svg|png|jpg|webp|ico)$).*)"] };
