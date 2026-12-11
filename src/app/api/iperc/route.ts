import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { evaluateIperc, validateResidualCoherence } from "@/lib/iperc-engine";
import { getSessionUser, requireSession } from "@/lib/auth";
import { nextSequentialCode } from "@/lib/sequences";

const createIpercSchema = z.object({
  environmentId: z.string().min(1),
  period: z.string().min(4).default("2026-II"),
  jobPosition: z.string().min(3),
  vulnerableGroup: z.string().optional().default(""),
  processName: z.string().min(3),
  activity: z.string().min(3),
  task: z.string().min(3),
  condition: z.enum(["RUTINARIA", "NO_RUTINARIA", "EMERGENCIA"]).default("RUTINARIA"),
  hazardCode: z.string().min(1),
  hazardName: z.string().min(3),
  hazardCategory: z.enum([
    "SEGURIDAD",
    "FISICO",
    "QUIMICO",
    "BIOLOGICO",
    "ERGONOMICO",
    "PSICOSOCIAL",
    "EMERGENCIA",
  ]),
  riskEvent: z.string().min(3),
  consequence: z.string().min(3),
  legalRequirement: z
    .string()
    .optional()
    .default("Ley N° 29783 · D.S. 005-2012-TR · R.M. 050-2013-TR"),
  existingControls: z.string().min(2),
  idxA: z.number().int().min(1).max(3),
  idxB: z.number().int().min(1).max(3),
  idxC: z.number().int().min(1).max(3),
  idxD: z.number().int().min(1).max(3),
  severity: z.number().int().min(1).max(3),
  ctrlElimination: z.string().optional().default("N/A"),
  ctrlSubstitution: z.string().optional().default("N/A"),
  ctrlEngineering: z.string().optional().default(""),
  ctrlAdmin: z.string().optional().default(""),
  ctrlEpp: z.string().optional().default(""),
  resIdxA: z.number().int().min(1).max(3),
  resIdxB: z.number().int().min(1).max(3),
  resIdxC: z.number().int().min(1).max(3),
  resIdxD: z.number().int().min(1).max(3),
  resSeverity: z.number().int().min(1).max(3),
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const environmentId = searchParams.get("environmentId");
    const riskLevel = searchParams.get("riskLevel");
    const status = searchParams.get("status");
    const search = searchParams.get("search")?.trim().toLowerCase();

    const session = await getSessionUser();
    const isInternalStaff =
      session !== null &&
      (session.role === "CSST_APROBADOR" ||
        session.role === "JEFE_LABORATORIO" ||
        session.role === "AUTORIDAD_SIG");

    // Ley N° 29783 Art. 35: El público y comunidad solo visualizan matrices IPERC APROBADAS.
    const effectiveStatus = isInternalStaff ? status : "APROBADO";

    const records = await prisma.ipercRecord.findMany({
      where: {
        archivedAt: null,
        ...(environmentId ? { environmentId } : {}),
        ...(riskLevel ? { riskLevel } : {}),
        ...(effectiveStatus ? { status: effectiveStatus } : {}),
      },
      include: {
        environment: {
          include: {
            school: {
              include: {
                faculty: { include: { campus: true } },
              },
            },
          },
        },
        capas: {
          select: { id: true, code: true, status: true, title: true },
        },
      },
      orderBy: [{ riskScore: "desc" }, { createdAt: "desc" }],
    });

    const filtered = search
      ? records.filter(
          (r) =>
            r.code.toLowerCase().includes(search) ||
            r.jobPosition.toLowerCase().includes(search) ||
            r.processName.toLowerCase().includes(search) ||
            r.activity.toLowerCase().includes(search) ||
            r.task.toLowerCase().includes(search) ||
            r.hazardName.toLowerCase().includes(search) ||
            r.riskEvent.toLowerCase().includes(search) ||
            r.consequence.toLowerCase().includes(search) ||
            r.environment.name.toLowerCase().includes(search) ||
            r.environment.school.name.toLowerCase().includes(search)
        )
      : records;

    return NextResponse.json({ records: filtered });
  } catch (error) {
    console.error("GET /api/iperc error:", error);
    return NextResponse.json(
      { error: "Error obteniendo matriz IPERC." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireSession(["CSST_APROBADOR", "JEFE_LABORATORIO"]);
    if (auth.error) return auth.error;

    const body = await request.json().catch(() => null);
    const parsed = createIpercSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos en registro IPERC.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const initial = evaluateIperc({
      idxA: d.idxA,
      idxB: d.idxB,
      idxC: d.idxC,
      idxD: d.idxD,
      severity: d.severity,
    });
    const residual = evaluateIperc({
      idxA: d.resIdxA,
      idxB: d.resIdxB,
      idxC: d.resIdxC,
      idxD: d.resIdxD,
      severity: d.resSeverity,
    });

    const coherence = validateResidualCoherence({
      initial,
      residual,
      ctrlElimination: d.ctrlElimination,
      ctrlSubstitution: d.ctrlSubstitution,
    });
    if (!coherence.ok) {
      return NextResponse.json({ error: coherence.error }, { status: 422 });
    }

    const created = await prisma.$transaction(async (tx) => {
      const code = await nextSequentialCode(tx, "IPERC-UNAJ");
      const rec = await tx.ipercRecord.create({
        data: {
          code,
          period: d.period,
          environmentId: d.environmentId,
          jobPosition: d.jobPosition,
          vulnerableGroup: d.vulnerableGroup || null,
          processName: d.processName,
          activity: d.activity,
          task: d.task,
          condition: d.condition,
          hazardCode: d.hazardCode,
          hazardName: d.hazardName,
          hazardCategory: d.hazardCategory,
          riskEvent: d.riskEvent,
          consequence: d.consequence,
          legalRequirement: d.legalRequirement,
          existingControls: d.existingControls,
          idxA: initial.idxA,
          idxB: initial.idxB,
          idxC: initial.idxC,
          idxD: initial.idxD,
          probability: initial.probability,
          severity: initial.severity,
          riskScore: initial.riskScore,
          riskLevel: initial.riskLevel,
          isSignificant: initial.isSignificant,
          ctrlElimination: d.ctrlElimination,
          ctrlSubstitution: d.ctrlSubstitution,
          ctrlEngineering: d.ctrlEngineering,
          ctrlAdmin: d.ctrlAdmin,
          ctrlEpp: d.ctrlEpp,
          resIdxA: residual.idxA,
          resIdxB: residual.idxB,
          resIdxC: residual.idxC,
          resIdxD: residual.idxD,
          resProbability: residual.probability,
          resSeverity: residual.severity,
          resRiskScore: residual.riskScore,
          resRiskLevel: residual.riskLevel,
          residualActive: !initial.isSignificant, // Si es significativo, residual solo se activa al verificar CAPAs
          status: "EN_REVISION",
          assessedBy: auth.user.name,
          assessedById: auth.user.id,
        },
        include: {
          environment: {
            include: { school: { include: { faculty: { include: { campus: true } } } } },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action: "CREATE_IPERC",
          entityType: "IPERC",
          entityId: rec.code,
          summary: `Registró peligro ${rec.hazardCode} (${rec.jobPosition}) en ${rec.environment.name} — NR inicial ${rec.riskScore} ${rec.riskLevel}.`,
        },
      });

      return rec;
    });

    return NextResponse.json({ record: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/iperc error:", error);
    return NextResponse.json(
      { error: "No se pudo registrar la fila IPERC." },
      { status: 500 }
    );
  }
}
