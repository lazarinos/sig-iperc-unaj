import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";

const updateIncidentSchema = z.object({
  status: z.enum(["REPORTADO", "EN_EVALUACION", "EN_ACCION", "CERRADO"]),
  rootCauseImmediate: z.string().max(2000).optional(),
  rootCauseBasic: z.string().max(2000).optional(),
  investigationNotes: z.string().max(2000).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireSession([
      "CSST_APROBADOR",
      "JEFE_LABORATORIO",
      "AUTORIDAD_SIG",
    ]);
    if (auth.error) return auth.error;

    const { id } = await context.params;
    const existing = await prisma.incidentReport.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Reporte de incidente no encontrado." },
        { status: 404 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = updateIncidentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos de investigación inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (
      d.status === "CERRADO" &&
      auth.user.role !== "CSST_APROBADOR" &&
      auth.user.role !== "AUTORIDAD_SIG"
    ) {
      return NextResponse.json(
        {
          error:
            "Segregación ISO 45001: Solo el CSST o la Autoridad SIG pueden cerrar formalmente un reporte/incidente.",
        },
        { status: 403 }
      );
    }

    const imm = (d.rootCauseImmediate ?? existing.rootCauseImmediate ?? "").trim();
    const bas = (d.rootCauseBasic ?? existing.rootCauseBasic ?? "").trim();

    if (d.status === "CERRADO" && (imm.length < 8 || bas.length < 8)) {
      return NextResponse.json(
        {
          error:
            "ISO 45001:10.2 / R.M. 050-2013-TR: Para cerrar un incidente debe registrar Causa Inmediata y Causa Básica (mín. 8 caracteres cada una).",
        },
        { status: 422 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const inc = await tx.incidentReport.update({
        where: { id },
        data: {
          status: d.status,
          rootCauseImmediate: imm || null,
          rootCauseBasic: bas || null,
          investigationNotes:
            d.investigationNotes ?? existing.investigationNotes,
          closedBy:
            d.status === "CERRADO"
              ? `${auth.user.roleLabel} — ${auth.user.name}`
              : existing.closedBy,
          closedAt: d.status === "CERRADO" ? new Date() : existing.closedAt,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action: "UPDATE_INCIDENT",
          entityType: "INCIDENTE",
          entityId: inc.code,
          summary: `Actualizó investigación de ${inc.code} a estado ${inc.status}.`,
        },
      });

      return inc;
    });

    return NextResponse.json({ incident: updated });
  } catch (error) {
    console.error("PATCH /api/incidentes/[id] error:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el incidente." },
      { status: 500 }
    );
  }
}
