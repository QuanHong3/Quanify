import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/session";

/**
 * Routes anyone can open. Everything else is the owner's private side.
 * The map, its planets and files are open to visitors read-only: those pages
 * decide what a visitor may see, and every server action checks for the owner
 * itself (lib/auth/owner.ts).
 */
const PUBLIC_PREFIXES = ["/unlock", "/signup", "/claim", "/gallery", "/map", "/doc", "/planet"];

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }

  const secret = process.env.SESSION_SECRET;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (secret && (await verifySession(token, secret))) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = "/unlock";
  url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Skip Next internals and static files (anything with a file extension).
  matcher: ["/((?!_next/|.*\\.[\\w]+$).*)"],
};
