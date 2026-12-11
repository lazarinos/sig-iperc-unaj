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

function getProxySecret(): string | null {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 32) return envSecret;
  if (process.env.NODE_ENV === "production") return null;
  return "sig-iperc-unaj-dev-only-secret-key-min-32-chars";
}

function base64UrlToUint8Array(b64url: string): Uint8Array<ArrayBuffer> {
  const padded = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + "=".repeat(padLen));
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function verifySessionCookie(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const idx = token.lastIndexOf(".");
  if (idx <= 0 || idx === token.length - 1) return false;

  const secret = getProxySecret();
  if (!secret) return false;

  const payloadB64 = token.slice(0, idx);
  const sigB64 = token.slice(idx + 1);

  try {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const sigBytes = base64UrlToUint8Array(sigB64);
    const validSig = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes,
      encoder.encode(payloadB64)
    );
    if (!validSig) return false;

    const payloadJson = new TextDecoder().decode(
      base64UrlToUint8Array(payloadB64)
    );
    const parsed = JSON.parse(payloadJson) as { uid?: string; exp?: number };
    return Boolean(parsed.uid && typeof parsed.exp === "number" && Date.now() <= parsed.exp);
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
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
  const isValid = await verifySessionCookie(token);

  if (!isValid) {
    if (pathname.startsWith("/api/")) {
      const res = NextResponse.json(
        { error: "Sesión requerida o expirada. Inicie sesión con su cuenta institucional UNAJ." },
        { status: 401 }
      );
      if (token) res.cookies.delete(SESSION_COOKIE);
      return res;
    }
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", pathname);
    }
    const res = NextResponse.redirect(loginUrl);
    if (token) res.cookies.delete(SESSION_COOKIE);
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
