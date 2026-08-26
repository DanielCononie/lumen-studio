import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic redirect for the admin area.
 *
 * Renamed from `middleware` in Next.js 16. This is *not* the authorisation
 * check — it only looks for the presence of a session cookie, which proves
 * nothing about its contents. Its job is to bounce signed-out visitors before
 * a page does any database work. `requireAdmin()` in lib/auth/guard.ts is
 * what actually enforces access, on every page and every action.
 */
const SESSION_COOKIES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === "/admin/login") return NextResponse.next();

  const hasSession = SESSION_COOKIES.some((name) =>
    request.cookies.has(name),
  );
  if (hasSession) return NextResponse.next();

  const login = new URL("/admin/login", request.url);
  login.searchParams.set("from", `${pathname}${search}`);
  return NextResponse.redirect(login);
}

export const config = {
  // Both entries: `/admin/:path*` alone does not reliably match bare `/admin`.
  matcher: ["/admin", "/admin/:path*"],
};
