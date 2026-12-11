import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";

const patchDocSchema = z.object({
  status: z.enum(["VIGENTE", "OBSOLETO"]),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireSession(["CSST_APROBADOR", "AUTORIDAD_SIG"]);
    if (auth.error) return auth.error;

    const { id } = await context.params;
    const existing = await prisma.sigDocument.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Documento no encontrado." },
        { status: 404 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = patchDocSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Estado documental inválido." },
        { status: 400 }
      );
    }

    const { status } = parsed.data;

    const updated = await prisma.$transaction(async (tx) => {
      const doc = await tx.sigDocument.update({
        where: { id },
        data: {
          status,
          approvedBy:
            status === "VIGENTE"
              ? `${auth.user.roleLabel} — ${auth.user.name}`
              : existing.approvedBy,
          approvedAt: status === "VIGENTE" ? new Date() : existing.approvedAt,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action: status === "VIGENTE" ? "APPROVE_DOC" : "OBSOLETE_DOC",
          entityType: "DOCUMENTO",
          entityId: doc.code,
          summary: `${
            status === "VIGENTE" ? "Aprobó como VIGENTE" : "Retiró como OBSOLETO"
          } el documento ${doc.code}.`,
        },
      });

      return doc;
    });

    return NextResponse.json({ document: updated });
  } catch (error) {
    console.error("PATCH /api/documentos/[id] error:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el estado del documento." },
      { status: 500 }
    );
  }
}
