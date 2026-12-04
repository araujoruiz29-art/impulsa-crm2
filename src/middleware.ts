import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

const PUBLIC_PATHS = [
  "/login",
  "/privacidad",
  "/eliminacion-datos",
  "/proforma",
  "/tienda",
  "/agendar",
  "/hotel",
  "/hotel-widget",
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/logout",
  "/api/public",
  "/api/v1",
  "/api/hotel/ical",
  "/api/hotel/widget",
  "/api/hotel/embed.js",
  "/api/webhooks/meta",
  "/api/cron/backup",
  "/api/cron/reminders",
];

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return true;
  }
  // Allow public PDF download links so WhatsApp Cloud API can fetch Proforma PDFs
  if (/^\/api\/quotes\/[^/]+\/pdf$/.test(pathname)) {
    return true;
  }
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/brand/") ||
    pathname === "/favicon.ico" ||
    pathname === "/manifest.json" ||
    pathname === "/sw.js"
  ) {
    return true;
  }
  return false;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Optional local bypass if explicitly disabled via env
  if (process.env.CRM_DISABLE_AUTH === "true") {
    return NextResponse.next();
  }

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "No autorizado. Inicia sesión." }, { status: 401 });
    }
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("next", `${pathname}${req.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  // Strict zero-data-access isolation for PLATFORM_ADMIN: only /admin and /api/admin/* + /api/auth/*
  if (session.role === "PLATFORM_ADMIN") {
    const allowedForPlatformAdmin =
      pathname === "/admin" ||
      pathname.startsWith("/admin/") ||
      pathname.startsWith("/api/admin/") ||
      pathname.startsWith("/api/auth/");
    if (!allowedForPlatformAdmin) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json(
          { error: "Acceso restringido: el Administrador SaaS no puede ver datos privados de empresas." },
          { status: 403 }
        );
      }
      return NextResponse.redirect(new URL("/admin", req.url));
    }
  }

  // Block non-admins from /admin page
  if (
    (pathname === "/admin" || pathname.startsWith("/admin/")) &&
    session.role !== "SUPERADMIN" &&
    session.role !== "PLATFORM_ADMIN"
  ) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
