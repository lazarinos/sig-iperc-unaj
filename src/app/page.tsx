"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  FileCheck2,
  ArrowRight,
  Clock,
  Activity,
  Download,
  HelpCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ToastBanner, type ToastMessage } from "@/components/ToastBanner";
import { useAuth } from "@/components/RoleContext";
import { RISK_LEVEL_META, type RiskLevel } from "@/lib/iperc-engine";
import { CAPA_STATUS_META, type CapaStatus } from "@/lib/capa-state-machine";
import { AUDIT_ACTION_LABELS } from "@/lib/labels";
import { downloadOfficialIpercExcel } from "@/lib/client/download-iperc-excel";
import {
  ISO45001_VALIDATION_PILLARS,
  SG_SST_FORMAT_CODE,
} from "@/domain/iso45001-methodology";

interface DashboardData {
  kpis: {
    totalIperc: number;
    initialCriticalIperc: number;
    effectiveCriticalIperc: number;
    approvedIperc: number;
    totalCapas: number;
    closedCapas: number;
    overdueCapas: number;
    pendingVerificationCapas: number;
    openIncidents: number;
    totalIncidents: number;
    activeDocuments: number;
    totalEnvironments: number;
    inspectionsCount: number;
    avgInspectionConformity: number;
    trainingsExecuted: number;
    legalCompliancePct: number;
    legalTotal: number;
    latestStat: {
      period: string;
      freqIndex: number;
      sevIndex: number;
      accIndex: number;
      disablingInjuries: number;
    } | null;
  };
  byLevel: Record<string, number>;
  byEffectiveLevel: Record<string, number>;
  heatmap: Array<{
    probability: number;
    severity: number;
    score: number;
    level: RiskLevel;
    count: number;
  }>;
  byFaculty: Array<{
    code: string;
    name: string;
    total: number;
    critical: number;
    avgInitial: number;
    avgEffective: number;
  }>;
  topEnvironments: Array<{
    id: string;
    code: string;
    name: string;
    campus: string;
    facultyCode: string;
    schoolName: string;
    totalRisks: number;
    criticalCount: number;
    maxScore: number;
    openIncidents: number;
  }>;
  governanceIndicators: {
    ipercApprovalPct: number;
    criticalControlledPct: number;
    capaVerifiedPct: number;
    incidentInvestigatedPct: number;
  };
  recentAudits: Array<{
    id: string;
    actorName: string;
    actorRole: string;
    action: string;
    entityId: string;
    summary: string;
    createdAt: string;
  }>;
  urgentCapas: Array<{
    id: string;
    code: string;
    title: string;
    priority: string;
    responsible: string;
    dueDate: string;
    status: CapaStatus;
  }>;
  iso45001Compliance?: {
    criticalThreshold5x5: number;
    targetReductionPct: number;
    threshold5x5InitialCount: number;
    threshold5x5EffectiveCount: number;
    avgEffectiveReductionPct: number;
    avgProjectedReductionPct: number;
    semiannualCoveragePct: number;
  };
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showRmHelp, setShowRmHelp] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  async function handleExportExcel() {
    if (!user || user.role === "COMUNIDAD") {
      setToast({
        type: "err",
        text: "Inicie sesión con un cargo interno (CSST, Jefatura de Laboratorio o Calidad) para exportar la matriz oficial.",
      });
      return;
    }
    const res = await downloadOfficialIpercExcel();
    if (!res.ok) {
      setToast({ type: "err", text: res.error });
    }
  }

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => {
        if (!r.ok) throw new Error("Error cargando panel");
        return r.json();
      })
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => {
        setError("No se pudieron cargar los indicadores SIG. Intente recargar.");
        setLoading(false);
      });
  }, []);

  return (
    <AppShell
      title="Panel Ejecutivo SIG — UNAJ"
      subtitle="Riesgos efectivos reales (R.M. 050-2013-TR), acciones CAPA verificadas y trazabilidad Ley N° 29783"
      actions={
        user && user.role !== "COMUNIDAD" ? (
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#133863] transition-colors"
          >
            <Download className="h-4 w-4" />
            Exportar IPERC + {SG_SST_FORMAT_CODE} (.xlsx)
          </button>
        ) : undefined
      }
    >
      <ToastBanner toast={toast} onClose={() => setToast(null)} />
      {error ? (
        <div
          role="alert"
          className="p-5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-sm font-medium"
        >
          {error}
        </div>
      ) : loading || !data ? (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-xl bg-white border border-slate-200" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Banner Institucional UNAJ — sobrio y editorial */}
          <div className="relative rounded-2xl overflow-hidden border border-slate-200/80 shadow-xs bg-[#0B2545] text-white">
            <div
              className="absolute inset-0 bg-cover bg-center opacity-35"
              style={{
                backgroundImage: "url('/images/unaj-dashboard-banner.jpg')",
              }}
              aria-hidden="true"
            />
            <div
              className="absolute inset-0 bg-gradient-to-r from-[#071930]/95 via-[#0B2545]/85 to-[#0B2545]/55"
              aria-hidden="true"
            />
            <div className="relative z-10 px-6 py-5 sm:px-7 sm:py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-200">
                  Universidad Nacional de Juliaca · Sistema Integrado de Gestión
                </p>
                <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white">
                  Control Preventivo de Riesgos y Laboratorios Universitarios
                </h2>
                <p className="text-xs sm:text-sm text-slate-200/90">
                  {user && user.role !== "COMUNIDAD"
                    ? `Sesión activa: ${user.name} (${user.roleLabel}). Gestión habilitada según segregación ISO 45001.`
                    : user
                    ? `Sesión activa: ${user.name}. Consulta matrices IPERC aprobadas (D.S. 005-2012-TR Art. 32.c), protocolos vigentes y canal de reporte preventivo.`
                    : "Portal de transparencia SST (Ley N.° 29783)."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  href="/iperc"
                  className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 backdrop-blur-xs text-xs font-semibold text-white transition-colors"
                >
                  Ver Matriz IPERC
                </Link>
                <Link
                  href="/qr/LAB-AMB-01"
                  className="px-3.5 py-2 rounded-xl bg-[#C59B27] hover:bg-[#d4a932] text-[#071930] text-xs font-bold transition-colors"
                >
                  Reportar Peligro QR
                </Link>
              </div>
            </div>
          </div>

          {/* KPI Strip — Adaptado al rol para evitar enlaces trampa a módulos restringidos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <Link
              href="/iperc?riskLevel=INTOLERABLE"
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs hover:border-[#0B2545] transition-colors"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Riesgos Críticos Efectivos
                </p>
                <span className="p-2 rounded-lg bg-rose-50 text-rose-700">
                  <ShieldAlert className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-bold text-slate-900">
                  {data.kpis.effectiveCriticalIperc}
                </span>
                <span className="text-xs text-slate-600">
                  vigentes (de {data.kpis.initialCriticalIperc} iniciales)
                </span>
              </div>
              <p className="mt-2 text-xs text-rose-700 font-medium">
                Solo bajan cuando su CAPA cierra con eficacia verificada
              </p>
            </Link>

            {user && user.role !== "COMUNIDAD" ? (
              <Link
                href="/capa"
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs hover:border-[#0B2545] transition-colors"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Acciones CAPA Activas
                  </p>
                  <span className="p-2 rounded-lg bg-blue-50 text-blue-700">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-slate-900">
                    {data.kpis.totalCapas - data.kpis.closedCapas}
                  </span>
                  <span className="text-xs text-slate-600">
                    ({data.kpis.pendingVerificationCapas} por verificar)
                  </span>
                </div>
                <p className="mt-2 text-xs font-semibold text-rose-700">
                  {data.kpis.overdueCapas > 0
                    ? `${data.kpis.overdueCapas} acción(es) vencida(s)`
                    : "Sin acciones vencidas"}
                </p>
              </Link>
            ) : (
              <Link
                href="/estructura"
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs hover:border-[#0B2545] transition-colors"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Ambientes Monitoreados
                  </p>
                  <span className="p-2 rounded-lg bg-blue-50 text-blue-700">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-slate-900">
                    {data.kpis.totalEnvironments}
                  </span>
                  <span className="text-xs text-slate-600">
                    laboratorios y sedes UNAJ
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  Consulta mapas de riesgo y fichas QR por escuela
                </p>
              </Link>
            )}

            <Link
              href="/reportes"
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs hover:border-[#0B2545] transition-colors"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Reportes QR e Incidentes
                </p>
                <span className="p-2 rounded-lg bg-amber-50 text-amber-700">
                  <AlertTriangle className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-bold text-slate-900">
                  {user && user.role !== "COMUNIDAD" ? data.kpis.openIncidents : "QR"}
                </span>
                <span className="text-xs text-slate-600">
                  {user && user.role !== "COMUNIDAD"
                    ? `abiertos de ${data.kpis.totalIncidents} totales`
                    : "canal de alerta temprana"}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-600">
                Cobertura: {data.kpis.totalEnvironments} ambientes UNAJ (100% escuelas)
              </p>
            </Link>

            <Link
              href="/documentos"
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs hover:border-[#0B2545] transition-colors"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Manuales y Protocolos
                </p>
                <span className="p-2 rounded-lg bg-emerald-50 text-emerald-700">
                  <FileCheck2 className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-bold text-slate-900">
                  {user && user.role !== "COMUNIDAD"
                    ? `${data.governanceIndicators.ipercApprovalPct}%`
                    : data.kpis.activeDocuments}
                </span>
                <span className="text-xs text-slate-600">
                  {user && user.role !== "COMUNIDAD"
                    ? "IPERC aprobados"
                    : "documentos vigentes"}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-600">
                {data.kpis.activeDocuments} protocolos y manuales vigentes
              </p>
            </Link>
          </div>

          {/* Registros Obligatorios R.M. 050-2013-TR & Estadísticas SST (Solo personal interno) */}
          {user && user.role !== "COMUNIDAD" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Link
                href="/inspecciones"
                className="bg-white rounded-xl border border-slate-200 p-4 hover:border-[#0B2545] transition-colors"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Inspecciones Internas
                </p>
                <p className="text-xl font-bold text-slate-900 mt-1">
                  {data.kpis.avgInspectionConformity}% conformidad
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {data.kpis.inspectionsCount} inspección(es) registradas
                </p>
              </Link>
              <Link
                href="/gobernanza"
                className="bg-white rounded-xl border border-slate-200 p-4 hover:border-[#0B2545] transition-colors"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Capacitaciones Ley 29783
                </p>
                <p className="text-xl font-bold text-slate-900 mt-1">
                  {data.kpis.trainingsExecuted} / 4 anuales
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Art. 35 inc. b) — Inducción y simulacros
                </p>
              </Link>
              <Link
                href="/gobernanza"
                className="bg-white rounded-xl border border-slate-200 p-4 hover:border-[#0B2545] transition-colors"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Matriz Legal (ISO 6.1.3)
                </p>
                <p className="text-xl font-bold text-slate-900 mt-1">
                  {data.kpis.legalCompliancePct}% cumple
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  De {data.kpis.legalTotal} requisitos normativos evaluados
                </p>
              </Link>
              <Link
                href="/gobernanza"
                className="bg-white rounded-xl border border-slate-200 p-4 hover:border-[#0B2545] transition-colors"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Estadística SST ({data.kpis.latestStat?.period ?? "—"})
                </p>
                <p className="text-xl font-bold text-slate-900 mt-1">
                  IF {data.kpis.latestStat?.freqIndex ?? 0} · IA {data.kpis.latestStat?.accIndex ?? 0}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  IG {data.kpis.latestStat?.sevIndex ?? 0} (R.M. 050-2013-TR)
                </p>
              </Link>
            </div>
          )}

          {/* Indicadores Auditables Reales (Sin PHVA cosmético) */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Indicadores Auditables de Gestión SST (ISO 45001 / Ley 29783)
                </h2>
                <p className="text-xs text-slate-600">
                  Métricas directas sobre registros verificables (sin promedios artificiales)
                </p>
              </div>
            </div>
            <div
              className={`grid grid-cols-1 sm:grid-cols-2 ${
                user && user.role !== "COMUNIDAD" ? "lg:grid-cols-4" : "lg:grid-cols-2"
              } gap-4`}
            >
              {[
                {
                  label: "Aprobación CSST (IPERC)",
                  desc: "Matrices revisadas y aprobadas formalmente",
                  pct: data.governanceIndicators.ipercApprovalPct,
                  color: "bg-[#0B2545]",
                  internalOnly: false,
                },
                {
                  label: "Riesgos Críticos con Control",
                  desc: "Peligros IM/IN con CAPA asignada o verificada",
                  pct: data.governanceIndicators.criticalControlledPct,
                  color: "bg-indigo-700",
                  internalOnly: false,
                },
                {
                  label: "Incidentes Investigados",
                  desc: "Reportes con causa inmediata y básica documentada",
                  pct: data.governanceIndicators.incidentInvestigatedPct,
                  color: "bg-amber-600",
                  internalOnly: true,
                },
                {
                  label: "Cierre Verificado de CAPA",
                  desc: "Acciones cerradas con eficacia comprobada en campo",
                  pct: data.governanceIndicators.capaVerifiedPct,
                  color: "bg-emerald-700",
                  internalOnly: true,
                },
              ]
                .filter((item) => !item.internalOnly || (user && user.role !== "COMUNIDAD"))
                .map((item) => (
                <div
                  key={item.label}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">
                      {item.label}
                    </span>
                    <span className="text-xs font-bold text-slate-900">
                      {item.pct}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${item.color}`}
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-slate-600">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Validación, Umbral Crítico 5x5 (R >= 15) y Seguimiento ISO 45001 */}
          {data.iso45001Compliance && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900">
                      Validación y Seguimiento Continuo ISO 45001 · Línea Base {SG_SST_FORMAT_CODE}
                    </h2>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200">
                      Umbral Crítico 5×5: R ≥ {data.iso45001Compliance.criticalThreshold5x5} ({data.iso45001Compliance.threshold5x5EffectiveCount} vigentes de {data.iso45001Compliance.threshold5x5InitialCount})
                    </span>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                      Mitigación proyectada: -{data.iso45001Compliance.avgProjectedReductionPct}% (Meta preventiva ≥ {data.iso45001Compliance.targetReductionPct}%)
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    Alineación metodológica entre R.M. N.° 050-2013-TR (Método 2) y evaluación cuantitativa 5×5 (R = Probabilidad × Severidad)
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-3 py-1 rounded-lg border border-slate-200">
                  Vigencia semestral: {data.iso45001Compliance.semiannualCoveragePct}% al día
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {ISO45001_VALIDATION_PILLARS.map((pillar) => (
                  <div
                    key={pillar.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B2545]">
                        <Activity className="h-3.5 w-3.5 text-[#8A6510]" />
                        {pillar.step}. {pillar.cadence}
                      </span>
                      <span className="text-[11px] font-mono font-semibold text-slate-600">
                        {pillar.normRef}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-900">
                      {pillar.title}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {pillar.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Heatmap + Faculty Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900">
                      Mapa de Calor IPERC (R.M. 050-2013-TR — Método 2)
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowRmHelp((v) => !v)}
                      aria-label="Explicación de la fórmula R.M. 050-2013-TR"
                      className="text-slate-600 hover:text-[#0B2545]"
                    >
                      <HelpCircle className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-600">
                    Haz clic en cualquier celda para filtrar la matriz por nivel de riesgo
                  </p>
                </div>
                <Link
                  href="/iperc"
                  className="text-xs font-semibold text-[#0B2545] hover:underline inline-flex items-center gap-1 shrink-0"
                >
                  Abrir matriz <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {showRmHelp && (
                <div className="mb-4 p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-slate-800 space-y-1">
                  <p className="font-bold text-[#0B2545]">
                    ¿Cómo se lee este Mapa de Calor?
                  </p>
                  <p>
                    <strong>Probabilidad (P = A+B+C+D):</strong> suma de Personas expuestas (A), Procedimientos (B), Capacitación (C) y Exposición (D), de 4 a 12 puntos.
                  </p>
                  <p>
                    <strong>Nivel de Riesgo (NR = P × S):</strong> se multiplica por la Severidad (1 Leve, 2 Dañino, 3 Extremadamente Dañino). Puntajes ≥ 17 requieren acción prioritaria o paralización inmediata.
                  </p>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full border-separate border-spacing-1 text-center">
                  <thead>
                    <tr>
                      <th className="text-xs font-bold text-slate-700 text-left px-2 py-1">
                        Severidad \ Prob.
                      </th>
                      {[4, 5, 6, 7, 8, 9, 10, 11, 12].map((p) => (
                        <th
                          key={p}
                          className="text-xs font-semibold text-slate-700 py-1"
                        >
                          P={p}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { s: 3, label: "3 · Ext. Dañino" },
                      { s: 2, label: "2 · Dañino" },
                      { s: 1, label: "1 · Leve" },
                    ].map((row) => (
                      <tr key={row.s}>
                        <td className="text-xs font-semibold text-slate-800 text-left px-2 py-2 whitespace-nowrap">
                          {row.label}
                        </td>
                        {[4, 5, 6, 7, 8, 9, 10, 11, 12].map((p) => {
                          const cell = data.heatmap.find(
                            (c) => c.severity === row.s && c.probability === p
                          )!;
                          const meta = RISK_LEVEL_META[cell.level];
                          return (
                            <td key={p}>
                              <Link
                                href={`/iperc?riskLevel=${cell.level}`}
                                aria-label={`Probabilidad ${p}, Severidad ${row.s}, Puntaje ${cell.score} (${meta.label}): ${cell.count} peligro(s)`}
                                title={`P=${p} × S=${row.s} = ${cell.score} (${meta.label}) — ${cell.count} peligro(s)`}
                                className={`block rounded-md py-2 px-1 transition-all ${meta.cellClass} ${
                                  cell.count > 0
                                    ? "ring-2 ring-slate-900/30 font-bold"
                                    : "opacity-80"
                                }`}
                              >
                                <div className="text-[11px] leading-none font-medium">
                                  {cell.score}
                                </div>
                                <div className="text-sm leading-tight mt-0.5 font-bold">
                                  {cell.count > 0 ? cell.count : "–"}
                                </div>
                              </Link>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {(
                  [
                    "INTOLERABLE",
                    "IMPORTANTE",
                    "MODERADO",
                    "TOLERABLE",
                    "TRIVIAL",
                  ] as RiskLevel[]
                ).map((lvl) => (
                  <span
                    key={lvl}
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${RISK_LEVEL_META[lvl].badgeClass}`}
                  >
                    {RISK_LEVEL_META[lvl].label} ({RISK_LEVEL_META[lvl].range}):{" "}
                    <strong>{data.byLevel[lvl] ?? 0}</strong>
                  </span>
                ))}
              </div>
            </div>

            {/* Risk Reduction by Faculty (Honest Effective Risk) */}
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
              <h2 className="text-sm font-bold text-slate-900">
                Riesgo Inicial vs. Riesgo Efectivo por Facultad
              </h2>
              <p className="text-xs text-slate-600 mb-4">
                Escala sobre 36 puntos máx. · El riesgo efectivo solo baja con CAPAs verificadas
              </p>

              <div className="space-y-4">
                {data.byFaculty.map((fac) => {
                  const pctInit = Math.min(100, Math.round((fac.avgInitial / 36) * 100));
                  const pctEff = Math.min(100, Math.round((fac.avgEffective / 36) * 100));
                  return (
                    <div key={fac.code} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-bold text-slate-900 truncate">
                          {fac.code} — {fac.name} ({fac.total})
                        </span>
                        <span className="shrink-0 text-slate-700 font-mono font-semibold">
                          {fac.avgInitial} →{" "}
                          <strong
                            className={
                              fac.avgEffective < fac.avgInitial
                                ? "text-emerald-700"
                                : "text-rose-700"
                            }
                          >
                            {fac.avgEffective}
                          </strong>
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-rose-500 rounded-full"
                            style={{ width: `${pctInit}%` }}
                          />
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-600 rounded-full"
                            style={{ width: `${pctEff}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  Promedio Inicial
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                  Promedio Efectivo Real
                </span>
              </div>
            </div>
          </div>

          {/* Bottom grid — oculta CAPA y Auditoría al rol COMUNIDAD */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div
              className={`${
                user && user.role !== "COMUNIDAD" ? "lg:col-span-5" : "lg:col-span-12"
              } bg-white rounded-xl border border-slate-200 p-5 shadow-2xs`}
            >
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-slate-900">
                  Ambientes con Mayor Riesgo Efectivo
                </h2>
                <Link
                  href="/estructura"
                  className="text-xs font-semibold text-[#0B2545] hover:underline"
                >
                  Ver sedes
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {data.topEnvironments.map((env) => (
                  <Link
                    key={env.id}
                    href={`/iperc?environmentId=${env.id}`}
                    className="py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 rounded-lg px-2 -mx-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {env.name}
                      </p>
                      <p className="text-xs text-slate-600 truncate">
                        {env.code} · {env.facultyCode} · {env.campus}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-xs font-bold px-2.5 py-1 rounded-md border ${
                        env.maxScore >= 25
                          ? RISK_LEVEL_META.INTOLERABLE.badgeClass
                          : env.maxScore >= 17
                          ? RISK_LEVEL_META.IMPORTANTE.badgeClass
                          : RISK_LEVEL_META.MODERADO.badgeClass
                      }`}
                    >
                      NR {env.maxScore}
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            {user && user.role !== "COMUNIDAD" && (
              <>
                <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-bold text-slate-900">
                      CAPA Pendientes de Cierre
                    </h2>
                    <Link
                      href="/capa"
                      className="text-xs font-semibold text-[#0B2545] hover:underline"
                    >
                      Gestionar
                    </Link>
                  </div>
                  <div className="space-y-3">
                    {data.urgentCapas.map((c) => {
                      const meta = CAPA_STATUS_META[c.status];
                      const overdue = new Date(c.dueDate) < new Date();
                      return (
                        <Link
                          key={c.id}
                          href="/capa"
                          className="block p-3 rounded-lg border border-slate-200 bg-slate-50 hover:border-[#0B2545] transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-mono font-bold text-slate-700">
                              {c.code}
                            </span>
                            <span
                              className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                          </div>
                          <p className="mt-1 text-sm font-medium text-slate-900 line-clamp-2">
                            {c.title}
                          </p>
                          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600">
                            <span className="truncate">{c.responsible}</span>
                            <span
                              className={`inline-flex items-center gap-1 shrink-0 ${
                                overdue ? "text-rose-700 font-bold" : ""
                              }`}
                            >
                              <Clock className="h-3.5 w-3.5" />
                              {overdue ? "VENCIDA · " : ""}
                              {new Date(c.dueDate).toLocaleDateString("es-PE")}
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-bold text-slate-900">
                      Últimos Eventos SST
                    </h2>
                    {(user.role === "CSST_APROBADOR" ||
                      user.role === "AUTORIDAD_SIG") && (
                      <Link
                        href="/auditoria"
                        className="text-xs font-semibold text-[#0B2545] hover:underline"
                      >
                        Ver todo
                      </Link>
                    )}
                  </div>
                  <div className="space-y-3">
                    {data.recentAudits.slice(0, 5).map((log) => (
                      <div key={log.id} className="flex gap-2.5 text-xs">
                        <Activity className="h-4 w-4 text-[#0B2545] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-slate-800 leading-snug">
                            <span className="font-bold">{log.actorName}</span> (
                            {AUDIT_ACTION_LABELS[log.action] ?? log.action}):{" "}
                            {log.summary}
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5">
                            {new Date(log.createdAt).toLocaleString("es-PE")}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
