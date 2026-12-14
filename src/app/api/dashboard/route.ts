import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isInternalStaffRole, requireSession } from "@/lib/auth";
import { isCapaOverdue, type CapaStatus } from "@/lib/capa-state-machine";
import {
  calculateRiskReductionPct,
  classifyRiskScore,
  getEffectiveRisk,
  type IndexValue,
} from "@/lib/iperc-engine";
import {
  ISO45001_CRITICAL_THRESHOLD_5X5,
  ISO45001_INCIDENT_REDUCTION_TARGET_PCT,
  projectToMatrix5x5,
} from "@/domain/iso45001-methodology";

export async function GET() {
  try {
    const auth = await requireSession();
    if (auth.error) return auth.error;
    const isInternalStaff = isInternalStaffRole(auth.user.role);

    // Ley N.° 29783 Art. 35: COMUNIDAD solo accede a matrices IPERC APROBADAS
    const ipercWhere = isInternalStaff
      ? { archivedAt: null }
      : { archivedAt: null, status: "APROBADO" };

    const [
      ipercs,
      capas,
      incidents,
      activeDocuments,
      environments,
      recentAudits,
      inspections,
      trainings,
      legalReqs,
      latestStat,
    ] = await Promise.all([
      prisma.ipercRecord.findMany({
        where: ipercWhere,
        select: {
          id: true,
          probability: true,
          severity: true,
          riskScore: true,
          riskLevel: true,
          resProbability: true,
          resSeverity: true,
          resRiskScore: true,
          resRiskLevel: true,
          residualActive: true,
          status: true,
          updatedAt: true,
          environment: {
            select: {
              school: {
                select: {
                  faculty: {
                    select: {
                      code: true,
                      name: true,
                    },
                  },
                },
              },
            },
          },
          capas: { select: { id: true, status: true } },
        },
      }),
      isInternalStaff
        ? prisma.capaAction.findMany({
            select: {
              id: true,
              code: true,
              title: true,
              priority: true,
              status: true,
              dueDate: true,
              responsible: true,
              ipercRecord: { select: { code: true, hazardName: true } },
              incidentReport: { select: { code: true, title: true } },
            },
            orderBy: { dueDate: "asc" },
          })
        : Promise.resolve([]),
      isInternalStaff
        ? prisma.incidentReport.findMany({
            select: {
              id: true,
              status: true,
              rootCauseImmediate: true,
            },
          })
        : Promise.resolve([]),
      prisma.sigDocument.count({ where: { status: "VIGENTE" } }),
      prisma.environment.findMany({
        select: {
          id: true,
          code: true,
          name: true,
          type: true,
          school: {
            select: {
              name: true,
              faculty: {
                select: {
                  code: true,
                  campus: { select: { name: true } },
                },
              },
            },
          },
          ipercRecords: {
            where: ipercWhere,
            select: {
              riskScore: true,
              riskLevel: true,
              resRiskScore: true,
              resRiskLevel: true,
              residualActive: true,
            },
          },
          incidents: isInternalStaff
            ? { select: { status: true } }
            : { where: { id: "__none__" }, select: { status: true } },
        },
      }),
      isInternalStaff
        ? prisma.auditLog.findMany({
            where: {
              action: { notIn: ["LOGIN", "LOGOUT", "LOGIN_FAILED"] },
            },
            orderBy: { createdAt: "desc" },
            take: 8,
          })
        : Promise.resolve([]),
      isInternalStaff
        ? prisma.inspection.findMany({
            select: { conformityPct: true, findingsCount: true },
          })
        : Promise.resolve([]),
      isInternalStaff
        ? prisma.trainingSession.findMany({
            select: { status: true, attendeesCount: true },
          })
        : Promise.resolve([]),
      isInternalStaff
        ? prisma.legalRequirement.findMany({
            select: { complianceStatus: true },
          })
        : Promise.resolve([]),
      isInternalStaff
        ? prisma.monthlySafetyStat.findFirst({
            orderBy: [{ year: "desc" }, { month: "desc" }],
          })
        : Promise.resolve(null),
    ]);

    const totalIperc = ipercs.length;
    const initialCriticalIperc = ipercs.filter(
      (r) => r.riskLevel === "INTOLERABLE" || r.riskLevel === "IMPORTANTE"
    ).length;

    // Riesgo EFECTIVO real (no miente: si residualActive=false, el riesgo sigue siendo el inicial)
    const effectiveCriticalIperc = ipercs.filter((r) => {
      const eff = getEffectiveRisk(r);
      return eff.level === "INTOLERABLE" || eff.level === "IMPORTANTE";
    }).length;

    const approvedIperc = ipercs.filter((r) => r.status === "APROBADO").length;
    // Solo cuenta como controlado si el residual está activo/verificado o todas sus CAPA están cerradas
    const criticalControlled = ipercs.filter(
      (r) =>
        (r.riskLevel === "INTOLERABLE" || r.riskLevel === "IMPORTANTE") &&
        (r.residualActive ||
          (r.capas.length > 0 && r.capas.every((c) => c.status === "CERRADA")))
    ).length;

    const totalCapas = capas.length;
    const closedCapas = capas.filter((c) => c.status === "CERRADA").length;
    const overdueCapas = capas.filter((c) =>
      isCapaOverdue(c.dueDate, c.status as CapaStatus)
    ).length;
    const pendingVerificationCapas = capas.filter(
      (c) => c.status === "EN_VERIFICACION"
    ).length;

    const openIncidents = incidents.filter((i) => i.status !== "CERRADO").length;
    const investigatedIncidents = incidents.filter(
      (i) => Boolean(i.rootCauseImmediate) || i.status === "CERRADO"
    ).length;

    const byLevel: Record<string, number> = {
      INTOLERABLE: 0,
      IMPORTANTE: 0,
      MODERADO: 0,
      TOLERABLE: 0,
      TRIVIAL: 0,
    };
    const byEffectiveLevel: Record<string, number> = {
      INTOLERABLE: 0,
      IMPORTANTE: 0,
      MODERADO: 0,
      TOLERABLE: 0,
      TRIVIAL: 0,
    };

    for (const r of ipercs) {
      byLevel[r.riskLevel] = (byLevel[r.riskLevel] ?? 0) + 1;
      const eff = getEffectiveRisk(r);
      byEffectiveLevel[eff.level] = (byEffectiveLevel[eff.level] ?? 0) + 1;
    }

    const heatmap: Array<{
      probability: number;
      severity: number;
      score: number;
      level: string;
      count: number;
    }> = [];
    for (let s = 3; s >= 1; s--) {
      for (let p = 4; p <= 12; p++) {
        const score = p * s;
        const count = ipercs.filter(
          (r) => r.probability === p && r.severity === s
        ).length;
        heatmap.push({
          probability: p,
          severity: s,
          score,
          level: classifyRiskScore(score),
          count,
        });
      }
    }

    const facultyMap = new Map<
      string,
      {
        code: string;
        name: string;
        total: number;
        critical: number;
        avgInitial: number;
        avgEffective: number;
        sumInitial: number;
        sumEffective: number;
      }
    >();
    for (const r of ipercs) {
      const fac = r.environment.school.faculty;
      const eff = getEffectiveRisk(r);
      const cur = facultyMap.get(fac.code) ?? {
        code: fac.code,
        name: fac.name,
        total: 0,
        critical: 0,
        avgInitial: 0,
        avgEffective: 0,
        sumInitial: 0,
        sumEffective: 0,
      };
      cur.total += 1;
      if (eff.level === "INTOLERABLE" || eff.level === "IMPORTANTE") {
        cur.critical += 1;
      }
      cur.sumInitial += r.riskScore;
      cur.sumEffective += eff.score;
      cur.avgInitial = Math.round((cur.sumInitial / cur.total) * 10) / 10;
      cur.avgEffective = Math.round((cur.sumEffective / cur.total) * 10) / 10;
      facultyMap.set(fac.code, cur);
    }

    const topEnvironments = environments
      .map((env) => {
        const maxEffective = env.ipercRecords.reduce(
          (m, r) => Math.max(m, getEffectiveRisk(r).score),
          0
        );
        const criticalCount = env.ipercRecords.filter((r) => {
          const eff = getEffectiveRisk(r);
          return eff.level === "INTOLERABLE" || eff.level === "IMPORTANTE";
        }).length;
        return {
          id: env.id,
          code: env.code,
          name: env.name,
          type: env.type,
          campus: env.school.faculty.campus.name,
          facultyCode: env.school.faculty.code,
          schoolName: env.school.name,
          totalRisks: env.ipercRecords.length,
          criticalCount,
          maxScore: maxEffective,
          openIncidents: isInternalStaff
            ? env.incidents.filter((i) => i.status !== "CERRADO").length
            : 0,
        };
      })
      .sort((a, b) => b.maxScore - a.maxScore || b.criticalCount - a.criticalCount)
      .slice(0, 6);

    const governanceIndicators = {
      ipercApprovalPct: Math.round(
        (approvedIperc / Math.max(1, totalIperc)) * 100
      ),
      criticalControlledPct: Math.round(
        (criticalControlled / Math.max(1, initialCriticalIperc)) * 100
      ),
      capaVerifiedPct: Math.round(
        (closedCapas / Math.max(1, totalCapas)) * 100
      ),
      incidentInvestigatedPct: Math.round(
        (investigatedIncidents / Math.max(1, incidents.length)) * 100
      ),
    };

    const avgInspectionConformity =
      inspections.length > 0
        ? Math.round(
            inspections.reduce((acc, i) => acc + i.conformityPct, 0) /
              inspections.length
          )
        : 0;
    const trainingsExecuted = trainings.filter(
      (t) => t.status === "EJECUTADA"
    ).length;
    const legalCompliantCount = legalReqs.filter(
      (l) => l.complianceStatus === "CUMPLE"
    ).length;
    const legalCompliancePct = Math.round(
      (legalCompliantCount / Math.max(1, legalReqs.length)) * 100
    );

    // Métricas cuantitativas ISO 45001 / Formato SG-SST-DI-003 (Umbral Crítico R >= 15, Meta >= 30%, Revisión semestral)
    const threshold5x5InitialCount = ipercs.filter(
      (r) =>
        projectToMatrix5x5({
          probability: r.probability,
          severity: r.severity as IndexValue,
        }).requiresImmediateAction
    ).length;

    const threshold5x5EffectiveCount = ipercs.filter((r) => {
      const p = r.residualActive ? r.resProbability : r.probability;
      const s = (r.residualActive ? r.resSeverity : r.severity) as IndexValue;
      return projectToMatrix5x5({ probability: p, severity: s })
        .requiresImmediateAction;
    }).length;

    const avgEffectiveReductionPct =
      ipercs.length > 0
        ? Math.round(
            ipercs.reduce((acc, r) => {
              const eff = getEffectiveRisk(r);
              return acc + calculateRiskReductionPct(r.riskScore, eff.score);
            }, 0) / ipercs.length
          )
        : 0;

    const avgProjectedReductionPct =
      ipercs.length > 0
        ? Math.round(
            ipercs.reduce(
              (acc, r) =>
                acc + calculateRiskReductionPct(r.riskScore, r.resRiskScore),
              0
            ) / ipercs.length
          )
        : 0;

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const semiannualCurrentCount = ipercs.filter(
      (r) => r.updatedAt >= sixMonthsAgo
    ).length;
    const semiannualCoveragePct = Math.round(
      (semiannualCurrentCount / Math.max(1, totalIperc)) * 100
    );

    const iso45001Compliance = {
      criticalThreshold5x5: ISO45001_CRITICAL_THRESHOLD_5X5,
      targetReductionPct: ISO45001_INCIDENT_REDUCTION_TARGET_PCT,
      threshold5x5InitialCount,
      threshold5x5EffectiveCount,
      avgEffectiveReductionPct,
      avgProjectedReductionPct,
      semiannualCoveragePct,
    };

    return NextResponse.json({
      kpis: {
        totalIperc,
        initialCriticalIperc,
        effectiveCriticalIperc,
        approvedIperc,
        totalCapas,
        closedCapas,
        overdueCapas,
        pendingVerificationCapas,
        openIncidents,
        totalIncidents: incidents.length,
        activeDocuments,
        totalEnvironments: environments.length,
        inspectionsCount: inspections.length,
        avgInspectionConformity,
        trainingsExecuted,
        legalCompliancePct,
        legalTotal: legalReqs.length,
        latestStat,
      },
      byLevel,
      byEffectiveLevel,
      heatmap,
      byFaculty: Array.from(facultyMap.values()),
      topEnvironments,
      governanceIndicators: isInternalStaff
        ? governanceIndicators
        : {
            ipercApprovalPct: 100,
            criticalControlledPct: governanceIndicators.criticalControlledPct,
            capaVerifiedPct: 0,
            incidentInvestigatedPct: 0,
          },
      recentAudits,
      urgentCapas: capas.filter((c) => c.status !== "CERRADA").slice(0, 5),
      iso45001Compliance,
    });
  } catch (error) {
    console.error("Dashboard API error:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar los indicadores SIG." },
      { status: 500 }
    );
  }
}
