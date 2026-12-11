import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { isCapaOverdue, type CapaStatus } from "@/lib/capa-state-machine";
import { classifyRiskScore, getEffectiveRisk } from "@/lib/iperc-engine";

export async function GET() {
  try {
    const auth = await requireSession();
    if (auth.error) return auth.error;
    const isInternalStaff =
      auth.user.role === "CSST_APROBADOR" ||
      auth.user.role === "JEFE_LABORATORIO" ||
      auth.user.role === "AUTORIDAD_SIG";
    const [
      ipercs,
      capas,
      incidents,
      documents,
      environments,
      recentAudits,
      inspections,
      trainings,
      legalReqs,
      latestStat,
    ] = await Promise.all([
      prisma.ipercRecord.findMany({
        where: { archivedAt: null },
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
          capas: { select: { id: true, status: true } },
        },
      }),
      prisma.capaAction.findMany({
        include: {
          ipercRecord: { select: { code: true, hazardName: true } },
          incidentReport: { select: { code: true, title: true } },
        },
        orderBy: { dueDate: "asc" },
      }),
      prisma.incidentReport.findMany({
        include: { environment: { select: { code: true, name: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.sigDocument.findMany(),
      prisma.environment.findMany({
        include: {
          school: {
            include: { faculty: { include: { campus: true } } },
          },
          ipercRecords: {
            where: { archivedAt: null },
            select: {
              riskScore: true,
              riskLevel: true,
              resRiskScore: true,
              resRiskLevel: true,
              residualActive: true,
            },
          },
          incidents: { select: { status: true } },
        },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.inspection.findMany({
        select: { conformityPct: true, findingsCount: true },
      }),
      prisma.trainingSession.findMany({
        select: { status: true, attendeesCount: true },
      }),
      prisma.legalRequirement.findMany({
        select: { complianceStatus: true },
      }),
      prisma.monthlySafetyStat.findFirst({
        orderBy: [{ year: "desc" }, { month: "desc" }],
      }),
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
    const criticalWithCapa = ipercs.filter(
      (r) =>
        (r.riskLevel === "INTOLERABLE" || r.riskLevel === "IMPORTANTE") &&
        (r.capas.length > 0 || r.residualActive)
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
    const activeDocuments = documents.filter((d) => d.status === "VIGENTE").length;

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
          openIncidents: env.incidents.filter((i) => i.status !== "CERRADO").length,
        };
      })
      .sort((a, b) => b.maxScore - a.maxScore || b.criticalCount - a.criticalCount)
      .slice(0, 6);

    // Indicadores auditables reales (sin maquillaje)
    const governanceIndicators = {
      ipercApprovalPct: Math.round(
        (approvedIperc / Math.max(1, totalIperc)) * 100
      ),
      criticalControlledPct: Math.round(
        (criticalWithCapa / Math.max(1, initialCriticalIperc)) * 100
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
      governanceIndicators,
      recentAudits: isInternalStaff ? recentAudits : [],
      urgentCapas: isInternalStaff
        ? capas.filter((c) => c.status !== "CERRADA").slice(0, 5)
        : [],
    });
  } catch (error) {
    console.error("Dashboard API error:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar los indicadores SIG." },
      { status: 500 }
    );
  }
}
