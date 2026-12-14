"use client";

import React, { useEffect, useState } from "react";
import {
  GraduationCap,
  BarChart3,
  Scale,
  Users,
  Plus,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AccessibleModal } from "@/components/AccessibleModal";
import { ToastBanner, type ToastMessage } from "@/components/ToastBanner";
import { RestrictedAccessCard } from "@/components/RestrictedAccessCard";
import { useAuth } from "@/components/RoleContext";
import { computeSafetyIndices } from "@/lib/safety-stats";
import { CSST_GOVERNANCE_DEFAULTS } from "@/domain/institutional-identities";
import { ISO45001_INCIDENT_REDUCTION_TARGET_PCT } from "@/domain/iso45001-methodology";

type TabId = "capacitaciones" | "estadisticas" | "legal" | "csst";

interface TrainingItem {
  id: string;
  code: string;
  title: string;
  topicType: string;
  instructor: string;
  facultyScope: string;
  scheduledDate: string;
  durationHours: number;
  targetAudience: string;
  attendeesCount: number;
  evaluatedCount: number;
  avgScore: number | null;
  status: string;
  evidenceSummary: string | null;
}

interface StatItem {
  id: string;
  period: string;
  exposedWorkers: number;
  hoursWorked: number;
  disablingInjuries: number;
  daysLost: number;
  incidentsCount: number;
  freqIndex: number;
  sevIndex: number;
  accIndex: number;
  notes: string | null;
}

interface LegalItem {
  id: string;
  code: string;
  normName: string;
  article: string;
  category: string;
  requirement: string;
  applicableArea: string;
  complianceStatus: string;
  evidence: string | null;
  responsible: string;
}

interface MeetingItem {
  id: string;
  code: string;
  sessionNumber: number;
  sessionType: string;
  meetingDate: string;
  quorumCount: number;
  totalMembers: number;
  presidentName: string;
  secretaryName: string;
  agenda: string;
  agreements: string;
  status: string;
}

export default function GobernanzaPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<TabId>("capacitaciones");
  const [initialLoading, setInitialLoading] = useState(true);
  const [restricted, setRestricted] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [trainings, setTrainings] = useState<TrainingItem[]>([]);
  const [stats, setStats] = useState<StatItem[]>([]);
  const [legal, setLegal] = useState<LegalItem[]>([]);
  const [meetings, setMeetings] = useState<MeetingItem[]>([]);

  // Modals
  const [statModal, setStatModal] = useState(false);
  const [statForm, setStatForm] = useState({
    year: 2026,
    month: 12,
    exposedWorkers: 1890,
    hoursWorked: 302400,
    disablingInjuries: 0,
    daysLost: 0,
    incidentsCount: 1,
    notes: "",
  });

  const [legalNewModal, setLegalNewModal] = useState(false);
  const [legalNewForm, setLegalNewForm] = useState({
    normName: "",
    article: "",
    category: "SST_GENERAL",
    requirement: "",
    applicableArea: "Toda la UNAJ",
    complianceStatus: "PARCIAL",
    evidence: "",
    responsible: "CSST UNAJ",
    nextReviewDate: "2027-06-30",
  });

  const [legalEvalModal, setLegalEvalModal] = useState<LegalItem | null>(null);
  const [legalEvalForm, setLegalEvalForm] = useState({
    complianceStatus: "CUMPLE",
    evidence: "",
  });

  const [trainingModal, setTrainingModal] = useState(false);
  const [trainingForm, setTrainingForm] = useState({
    title: "",
    topicType: "CAPACITACION_LEY29783",
    instructor: "CSST UNAJ",
    facultyScope: "Todas las Facultades",
    scheduledDate: "2026-12-22",
    durationHours: 2,
    targetAudience: "Docentes y Técnicos de Laboratorio",
  });

  const [completeModal, setCompleteModal] = useState<TrainingItem | null>(null);
  const [completeForm, setCompleteForm] = useState({
    attendeesCount: 30,
    evaluatedCount: 30,
    avgScore: 17,
    evidenceSummary: "",
  });

  const [csstModal, setCsstModal] = useState(false);
  const [csstForm, setCsstForm] = useState<{
    sessionNumber: number;
    sessionType: string;
    meetingDate: string;
    quorumCount: number;
    totalMembers: number;
    presidentName: string;
    secretaryName: string;
    agenda: string;
    agreements: string;
  }>({
    sessionNumber: 12,
    sessionType: "ORDINARIA",
    meetingDate: "2026-12-18",
    quorumCount: 7,
    totalMembers: 8,
    presidentName: CSST_GOVERNANCE_DEFAULTS.presidentRole,
    secretaryName: CSST_GOVERNANCE_DEFAULTS.secretaryRole,
    agenda: "",
    agreements: "",
  });

  async function loadAll() {
    setRefreshing(true);
    try {
      const [tRes, sRes, lRes, cRes] = await Promise.all([
        fetch("/api/capacitaciones"),
        fetch("/api/estadisticas"),
        fetch("/api/legal"),
        fetch("/api/csst"),
      ]);
      if (!tRes.ok || !sRes.ok || !lRes.ok || !cRes.ok) {
        throw new Error("Error de servidor");
      }
      const [tData, sData, lData, cData] = await Promise.all([
        tRes.json(),
        sRes.json(),
        lRes.json(),
        cRes.json(),
      ]);
      setTrainings(tData.trainings ?? []);
      setStats(sData.stats ?? []);
      setLegal(lData.requirements ?? []);
      setMeetings(cData.meetings ?? []);
      setLoadError(null);
    } catch {
      setToast({ type: "err", text: "No se pudieron actualizar los registros." });
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/capacitaciones").then((r) =>
        r.status === 401 || r.status === 403 ? { restricted: true } : r.ok ? r.json() : Promise.reject()
      ),
      fetch("/api/estadisticas").then((r) =>
        r.status === 401 || r.status === 403 ? { restricted: true } : r.ok ? r.json() : Promise.reject()
      ),
      fetch("/api/legal").then((r) =>
        r.status === 401 || r.status === 403 ? { restricted: true } : r.ok ? r.json() : Promise.reject()
      ),
      fetch("/api/csst").then((r) =>
        r.status === 401 || r.status === 403 ? { restricted: true } : r.ok ? r.json() : Promise.reject()
      ),
    ])
      .then(([tData, sData, lData, cData]) => {
        if (!active) return;
        if (
          (tData && "restricted" in tData) ||
          (sData && "restricted" in sData) ||
          (lData && "restricted" in lData) ||
          (cData && "restricted" in cData)
        ) {
          setRestricted(true);
          setInitialLoading(false);
          return;
        }
        setTrainings(tData.trainings ?? []);
        setStats(sData.stats ?? []);
        setLegal(lData.requirements ?? []);
        setMeetings(cData.meetings ?? []);
        setInitialLoading(false);
      })
      .catch(() => {
        if (active) {
          setLoadError("No se pudieron cargar los datos de gobernanza SIG.");
          setInitialLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const liveStatsPreview = computeSafetyIndices({
    hoursWorked: statForm.hoursWorked,
    disablingInjuries: statForm.disablingInjuries,
    daysLost: statForm.daysLost,
  });

  async function handleSaveStat(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    try {
      const res = await fetch("/api/estadisticas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(statForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error ?? "No se pudo guardar la estadística.");
        return;
      }
      setStatModal(false);
      setToast({
        type: "ok",
        text: `Estadística ${data.stat.period} guardada (IF=${data.stat.freqIndex}).`,
      });
      await loadAll();
    } catch {
      setModalError("Error de red al guardar estadística.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateLegal(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    try {
      const res = await fetch("/api/legal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(legalNewForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error ?? "No se pudo registrar requisito legal.");
        return;
      }
      setLegalNewModal(false);
      setLegalNewForm((p) => ({ ...p, normName: "", article: "", requirement: "" }));
      setToast({ type: "ok", text: `Requisito ${data.requirement.code} registrado.` });
      await loadAll();
    } catch {
      setModalError("Error de red al registrar requisito legal.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveLegal(e: React.FormEvent) {
    e.preventDefault();
    if (!legalEvalModal) return;
    setSubmitting(true);
    setModalError(null);
    try {
      const res = await fetch("/api/legal", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: legalEvalModal.id, ...legalEvalForm }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error ?? "No se pudo actualizar.");
        return;
      }
      setLegalEvalModal(null);
      setToast({ type: "ok", text: `Requisito ${legalEvalModal.code} actualizado.` });
      await loadAll();
    } catch {
      setModalError("Error de red al evaluar requisito.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveTraining(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    try {
      const res = await fetch("/api/capacitaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(trainingForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error ?? "No se pudo programar.");
        return;
      }
      setTrainingModal(false);
      setTrainingForm((p) => ({ ...p, title: "" }));
      setToast({ type: "ok", text: `Capacitación ${data.training.code} programada.` });
      await loadAll();
    } catch {
      setModalError("Error de red al programar capacitación.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCompleteTraining(e: React.FormEvent) {
    e.preventDefault();
    if (!completeModal) return;
    setSubmitting(true);
    setModalError(null);
    try {
      const res = await fetch("/api/capacitaciones", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: completeModal.id, ...completeForm }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error ?? "No se pudo registrar la ejecución.");
        return;
      }
      setCompleteModal(null);
      setToast({
        type: "ok",
        text: `Capacitación ${completeModal.code} ejecutada (${completeForm.attendeesCount} asistentes).`,
      });
      await loadAll();
    } catch {
      setModalError("Error de red al registrar asistencia.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveCsst(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    try {
      const res = await fetch("/api/csst", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(csstForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error ?? "No se pudo guardar acta.");
        return;
      }
      setCsstModal(false);
      setCsstForm((p) => ({ ...p, agenda: "", agreements: "" }));
      setToast({ type: "ok", text: `Acta ${data.meeting.code} creada.` });
      await loadAll();
    } catch {
      setModalError("Error de red al guardar acta.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApproveCsst(id: string) {
    setSubmitting(true);
    try {
      const res = await fetch("/api/csst", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "err", text: data.error ?? "No se pudo aprobar el acta." });
        return;
      }
      setToast({ type: "ok", text: "Acta aprobada oficialmente." });
      await loadAll();
    } catch {
      setToast({ type: "err", text: "Error de red al aprobar acta." });
    } finally {
      setSubmitting(false);
    }
  }

  const executedTrainings = trainings.filter((t) => t.status === "EJECUTADA").length;

  return (
    <AppShell
      title="Gobernanza SIG — Registros Obligatorios y Cumplimiento"
      subtitle="Capacitaciones (Ley 29783), Estadísticas IF/IG/IA (R.M. 050), Matriz Legal (ISO 6.1.3) y Actas CSST (ISO 5.4)"
    >
      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      {/* Tabs estables */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5 bg-white p-2 rounded-xl border border-slate-200">
        <div role="tablist" aria-label="Módulos de gobernanza SIG" className="flex flex-wrap gap-2">
          {(
            [
              ["capacitaciones", "Capacitaciones (Ley 29783)", GraduationCap],
              ["estadisticas", "Estadísticas IF / IG / IA", BarChart3],
              ["legal", "Matriz Legal (ISO 6.1.3)", Scale],
              ["csst", "Actas CSST (ISO 5.4)", Users],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
                tab === id
                  ? "bg-[#0B2545] text-white"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500 px-2 min-w-[96px] text-right">
          {refreshing ? "Actualizando..." : ""}
        </span>
      </div>

      {/* Contenedor con min-height estable */}
      <div className="min-h-[460px]">
        {restricted ? (
          <RestrictedAccessCard title="Gobernanza SIG — Actas CSST, Matriz Legal y Estadísticas" />
        ) : loadError ? (
          <div role="alert" className="p-5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-sm">
            {loadError}
          </div>
        ) : initialLoading ? (
          <div className="h-96 rounded-xl bg-white border border-slate-200 animate-pulse" />
        ) : (
          <>
            {tab === "capacitaciones" && (
              <div role="tabpanel" className="space-y-4">
                <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Cumplimiento Ley N° 29783 Art. 35 inc. b): {executedTrainings} de 4 capacitaciones anuales ejecutadas
                    </p>
                    <p className="text-xs text-slate-600">
                      Incluye inducciones, entrenamiento RC-SBQR y simulacros multipeligro
                    </p>
                  </div>
                  {user && user.role !== "COMUNIDAD" && (
                    <button
                      type="button"
                      onClick={() => {
                        setModalError(null);
                        setTrainingModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold"
                    >
                      <Plus className="h-4 w-4" />
                      Programar Capacitación
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {trainings.map((t) => (
                    <div
                      key={t.id}
                      className="bg-white rounded-xl border border-slate-200 p-5 space-y-2 shadow-2xs flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono font-bold text-slate-700">
                            {t.code}
                          </span>
                          <span
                            className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                              t.status === "EJECUTADA"
                                ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                                : "bg-amber-50 text-amber-900 border-amber-300"
                            }`}
                          >
                            {t.status}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">{t.title}</h3>
                        <p className="text-xs text-slate-600">
                          Instructor: {t.instructor} · Alcance: {t.facultyScope}
                        </p>
                        <p className="text-xs text-slate-700">
                          Fecha: {new Date(t.scheduledDate).toLocaleDateString("es-PE")} ·{" "}
                          {t.durationHours}h · Asistentes: <strong>{t.attendeesCount}</strong>
                          {t.avgScore ? ` · Nota prom.: ${t.avgScore}/20` : ""}
                        </p>
                        {t.evidenceSummary && (
                          <p className="text-xs text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-200">
                            {t.evidenceSummary}
                          </p>
                        )}
                      </div>

                      {user && user.role !== "COMUNIDAD" && t.status === "PROGRAMADA" && (
                        <div className="pt-2 border-t border-slate-200">
                          <button
                            type="button"
                            onClick={() => {
                              setModalError(null);
                              setCompleteForm({
                                attendeesCount: 30,
                                evaluatedCount: 30,
                                avgScore: 17,
                                evidenceSummary: "",
                              });
                              setCompleteModal(t);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Registrar Ejecución y Asistencia
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === "estadisticas" && (
              <div role="tabpanel" className="space-y-4">
                <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Registro Mensual de Estadísticas SST y Objetivos Trimestrales — R.M. N° 050-2013-TR / ISO 45001
                    </p>
                    <p className="text-xs text-slate-600">
                      IF = (Acc. Incap. × 1,000,000) / HHT · IG = (Días Perdidos × 1,000,000) / HHT · IA = (IF × IG) / 1,000 · Meta preventiva: ≥ {ISO45001_INCIDENT_REDUCTION_TARGET_PCT}% reducción
                    </p>
                  </div>
                  {user?.canApproveIperc && (
                    <button
                      type="button"
                      onClick={() => {
                        setModalError(null);
                        setStatModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold"
                    >
                      <Plus className="h-4 w-4" />
                      Registrar Mes
                    </button>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-700">
                          <th className="py-3 px-4">Periodo</th>
                          <th className="py-3 px-4 text-right">Expuestos</th>
                          <th className="py-3 px-4 text-right">HHT</th>
                          <th className="py-3 px-4 text-right">Acc. Incap.</th>
                          <th className="py-3 px-4 text-right">Días Perd.</th>
                          <th className="py-3 px-4 text-right">IF</th>
                          <th className="py-3 px-4 text-right">IG</th>
                          <th className="py-3 px-4 text-right">IA</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {stats.map((s) => (
                          <tr key={s.id} className="hover:bg-slate-50">
                            <td className="py-3 px-4 font-mono font-bold text-slate-900">
                              {s.period}
                            </td>
                            <td className="py-3 px-4 text-right">{s.exposedWorkers}</td>
                            <td className="py-3 px-4 text-right font-mono">
                              {s.hoursWorked.toLocaleString("es-PE")}
                            </td>
                            <td className="py-3 px-4 text-right font-bold">
                              {s.disablingInjuries}
                            </td>
                            <td className="py-3 px-4 text-right">{s.daysLost}</td>
                            <td className="py-3 px-4 text-right font-mono font-bold text-[#0B2545]">
                              {s.freqIndex}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-bold">
                              {s.sevIndex}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-bold text-rose-700">
                              {s.accIndex}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {tab === "legal" && (
              <div role="tabpanel" className="space-y-4">
                <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Matriz de Requisitos Legales y Otros Requisitos (ISO 45001:6.1.3 / 9.1.2)
                    </p>
                    <p className="text-xs text-slate-600">
                      Evaluación periódica de normas peruanas aplicables a la UNAJ y CBC SUNEDU
                    </p>
                  </div>
                  {user?.canApproveDocs && (
                    <button
                      type="button"
                      onClick={() => {
                        setModalError(null);
                        setLegalNewModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold"
                    >
                      <Plus className="h-4 w-4" />
                      Nuevo Requisito Legal
                    </button>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase text-slate-700">
                          <th className="py-3 px-4">Norma / Artículo</th>
                          <th className="py-3 px-4">Requisito y Evidencia</th>
                          <th className="py-3 px-4 text-center">Cumplimiento</th>
                          <th className="py-3 px-4 text-right">Evaluar</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {legal.map((l) => (
                          <tr key={l.id} className="hover:bg-slate-50 align-top">
                            <td className="py-3.5 px-4">
                              <span className="text-xs font-mono font-bold text-slate-600">
                                {l.code}
                              </span>
                              <p className="font-bold text-slate-900">{l.normName}</p>
                              <p className="text-xs text-slate-600">{l.article}</p>
                            </td>
                            <td className="py-3.5 px-4 max-w-lg">
                              <p className="text-slate-800">{l.requirement}</p>
                              {l.evidence && (
                                <p className="text-xs text-slate-600 mt-1">
                                  <strong>Evidencia:</strong> {l.evidence}
                                </p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                              <span
                                className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                                  l.complianceStatus === "CUMPLE"
                                    ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                                    : l.complianceStatus === "PARCIAL"
                                    ? "bg-amber-50 text-amber-900 border-amber-300"
                                    : "bg-rose-50 text-rose-800 border-rose-300"
                                }`}
                              >
                                {l.complianceStatus}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              {user?.canApproveDocs && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setModalError(null);
                                    setLegalEvalForm({
                                      complianceStatus: l.complianceStatus,
                                      evidence: l.evidence ?? "",
                                    });
                                    setLegalEvalModal(l);
                                  }}
                                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-100"
                                >
                                  Evaluar
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {tab === "csst" && (
              <div role="tabpanel" className="space-y-4">
                <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Libro de Actas del Comité de Seguridad y Salud en el Trabajo (CSST UNAJ)
                    </p>
                    <p className="text-xs text-slate-600">
                      ISO 45001 Cláusula 5.4 · D.S. 005-2012-TR Art. 42 y 69 (quórum legal mitad más uno)
                    </p>
                  </div>
                  {user?.canApproveIperc && (
                    <button
                      type="button"
                      onClick={() => {
                        setModalError(null);
                        setCsstModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold"
                    >
                      <Plus className="h-4 w-4" />
                      Nueva Acta CSST
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {meetings.map((m) => (
                    <div
                      key={m.id}
                      className="bg-white rounded-xl border border-slate-200 p-5 space-y-2.5 shadow-2xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-[#0B2545]">
                          {m.code} · Sesión N° {m.sessionNumber}
                        </span>
                        <span
                          className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                            m.status === "APROBADA"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                              : "bg-amber-50 text-amber-900 border-amber-300"
                          }`}
                        >
                          {m.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        Fecha: {new Date(m.meetingDate).toLocaleDateString("es-PE")} · Quórum:{" "}
                        {m.quorumCount}/{m.totalMembers} · Presidencia: {m.presidentName}
                      </p>
                      <div className="text-xs bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1.5 whitespace-pre-line">
                        <p>
                          <strong>Agenda:</strong> {m.agenda}
                        </p>
                        <p>
                          <strong>Acuerdos:</strong> {m.agreements}
                        </p>
                      </div>
                      {user?.canApproveIperc && m.status !== "APROBADA" && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleApproveCsst(m.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Aprobar Acta
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal Estadísticas */}
      <AccessibleModal
        open={statModal}
        onClose={() => setStatModal(false)}
        title="Registrar Estadística Mensual SST (R.M. 050-2013-TR)"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveStat} className="space-y-3 text-sm">
          {modalError && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="st-year" className="block text-xs font-bold text-slate-800 mb-1">Año</label>
              <input id="st-year" type="number" value={statForm.year} onChange={(e) => setStatForm({ ...statForm, year: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label htmlFor="st-month" className="block text-xs font-bold text-slate-800 mb-1">Mes (1-12)</label>
              <input id="st-month" type="number" min={1} max={12} value={statForm.month} onChange={(e) => setStatForm({ ...statForm, month: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label htmlFor="st-hht" className="block text-xs font-bold text-slate-800 mb-1">Horas-Hombre Trabajadas</label>
              <input id="st-hht" type="number" min={1} value={statForm.hoursWorked} onChange={(e) => setStatForm({ ...statForm, hoursWorked: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label htmlFor="st-acc" className="block text-xs font-bold text-slate-800 mb-1">Acc. Incapacitantes</label>
              <input id="st-acc" type="number" min={0} value={statForm.disablingInjuries} onChange={(e) => setStatForm({ ...statForm, disablingInjuries: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label htmlFor="st-days" className="block text-xs font-bold text-slate-800 mb-1">Días Perdidos</label>
              <input id="st-days" type="number" min={0} value={statForm.daysLost} onChange={(e) => setStatForm({ ...statForm, daysLost: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label htmlFor="st-exp" className="block text-xs font-bold text-slate-800 mb-1">Trabajadores Expuestos</label>
              <input id="st-exp" type="number" min={1} value={statForm.exposedWorkers} onChange={(e) => setStatForm({ ...statForm, exposedWorkers: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-100 text-xs font-bold flex justify-between">
            <span>IF: {liveStatsPreview.freqIndex}</span>
            <span>IG: {liveStatsPreview.sevIndex}</span>
            <span>IA: {liveStatsPreview.accIndex}</span>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setStatModal(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">Cancelar</button>
            <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold disabled:opacity-50">
              {submitting ? "Guardando..." : "Guardar Estadística"}
            </button>
          </div>
        </form>
      </AccessibleModal>

      {/* Modal Nuevo Requisito Legal */}
      <AccessibleModal
        open={legalNewModal}
        onClose={() => setLegalNewModal(false)}
        title="Registrar Requisito Legal (ISO 45001:6.1.3)"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateLegal} className="space-y-3 text-sm">
          {modalError && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ln-norm" className="block text-xs font-bold text-slate-800 mb-1">Norma</label>
              <input id="ln-norm" required value={legalNewForm.normName} onChange={(e) => setLegalNewForm({ ...legalNewForm, normName: e.target.value })} placeholder="Ej. R.M. 312-2011-MINSA" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label htmlFor="ln-art" className="block text-xs font-bold text-slate-800 mb-1">Artículo / Alcance</label>
              <input id="ln-art" required value={legalNewForm.article} onChange={(e) => setLegalNewForm({ ...legalNewForm, article: e.target.value })} placeholder="Exámenes Médicos Ocup." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
          </div>
          <div>
            <label htmlFor="ln-req" className="block text-xs font-bold text-slate-800 mb-1">Descripción de la obligación</label>
            <textarea id="ln-req" required rows={2} value={legalNewForm.requirement} onChange={(e) => setLegalNewForm({ ...legalNewForm, requirement: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setLegalNewModal(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">Cancelar</button>
            <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold disabled:opacity-50">
              {submitting ? "Guardando..." : "Registrar"}
            </button>
          </div>
        </form>
      </AccessibleModal>

      {/* Modal Evaluar Requisito Legal */}
      <AccessibleModal
        open={Boolean(legalEvalModal)}
        onClose={() => setLegalEvalModal(null)}
        title={`Evaluar Cumplimiento ${legalEvalModal?.code ?? ""}`}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveLegal} className="space-y-3 text-sm">
          {modalError && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}
          <div>
            <label htmlFor="le-st" className="block text-xs font-bold text-slate-800 mb-1">Estado</label>
            <select id="le-st" value={legalEvalForm.complianceStatus} onChange={(e) => setLegalEvalForm({ ...legalEvalForm, complianceStatus: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2">
              <option value="CUMPLE">CUMPLE</option>
              <option value="PARCIAL">PARCIAL</option>
              <option value="NO_CUMPLE">NO_CUMPLE</option>
            </select>
          </div>
          <div>
            <label htmlFor="le-ev" className="block text-xs font-bold text-slate-800 mb-1">Evidencia de verificación (mín. 5 caracteres)</label>
            <textarea id="le-ev" required rows={3} value={legalEvalForm.evidence} onChange={(e) => setLegalEvalForm({ ...legalEvalForm, evidence: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setLegalEvalModal(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">Cancelar</button>
            <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold disabled:opacity-50">
              {submitting ? "Guardando..." : "Guardar Evaluación"}
            </button>
          </div>
        </form>
      </AccessibleModal>

      {/* Modal Programar Capacitación */}
      <AccessibleModal
        open={trainingModal}
        onClose={() => setTrainingModal(false)}
        title="Programar Capacitación SST (Ley N° 29783)"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveTraining} className="space-y-3 text-sm">
          {modalError && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}
          <div>
            <label htmlFor="tr-title" className="block text-xs font-bold text-slate-800 mb-1">Tema / Título</label>
            <input id="tr-title" required value={trainingForm.title} onChange={(e) => setTrainingForm({ ...trainingForm, title: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="tr-type" className="block text-xs font-bold text-slate-800 mb-1">Tipo</label>
              <select id="tr-type" value={trainingForm.topicType} onChange={(e) => setTrainingForm({ ...trainingForm, topicType: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2">
                <option value="CAPACITACION_LEY29783">Capacitación Ley 29783</option>
                <option value="INDUCCION">Inducción General</option>
                <option value="ENTRENAMIENTO_PETS">Entrenamiento PETS / Lab</option>
                <option value="SIMULACRO">Simulacro</option>
              </select>
            </div>
            <div>
              <label htmlFor="tr-inst" className="block text-xs font-bold text-slate-800 mb-1">Instructor</label>
              <input id="tr-inst" required value={trainingForm.instructor} onChange={(e) => setTrainingForm({ ...trainingForm, instructor: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label htmlFor="tr-date" className="block text-xs font-bold text-slate-800 mb-1">Fecha</label>
              <input id="tr-date" type="date" required value={trainingForm.scheduledDate} onChange={(e) => setTrainingForm({ ...trainingForm, scheduledDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label htmlFor="tr-dur" className="block text-xs font-bold text-slate-800 mb-1">Duración (h)</label>
              <input id="tr-dur" type="number" step="0.5" value={trainingForm.durationHours} onChange={(e) => setTrainingForm({ ...trainingForm, durationHours: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTrainingModal(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">Cancelar</button>
            <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold disabled:opacity-50">
              {submitting ? "Programando..." : "Programar"}
            </button>
          </div>
        </form>
      </AccessibleModal>

      {/* Modal Registrar Ejecución y Asistencia de Capacitación */}
      <AccessibleModal
        open={Boolean(completeModal)}
        onClose={() => setCompleteModal(null)}
        title={`Registrar Ejecución — ${completeModal?.code ?? ""}`}
        subtitle={completeModal?.title}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCompleteTraining} className="space-y-3 text-sm">
          {modalError && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="tc-att" className="block text-xs font-bold text-slate-800 mb-1">Asistentes</label>
              <input id="tc-att" type="number" min={1} required value={completeForm.attendeesCount} onChange={(e) => setCompleteForm({ ...completeForm, attendeesCount: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label htmlFor="tc-eval" className="block text-xs font-bold text-slate-800 mb-1">Evaluados</label>
              <input id="tc-eval" type="number" min={0} required value={completeForm.evaluatedCount} onChange={(e) => setCompleteForm({ ...completeForm, evaluatedCount: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label htmlFor="tc-score" className="block text-xs font-bold text-slate-800 mb-1">Nota Prom. (/20)</label>
              <input id="tc-score" type="number" step="0.1" min={0} max={20} value={completeForm.avgScore} onChange={(e) => setCompleteForm({ ...completeForm, avgScore: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
          </div>
          <div>
            <label htmlFor="tc-ev" className="block text-xs font-bold text-slate-800 mb-1">Evidencia de lista firmada / evaluación (mín. 8 chars)</label>
            <textarea id="tc-ev" required rows={3} value={completeForm.evidenceSummary} onChange={(e) => setCompleteForm({ ...completeForm, evidenceSummary: e.target.value })} placeholder="Ej. Lista de asistencia firmada (30 participantes) y actas de evaluación archivadas." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCompleteModal(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">Cancelar</button>
            <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50">
              {submitting ? "Guardando..." : "Marcar como Ejecutada"}
            </button>
          </div>
        </form>
      </AccessibleModal>

      {/* Modal Acta CSST */}
      <AccessibleModal
        open={csstModal}
        onClose={() => setCsstModal(false)}
        title="Registrar Acta de Reunión del CSST"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveCsst} className="space-y-3 text-sm">
          {modalError && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="cs-num" className="block text-xs font-bold text-slate-800 mb-1">N° Sesión</label>
              <input id="cs-num" type="number" min={1} value={csstForm.sessionNumber} onChange={(e) => setCsstForm({ ...csstForm, sessionNumber: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label htmlFor="cs-quo" className="block text-xs font-bold text-slate-800 mb-1">Quórum (de 8)</label>
              <input id="cs-quo" type="number" min={1} max={8} value={csstForm.quorumCount} onChange={(e) => setCsstForm({ ...csstForm, quorumCount: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label htmlFor="cs-date" className="block text-xs font-bold text-slate-800 mb-1">Fecha</label>
              <input id="cs-date" type="date" value={csstForm.meetingDate} onChange={(e) => setCsstForm({ ...csstForm, meetingDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cs-pres" className="block text-xs font-bold text-slate-800 mb-1">Cargo Presidencia</label>
              <input id="cs-pres" required value={csstForm.presidentName} onChange={(e) => setCsstForm({ ...csstForm, presidentName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label htmlFor="cs-sec" className="block text-xs font-bold text-slate-800 mb-1">Cargo Secretaría</label>
              <input id="cs-sec" required value={csstForm.secretaryName} onChange={(e) => setCsstForm({ ...csstForm, secretaryName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
          </div>
          <div>
            <label htmlFor="cs-ag" className="block text-xs font-bold text-slate-800 mb-1">Agenda tratada</label>
            <textarea id="cs-ag" required rows={2} value={csstForm.agenda} onChange={(e) => setCsstForm({ ...csstForm, agenda: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <div>
            <label htmlFor="cs-ac" className="block text-xs font-bold text-slate-800 mb-1">Acuerdos y responsables</label>
            <textarea id="cs-ac" required rows={3} value={csstForm.agreements} onChange={(e) => setCsstForm({ ...csstForm, agreements: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCsstModal(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">Cancelar</button>
            <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold disabled:opacity-50">
              {submitting ? "Guardando..." : "Guardar Acta"}
            </button>
          </div>
        </form>
      </AccessibleModal>
    </AppShell>
  );
}
