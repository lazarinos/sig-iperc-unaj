import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  isSecureRequest,
  rolePermissions,
  SESSION_COOKIE,
  verifyPasswordAsync,
  type UserRole,
} from "@/lib/auth";

const loginSchema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(4).max(128),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Ingrese un correo institucional y contraseña válidos." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    const valid =
      user && user.active
        ? await verifyPasswordAsync(parsed.data.password, user.passwordHash)
        : false;

    if (!user || !valid) {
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
