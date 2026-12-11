import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  DUMMY_PASSWORD_HASH,
  isSecureRequest,
  rolePermissions,
  SESSION_COOKIE,
  verifyPasswordAsync,
  type UserRole,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const loginSchema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(4).max(128),
});

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request.headers);
    const ipLimit = checkRateLimit(`login:ip:${ip}`, 15, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        {
          error:
            "Demasiados intentos de inicio de sesión. Espere unos minutos e inténtelo nuevamente.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(ipLimit.retryAfterSec) },
        }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Ingrese un correo institucional y contraseña válidos." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const emailLimit = checkRateLimit(
      `login:email:${email}`,
      8,
      15 * 60 * 1000
    );
    if (!emailLimit.allowed) {
      return NextResponse.json(
        {
          error:
            "Cuenta temporalmente bloqueada por múltiples intentos fallidos. Intente más tarde.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(emailLimit.retryAfterSec) },
        }
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    // Verificación en tiempo constante para evitar enumeración de cuentas
    const hashToCheck = user?.passwordHash ?? DUMMY_PASSWORD_HASH;
    const passwordMatches = await verifyPasswordAsync(
      parsed.data.password,
      hashToCheck
    );
    const valid = Boolean(user && user.active && passwordMatches);

    if (!user || !valid) {
      await prisma.auditLog
        .create({
          data: {
            actorId: user?.id ?? null,
            actorName: email,
            actorRole: user?.role ?? "DESCONOCIDO",
            action: "LOGIN_FAILED",
            entityType: "SESION",
            entityId: user?.id ?? email,
            summary: `Intento fallido de inicio de sesión para ${email}.`,
            metadata: JSON.stringify({ ip }),
          },
        })
        .catch(() => {});

      return NextResponse.json(
        { error: "Credenciales incorrectas." },
        { status: 401 }
      );
    }

    const token = createSessionToken(user.id);
    const role = user.role as UserRole;

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: "LOGIN",
        entityType: "SESION",
        entityId: user.id,
        summary: `Inicio de sesión autenticado (${user.roleLabel}).`,
        metadata: JSON.stringify({ ip }),
      },
    });

    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role,
        roleLabel: user.roleLabel,
        department: user.department,
        ...rolePermissions(role),
      },
    });

    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecureRequest(request),
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return response;
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json(
      { error: "Error interno al autenticar." },
      { status: 500 }
    );
  }
}
