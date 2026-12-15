import { NextResponse } from "next/server";
import { jwtVerify } from "jose";

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET);
const UNSAFE = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export async function middleware(req) {
  const { pathname } = req.nextUrl;

  // ── API: block cross-site write requests (CSRF defence in depth on top of
  // the SameSite=Lax session cookie). Browsers always send Origin on
  // cross-origin POSTs, so a mismatch means another site is calling us.
  if (pathname.startsWith("/api/")) {
    if (UNSAFE.has(req.method)) {
      const origin = req.headers.get("origin");
      if (origin && new URL(origin).host !== req.nextUrl.host) {
        return NextResponse.json({ message: "Cross-site request blocked" }, { status: 403 });
      }
      const type = req.headers.get("content-type") || "";
      const len = Number(req.headers.get("content-length") || 0);
      if (len > 0 && !type.includes("application/json")) {
        return NextResponse.json({ message: "Expected JSON" }, { status: 415 });
      }
      if (len > 32 * 1024) {
        return NextResponse.json({ message: "Request too large" }, { status: 413 });
      }
    }
    return NextResponse.next();
  }

  const token = req.cookies.get("ti_session")?.value;
  let user = null;

  if (token) {
    try {
      const { payload } = await jwtVerify(token, JWT_SECRET, { algorithms: ["HS256"] });
      user = payload;
    } catch {
      user = null;
    }
  }

  if (pathname.startsWith("/account") && !user) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  if (pathname.startsWith("/admin")) {
    if (!user) {
      return NextResponse.redirect(new URL("/login", req.url));
    }

    // The admin page re-checks the role in the database.
    if (user.role !== "admin") {
      return NextResponse.redirect(new URL("/", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/account/:path*", "/admin/:path*", "/api/:path*"],
};
