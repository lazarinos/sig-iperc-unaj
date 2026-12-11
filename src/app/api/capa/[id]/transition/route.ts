import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import {
  validateCapaTransition,
  type CapaStatus,
} from "@/lib/capa-state-machine";

const transitionSchema = z.object({
  targetStatus: z.enum(["ABIERTA", "EN_PROGRESO", "EN_VERIFICACION", "CERRADA"]),
  progressNote: z.string().optional(),
  evidenceSummary: z.string().optional(),
  evidencePhotoUrl: z
    .string()
    .max(400_000)
    .regex(
      /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/,
      "Formato de imagen no permitido (solo JPEG, PNG o WebP)."
    )
    .optional(),
  effectivenessNote: z.string().optional(),
});

export async function POST(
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
    const body = await request.json().catch(() => null);
    const parsed = transitionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos de transición inválidos." },
        { status: 400 }
      );
    }

    const {
      targetStatus,
      progressNote,
      evidenceSummary,
      evidencePhotoUrl,
      effectivenessNote,
    } = parsed.data;

    if (targetStatus === "CERRADA" && !auth.user.canVerifyCapa) {
      return NextResponse.json(
        {
          error:
            "Solo el CSST o la Oficina de Calidad puede verificar eficacia y cerrar una CAPA.",
        },
        { status: 403 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const current = await tx.capaAction.findUnique({ where: { id } });
      if (!current) {
        return { error: "Acción CAPA no encontrada.", status: 404 as const };
      }

      if (
        current.status === "CERRADA" &&
        targetStatus === "ABIERTA" &&
        !auth.user.canVerifyCapa
      ) {
        return {
          error:
            "Solo el CSST o la Oficina de Calidad puede reabrir una CAPA cerrada por recurrencia.",
          status: 403 as const,
        };
      }

      if (
        targetStatus === "CERRADA" &&
        current.submittedById &&
        current.submittedById === auth.user.id
      ) {
        return {
          error:
            "Segregación de funciones (ISO 45001): Quien registró la evidencia de implementación no puede autoverificar el cierre.",
          status: 403 as const,
        };
      }

      const check = validateCapaTransition(
        current.status as CapaStatus,
        targetStatus,
        {
          evidenceSummary: evidenceSummary ?? current.evidenceSummary,
          effectivenessNote: effectivenessNote ?? current.effectivenessNote,
          verifiedBy:
            targetStatus === "CERRADA" ? auth.user.name : current.verifiedBy,
        }
      );

      if (!check.ok) {
        return { error: check.error ?? "Transición rechazada.", status: 422 as const };
      }

      const isReopen = current.status === "CERRADA" && targetStatus === "ABIERTA";

      // Guard optimista contra TOCTOU (concurrencia)
      const countUpdated = await tx.capaAction.updateMany({
        where: { id, status: current.status },
        data: {
          status: targetStatus,
          progressNote: progressNote ?? current.progressNote,
          evidenceSummary: evidenceSummary ?? current.evidenceSummary,
          evidencePhotoUrl: evidencePhotoUrl ?? current.evidencePhotoUrl,
          submittedById:
            targetStatus === "EN_VERIFICACION"
              ? auth.user.id
              : current.submittedById,
          effectivenessNote:
            targetStatus === "CERRADA"
              ? effectivenessNote
              : isReopen
              ? null
              : current.effectivenessNote,
          verifiedBy:
            targetStatus === "CERRADA"
              ? `${auth.user.roleLabel} — ${auth.user.name}`
              : isReopen
              ? null
              : current.verifiedBy,
          verifiedById:
            targetStatus === "CERRADA"
              ? auth.user.id
              : isReopen
              ? null
              : current.verifiedById,
          verifiedAt:
            targetStatus === "CERRADA"
              ? new Date()
              : isReopen
              ? null
              : current.verifiedAt,
        },
      });

      if (countUpdated.count === 0) {
        return {
          error:
            "Conflicto de concurrencia: otro revisor ya actualizó esta CAPA. Recargue la vista.",
          status: 409 as const,
        };
      }

      const updated = await tx.capaAction.findUniqueOrThrow({ where: { id } });

      // Si se reabre por recurrencia, el riesgo residual vuelve a inactivo
      if (isReopen && updated.ipercRecordId) {
        await tx.ipercRecord.update({
          where: { id: updated.ipercRecordId },
          data: { residualActive: false },
        });
      }

      // Solo activa el Riesgo Residual si el IPERC vinculado está APROBADO, vigente y sin CAPAs abiertas
      if (targetStatus === "CERRADA" && updated.ipercRecordId) {
        const remainingOpen = await tx.capaAction.count({
          where: {
            ipercRecordId: updated.ipercRecordId,
            status: { not: "CERRADA" },
          },
        });
        if (remainingOpen === 0) {
          await tx.ipercRecord.updateMany({
            where: {
              id: updated.ipercRecordId,
              status: "APROBADO",
              archivedAt: null,
            },
            data: { residualActive: true },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action:
            targetStatus === "CERRADA" ? "VERIFY_CAPA" : "TRANSITION_CAPA",
          entityType: "CAPA",
          entityId: updated.code,
          summary: `Transición ${current.status} → ${targetStatus} en ${updated.code}${
            effectivenessNote ? ` (Eficacia: ${effectivenessNote})` : ""
          }.`,
        },
      });

      return { capa: updated, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({ capa: result.capa });
  } catch (error) {
    console.error("POST /api/capa/[id]/transition error:", error);
    return NextResponse.json(
      { error: "Error ejecutando la transición CAPA." },
      { status: 500 }
    );
  }
}
