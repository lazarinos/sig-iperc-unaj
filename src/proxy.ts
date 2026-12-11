import { NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE = "sig_unaj_session";

// Rutas públicas permitidas sin sesión:
// - /login y /api/auth/* (autenticación)
// - /qr/*, /api/ambientes/* y POST /api/incidentes (escaneo físico QR en laboratorios)
// - assets estáticos (_next, images, favicon)
const PUBLIC_PREFIXES = [
  "/login",
  "/qr/",
  "/api/auth/",
  "/api/ambientes/",
  "/images/",
  "/_next/",
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname === "/favicon.ico" ||
    PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  ) {
    return NextResponse.next();
  }

  // Permite reporte rápido público (POST /api/incidentes) desde QR
  if (pathname === "/api/incidentes" && request.method === "POST") {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const hasTokenShape = Boolean(token && token.includes(".") && token.length > 32);

  if (!hasTokenShape) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Sesión requerida. Inicie sesión con su cuenta institucional UNAJ." },
        { status: 401 }
      );
    }
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
