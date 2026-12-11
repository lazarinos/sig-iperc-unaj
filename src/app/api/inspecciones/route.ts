import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { nextSequentialCode } from "@/lib/sequences";
import { computeInspectionMetrics } from "@/lib/safety-stats";

const checklistItemSchema = z.object({
  item: z.string().min(2),
  status: z.enum(["CONFORME", "NO_CONFORME", "NA"]),
  observation: z.string().optional().default(""),
});

const createInspectionSchema = z.object({
  environmentId: z.string().min(1),
  type: z.enum([
    "PROGRAMADA",
    "BIOSEGURIDAD_RC_SBQR",
    "EMERGENCIA",
    "PRE_OPERACIONAL",
  ]),
  inspectedAt: z.coerce.date().optional(),
  items: z.array(checklistItemSchema).min(1),
  summary: z.string().min(5),
  autoCreateCapa: z.boolean().optional().default(false),
});

export async function GET() {
  try {
    const auth = await requireSession([
      "CSST_APROBADOR",
      "JEFE_LABORATORIO",
      "AUTORIDAD_SIG",
    ]);
    if (auth.error) return auth.error;

    const inspections = await prisma.inspection.findMany({
      include: {
        environment: {
          include: {
            school: { include: { faculty: { include: { campus: true } } } },
          },
        },
      },
      orderBy: { inspectedAt: "desc" },
    });
    return NextResponse.json({ inspections });
  } catch (error) {
    console.error("GET /api/inspecciones error:", error);
    return NextResponse.json(
      { error: "Error cargando inspecciones internas." },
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
    const parsed = createInspectionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Complete los campos del checklist de inspección." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const metrics = computeInspectionMetrics(d.items);

    const result = await prisma.$transaction(async (tx) => {
      const env = await tx.environment.findUnique({
        where: { id: d.environmentId },
      });
      if (!env) {
        return { error: "Ambiente no encontrado.", status: 404 as const };
      }

      const code = await nextSequentialCode(tx, "INSP");
      const inspection = await tx.inspection.create({
        data: {
          code,
          environmentId: d.environmentId,
          type: d.type,
          inspectorName: auth.user.name,
          inspectorId: auth.user.id,
          inspectedAt: d.inspectedAt ?? new Date(),
          checklistJson: JSON.stringify(d.items),
          conformityPct: metrics.conformityPct,
          findingsCount: metrics.findingsCount,
          summary: d.summary,
          status: metrics.status,
        },
        include: {
          environment: {
            include: { school: { include: { faculty: true } } },
          },
        },
      });

      let createdCapaCode: string | null = null;
      if (d.autoCreateCapa && metrics.findingsCount > 0) {
        const nonConformities = d.items
          .filter((i) => i.status === "NO_CONFORME")
          .map((i) => `${i.item}${i.observation ? ` (${i.observation})` : ""}`)
          .join("; ");
        const capaCode = await nextSequentialCode(tx, "CAPA");
        const due = new Date();
        due.setDate(due.getDate() + 10);
        await tx.capaAction.create({
          data: {
            code: capaCode,
            title: `Subsanar hallazgos de inspección ${code} en ${env.code}`,
            description: `Hallazgos no conformes: ${nonConformities}`,
            hierarchyLevel: "INGENIERIA",
            sourceType: "INSPECCION",
            priority: "ALTA",
            responsible: env.responsible,
            dueDate: due,
            status: "ABIERTA",
          },
        });
        createdCapaCode = capaCode;
      }

      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action: "CREATE_INSPECTION",
          entityType: "INSPECCION",
          entityId: inspection.code,
          summary: `Inspección ${inspection.code} en ${env.code}: ${metrics.conformityPct}% conformidad (${metrics.findingsCount} hallazgo/s)${
            createdCapaCode ? ` → generó ${createdCapaCode}` : ""
          }.`,
        },
      });

      return { inspection, createdCapaCode, status: 201 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(
      { inspection: result.inspection, createdCapaCode: result.createdCapaCode },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/inspecciones error:", error);
    return NextResponse.json(
      { error: "No se pudo registrar la inspección." },
      { status: 500 }
    );
  }
}
