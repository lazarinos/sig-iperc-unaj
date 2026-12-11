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

interface EnvOption {
  id: string;
  code: string;
  name: string;
}

const SEVERITY_BADGE: Record<string, string> = {
  CRITICA: "bg-rose-50 text-rose-900 border-rose-300",
  ALTA: "bg-orange-50 text-orange-900 border-orange-300",
  MEDIA: "bg-amber-50 text-amber-900 border-amber-300",
  BAJA: "bg-sky-50 text-sky-900 border-sky-300",
};

export default function ReportesPage() {
  const { user } = useAuth();
  const [incidents, setIncidents] = useState<IncidentItem[]>([]);
  const [environments, setEnvironments] = useState<EnvOption[]>([]);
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

  const [form, setForm] = useState({
    environmentId: "",
    type: "CONDICION_SUBESTANDAR",
    severity: "MEDIA",
    title: "",
    description: "",
    immediateAction: "",
  });

  async function load() {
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
    let active = true;
    Promise.all([
      fetch("/api/incidentes").then((r) => {
        if (r.status === 401 || r.status === 403) return { restricted: true };
        return r.ok ? r.json() : Promise.reject();
      }),
      fetch("/api/estructura").then((r) => (r.ok ? r.json() : Promise.reject())),
    ])
      .then(([incRes, structRes]) => {
        if (!active) return;
        const envs: EnvOption[] = [];
        for (const c of structRes.campuses ?? []) {
          for (const f of c.faculties ?? []) {
            for (const s of f.schools ?? []) {
              for (const e of s.environments ?? []) {
                envs.push({ id: e.id, code: e.code, name: e.name });
              }
            }
          }
        }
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
          setToast({ type: "err", text: "No se pudieron cargar los reportes." });
          setInitialLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/incidentes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          reporterName: user?.name ?? "Usuario Web UNAJ",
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
      setForm((p) => ({ ...p, title: "", description: "", immediateAction: "" }));
      setToast({ type: "ok", text: `Reporte ${data.incident.code} registrado.` });
      await load();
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
      title="Reportes de Peligros e Incidentes"
      subtitle="Investigación de Causa Raíz (ISO 45001:10.2 / R.M. 050-2013-TR) y reportes QR con foto"
      actions={
        <div className="flex items-center gap-2">
          <Link
            href="/qr/LAB-AMB-01"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <QrCode className="h-4 w-4" />
            Vista QR Móvil
          </Link>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#133863]"
          >
            <Plus className="h-4 w-4" />
            Nuevo Reporte
          </button>
        </div>
      }
    >
      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      {/* Filtro por estado */}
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
        <RestrictedAccessCard
          title="Bandeja interna de investigación de incidentes"
          description="El listado de reportes e investigaciones internas solo es visible para el CSST, Jefes de Laboratorio y Calidad. Como miembro de la comunidad UNAJ puedes enviar un nuevo reporte (incluso anónimo) usando el botón 'Nuevo Reporte' arriba o desde el QR del laboratorio."
        />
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
