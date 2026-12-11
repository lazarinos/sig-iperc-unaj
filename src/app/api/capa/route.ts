import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { nextSequentialCode } from "@/lib/sequences";

const createCapaSchema = z.object({
  title: z.string().min(5),
  description: z.string().min(8),
  hierarchyLevel: z.enum([
    "ELIMINACION",
    "SUSTITUCION",
    "INGENIERIA",
    "ADMINISTRATIVO",
    "EPP",
  ]),
  sourceType: z.enum(["IPERC", "INCIDENTE", "INSPECCION"]).default("IPERC"),
  priority: z.enum(["BAJA", "MEDIA", "ALTA", "CRITICA"]).default("ALTA"),
  responsible: z.string().min(3),
  dueDate: z.coerce.date(),
  ipercRecordId: z.string().optional().nullable(),
  incidentReportId: z.string().optional().nullable(),
});

export async function GET() {
  try {
    const auth = await requireSession([
      "CSST_APROBADOR",
      "JEFE_LABORATORIO",
      "AUTORIDAD_SIG",
    ]);
    if (auth.error) return auth.error;

    const capas = await prisma.capaAction.findMany({
      include: {
        ipercRecord: {
          select: {
            id: true,
            code: true,
            hazardName: true,
            riskLevel: true,
            environment: { select: { code: true, name: true } },
          },
        },
        incidentReport: {
          select: {
            id: true,
            code: true,
            title: true,
            environment: { select: { code: true, name: true } },
          },
        },
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    });

    return NextResponse.json({ capas });
  } catch (error) {
    console.error("GET /api/capa error:", error);
    return NextResponse.json(
      { error: "Error cargando acciones correctivas (CAPA)." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireSession([
      "CSST_APROBADOR",
      "JEFE_LABORATORIO",
      "AUTORIDAD_SIG",
    ]);
    if (auth.error) return auth.error;

    const body = await request.json().catch(() => null);
    const parsed = createCapaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos para crear CAPA.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;

    const created = await prisma.$transaction(async (tx) => {
      const code = await nextSequentialCode(tx, "CAPA");
      const capa = await tx.capaAction.create({
        data: {
          code,
          title: d.title,
          description: d.description,
          hierarchyLevel: d.hierarchyLevel,
          sourceType: d.sourceType,
          priority: d.priority,
          responsible: d.responsible,
          dueDate: d.dueDate,
          status: "ABIERTA",
          ipercRecordId: d.ipercRecordId || null,
          incidentReportId: d.incidentReportId || null,
        },
      });

      // Si se abre una nueva CAPA vinculada a un IPERC, el riesgo residual vuelve a quedar pendiente hasta verificar eficacia
      if (d.ipercRecordId) {
        await tx.ipercRecord.update({
          where: { id: d.ipercRecordId },
          data: { residualActive: false },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action: "CREATE_CAPA",
          entityType: "CAPA",
          entityId: capa.code,
          summary: `Creó acción correctiva ${capa.code} (${capa.hierarchyLevel}) asignada a ${capa.responsible}.`,
        },
      });

      return capa;
    });

    return NextResponse.json({ capa: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/capa error:", error);
    return NextResponse.json(
      { error: "No se pudo crear la acción CAPA." },
      { status: 500 }
    );
  }
}
