import crypto from "crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "./prisma";

export const SESSION_COOKIE = "sig_unaj_session";

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 32) {
    return envSecret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "FATAL: SESSION_SECRET debe estar definido en producción con al menos 32 caracteres."
    );
  }
  return "sig-iperc-unaj-dev-only-secret-key-min-32-chars";
}

export type UserRole =
  | "CSST_APROBADOR"
  | "JEFE_LABORATORIO"
  | "AUTORIDAD_SIG"
  | "COMUNIDAD";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  roleLabel: string;
  department: string;
  canApproveIperc: boolean;
  canVerifyCapa: boolean;
  canCreateIperc: boolean;
  canApproveDocs: boolean;
  canInvestigateIncidents: boolean;
}

export const DUMMY_PASSWORD_HASH =
  "0123456789abcdef0123456789abcdef:00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000";

export function isInternalStaffRole(role: UserRole): boolean {
  return (
    role === "CSST_APROBADOR" ||
    role === "JEFE_LABORATORIO" ||
    role === "AUTORIDAD_SIG"
  );
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPasswordAsync(
  password: string,
  stored: string
): Promise<boolean> {
  return new Promise((resolve) => {
    const [salt, key] = stored.split(":");
    if (!salt || !key) return resolve(false);
    crypto.scrypt(password, salt, 64, (err, derived) => {
      if (err) return resolve(false);
      const keyBuf = Buffer.from(key, "hex");
      if (derived.length !== keyBuf.length) return resolve(false);
      resolve(crypto.timingSafeEqual(derived, keyBuf));
    });
  });
}

function signToken(payload: string): string {
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  const idx = token.lastIndexOf(".");
  if (idx === -1) return null;
  const payload = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
  if (sig.length !== expected.length) return null;
  const ok = crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  return ok ? payload : null;
}

export function createSessionToken(userId: string): string {
  const exp = Date.now() + 1000 * 60 * 60 * 12; // 12 hours
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp })).toString(
    "base64url"
  );
  return signToken(payload);
}

export function verifySessionToken(
  token: string
): { uid: string; exp: number } | null {
  const payloadB64 = verifyToken(token);
  if (!payloadB64) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as { uid?: string; exp?: number };
    if (!parsed.uid || typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
      return null;
    }
    return { uid: parsed.uid, exp: parsed.exp };
  } catch {
    return null;
  }
}

export function isSecureRequest(request: NextRequest): boolean {
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.COOKIE_SECURE === "false") return false;
  if (process.env.NODE_ENV === "production") return true;
  const proto =
    request.headers.get("x-forwarded-proto") ??
    request.nextUrl.protocol.replace(":", "");
  return proto === "https";
}

export function rolePermissions(role: UserRole) {
  return {
    canApproveIperc: role === "CSST_APROBADOR" || role === "AUTORIDAD_SIG",
    canVerifyCapa: role === "CSST_APROBADOR" || role === "AUTORIDAD_SIG",
    canCreateIperc: role === "CSST_APROBADOR" || role === "JEFE_LABORATORIO",
    canApproveDocs: role === "CSST_APROBADOR" || role === "AUTORIDAD_SIG",
    canInvestigateIncidents:
      role === "CSST_APROBADOR" ||
      role === "JEFE_LABORATORIO" ||
      role === "AUTORIDAD_SIG",
  };
}

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;
    if (!token) return null;

    const parsed = verifySessionToken(token);
    if (!parsed) return null;

    const user = await prisma.user.findUnique({
      where: { id: parsed.uid },
    });
    if (!user || !user.active) return null;

    const role = user.role as UserRole;
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role,
      roleLabel: user.roleLabel,
      department: user.department,
      ...rolePermissions(role),
    };
  } catch {
    return null;
  }
}

export async function requireSession(
  allowedRoles?: UserRole[]
): Promise<
  { user: SessionUser; error: null } | { user: null; error: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json(
        {
          error:
            "Sesión no autenticada. Inicie sesión con su cuenta institucional UNAJ.",
        },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      user: null,
      error: NextResponse.json(
        {
          error: `Permiso denegado. Su rol (${user.roleLabel}) no está autorizado para esta operación.`,
        },
        { status: 403 }
      ),
    };
  }

  return { user, error: null };
}
