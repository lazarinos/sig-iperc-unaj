import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isInternalStaffRole, requireSession } from "@/lib/auth";
import {
  evaluateIperc,
  hasRealControl,
  validateIpercTransition,
  validateResidualCoherence,
  type IpercStatus,
} from "@/lib/iperc-engine";

const reviewIpercSchema = z.object({
  status: z.enum(["APROBADO", "OBSERVADO", "EN_REVISION"]),
  reviewNote: z.string().optional(),
});

const editIpercSchema = z.object({
  jobPosition: z.string().min(3),
  vulnerableGroup: z.string().optional().default(""),
  processName: z.string().min(3),
  activity: z.string().min(3),
  task: z.string().min(3),
  condition: z.enum(["RUTINARIA", "NO_RUTINARIA", "EMERGENCIA"]),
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
  legalRequirement: z.string().optional().default(""),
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

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const isInternalStaff = isInternalStaffRole(auth.user.role);

  const record = await prisma.ipercRecord.findFirst({
    where: {
      id,
      archivedAt: null,
      ...(isInternalStaff ? {} : { status: "APROBADO" }),
    },
    include: {
      environment: {
        include: {
          school: { include: { faculty: { include: { campus: true } } } },
        },
      },
      capas: true,
    },
  });
  if (!record) {
    return NextResponse.json(
      { error: "Registro IPERC no encontrado." },
      { status: 404 }
    );
  }
  return NextResponse.json({ record });
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireSession(["CSST_APROBADOR", "JEFE_LABORATORIO"]);
    if (auth.error) return auth.error;

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = editIpercSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos al editar IPERC.", details: parsed.error.flatten() },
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
      ctrlEngineering: d.ctrlEngineering,
      ctrlAdmin: d.ctrlAdmin,
      ctrlEpp: d.ctrlEpp,
    });
    if (!coherence.ok) {
      return NextResponse.json({ error: coherence.error }, { status: 422 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.ipercRecord.findFirst({
        where: { id, archivedAt: null },
      });
      if (!existing) {
        return { error: "Registro IPERC no encontrado.", status: 404 as const };
      }
      if (existing.status === "APROBADO") {
        return {
          error:
            "Una matriz APROBADA no puede editarse directamente. El CSST debe marcarla como Observada o clonar una nueva versión para el periodo.",
          status: 409 as const,
        };
      }
      if (
        auth.user.role === "JEFE_LABORATORIO" &&
        existing.assessedById !== auth.user.id
      ) {
        return {
          error:
            "Control de propiedad: Un Jefe de Laboratorio solo puede editar los registros IPERC que él mismo elaboró.",
          status: 403 as const,
        };
      }

      const countUpdated = await tx.ipercRecord.updateMany({
        where: { id, status: existing.status, archivedAt: null },
        data: {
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
          legalRequirement: d.legalRequirement || null,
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
          residualActive: false, // Se recalcula automáticamente al aprobarse por CSST
          status: "EN_REVISION",
          assessedBy: auth.user.name,
          assessedById: auth.user.id,
          approvedBy: null,
          approvedById: null,
          approvedAt: null,
          reviewNote: null,
        },
      });
      if (countUpdated.count === 0) {
        return { error: "Conflicto de concurrencia al editar IPERC.", status: 409 as const };
      }

      const rec = await tx.ipercRecord.findUniqueOrThrow({ where: { id } });
      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action: "UPDATE_IPERC",
          entityType: "IPERC",
          entityId: rec.code,
          summary: `Editó ${rec.code} (${rec.jobPosition}) — NR inicial ${rec.riskScore} ${rec.riskLevel}, reenviado a revisión CSST.`,
        },
      });

      return { record: rec, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ record: result.record });
  } catch (error) {
    console.error("PUT /api/iperc/[id] error:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el registro IPERC." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireSession([
      "CSST_APROBADOR",
      "AUTORIDAD_SIG",
      "JEFE_LABORATORIO",
    ]);
    if (auth.error) return auth.error;

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = reviewIpercSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos de revisión inválidos." },
        { status: 400 }
      );
    }

    const { status, reviewNote } = parsed.data;

    // JEFE_LABORATORIO solo puede enviar su propio BORRADOR a EN_REVISION
    if (auth.user.role === "JEFE_LABORATORIO" && status !== "EN_REVISION") {
      return NextResponse.json(
        {
          error:
            "Permiso denegado: Solo el CSST o la Autoridad SIG pueden aprobar u observar matrices IPERC.",
        },
        { status: 403 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.ipercRecord.findFirst({
        where: { id, archivedAt: null },
      });
      if (!existing) {
        return { error: "Registro IPERC no encontrado.", status: 404 as const };
      }

      if (
        auth.user.role === "JEFE_LABORATORIO" &&
        existing.assessedById !== auth.user.id
      ) {
        return {
          error:
            "Control de propiedad: Solo puede enviar a revisión sus propios borradores IPERC.",
          status: 403 as const,
        };
      }

      const transition = validateIpercTransition(
        existing.status as IpercStatus,
        status as IpercStatus,
        reviewNote
      );
      if (!transition.ok) {
        return {
          error: transition.error ?? "Transición de estado IPERC inválida.",
          status: 422 as const,
        };
      }

      if (
        status === "APROBADO" &&
        existing.assessedById &&
        existing.assessedById === auth.user.id
      ) {
        return {
          error:
            "Segregación de funciones (ISO 45001): No puede aprobar un registro IPERC elaborado por usted mismo.",
          status: 403 as const,
        };
      }

      if (status === "APROBADO" && existing.riskLevel === "INTOLERABLE") {
        const hasControls =
          hasRealControl(existing.ctrlElimination) ||
          hasRealControl(existing.ctrlSubstitution) ||
          hasRealControl(existing.ctrlEngineering) ||
          hasRealControl(existing.ctrlAdmin) ||
          hasRealControl(existing.ctrlEpp);
        if (!hasControls) {
          return {
            error:
              "Ley N.° 29783: No se puede aprobar un riesgo INTOLERABLE sin medidas reales en la Jerarquía de Controles.",
            status: 422 as const,
          };
        }
      }

      // Calcular residualActive coherentemente al aprobar o desactivar al observar
      let nextResidualActive = existing.residualActive;
      if (status === "APROBADO") {
        if (!existing.isSignificant) {
          nextResidualActive = true;
        } else {
          const [openCapas, closedCapas] = await Promise.all([
            tx.capaAction.count({
              where: { ipercRecordId: id, status: { not: "CERRADA" } },
            }),
            tx.capaAction.count({
              where: { ipercRecordId: id, status: "CERRADA" },
            }),
          ]);
          nextResidualActive = closedCapas > 0 && openCapas === 0;
        }
      } else if (status === "OBSERVADO") {
        nextResidualActive = false;
      }

      // Guard optimista contra TOCTOU
      const countUpdated = await tx.ipercRecord.updateMany({
        where: { id, status: existing.status, archivedAt: null },
        data: {
          status,
          residualActive: nextResidualActive,
          approvedBy:
            status === "APROBADO"
              ? `${auth.user.roleLabel} — ${auth.user.name}`
              : null,
          approvedById: status === "APROBADO" ? auth.user.id : null,
          approvedAt: status === "APROBADO" ? new Date() : null,
          reviewNote:
            status === "OBSERVADO"
              ? reviewNote?.trim()
              : status === "APROBADO"
                ? null
                : reviewNote ?? existing.reviewNote,
        },
      });

      if (countUpdated.count === 0) {
        return {
          error:
            "Conflicto de concurrencia: el registro IPERC fue modificado simultáneamente. Recargue la vista.",
          status: 409 as const,
        };
      }

      const rec = await tx.ipercRecord.findUniqueOrThrow({ where: { id } });

      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action:
            status === "APROBADO"
              ? "APPROVE_IPERC"
              : status === "EN_REVISION"
                ? "SUBMIT_IPERC"
                : "OBSERVE_IPERC",
          entityType: "IPERC",
          entityId: rec.code,
          summary: `${
            status === "APROBADO"
              ? "Aprobó"
              : status === "EN_REVISION"
                ? "Envió a revisión"
                : "Observó/devolvió"
          } ${rec.code}${reviewNote ? `: ${reviewNote.trim()}` : ""}.`,
        },
      });

      return { record: rec, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json({ record: result.record });
  } catch (error) {
    console.error("PATCH /api/iperc/[id] error:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el estado IPERC." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireSession(["CSST_APROBADOR", "AUTORIDAD_SIG"]);
    if (auth.error) return auth.error;

    const { id } = await context.params;
    const existing = await prisma.ipercRecord.findFirst({
      where: { id, archivedAt: null },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Registro IPERC no encontrado." },
        { status: 404 }
      );
    }

    // Baja lógica: preserva retención legal de 5-20 años (D.S. 005-2012-TR Art. 35)
    await prisma.$transaction(async (tx) => {
      await tx.ipercRecord.update({
        where: { id },
        data: { archivedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action: "ARCHIVE_IPERC",
          entityType: "IPERC",
          entityId: existing.code,
          summary: `Archivó (baja lógica, retención legal preservada) el registro ${existing.code}.`,
        },
      });
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/iperc/[id] error:", error);
    return NextResponse.json(
      { error: "No se pudo archivar el registro IPERC." },
      { status: 500 }
    );
  }
}
