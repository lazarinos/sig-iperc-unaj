import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { computeSafetyIndices } from "@/lib/safety-stats";

const statSchema = z.object({
  year: z.number().int().min(2024).max(2035),
  month: z.number().int().min(1).max(12),
  exposedWorkers: z.number().int().min(1),
  hoursWorked: z.number().int().min(1),
  disablingInjuries: z.number().int().min(0),
  daysLost: z.number().int().min(0),
  fatalities: z.number().int().min(0).default(0),
  incidentsCount: z.number().int().min(0).default(0),
  notes: z.string().optional().default(""),
});

export async function GET() {
  try {
    const auth = await requireSession([
      "CSST_APROBADOR",
      "JEFE_LABORATORIO",
      "AUTORIDAD_SIG",
    ]);
    if (auth.error) return auth.error;

    const stats = await prisma.monthlySafetyStat.findMany({
      orderBy: [{ year: "desc" }, { month: "desc" }],
    });
    return NextResponse.json({ stats });
  } catch (error) {
    console.error("GET /api/estadisticas error:", error);
    return NextResponse.json(
      { error: "Error cargando estadísticas SST." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireSession(["CSST_APROBADOR", "AUTORIDAD_SIG"]);
    if (auth.error) return auth.error;

    const body = await request.json().catch(() => null);
    const parsed = statSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Revise los datos numéricos de horas-hombre y accidentes." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const period = `${d.year}-${String(d.month).padStart(2, "0")}`;
    const indices = computeSafetyIndices({
      hoursWorked: d.hoursWorked,
      disablingInjuries: d.disablingInjuries,
      daysLost: d.daysLost,
      fatalities: d.fatalities,
    });

    const stat = await prisma.$transaction(async (tx) => {
      const saved = await tx.monthlySafetyStat.upsert({
        where: { period },
        create: {
          period,
          year: d.year,
          month: d.month,
          exposedWorkers: d.exposedWorkers,
          hoursWorked: d.hoursWorked,
          disablingInjuries: d.disablingInjuries,
          daysLost: d.daysLost,
          fatalities: d.fatalities,
          incidentsCount: d.incidentsCount,
          freqIndex: indices.freqIndex,
          sevIndex: indices.sevIndex,
          accIndex: indices.accIndex,
          notes: d.notes || null,
        },
        update: {
          exposedWorkers: d.exposedWorkers,
          hoursWorked: d.hoursWorked,
          disablingInjuries: d.disablingInjuries,
          daysLost: d.daysLost,
          fatalities: d.fatalities,
          incidentsCount: d.incidentsCount,
          freqIndex: indices.freqIndex,
          sevIndex: indices.sevIndex,
          accIndex: indices.accIndex,
          notes: d.notes || null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action: "RECORD_STATS",
          entityType: "ESTADISTICA",
          entityId: period,
          summary: `Registró estadísticas SST ${period}: IF=${indices.freqIndex}, IG=${indices.sevIndex}, IA=${indices.accIndex}.`,
        },
      });

      return saved;
    });

    return NextResponse.json({ stat }, { status: 201 });
  } catch (error) {
    console.error("POST /api/estadisticas error:", error);
    return NextResponse.json(
      { error: "No se pudo guardar el registro estadístico." },
      { status: 500 }
    );
  }
}
