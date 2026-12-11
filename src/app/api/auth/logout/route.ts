import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, isSecureRequest, SESSION_COOKIE } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (user) {
    await prisma.auditLog
      .create({
        data: {
          actorId: user.id,
          actorName: user.name,
          actorRole: user.role,
          action: "LOGOUT",
          entityType: "SESION",
          entityId: user.id,
          summary: `Cierre de sesión (${user.roleLabel}).`,
        },
      })
      .catch(() => {});
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    path: "/",
    maxAge: 0,
  });
  return response;
}
