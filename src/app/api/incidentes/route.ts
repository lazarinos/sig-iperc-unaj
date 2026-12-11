import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { nextSequentialCode } from "@/lib/sequences";

const createIncidentSchema = z.object({
  environmentId: z.string().min(1),
  type: z.enum([
    "CONDICION_SUBESTANDAR",
    "ACTO_SUBESTANDAR",
    "CUASI_ACCIDENTE",
    "INCIDENTE",
    "ACCIDENTE_LEVE",
    "EMERGENCIA",
  ]),
  severity: z.enum(["BAJA", "MEDIA", "ALTA", "CRITICA"]),
  title: z.string().min(4),
  description: z.string().min(8),
  immediateAction: z.string().optional().default(""),
  photoDataUrl: z
    .string()
    .max(450_000)
    .regex(
      /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/,
      "La foto debe ser una imagen válida (JPEG, PNG o WebP)."
    )
    .optional()
    .nullable(),
  isAnonymous: z.boolean().optional().default(false),
  reporterName: z.string().optional().default(""),
  reporterRole: z.enum([
    "ESTUDIANTE",
    "DOCENTE",
    "TECNICO_LAB",
    "ADMINISTRATIVO",
  ]),
  reporterEmail: z.string().optional().default(""),
  sourceChannel: z.enum(["WEB", "QR_LABORATORIO"]).default("WEB"),
});

export async function GET() {
  try {
    const session = await getSessionUser();
    const canSeePii =
      session &&
      (session.role === "CSST_APROBADOR" ||
        session.role === "AUTORIDAD_SIG" ||
        session.role === "JEFE_LABORATORIO");

    const incidents = await prisma.incidentReport.findMany({
      include: {
        environment: {
          include: {
            school: { include: { faculty: { include: { campus: true } } } },
          },
        },
        capas: { select: { id: true, code: true, status: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const sanitized = incidents.map((i) => ({
      ...i,
      reporterEmail: canSeePii ? i.reporterEmail : null,
      reporterName: canSeePii
        ? i.reporterName
        : i.isAnonymous
        ? "Reporte Anónimo"
        : "Comunidad UNAJ",
    }));

    return NextResponse.json({ incidents: sanitized });
  } catch (error) {
    console.error("GET /api/incidentes error:", error);
    return NextResponse.json(
      { error: "Error obteniendo reportes e incidentes." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = createIncidentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Complete los campos requeridos del reporte.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const effectiveName = d.isAnonymous
      ? "Reporte Anónimo (Comunidad UNAJ)"
      : d.reporterName.trim();

    if (!d.isAnonymous && effectiveName.length < 2) {
      return NextResponse.json(
        { error: "Ingrese su nombre o active la opción de Reporte Anónimo." },
        { status: 400 }
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const code = await nextSequentialCode(tx, "REP-UNAJ");
      const incident = await tx.incidentReport.create({
        data: {
          code,
          environmentId: d.environmentId,
          type: d.type,
          severity: d.severity,
          title: d.title,
          description: d.description,
          immediateAction: d.immediateAction || null,
          photoDataUrl: d.photoDataUrl || null,
          isAnonymous: d.isAnonymous,
          reporterName: effectiveName,
          reporterRole: d.reporterRole,
          reporterEmail: d.isAnonymous ? null : d.reporterEmail || null,
          sourceChannel: d.sourceChannel,
          status: "REPORTADO",
        },
        include: { environment: { select: { code: true, name: true } } },
      });

      await tx.auditLog.create({
        data: {
          actorName: effectiveName,
          actorRole: d.reporterRole,
          action:
            d.sourceChannel === "QR_LABORATORIO"
              ? "CREATE_INCIDENT_QR"
              : "CREATE_INCIDENT",
          entityType: "INCIDENTE",
          entityId: incident.code,
          summary: `Reportó ${d.type} (${d.severity}) en ${incident.environment.code}${
            d.isAnonymous ? " [Anónimo]" : ""
          }: ${d.title}.`,
        },
      });

      return incident;
    });

    return NextResponse.json({ incident: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/incidentes error:", error);
    return NextResponse.json(
      { error: "No se pudo registrar el reporte." },
      { status: 500 }
    );
  }
}
