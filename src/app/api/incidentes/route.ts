import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireSession } from "@/lib/auth";
import { nextSequentialCode } from "@/lib/sequences";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const createIncidentSchema = z.object({
  environmentId: z.string().min(1).max(64),
  type: z.enum([
    "CONDICION_SUBESTANDAR",
    "ACTO_SUBESTANDAR",
    "CUASI_ACCIDENTE",
    "INCIDENTE",
    "INCIDENTE_PELIGROSO",
    "ACCIDENTE_LEVE",
    "ACCIDENTE_INCAPACITANTE",
    "ACCIDENTE_MORTAL",
    "EMERGENCIA",
  ]),
  severity: z.enum(["BAJA", "MEDIA", "ALTA", "CRITICA"]),
  title: z.string().min(4).max(200),
  description: z.string().min(8).max(2000),
  immediateAction: z.string().max(1000).optional().default(""),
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
  reporterName: z.string().max(120).optional().default(""),
  reporterRole: z.enum([
    "ESTUDIANTE",
    "DOCENTE",
    "TECNICO_LAB",
    "ADMINISTRATIVO",
  ]),
  reporterEmail: z
    .string()
    .max(120)
    .refine(
      (v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      "Ingrese un correo electrónico válido."
    )
    .optional()
    .default(""),
  sourceChannel: z.enum(["WEB", "QR_LABORATORIO"]).default("WEB"),
});

export async function GET() {
  try {
    const auth = await requireSession([
      "CSST_APROBADOR",
      "JEFE_LABORATORIO",
      "AUTORIDAD_SIG",
    ]);
    if (auth.error) return auth.error;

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
      take: 200,
    });

    const sanitized = incidents.map((i) => ({
      ...i,
      reporterName: i.isAnonymous ? "Reporte Anónimo" : i.reporterName,
      reporterEmail: i.isAnonymous ? null : i.reporterEmail,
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
    const sessionUser = await getSessionUser();
    const ip = getClientIp(request.headers);

    // Rate limit estricto en reportes públicos (evita DoS y flooding de AuditLog)
    const rate = checkRateLimit(
      `incident:${sessionUser?.id ?? ip}`,
      sessionUser ? 30 : 8,
      15 * 60 * 1000
    );
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error:
            "Límite de reportes excedido temporalmente. Intente nuevamente en unos minutos.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSec) },
        }
      );
    }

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
        { error: "Ingrese su cargo o unidad académica, o active la opción de Reporte Anónimo." },
        { status: 400 }
      );
    }

    // Si no hay sesión autenticada, forzar canal público QR y rol auditado confiable
    const effectiveChannel = sessionUser ? d.sourceChannel : "QR_LABORATORIO";
    const auditActorName = sessionUser
      ? sessionUser.name
      : d.isAnonymous
        ? "Reporte Anónimo QR"
        : `Externo QR (${effectiveName})`;
    const auditActorRole = sessionUser ? sessionUser.role : "PUBLICO_QR";

    const created = await prisma.$transaction(async (tx) => {
      const code = await nextSequentialCode(tx, "REP-UNAJ");
      const incident = await tx.incidentReport.create({
        data: {
          code,
          environmentId: d.environmentId,
          type: d.type,
          severity: d.severity,
          title: d.title.trim(),
          description: d.description.trim(),
          immediateAction: d.immediateAction.trim() || null,
          photoDataUrl: d.photoDataUrl || null,
          isAnonymous: d.isAnonymous,
          reporterName: effectiveName,
          reporterRole: d.reporterRole,
          reporterEmail: d.isAnonymous ? null : d.reporterEmail.trim() || null,
          sourceChannel: effectiveChannel,
          status: "REPORTADO",
        },
        include: { environment: { select: { code: true, name: true } } },
      });

      await tx.auditLog.create({
        data: {
          actorId: sessionUser?.id ?? null,
          actorName: auditActorName,
          actorRole: auditActorRole,
          action:
            effectiveChannel === "QR_LABORATORIO"
              ? "CREATE_INCIDENT_QR"
              : "CREATE_INCIDENT",
          entityType: "INCIDENTE",
          entityId: incident.code,
          summary: `Reportó ${d.type} (${d.severity}) en ${incident.environment.code}${
            d.isAnonymous ? " [Anónimo]" : ""
          }: ${d.title.trim()}.`,
          metadata: JSON.stringify({ ip, authenticated: Boolean(sessionUser) }),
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
