"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Plus,
  QrCode,
  Wrench,
  ClipboardCheck,
  AlertCircle,
  CheckCircle2,
  EyeOff,
  ShieldCheck,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AccessibleModal } from "@/components/AccessibleModal";
import { ToastBanner, type ToastMessage } from "@/components/ToastBanner";
import { RestrictedAccessCard } from "@/components/RestrictedAccessCard";
import { useAuth } from "@/components/RoleContext";
import {
  INCIDENT_STATUS_LABELS,
  INCIDENT_TYPE_LABELS,
  REPORTER_ROLE_LABELS,
} from "@/lib/labels";
import {
  flattenEnvironments,
  type FlatEnvironmentOption,
} from "@/lib/structure-mappers";

interface IncidentItem {
  id: string;
  code: string;
  type: string;
  severity: string;
  title: string;
  description: string;
  immediateAction: string | null;
  photoDataUrl: string | null;
  isAnonymous: boolean;
  reporterName: string;
  reporterRole: string;
  sourceChannel: string;
  status: string;
  rootCauseImmediate: string | null;
  rootCauseBasic: string | null;
  investigationNotes: string | null;
  closedBy: string | null;
  createdAt: string;
  environment: {
    id: string;
    code: string;
    name: string;
    school: { name: string; faculty: { code: string } };
  };
  capas: Array<{ id: string; code: string; status: string }>;
}

const SEVERITY_BADGE: Record<string, string> = {
  CRITICA: "bg-rose-50 text-rose-900 border-rose-300",
  ALTA: "bg-orange-50 text-orange-900 border-orange-300",
  MEDIA: "bg-amber-50 text-amber-900 border-amber-300",
  BAJA: "bg-sky-50 text-sky-900 border-sky-300",
};

export default function ReportesPage() {
  const { user, loading: authLoading } = useAuth();
  const isCommunity = user?.role === "COMUNIDAD";
  const [incidents, setIncidents] = useState<IncidentItem[]>([]);
  const [environments, setEnvironments] = useState<FlatEnvironmentOption[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [restricted, setRestricted] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [showNewModal, setShowNewModal] = useState(false);
  const [investigateModal, setInvestigateModal] = useState<IncidentItem | null>(null);
  const [invForm, setInvForm] = useState({
    status: "EN_EVALUACION",
    rootCauseImmediate: "",
    rootCauseBasic: "",
    investigationNotes: "",
  });
  const [invError, setInvError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [creatingCapaId, setCreatingCapaId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [lastSubmittedCode, setLastSubmittedCode] = useState<string | null>(null);

  const [form, setForm] = useState({
    environmentId: "",
    type: "CONDICION_SUBESTANDAR",
    severity: "MEDIA",
    title: "",
    description: "",
    immediateAction: "",
    isAnonymous: true,
  });

  async function load() {
    if (isCommunity) return;
    try {
      const r = await fetch("/api/incidentes");
      if (!r.ok) throw new Error("Error");
      const incRes = await r.json();
      setIncidents(incRes.incidents ?? []);
    } catch {
      setToast({ type: "err", text: "Error al actualizar reportes." });
    }
  }

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    const isInternal = Boolean(user && user.role !== "COMUNIDAD");

    Promise.all([
      isInternal
        ? fetch("/api/incidentes").then((r) => {
            if (r.status === 401 || r.status === 403) return { restricted: true };
            return r.ok ? r.json() : Promise.reject();
          })
        : Promise.resolve({ incidents: [] }),
      fetch("/api/estructura").then((r) => (r.ok ? r.json() : Promise.reject())),
    ])
      .then(([incRes, structRes]) => {
        if (!active) return;
        const envs = flattenEnvironments(structRes.campuses);
        setEnvironments(envs);
        if (envs.length > 0) {
          setForm((p) => (p.environmentId ? p : { ...p, environmentId: envs[0].id }));
        }
        if (incRes && "restricted" in incRes) {
          setRestricted(true);
          setInitialLoading(false);
          return;
        }
        setIncidents(incRes.incidents ?? []);
        setInitialLoading(false);
      })
      .catch(() => {
        if (active) {
          setToast({ type: "err", text: "No se pudieron cargar los ambientes." });
          setInitialLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/incidentes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          isAnonymous: isCommunity ? form.isAnonymous : false,
          reporterName: user?.name ?? "Comunidad Universitaria",
          reporterRole:
            user?.role === "COMUNIDAD"
              ? "ESTUDIANTE"
              : user?.role === "JEFE_LABORATORIO"
              ? "DOCENTE"
              : "ADMINISTRATIVO",
          reporterEmail: user?.email ?? "",
          sourceChannel: "WEB",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "err", text: data.error ?? "No se pudo registrar el reporte." });
        return;
      }
      setShowNewModal(false);
      setLastSubmittedCode(data.incident.code);
      setForm((p) => ({ ...p, title: "", description: "", immediateAction: "" }));
      setToast({ type: "ok", text: `Reporte ${data.incident.code} enviado al CSST.` });
      if (!isCommunity) {
        await load();
      }
    } catch {
      setToast({ type: "err", text: "Error de red al enviar reporte." });
    } finally {
      setSubmitting(false);
    }
  }

  function openInvestigate(inc: IncidentItem) {
    setInvError(null);
    setInvForm({
      status: inc.status === "REPORTADO" ? "EN_EVALUACION" : inc.status,
      rootCauseImmediate: inc.rootCauseImmediate ?? "",
      rootCauseBasic: inc.rootCauseBasic ?? "",
      investigationNotes: inc.investigationNotes ?? "",
    });
    setInvestigateModal(inc);
  }

  async function handleInvestigate(e: React.FormEvent) {
    e.preventDefault();
    if (!investigateModal) return;
    setSubmitting(true);
    setInvError(null);
    try {
      const res = await fetch(`/api/incidentes/${investigateModal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(invForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setInvError(data.error ?? "No se pudo guardar la investigación.");
        return;
      }
      setInvestigateModal(null);
      setToast({
        type: "ok",
        text: `Investigación de ${investigateModal.code} actualizada (${invForm.status}).`,
      });
      load();
    } catch {
      setInvError("Error de red al guardar la investigación.");
    } finally {
      setSubmitting(false);
    }
  }

  async function createCapaFromIncident(inc: IncidentItem) {
    setCreatingCapaId(inc.id);
    try {
      const due = new Date();
      due.setDate(due.getDate() + 10);
      const res = await fetch("/api/capa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `Corregir: ${inc.title}`,
          description: `CAPA originada en ${inc.code} (${inc.environment.name}): ${inc.description}`,
          hierarchyLevel: "INGENIERIA",
          sourceType: "INCIDENTE",
          priority: inc.severity === "CRITICA" ? "CRITICA" : "ALTA",
          responsible: user?.name ?? "Responsable de Área",
          dueDate: due.toISOString(),
          incidentReportId: inc.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "err", text: data.error ?? "Inicie sesión para generar CAPA." });
        return;
      }
      setToast({ type: "ok", text: `Acción ${data.capa.code} generada desde ${inc.code}.` });
      await load();
    } catch {
      setToast({ type: "err", text: "Error de red al crear CAPA." });
    } finally {
      setCreatingCapaId(null);
    }
  }

  const visible = statusFilter
    ? incidents.filter((i) => i.status === statusFilter)
    : incidents;

  return (
    <AppShell
      title={
        isCommunity
          ? "Reportar Peligro o Condición Insegura"
          : "Reportes de Peligros e Incidentes"
      }
      subtitle={
        isCommunity
          ? "Canal preventivo directo al CSST (Ley N.° 29783 Art. 19.d · opción anónima disponible)"
          : "Investigación de Causa Raíz (ISO 45001:10.2 / R.M. 050-2013-TR) y reportes QR con foto"
      }
      actions={
        <div className="flex items-center gap-2">
          <Link
            href="/qr/LAB-AMB-01"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <QrCode className="h-4 w-4" />
            Vista QR Móvil
          </Link>
          {!isCommunity && (
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#133863]"
            >
              <Plus className="h-4 w-4" />
              Nuevo Reporte
            </button>
          )}
        </div>
      }
    >
      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      {/* Vista dedicada para COMUNIDAD: formulario directo sin pantalla de bloqueo */}
      {isCommunity ? (
        <div className="max-w-2xl mx-auto space-y-4">
          {lastSubmittedCode && (
            <div
              role="status"
              className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 flex items-start gap-3"
            >
              <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-bold">
                  Alerta registrada correctamente ({lastSubmittedCode})
                </p>
                <p className="text-xs text-emerald-900 mt-0.5">
                  El CSST y la Jefatura del ambiente recibieron tu reporte para evaluación y acción preventiva.
                </p>
              </div>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4 text-sm"
          >
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200">
              <div className="p-2 rounded-lg bg-[#0B2545]/10 text-[#0B2545]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Enviar Alerta Preventiva de Seguridad
                </h2>
                <p className="text-xs text-slate-600">
                  Tu reporte activa una evaluación inmediata en el laboratorio o ambiente seleccionado.
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="com-env" className="block text-xs font-bold text-slate-800 mb-1">
                Ambiente / Laboratorio UNAJ
              </label>
              <select
                id="com-env"
                required
                value={form.environmentId}
                onChange={(e) => setForm({ ...form, environmentId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm bg-white"
              >
                {environments.map((env) => (
                  <option key={env.id} value={env.id}>
                    {env.code} — {env.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="com-type" className="block text-xs font-bold text-slate-800 mb-1">
                  Tipo de Evento
                </label>
                <select
                  id="com-type"
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm bg-white"
                >
                  {Object.entries(INCIDENT_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="com-sev" className="block text-xs font-bold text-slate-800 mb-1">
                  Urgencia
                </label>
                <select
                  id="com-sev"
                  value={form.severity}
                  onChange={(e) => setForm({ ...form, severity: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm bg-white"
                >
                  <option value="BAJA">Baja</option>
                  <option value="MEDIA">Media</option>
                  <option value="ALTA">Alta</option>
                  <option value="CRITICA">Crítica (Inmediata)</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="com-title" className="block text-xs font-bold text-slate-800 mb-1">
                ¿Qué observaste?
              </label>
              <input
                id="com-title"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Ej. Cable expuesto en mesa 2 o fuga de agua en lavaojos"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="com-desc" className="block text-xs font-bold text-slate-800 mb-1">
                Descripción detallada
              </label>
              <textarea
                id="com-desc"
                required
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Indica el equipo, ubicación exacta y riesgo observado..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="com-act" className="block text-xs font-bold text-slate-800 mb-1">
                Acción inmediata tomada (opcional)
              </label>
              <input
                id="com-act"
                value={form.immediateAction}
                onChange={(e) => setForm({ ...form, immediateAction: e.target.value })}
                placeholder="Ej. Se avisó al responsable y se señalizó la zona"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>

            <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <span className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <EyeOff className="h-4 w-4 text-[#0B2545]" />
                Enviar de forma anónima (identidad protegida)
              </span>
              <input
                type="checkbox"
                checked={form.isAnonymous}
                onChange={(e) => setForm({ ...form, isAnonymous: e.target.checked })}
                className="h-4 w-4 rounded accent-[#0B2545]"
              />
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl bg-[#0B2545] text-white text-xs font-bold hover:bg-[#133863] disabled:opacity-50"
              >
                {submitting ? "Enviando alerta..." : "Enviar Reporte al CSST"}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <>
          {/* Filtro por estado (solo personal interno) */}
          <div className="mb-4 flex flex-wrap gap-2">
            {[
              { k: "", label: "Todos" },
              { k: "REPORTADO", label: "Reportado" },
              { k: "EN_EVALUACION", label: "En investigación" },
              { k: "EN_ACCION", label: "En acción (CAPA)" },
              { k: "CERRADO", label: "Cerrado" },
            ].map((f) => (
              <button
                key={f.k}
                type="button"
                onClick={() => setStatusFilter(f.k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                  statusFilter === f.k
                    ? "bg-[#0B2545] text-white border-[#0B2545]"
                    : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {restricted ? (
            <RestrictedAccessCard title="Bandeja interna de investigación de incidentes" />
          ) : initialLoading ? (
        <div className="h-40 rounded-xl bg-white border border-slate-200 animate-pulse" />
      ) : visible.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-600">
          No hay reportes registrados con este filtro.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visible.map((inc) => {
            const stMeta =
              INCIDENT_STATUS_LABELS[inc.status] ?? INCIDENT_STATUS_LABELS.REPORTADO;
            return (
              <div
                key={inc.id}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-bold text-slate-700">
                        {inc.code}
                      </span>
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-full border ${
                          SEVERITY_BADGE[inc.severity] ?? SEVERITY_BADGE.MEDIA
                        }`}
                      >
                        {inc.severity}
                      </span>
                      <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {INCIDENT_TYPE_LABELS[inc.type] ?? inc.type}
                      </span>
                      {inc.sourceChannel === "QR_LABORATORIO" && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300">
                          <QrCode className="h-3 w-3" />
                          QR
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${stMeta.badgeClass}`}
                    >
                      {stMeta.label}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                    {inc.title}
                  </h3>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {inc.description}
                  </p>

                  {inc.photoDataUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={inc.photoDataUrl}
                      alt={`Evidencia ${inc.code}`}
                      className="w-full max-h-48 object-cover rounded-xl border border-slate-200"
                    />
                  )}

                  {inc.rootCauseImmediate && (
                    <div className="text-xs text-slate-800 bg-blue-50/70 border border-blue-200 rounded-lg p-3 space-y-1">
                      <p>
                        <strong>Causa Inmediata:</strong> {inc.rootCauseImmediate}
                      </p>
                      {inc.rootCauseBasic && (
                        <p>
                          <strong>Causa Básica:</strong> {inc.rootCauseBasic}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <div>
                    <span className="font-bold text-slate-900">
                      {inc.environment.code} — {inc.environment.name}
                    </span>
                    <p>
                      {inc.reporterName} (
                      {REPORTER_ROLE_LABELS[inc.reporterRole] ?? inc.reporterRole}) ·{" "}
                      {new Date(inc.createdAt).toLocaleDateString("es-PE")}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {user?.canInvestigateIncidents && (
                      <button
                        type="button"
                        onClick={() => openInvestigate(inc)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-100"
                      >
                        <ClipboardCheck className="h-3.5 w-3.5" />
                        Investigar / Cerrar
                      </button>
                    )}
                    {inc.capas.length > 0 ? (
                      <span className="text-xs font-semibold text-[#0B2545] bg-blue-50 px-2.5 py-1.5 rounded-lg border border-blue-200">
                        {inc.capas[0].code}
                      </span>
                    ) : (
                      user?.canInvestigateIncidents && (
                        <button
                          type="button"
                          disabled={creatingCapaId === inc.id}
                          onClick={() => createCapaFromIncident(inc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#133863] disabled:opacity-50"
                        >
                          <Wrench className="h-3.5 w-3.5" />
                          {creatingCapaId === inc.id ? "Creando..." : "Generar CAPA"}
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* Modal Nuevo Reporte */}
      <AccessibleModal
        open={showNewModal}
        onClose={() => setShowNewModal(false)}
        title="Registrar Condición Insegura o Incidente"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <div>
            <label htmlFor="rep-env" className="block text-xs font-bold text-slate-800 mb-1">
              Ambiente / Laboratorio UNAJ
            </label>
            <select
              id="rep-env"
              value={form.environmentId}
              onChange={(e) => setForm({ ...form, environmentId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {environments.map((env) => (
                <option key={env.id} value={env.id}>
                  {env.code} — {env.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="rep-type" className="block text-xs font-bold text-slate-800 mb-1">
                Tipo de Evento
              </label>
              <select
                id="rep-type"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {Object.entries(INCIDENT_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="rep-sev" className="block text-xs font-bold text-slate-800 mb-1">
                Severidad
              </label>
              <select
                id="rep-sev"
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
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
            <label htmlFor="rep-title" className="block text-xs font-bold text-slate-800 mb-1">
              Título breve
            </label>
            <input
              id="rep-title"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="rep-desc" className="block text-xs font-bold text-slate-800 mb-1">
              Descripción detallada
            </label>
            <textarea
              id="rep-desc"
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="rep-act" className="block text-xs font-bold text-slate-800 mb-1">
              Acción inmediata tomada (opcional)
            </label>
            <input
              id="rep-act"
              value={form.immediateAction}
              onChange={(e) => setForm({ ...form, immediateAction: e.target.value })}
              placeholder="Ej. Se aisló la zona o se cerró la válvula"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowNewModal(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold disabled:opacity-50"
            >
              {submitting ? "Enviando..." : "Enviar Reporte"}
            </button>
          </div>
        </form>
      </AccessibleModal>

      {/* Modal Investigación de Causa Raíz */}
      <AccessibleModal
        open={Boolean(investigateModal)}
        onClose={() => setInvestigateModal(null)}
        title={`Investigación de Incidente — ${investigateModal?.code ?? ""}`}
        subtitle="ISO 45001:10.2 / R.M. 050-2013-TR: Para cerrar el evento debe documentar Causa Inmediata y Causa Básica"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleInvestigate} className="space-y-3 text-sm">
          {invError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex items-start gap-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{invError}</span>
            </div>
          )}
          <div>
            <label htmlFor="inv-st" className="block text-xs font-bold text-slate-800 mb-1">
              Estado del Incidente
            </label>
            <select
              id="inv-st"
              value={invForm.status}
              onChange={(e) => setInvForm({ ...invForm, status: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="REPORTADO">Reportado</option>
              <option value="EN_EVALUACION">En investigación</option>
              <option value="EN_ACCION">En acción (CAPA)</option>
              <option value="CERRADO">Cerrado (Requiere causa raíz)</option>
            </select>
          </div>
          <div>
            <label htmlFor="inv-imm" className="block text-xs font-bold text-slate-800 mb-1">
              Causa Inmediata (Acto o Condición Subestándar)
            </label>
            <textarea
              id="inv-imm"
              rows={2}
              value={invForm.rootCauseImmediate}
              onChange={(e) =>
                setInvForm({ ...invForm, rootCauseImmediate: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="inv-bas" className="block text-xs font-bold text-slate-800 mb-1">
              Causa Básica (Factor Personal o Factor del Trabajo)
            </label>
            <textarea
              id="inv-bas"
              rows={2}
              value={invForm.rootCauseBasic}
              onChange={(e) =>
                setInvForm({ ...invForm, rootCauseBasic: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="inv-notes" className="block text-xs font-bold text-slate-800 mb-1">
              Conclusiones / Notas de Cierre
            </label>
            <textarea
              id="inv-notes"
              rows={2}
              value={invForm.investigationNotes}
              onChange={(e) =>
                setInvForm({ ...invForm, investigationNotes: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setInvestigateModal(null)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold disabled:opacity-50"
            >
              {submitting ? "Guardando..." : "Guardar Investigación"}
            </button>
          </div>
        </form>
      </AccessibleModal>
    </AppShell>
  );
}
