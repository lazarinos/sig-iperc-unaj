import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { nextSequentialCode } from "@/lib/sequences";

const createTrainingSchema = z.object({
  title: z.string().min(5),
  topicType: z.enum([
    "INDUCCION",
    "CAPACITACION_LEY29783",
    "ENTRENAMIENTO_PETS",
    "SIMULACRO",
  ]),
  instructor: z.string().min(3),
  facultyScope: z.string().min(2),
  scheduledDate: z.coerce.date(),
  durationHours: z.number().min(0.5).max(40).default(2),
  targetAudience: z.string().min(3),
});

const completeTrainingSchema = z
  .object({
    id: z.string().min(1),
    attendeesCount: z.number().int().min(1),
    evaluatedCount: z.number().int().min(0),
    avgScore: z.number().min(0).max(20).optional().nullable(),
    evidenceSummary: z.string().min(8),
  })
  .refine((d) => d.evaluatedCount <= d.attendeesCount, {
    message: "Los evaluados no pueden superar al total de asistentes.",
  });

export async function GET() {
  try {
    const auth = await requireSession([
      "CSST_APROBADOR",
      "JEFE_LABORATORIO",
      "AUTORIDAD_SIG",
    ]);
    if (auth.error) return auth.error;

    const trainings = await prisma.trainingSession.findMany({
      orderBy: { scheduledDate: "desc" },
    });
    return NextResponse.json({ trainings });
  } catch (error) {
    console.error("GET /api/capacitaciones error:", error);
    return NextResponse.json(
      { error: "Error cargando capacitaciones." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireSession(["CSST_APROBADOR", "JEFE_LABORATORIO", "AUTORIDAD_SIG"]);
    if (auth.error) return auth.error;

    const body = await request.json().catch(() => null);
    const parsed = createTrainingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Complete los campos de la capacitación." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const created = await prisma.$transaction(async (tx) => {
      const code = await nextSequentialCode(tx, "CAP");
      const session = await tx.trainingSession.create({
        data: {
          code,
          title: d.title,
          topicType: d.topicType,
          instructor: d.instructor,
          facultyScope: d.facultyScope,
          scheduledDate: d.scheduledDate,
          durationHours: d.durationHours,
          targetAudience: d.targetAudience,
          status: "PROGRAMADA",
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action: "CREATE_TRAINING",
          entityType: "CAPACITACION",
          entityId: session.code,
          summary: `Programó ${session.code}: ${session.title}.`,
        },
      });
      return session;
    });

    return NextResponse.json({ training: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/capacitaciones error:", error);
    return NextResponse.json(
      { error: "No se pudo programar la capacitación." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireSession(["CSST_APROBADOR", "JEFE_LABORATORIO", "AUTORIDAD_SIG"]);
    if (auth.error) return auth.error;

    const body = await request.json().catch(() => null);
    const parsed = completeTrainingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos al cerrar asistencia." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      const session = await tx.trainingSession.update({
        where: { id: d.id },
        data: {
          attendeesCount: d.attendeesCount,
          evaluatedCount: d.evaluatedCount,
          avgScore: d.avgScore ?? null,
          evidenceSummary: d.evidenceSummary,
          status: "EJECUTADA",
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action: "COMPLETE_TRAINING",
          entityType: "CAPACITACION",
          entityId: session.code,
          summary: `Registró ejecución de ${session.code} (${d.attendeesCount} asistentes).`,
        },
      });
      return session;
    });

    return NextResponse.json({ training: updated });
  } catch (error) {
    console.error("PATCH /api/capacitaciones error:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar la capacitación." },
      { status: 500 }
    );
  }
}
