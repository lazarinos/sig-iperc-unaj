import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { nextSequentialCode } from "@/lib/sequences";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireSession(["CSST_APROBADOR", "JEFE_LABORATORIO"]);
    if (auth.error) return auth.error;

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const targetPeriod =
      typeof body?.period === "string" && body.period.trim().length >= 4
        ? body.period.trim()
        : "2027-I";

    const source = await prisma.ipercRecord.findFirst({
      where: { id, archivedAt: null },
    });
    if (!source) {
      return NextResponse.json(
        { error: "Registro IPERC origen no encontrado." },
        { status: 404 }
      );
    }

    const cloned = await prisma.$transaction(async (tx) => {
      const code = await nextSequentialCode(tx, "IPERC-UNAJ");
      const rec = await tx.ipercRecord.create({
        data: {
          code,
          period: targetPeriod,
          environmentId: source.environmentId,
          jobPosition: source.jobPosition,
          vulnerableGroup: source.vulnerableGroup,
          processName: source.processName,
          activity: source.activity,
          task: source.task,
          condition: source.condition,
          hazardCode: source.hazardCode,
          hazardName: source.hazardName,
          hazardCategory: source.hazardCategory,
          riskEvent: source.riskEvent,
          consequence: source.consequence,
          legalRequirement: source.legalRequirement,
          existingControls: source.existingControls,
          idxA: source.idxA,
          idxB: source.idxB,
          idxC: source.idxC,
          idxD: source.idxD,
          probability: source.probability,
          severity: source.severity,
          riskScore: source.riskScore,
          riskLevel: source.riskLevel,
          isSignificant: source.isSignificant,
          ctrlElimination: source.ctrlElimination,
          ctrlSubstitution: source.ctrlSubstitution,
          ctrlEngineering: source.ctrlEngineering,
          ctrlAdmin: source.ctrlAdmin,
          ctrlEpp: source.ctrlEpp,
          resIdxA: source.resIdxA,
          resIdxB: source.resIdxB,
          resIdxC: source.resIdxC,
          resIdxD: source.resIdxD,
          resProbability: source.resProbability,
          resSeverity: source.resSeverity,
          resRiskScore: source.resRiskScore,
          resRiskLevel: source.resRiskLevel,
          residualActive: false,
          status: "BORRADOR",
          assessedBy: auth.user.name,
          assessedById: auth.user.id,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action: "CLONE_IPERC",
          entityType: "IPERC",
          entityId: rec.code,
          summary: `Clonó ${source.code} → ${rec.code} para el periodo académico ${targetPeriod} (en estado Borrador).`,
        },
      });

      return rec;
    });

    return NextResponse.json({ record: cloned }, { status: 201 });
  } catch (error) {
    console.error("POST /api/iperc/[id]/clone error:", error);
    return NextResponse.json(
      { error: "No se pudo clonar el registro IPERC." },
      { status: 500 }
    );
  }
}
