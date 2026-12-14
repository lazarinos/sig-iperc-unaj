"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Download,
  Printer,
  CheckCircle2,
  Search,
  Wrench,
  ArrowRight,
  ShieldCheck,
  Eye,
  Edit3,
  Copy,
  MessageSquareWarning,
  AlertCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AccessibleModal } from "@/components/AccessibleModal";
import { ToastBanner, type ToastMessage } from "@/components/ToastBanner";
import { useAuth } from "@/components/RoleContext";
import {
  calculateRiskReductionPct,
  evaluateIperc,
  getEffectiveRisk,
  RISK_LEVEL_META,
  RM050_RUBRIC,
  validateResidualCoherence,
  type IndexValue,
  type RiskLevel,
} from "@/lib/iperc-engine";
import { UNAJ_HAZARD_CATALOG } from "@/lib/hazard-catalog";
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  IPERC_STATUS_LABELS,
} from "@/lib/labels";
import { downloadOfficialIpercExcel } from "@/lib/client/download-iperc-excel";
import {
  flattenEnvironments,
  type FlatEnvironmentOption,
} from "@/lib/structure-mappers";
import {
  CONTROL_HIERARCHY_SPECS,
  ISO45001_CRITICAL_THRESHOLD_5X5,
  OFFICIAL_CONSEQUENCES_CATALOG,
  projectToMatrix5x5,
  SG_SST_FORMAT_CODE,
  SST_CAUSAL_CHAIN,
} from "@/domain/iso45001-methodology";

interface IpercItem {
  id: string;
  code: string;
  period: string;
  jobPosition: string;
  vulnerableGroup: string | null;
  processName: string;
  activity: string;
  task: string;
  condition: string;
  hazardCode: string;
  hazardName: string;
  hazardCategory: string;
  riskEvent: string;
  consequence: string;
  legalRequirement: string | null;
  existingControls: string;
  idxA: number;
  idxB: number;
  idxC: number;
  idxD: number;
  probability: number;
  severity: number;
  riskScore: number;
  riskLevel: RiskLevel;
  ctrlElimination: string | null;
  ctrlSubstitution: string | null;
  ctrlEngineering: string | null;
  ctrlAdmin: string | null;
  ctrlEpp: string | null;
  resIdxA: number;
  resIdxB: number;
  resIdxC: number;
  resIdxD: number;
  resProbability: number;
  resSeverity: number;
  resRiskScore: number;
  resRiskLevel: RiskLevel;
  residualActive: boolean;
  status: string;
  assessedBy: string;
  approvedBy: string | null;
  reviewNote: string | null;
  environment: {
    id: string;
    code: string;
    name: string;
    school: {
      name: string;
      faculty: { code: string; name: string; campus: { name: string } };
    };
  };
  capas: Array<{ id: string; code: string; status: string; title: string }>;
}

const DEFAULT_FORM = {
  environmentId: "",
  period: "2026-II",
  jobPosition: "Docente / Técnico de Laboratorio",
  vulnerableGroup: "",
  processName: "",
  activity: "",
  task: "",
  condition: "RUTINARIA" as "RUTINARIA" | "NO_RUTINARIA" | "EMERGENCIA",
  hazardCode: UNAJ_HAZARD_CATALOG[0].code,
  hazardName: UNAJ_HAZARD_CATALOG[0].name,
  hazardCategory: UNAJ_HAZARD_CATALOG[0].category,
  riskEvent: UNAJ_HAZARD_CATALOG[0].defaultRiskEvent,
  consequence: UNAJ_HAZARD_CATALOG[0].defaultConsequence,
  legalRequirement: "Ley N° 29783 · D.S. 005-2012-TR · D.S. 002-2020-TR · R.M. 050-2013-TR",
  existingControls: "Señalización básica y supervisión docente",
  idxA: 2,
  idxB: 2,
  idxC: 2,
  idxD: 2,
  severity: 2,
  ctrlElimination: "N/A",
  ctrlSubstitution: "N/A",
  ctrlEngineering: "",
  ctrlAdmin: "",
  ctrlEpp: "",
  resIdxA: 2,
  resIdxB: 1,
  resIdxC: 1,
  resIdxD: 1,
  resSeverity: 2,
};

function IpercMatrixContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const [records, setRecords] = useState<IpercItem[]>([]);
  const [environments, setEnvironments] = useState<FlatEnvironmentOption[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState(searchParams.get("riskLevel") ?? "");
  const [envFilter, setEnvFilter] = useState(searchParams.get("environmentId") ?? "");

  const [detailRecord, setDetailRecord] = useState<IpercItem | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showFormModal, setShowFormModal] = useState(false);
  const [observeModal, setObserveModal] = useState<IpercItem | null>(null);
  const [observeNote, setObserveNote] = useState("");
  const [capaModal, setCapaModal] = useState<IpercItem | null>(null);
  const [capaForm, setCapaForm] = useState({
    title: "",
    description: "",
    hierarchyLevel: "INGENIERIA",
    priority: "ALTA",
    responsible: "",
    dueDate: "",
  });

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [capaError, setCapaError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<ToastMessage | null>(null);
  const [form, setForm] = useState(DEFAULT_FORM);

  const liveInitial = useMemo(
    () =>
      evaluateIperc({
        idxA: form.idxA,
        idxB: form.idxB,
        idxC: form.idxC,
        idxD: form.idxD,
        severity: form.severity,
      }),
    [form.idxA, form.idxB, form.idxC, form.idxD, form.severity]
  );

  const liveResidual = useMemo(
    () =>
      evaluateIperc({
        idxA: form.resIdxA,
        idxB: form.resIdxB,
        idxC: form.resIdxC,
        idxD: form.resIdxD,
        severity: form.resSeverity,
      }),
    [form.resIdxA, form.resIdxB, form.resIdxC, form.resIdxD, form.resSeverity]
  );

  const coherenceCheck = useMemo(
    () =>
      validateResidualCoherence({
        initial: liveInitial,
        residual: liveResidual,
        ctrlElimination: form.ctrlElimination,
        ctrlSubstitution: form.ctrlSubstitution,
        ctrlEngineering: form.ctrlEngineering,
        ctrlAdmin: form.ctrlAdmin,
        ctrlEpp: form.ctrlEpp,
      }),
    [
      liveInitial,
      liveResidual,
      form.ctrlElimination,
      form.ctrlSubstitution,
      form.ctrlEngineering,
      form.ctrlAdmin,
      form.ctrlEpp,
    ]
  );

  async function loadData() {
    try {
      const params = new URLSearchParams();
      if (levelFilter) params.set("riskLevel", levelFilter);
      if (envFilter) params.set("environmentId", envFilter);

      const res = await fetch(`/api/iperc?${params.toString()}`);
      if (!res.ok) throw new Error("Error");
      const ipercRes = await res.json();
      setRecords(ipercRes.records ?? []);
      setLoadError(null);
    } catch {
      setFeedback({ type: "err", text: "Error al actualizar la matriz IPERC." });
    }
  }

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (levelFilter) params.set("riskLevel", levelFilter);
    if (envFilter) params.set("environmentId", envFilter);

    Promise.all([
      fetch(`/api/iperc?${params.toString()}`).then((r) =>
        r.ok ? r.json() : Promise.reject()
      ),
      environments.length === 0
        ? fetch("/api/estructura").then((r) =>
            r.ok ? r.json() : Promise.reject()
          )
        : Promise.resolve(null),
    ])
      .then(([ipercRes, structRes]) => {
        if (!active) return;
        setRecords(ipercRes.records ?? []);
        if (structRes) {
          const envList = flattenEnvironments(structRes.campuses);
          setEnvironments(envList);
          if (envList.length > 0) {
            setForm((prev) =>
              prev.environmentId ? prev : { ...prev, environmentId: envList[0].id }
            );
          }
        }
        setInitialLoading(false);
      })
      .catch(() => {
        if (active) {
          setLoadError("No se pudo cargar la matriz IPERC.");
          setInitialLoading(false);
        }
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelFilter, envFilter]);

  function openNewModal() {
    setEditingId(null);
    setFormError(null);
    setForm({
      ...DEFAULT_FORM,
      environmentId: environments[0]?.id ?? "",
    });
    setShowFormModal(true);
  }

  function openEditModal(rec: IpercItem) {
    setEditingId(rec.id);
    setFormError(null);
    setDetailRecord(null);
    setForm({
      environmentId: rec.environment.id,
      period: rec.period,
      jobPosition: rec.jobPosition,
      vulnerableGroup: rec.vulnerableGroup ?? "",
      processName: rec.processName,
      activity: rec.activity,
      task: rec.task,
      condition: rec.condition as "RUTINARIA" | "NO_RUTINARIA" | "EMERGENCIA",
      hazardCode: rec.hazardCode,
      hazardName: rec.hazardName,
      hazardCategory: rec.hazardCategory as typeof DEFAULT_FORM.hazardCategory,
      riskEvent: rec.riskEvent,
      consequence: rec.consequence,
      legalRequirement: rec.legalRequirement ?? "",
      existingControls: rec.existingControls,
      idxA: rec.idxA,
      idxB: rec.idxB,
      idxC: rec.idxC,
      idxD: rec.idxD,
      severity: rec.severity,
      ctrlElimination: rec.ctrlElimination ?? "N/A",
      ctrlSubstitution: rec.ctrlSubstitution ?? "N/A",
      ctrlEngineering: rec.ctrlEngineering ?? "",
      ctrlAdmin: rec.ctrlAdmin ?? "",
      ctrlEpp: rec.ctrlEpp ?? "",
      resIdxA: rec.resIdxA,
      resIdxB: rec.resIdxB,
      resIdxC: rec.resIdxC,
      resIdxD: rec.resIdxD,
      resSeverity: rec.resSeverity,
    });
    setShowFormModal(true);
  }

  function handleSelectCatalog(code: string) {
    const item = UNAJ_HAZARD_CATALOG.find((h) => h.code === code);
    if (!item) return;
    setForm((prev) => ({
      ...prev,
      hazardCode: item.code,
      hazardName: item.name,
      hazardCategory: item.category,
      riskEvent: item.defaultRiskEvent,
      consequence: item.defaultConsequence,
      ctrlEngineering: item.suggestedControls[0] ?? "",
      ctrlAdmin: item.suggestedControls[1] ?? "",
      ctrlEpp: item.suggestedControls[2] ?? "",
    }));
  }

  async function handleSaveIperc(e: React.FormEvent) {
    e.preventDefault();
    if (!coherenceCheck.ok) {
      setFormError(coherenceCheck.error ?? "Revise coherencia residual.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const url = editingId ? `/api/iperc/${editingId}` : "/api/iperc";
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? "No se pudo guardar el registro.");
        return;
      }
      setShowFormModal(false);
      setFeedback({
        type: "ok",
        text: editingId
          ? `Registro ${data.record.code} actualizado y reenviado a revisión CSST.`
          : `Registro ${data.record.code} creado correctamente.`,
      });
      await loadData();
    } catch {
      setFormError("Error de conexión con el servidor.");
    } finally {
      setSaving(false);
    }
  }

  async function handleReview(rec: IpercItem, status: "APROBADO" | "OBSERVADO", note?: string) {
    setSaving(true);
    try {
      const res = await fetch(`/api/iperc/${rec.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, reviewNote: note }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error ?? "No se pudo actualizar estado." });
        return;
      }
      setObserveModal(null);
      setDetailRecord(null);
      setObserveNote("");
      setFeedback({
        type: "ok",
        text:
          status === "APROBADO"
            ? `Matriz ${rec.code} aprobada formalmente por CSST.`
            : `Matriz ${rec.code} observada y devuelta para corrección.`,
      });
      await loadData();
    } catch {
      setFeedback({ type: "err", text: "Error de red al revisar la matriz." });
    } finally {
      setSaving(false);
    }
  }

  async function handleClone(rec: IpercItem) {
    setSaving(true);
    try {
      const res = await fetch(`/api/iperc/${rec.id}/clone`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ period: "2027-I" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error ?? "No se pudo clonar." });
        return;
      }
      setDetailRecord(null);
      setFeedback({
        type: "ok",
        text: `Clonado ${rec.code} → ${data.record.code} (Periodo 2027-I en estado Borrador).`,
      });
      await loadData();
    } catch {
      setFeedback({ type: "err", text: "Error de red al clonar registro." });
    } finally {
      setSaving(false);
    }
  }

  function openCapaModal(rec: IpercItem) {
    const due = new Date();
    due.setDate(due.getDate() + 15);
    setCapaError(null);
    setCapaForm({
      title: `Implementar control: ${rec.ctrlEngineering || rec.ctrlAdmin || rec.hazardName}`.slice(0, 110),
      description: `Acción derivada de ${rec.code} (${rec.environment.name}). Peligro: ${rec.hazardName}. NR inicial ${rec.riskScore}.`,
      hierarchyLevel: rec.ctrlEngineering ? "INGENIERIA" : "ADMINISTRATIVO",
      priority: rec.riskLevel === "INTOLERABLE" ? "CRITICA" : "ALTA",
      responsible: rec.assessedBy,
      dueDate: due.toISOString().slice(0, 10),
    });
    setCapaModal(rec);
  }

  async function handleCreateCapa(e: React.FormEvent) {
    e.preventDefault();
    if (!capaModal) return;
    setSaving(true);
    setCapaError(null);
    try {
      const res = await fetch("/api/capa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...capaForm,
          sourceType: "IPERC",
          ipercRecordId: capaModal.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCapaError(data.error ?? "No se pudo crear CAPA.");
        return;
      }
      setCapaModal(null);
      setFeedback({
        type: "ok",
        text: `Acción correctiva ${data.capa.code} creada y vinculada a ${capaModal.code}.`,
      });
      await loadData();
    } catch {
      setCapaError("Error de red al crear CAPA.");
    } finally {
      setSaving(false);
    }
  }

  const exportUrl = useMemo(() => {
    const p = new URLSearchParams();
    if (envFilter) p.set("environmentId", envFilter);
    if (levelFilter) p.set("riskLevel", levelFilter);
    const qs = p.toString();
    return `/api/iperc/export${qs ? `?${qs}` : ""}`;
  }, [envFilter, levelFilter]);

  const visibleRecords = records.filter((r) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      r.code.toLowerCase().includes(q) ||
      r.jobPosition.toLowerCase().includes(q) ||
      r.hazardName.toLowerCase().includes(q) ||
      r.processName.toLowerCase().includes(q) ||
      r.activity.toLowerCase().includes(q) ||
      r.environment.name.toLowerCase().includes(q)
    );
  });

  async function handleExportExcel() {
    if (!user || user.role === "COMUNIDAD") {
      setFeedback({
        type: "err",
        text: "Inicie sesión con un cargo interno (CSST, Jefatura de Laboratorio o Calidad) para exportar la matriz oficial.",
      });
      return;
    }
    const res = await downloadOfficialIpercExcel({ exportUrl });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error });
    }
  }

  return (
    <AppShell
      title="Matriz IPERC — R.M. 050-2013-TR & Línea Base ISO 45001"
      subtitle={`Evaluación por Puesto · Equivalencia 5×5 (Umbral Crítico R ≥ ${ISO45001_CRITICAL_THRESHOLD_5X5}) · Formato ${SG_SST_FORMAT_CODE}`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Excel Oficial
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            PDF
          </button>
          {user?.canCreateIperc ? (
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#133863]"
            >
              <Plus className="h-4 w-4" />
              Nuevo Peligro IPERC
            </button>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#133863]"
            >
              Iniciar sesión para editar
            </Link>
          )}
        </div>
      }
    >
      <ToastBanner toast={feedback} onClose={() => setFeedback(null)} />

      {/* Filtros */}
      <div className="no-print bg-white rounded-xl border border-slate-200 p-4 mb-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="h-4 w-4 text-slate-500 absolute left-3 top-3" />
          <input
            type="text"
            aria-label="Buscar en matriz IPERC"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por código, puesto, peligro, proceso o laboratorio..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B2545]"
          />
        </div>
        <select
          aria-label="Filtrar por ambiente"
          value={envFilter}
          onChange={(e) => setEnvFilter(e.target.value)}
          className="w-full sm:w-auto sm:max-w-xs min-w-0 text-sm rounded-lg border border-slate-300 px-3 py-2 bg-white text-slate-800"
        >
          <option value="">Todos los laboratorios / áreas</option>
          {environments.map((env) => (
            <option key={env.id} value={env.id}>
              {env.code} — {env.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filtrar por nivel de riesgo"
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          className="w-full sm:w-auto min-w-0 text-sm rounded-lg border border-slate-300 px-3 py-2 bg-white text-slate-800"
        >
          <option value="">Todos los niveles de riesgo</option>
          <option value="INTOLERABLE">Intolerable (25–36)</option>
          <option value="IMPORTANTE">Importante (17–24)</option>
          <option value="MODERADO">Moderado (9–16)</option>
          <option value="TOLERABLE">Tolerable (5–8)</option>
          <option value="TRIVIAL">Trivial (4)</option>
        </select>
      </div>

      {/* Print Header */}
      <div className="hidden print:block mb-4 border-b-2 border-slate-900 pb-3">
        <h2 className="text-base font-bold">
          UNIVERSIDAD NACIONAL DE JULIACA (RUC 20448536031) — MATRIZ IPERC (R.M. N° 050-2013-TR)
        </h2>
        <p className="text-xs text-slate-700">
          Ley N° 29783 · D.S. 005-2012-TR · D.S. 002-2020-TR · Emisión:{" "}
          {new Date().toLocaleDateString("es-PE")}
        </p>
      </div>

      {/* Vista Tarjetas Móvil (<768px) */}
      <div className="no-print md:hidden space-y-3 mb-4 min-h-[300px]">
        {loadError ? (
          <div role="alert" className="p-4 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-sm">
            {loadError}
          </div>
        ) : initialLoading ? (
          <div className="h-48 rounded-xl bg-white border border-slate-200 animate-pulse" />
        ) : visibleRecords.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-sm text-slate-600">
            No se encontraron registros con los filtros aplicados.
          </div>
        ) : (
          visibleRecords.map((rec) => {
            const eff = getEffectiveRisk(rec);
            const effMeta = RISK_LEVEL_META[eff.level];
            const statusMeta =
              IPERC_STATUS_LABELS[rec.status] ?? IPERC_STATUS_LABELS.BORRADOR;
            return (
              <div
                key={rec.id}
                className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold text-slate-700">
                    {rec.code}
                  </span>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-full border ${statusMeta.badgeClass}`}
                  >
                    {statusMeta.label}
                  </span>
                </div>
                <p className="text-sm font-bold text-slate-900">
                  {rec.environment.name}
                </p>
                <p className="text-xs text-slate-700">{rec.hazardName}</p>
                <div className="flex items-center justify-between text-xs pt-1">
                  <span
                    className={`font-bold px-2.5 py-1 rounded-lg border ${effMeta.badgeClass}`}
                  >
                    Efectivo: {eff.score} · {effMeta.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetailRecord(rec)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 font-semibold text-slate-800"
                  >
                    Ver Detalle
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Tabla principal Desktop (y siempre visible al imprimir) */}
      <div className="hidden md:block print:block bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs min-h-[340px]">
        <div className="print-overflow-visible overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-700">
                <th className="py-3 px-4">Ambiente y Puesto de Trabajo</th>
                <th className="py-3 px-4">Peligro y Evento</th>
                <th className="py-3 px-3 text-center">Inicial (P×S)</th>
                <th className="py-3 px-3 text-center">Riesgo Efectivo / Residual</th>
                <th className="py-3 px-3 text-center">Estado CSST</th>
                <th className="no-print py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {initialLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-600">
                    Cargando matriz IPERC...
                  </td>
                </tr>
              ) : visibleRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-600">
                    No se encontraron registros con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                visibleRecords.map((rec) => {
                  const initMeta = RISK_LEVEL_META[rec.riskLevel];
                  const eff = getEffectiveRisk(rec);
                  const effMeta = RISK_LEVEL_META[eff.level];
                  const statusMeta =
                    IPERC_STATUS_LABELS[rec.status] ?? IPERC_STATUS_LABELS.BORRADOR;
                  const reduction = calculateRiskReductionPct(
                    rec.riskScore,
                    rec.resRiskScore
                  );
                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-slate-50 transition-colors align-top"
                    >
                      <td className="py-3.5 px-4 max-w-[260px]">
                        <div className="font-mono text-xs text-slate-600">
                          {rec.code} · {rec.period} ·{" "}
                          {CONDITION_LABELS[rec.condition] ?? rec.condition}
                        </div>
                        <p className="font-bold text-slate-900 mt-0.5">
                          {rec.environment.name}
                        </p>
                        <p className="text-xs text-slate-700 mt-0.5">
                          <strong>Puesto:</strong> {rec.jobPosition}
                        </p>
                        <p className="text-xs text-slate-600">
                          {rec.environment.school.faculty.code} ·{" "}
                          {rec.environment.school.name}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 max-w-[300px]">
                        <span className="inline-block text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800 mb-1">
                          {rec.hazardCode} ·{" "}
                          {CATEGORY_LABELS[rec.hazardCategory] ?? rec.hazardCategory}
                        </span>
                        <p className="font-semibold text-slate-900">
                          {rec.hazardName}
                        </p>
                        <p className="text-xs text-slate-700 mt-1">
                          {rec.riskEvent}
                        </p>
                        {rec.reviewNote && (
                          <p className="mt-1.5 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded px-2 py-1">
                            <strong>Obs. CSST:</strong> {rec.reviewNote}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-block text-xs font-bold px-2.5 py-1 rounded-lg border ${initMeta.badgeClass}`}
                        >
                          {rec.riskScore} · {initMeta.label}
                        </span>
                        <div className="text-xs text-slate-600 mt-1 font-mono">
                          P={rec.probability} · S={rec.severity}
                        </div>
                        {(() => {
                          const m5 = projectToMatrix5x5({
                            probability: rec.probability,
                            severity: rec.severity as IndexValue,
                          });
                          return (
                            <div
                              className={`text-[11px] mt-0.5 font-semibold ${
                                m5.requiresImmediateAction
                                  ? "text-rose-700"
                                  : "text-slate-500"
                              }`}
                            >
                              5×5: R={m5.score5x5}
                              {m5.requiresImmediateAction ? " (R≥15)" : ""}
                            </div>
                          );
                        })()}
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-block text-xs font-bold px-2.5 py-1 rounded-lg border ${effMeta.badgeClass}`}
                        >
                          {eff.score} · {effMeta.label}
                        </span>
                        <div className="text-xs mt-1">
                          {rec.residualActive ? (
                            <span className="font-semibold text-emerald-700">
                              Verificado (-{reduction}%)
                            </span>
                          ) : (
                            <span className="font-semibold text-amber-800">
                              CAPA pend. (proy. {rec.resRiskScore})
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border ${statusMeta.badgeClass}`}
                        >
                          {rec.status === "APROBADO" && (
                            <ShieldCheck className="h-3.5 w-3.5" />
                          )}
                          {statusMeta.label}
                        </span>
                        {rec.capas.length > 0 && (
                          <p className="text-xs text-[#0B2545] font-semibold mt-1">
                            {rec.capas.length} CAPA(s)
                          </p>
                        )}
                      </td>

                      <td className="no-print py-3.5 px-4 text-right whitespace-nowrap space-y-1.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailRecord(rec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-100"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Detalle
                          </button>
                          {user?.canCreateIperc && rec.status !== "APROBADO" && (
                            <button
                              type="button"
                              onClick={() => openEditModal(rec)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-100"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Editar
                            </button>
                          )}
                        </div>
                        <div className="flex items-center justify-end gap-1.5">
                          {user?.canApproveIperc && rec.status !== "APROBADO" && (
                            <>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => handleReview(rec, "APROBADO")}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Aprobar
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setObserveNote("");
                                  setObserveModal(rec);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800"
                              >
                                <MessageSquareWarning className="h-3.5 w-3.5" />
                                Observar
                              </button>
                            </>
                          )}
                          {user && user.role !== "COMUNIDAD" && (
                            <button
                              type="button"
                              onClick={() => openCapaModal(rec)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#133863]"
                            >
                              <Wrench className="h-3.5 w-3.5" />
                              CAPA
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Detalle Completo IPERC */}
      <AccessibleModal
        open={Boolean(detailRecord)}
        onClose={() => setDetailRecord(null)}
        title={detailRecord ? `Ficha IPERC ${detailRecord.code}` : ""}
        subtitle={
          detailRecord
            ? `${detailRecord.environment.name} · Periodo ${detailRecord.period}`
            : ""
        }
        maxWidth="max-w-3xl"
      >
        {detailRecord && (
          <div className="space-y-4 text-sm">
            <div
              className={`p-3.5 rounded-xl border ${
                RISK_LEVEL_META[getEffectiveRisk(detailRecord).level].badgeClass
              }`}
            >
              <p className="font-bold">
                Guía de Acción R.M. 050-2013-TR (
                {RISK_LEVEL_META[getEffectiveRisk(detailRecord).level].label}):
              </p>
              <p className="text-xs mt-1">
                {RISK_LEVEL_META[getEffectiveRisk(detailRecord).level].guidance}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <p><strong>Puesto de trabajo:</strong> {detailRecord.jobPosition}</p>
              <p><strong>Condición:</strong> {CONDITION_LABELS[detailRecord.condition] ?? detailRecord.condition}</p>
              <p><strong>Proceso:</strong> {detailRecord.processName}</p>
              <p><strong>Actividad:</strong> {detailRecord.activity}</p>
              <p><strong>Tarea específica:</strong> {detailRecord.task}</p>
              <p><strong>Marco legal:</strong> {detailRecord.legalRequirement ?? "—"}</p>
              <p className="sm:col-span-2">
                <strong>Personal vulnerable / enfoque de género (D.S. 002-2020-TR):</strong>{" "}
                {detailRecord.vulnerableGroup ?? "No especificado"}
              </p>
              <p className="sm:col-span-2">
                <strong>Controles existentes:</strong> {detailRecord.existingControls}
              </p>
            </div>

            <div className="space-y-2 text-xs bg-white p-4 rounded-xl border border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-slate-900">
                  Cadena Causal y Equivalencia Cuantitativa ISO 45001 ({SG_SST_FORMAT_CODE})
                </p>
                {(() => {
                  const init5 = projectToMatrix5x5({
                    probability: detailRecord.probability,
                    severity: detailRecord.severity as IndexValue,
                  });
                  const res5 = projectToMatrix5x5({
                    probability: detailRecord.resProbability,
                    severity: detailRecord.resSeverity as IndexValue,
                  });
                  return (
                    <span
                      className={`font-bold px-2.5 py-0.5 rounded-full border ${
                        init5.requiresImmediateAction
                          ? "bg-rose-50 text-rose-800 border-rose-300"
                          : "bg-slate-100 text-slate-700 border-slate-300"
                      }`}
                    >
                      Matriz 5×5: Inicial R={init5.score5x5} ({init5.probabilityLetter}×{init5.severity5}) → Reeval. R&apos;={res5.score5x5}
                      {init5.requiresImmediateAction ? " · Umbral Crítico R ≥ 15" : ""}
                    </span>
                  );
                })()}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 pt-1">
                {SST_CAUSAL_CHAIN.map((step, idx) => (
                  <React.Fragment key={step.step}>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-semibold">
                      {step.label}
                    </span>
                    {idx < SST_CAUSAL_CHAIN.length - 1 && <span>→</span>}
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 text-xs bg-white p-4 rounded-xl border border-slate-200">
              <p className="font-bold text-slate-900">
                Jerarquía de Controles — Orden de Efectividad Preventiva (ISO 45001:8.1.2)
              </p>
              <p>
                <strong>{CONTROL_HIERARCHY_SPECS[0].title} (~{CONTROL_HIERARCHY_SPECS[0].effectivenessRefPct}% efec.):</strong>{" "}
                {detailRecord.ctrlElimination || "N/A"}
              </p>
              <p>
                <strong>{CONTROL_HIERARCHY_SPECS[1].title} (~{CONTROL_HIERARCHY_SPECS[1].effectivenessRefPct}% efec.):</strong>{" "}
                {detailRecord.ctrlSubstitution || "N/A"}
              </p>
              <p>
                <strong>{CONTROL_HIERARCHY_SPECS[2].title} (~{CONTROL_HIERARCHY_SPECS[2].effectivenessRefPct}% red. exposición):</strong>{" "}
                {detailRecord.ctrlEngineering || "N/A"}
              </p>
              <p>
                <strong>{CONTROL_HIERARCHY_SPECS[3].title}:</strong>{" "}
                {detailRecord.ctrlAdmin || "N/A"}
              </p>
              <p>
                <strong>{CONTROL_HIERARCHY_SPECS[4].title}:</strong>{" "}
                {detailRecord.ctrlEpp || "N/A"}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
              <div className="text-xs text-slate-600">
                Cargo evaluador: <strong>{detailRecord.assessedBy}</strong>
                {detailRecord.approvedBy && (
                  <> · Visado CSST: <strong>{detailRecord.approvedBy}</strong></>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {user?.canCreateIperc && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleClone(detailRecord)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Clonar para 2027-I
                  </button>
                )}
                {user?.canCreateIperc && detailRecord.status !== "APROBADO" && (
                  <button
                    type="button"
                    onClick={() => openEditModal(detailRecord)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Editar Registro
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </AccessibleModal>

      {/* Modal Crear / Editar IPERC */}
      <AccessibleModal
        open={showFormModal}
        onClose={() => setShowFormModal(false)}
        title={
          editingId
            ? "Editar Registro IPERC (R.M. 050-2013-TR)"
            : "Nuevo Registro IPERC — R.M. 050-2013-TR (Método 2)"
        }
        subtitle="Incluye Puesto de Trabajo, Personal Vulnerable y validación metodológica de Severidad ISO 45001"
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveIperc} className="space-y-4 text-sm">
          {formError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex items-start gap-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ip-env" className="block text-xs font-bold text-slate-800 mb-1">
                Laboratorio / Ambiente UNAJ
              </label>
              <select
                id="ip-env"
                required
                disabled={Boolean(editingId)}
                value={form.environmentId}
                onChange={(e) => setForm({ ...form, environmentId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {environments.map((env) => (
                  <option key={env.id} value={env.id}>
                    {env.code} — {env.name} ({env.facultyCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ip-job" className="block text-xs font-bold text-slate-800 mb-1">
                Puesto de Trabajo (D.S. 002-2020-TR)
              </label>
              <input
                id="ip-job"
                required
                value={form.jobPosition}
                onChange={(e) => setForm({ ...form, jobPosition: e.target.value })}
                placeholder="Ej. Técnico de Laboratorio / Docente"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ip-proc" className="block text-xs font-bold text-slate-800 mb-1">
                Proceso
              </label>
              <input
                id="ip-proc"
                required
                value={form.processName}
                onChange={(e) => setForm({ ...form, processName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ip-act" className="block text-xs font-bold text-slate-800 mb-1">
                Actividad
              </label>
              <input
                id="ip-act"
                required
                value={form.activity}
                onChange={(e) => setForm({ ...form, activity: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ip-task" className="block text-xs font-bold text-slate-800 mb-1">
                Tarea Específica
              </label>
              <input
                id="ip-task"
                required
                value={form.task}
                onChange={(e) => setForm({ ...form, task: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ip-vuln" className="block text-xs font-bold text-slate-800 mb-1">
                Personal Vulnerable / Enfoque de Género (opcional)
              </label>
              <input
                id="ip-vuln"
                value={form.vulnerableGroup}
                onChange={(e) => setForm({ ...form, vulnerableGroup: e.target.value })}
                placeholder="Gestantes, lactantes, discapacidad..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div>
              <label htmlFor="ip-cat" className="block text-xs font-bold text-slate-800 mb-1">
                Catálogo Maestro de Peligros UNAJ
              </label>
              <select
                id="ip-cat"
                value={form.hazardCode}
                onChange={(e) => handleSelectCatalog(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {UNAJ_HAZARD_CATALOG.map((h) => (
                  <option key={h.code} value={h.code}>
                    [{h.code} · {CATEGORY_LABELS[h.category]}] {h.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ip-evt" className="block text-xs font-bold text-slate-800 mb-1">
                  Riesgo / Evento Peligroso
                </label>
                <input
                  id="ip-evt"
                  required
                  value={form.riskEvent}
                  onChange={(e) => setForm({ ...form, riskEvent: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ip-cons" className="block text-xs font-bold text-slate-800 mb-1">
                  Consecuencia / Daño Probable
                </label>
                <input
                  id="ip-cons"
                  list="official-consequences-catalog"
                  required
                  value={form.consequence}
                  onChange={(e) => setForm({ ...form, consequence: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <datalist id="official-consequences-catalog">
                  {OFFICIAL_CONSEQUENCES_CATALOG.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </div>
            </div>
          </div>

          {/* 5 niveles de Jerarquía de Controles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ip-elim" className="block text-xs font-bold text-slate-800 mb-1">
                1. Eliminación (puede bajar Severidad)
              </label>
              <input
                id="ip-elim"
                value={form.ctrlElimination}
                onChange={(e) => setForm({ ...form, ctrlElimination: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ip-sust" className="block text-xs font-bold text-slate-800 mb-1">
                2. Sustitución (puede bajar Severidad)
              </label>
              <input
                id="ip-sust"
                value={form.ctrlSubstitution}
                onChange={(e) => setForm({ ...form, ctrlSubstitution: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ip-ing" className="block text-xs font-bold text-slate-800 mb-1">
                3. Controles de Ingeniería
              </label>
              <input
                id="ip-ing"
                value={form.ctrlEngineering}
                onChange={(e) => setForm({ ...form, ctrlEngineering: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ip-adm" className="block text-xs font-bold text-slate-800 mb-1">
                4. Controles Administrativos / PETS
              </label>
              <input
                id="ip-adm"
                value={form.ctrlAdmin}
                onChange={(e) => setForm({ ...form, ctrlAdmin: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="ip-epp" className="block text-xs font-bold text-slate-800 mb-1">
                5. Equipos de Protección Personal (EPP)
              </label>
              <input
                id="ip-epp"
                value={form.ctrlEpp}
                onChange={(e) => setForm({ ...form, ctrlEpp: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Evaluación Inicial y Residual */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">Evaluación Inicial</span>
                <span className={`text-xs font-bold px-2 py-0.5 rounded border ${RISK_LEVEL_META[liveInitial.riskLevel].badgeClass}`}>
                  NR {liveInitial.riskScore} · 5×5 R={liveInitial.matrix5x5.score5x5}
                </span>
              </div>
              {liveInitial.matrix5x5.requiresImmediateAction && (
                <p className="text-[11px] font-semibold text-rose-700">
                  Umbral Crítico ISO 45001 (R ≥ 15): Requiere actuación prioritaria.
                </p>
              )}
              {(
                [
                  ["idxA", "A · Personas", RM050_RUBRIC.idxA],
                  ["idxB", "B · Procedimientos", RM050_RUBRIC.idxB],
                  ["idxC", "C · Capacitación", RM050_RUBRIC.idxC],
                  ["idxD", "D · Exposición", RM050_RUBRIC.idxD],
                  ["severity", "S · Severidad", RM050_RUBRIC.severity],
                ] as const
              ).map(([key, label, opts]) => (
                <div key={key}>
                  <label htmlFor={`init-${key}`} className="block text-xs text-slate-700">{label}</label>
                  <select
                    id={`init-${key}`}
                    value={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                  >
                    {opts.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="p-4 rounded-xl border border-emerald-300 bg-emerald-50/40 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">Reevaluación Residual</span>
                <span className={`text-xs font-bold px-2 py-0.5 rounded border ${RISK_LEVEL_META[liveResidual.riskLevel].badgeClass}`}>
                  NR {liveResidual.riskScore} · 5×5 R&apos;={liveResidual.matrix5x5.score5x5}
                </span>
              </div>
              {(
                [
                  ["resIdxA", "A' · Personas", RM050_RUBRIC.idxA],
                  ["resIdxB", "B' · Procedimientos", RM050_RUBRIC.idxB],
                  ["resIdxC", "C' · Capacitación", RM050_RUBRIC.idxC],
                  ["resIdxD", "D' · Exposición", RM050_RUBRIC.idxD],
                  ["resSeverity", "S' · Severidad", RM050_RUBRIC.severity],
                ] as const
              ).map(([key, label, opts]) => (
                <div key={key}>
                  <label htmlFor={`res-${key}`} className="block text-xs text-slate-700">{label}</label>
                  <select
                    id={`res-${key}`}
                    value={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
                  >
                    {opts.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {!coherenceCheck.ok && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-medium">
              {coherenceCheck.error}
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-slate-200">
            <span className="text-xs text-slate-700 inline-flex items-center gap-1">
              Proyección:{" "}
              <strong className="text-emerald-800 inline-flex items-center gap-1">
                {liveInitial.riskScore} <ArrowRight className="h-3.5 w-3.5" />{" "}
                {liveResidual.riskScore} (-
                {calculateRiskReductionPct(liveInitial.riskScore, liveResidual.riskScore)}%)
              </strong>
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || !coherenceCheck.ok}
                className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#133863] disabled:opacity-50"
              >
                {saving ? "Guardando..." : editingId ? "Guardar Cambios" : "Guardar IPERC"}
              </button>
            </div>
          </div>
        </form>
      </AccessibleModal>

      {/* Modal Observar CSST */}
      <AccessibleModal
        open={Boolean(observeModal)}
        onClose={() => setObserveModal(null)}
        title={`Observar / Devolver ${observeModal?.code ?? ""}`}
        subtitle="El responsable deberá levantar esta observación y reenviar a revisión"
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="obs-note" className="block text-sm font-semibold text-slate-800 mb-1">
              Motivo técnico de la observación (mín. 10 caracteres)
            </label>
            <textarea
              id="obs-note"
              rows={4}
              value={observeNote}
              onChange={(e) => setObserveNote(e.target.value)}
              placeholder="Ej. Adjuntar procedimiento PETS actualizado y corregir índice de capacitación..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setObserveModal(null)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={saving || observeNote.trim().length < 10}
              onClick={() =>
                observeModal && handleReview(observeModal, "OBSERVADO", observeNote)
              }
              className="px-4 py-2 rounded-lg bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              Devolver con Observación
            </button>
          </div>
        </div>
      </AccessibleModal>

      {/* Modal Crear CAPA inteligente */}
      <AccessibleModal
        open={Boolean(capaModal)}
        onClose={() => setCapaModal(null)}
        title={`Generar Acción Correctiva (CAPA) — ${capaModal?.code ?? ""}`}
        subtitle="Defina el responsable real (ej. DIGA/Mantenimiento o Jefe de Lab) y plazo viable"
        maxWidth="max-w-lg"
      >
        {capaModal && (
          <form onSubmit={handleCreateCapa} className="space-y-3 text-sm">
            {capaError && (
              <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{capaError}</span>
              </div>
            )}
            {capaModal.capas.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs">
                Aviso: Este peligro ya tiene {capaModal.capas.length} CAPA(s) vinculada(s) (
                {capaModal.capas.map((c) => c.code).join(", ")}). Confirme que no sea duplicada.
              </div>
            )}
            <div>
              <label htmlFor="cp-title" className="block text-xs font-bold text-slate-800 mb-1">
                Título de la acción
              </label>
              <input
                id="cp-title"
                required
                value={capaForm.title}
                onChange={(e) => setCapaForm({ ...capaForm, title: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="cp-hier" className="block text-xs font-bold text-slate-800 mb-1">
                  Nivel de Jerarquía
                </label>
                <select
                  id="cp-hier"
                  value={capaForm.hierarchyLevel}
                  onChange={(e) => setCapaForm({ ...capaForm, hierarchyLevel: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="ELIMINACION">1. Eliminación</option>
                  <option value="SUSTITUCION">2. Sustitución</option>
                  <option value="INGENIERIA">3. Ingeniería</option>
                  <option value="ADMINISTRATIVO">4. Administrativo</option>
                  <option value="EPP">5. EPP</option>
                </select>
              </div>
              <div>
                <label htmlFor="cp-prio" className="block text-xs font-bold text-slate-800 mb-1">
                  Prioridad
                </label>
                <select
                  id="cp-prio"
                  value={capaForm.priority}
                  onChange={(e) => setCapaForm({ ...capaForm, priority: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="BAJA">Baja</option>
                  <option value="MEDIA">Media</option>
                  <option value="ALTA">Alta</option>
                  <option value="CRITICA">Crítica</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="cp-desc" className="block text-xs font-bold text-slate-800 mb-1">
                Descripción técnica
              </label>
              <textarea
                id="cp-desc"
                required
                rows={3}
                value={capaForm.description}
                onChange={(e) => setCapaForm({ ...capaForm, description: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="cp-resp" className="block text-xs font-bold text-slate-800 mb-1">
                  Responsable / Área
                </label>
                <input
                  id="cp-resp"
                  required
                  value={capaForm.responsible}
                  onChange={(e) => setCapaForm({ ...capaForm, responsible: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="cp-due" className="block text-xs font-bold text-slate-800 mb-1">
                  Fecha límite
                </label>
                <input
                  id="cp-due"
                  type="date"
                  required
                  value={capaForm.dueDate}
                  onChange={(e) => setCapaForm({ ...capaForm, dueDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCapaModal(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold disabled:opacity-50"
              >
                {saving ? "Creando..." : "Crear CAPA"}
              </button>
            </div>
          </form>
        )}
      </AccessibleModal>
    </AppShell>
  );
}

export default function IpercPage() {
  return (
    <Suspense
      fallback={<div className="p-8 text-sm text-slate-600">Cargando matriz IPERC...</div>}
    >
      <IpercMatrixContent />
    </Suspense>
  );
}
