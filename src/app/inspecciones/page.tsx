"use client";

import React, { useEffect, useState } from "react";
import {
  ClipboardCheck,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Eye,
  AlertCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AccessibleModal } from "@/components/AccessibleModal";
import { ToastBanner, type ToastMessage } from "@/components/ToastBanner";
import { RestrictedAccessCard } from "@/components/RestrictedAccessCard";
import { useAuth } from "@/components/RoleContext";
import {
  computeInspectionMetrics,
  INSPECTION_TEMPLATES,
  type ChecklistItem,
} from "@/lib/safety-stats";

interface InspectionRecord {
  id: string;
  code: string;
  type: string;
  inspectorName: string;
  inspectedAt: string;
  checklistJson: string;
  conformityPct: number;
  findingsCount: number;
  summary: string;
  status: string;
  environment: {
    id: string;
    code: string;
    name: string;
    school: { name: string; faculty: { code: string } };
  };
}

interface EnvOption {
  id: string;
  code: string;
  name: string;
}

const TYPE_LABELS: Record<string, string> = {
  PROGRAMADA: "Inspección General",
  BIOSEGURIDAD_RC_SBQR: "Bioseguridad RC-SBQR",
  EMERGENCIA: "Equipos de Emergencia",
  PRE_OPERACIONAL: "Pre-Operacional Maquinaria",
};

function safeParseChecklist(json: string): ChecklistItem[] {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function InspeccionesPage() {
  const { user } = useAuth();
  const [inspections, setInspections] = useState<InspectionRecord[]>([]);
  const [environments, setEnvironments] = useState<EnvOption[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [restricted, setRestricted] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [detail, setDetail] = useState<InspectionRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const [envId, setEnvId] = useState("");
  const [type, setType] = useState<keyof typeof INSPECTION_TEMPLATES>("PROGRAMADA");
  const [items, setItems] = useState<ChecklistItem[]>(
    INSPECTION_TEMPLATES.PROGRAMADA.items.map((item) => ({
      item,
      status: "CONFORME",
      observation: "",
    }))
  );
  const [summary, setSummary] = useState("");
  const [autoCreateCapa, setAutoCreateCapa] = useState(true);

  async function load() {
    setRefreshing(true);
    try {
      const [inspRes, structRes] = await Promise.all([
        fetch("/api/inspecciones"),
        fetch("/api/estructura"),
      ]);
      if (!inspRes.ok || !structRes.ok) throw new Error("Error");
      const [inspData, structData] = await Promise.all([
        inspRes.json(),
        structRes.json(),
      ]);
      setInspections(inspData.inspections ?? []);
      const envs: EnvOption[] = [];
      for (const c of structData.campuses ?? []) {
        for (const f of c.faculties ?? []) {
          for (const s of f.schools ?? []) {
            for (const e of s.environments ?? []) {
              envs.push({ id: e.id, code: e.code, name: e.name });
            }
          }
        }
      }
      setEnvironments(envs);
    } catch {
      setToast({ type: "err", text: "Error al actualizar inspecciones." });
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/inspecciones").then((r) => {
        if (r.status === 401 || r.status === 403) return { restricted: true };
        return r.ok ? r.json() : Promise.reject();
      }),
      fetch("/api/estructura").then((r) => (r.ok ? r.json() : Promise.reject())),
    ])
      .then(([inspData, structData]) => {
        if (!active) return;
        if (inspData && "restricted" in inspData) {
          setRestricted(true);
          setInitialLoading(false);
          return;
        }
        setInspections(inspData.inspections ?? []);
        const envs: EnvOption[] = [];
        for (const c of structData.campuses ?? []) {
          for (const f of c.faculties ?? []) {
            for (const s of f.schools ?? []) {
              for (const e of s.environments ?? []) {
                envs.push({ id: e.id, code: e.code, name: e.name });
              }
            }
          }
        }
        setEnvironments(envs);
        if (envs.length > 0) setEnvId((prev) => prev || envs[0].id);
        setInitialLoading(false);
      })
      .catch(() => {
        if (active) {
          setLoadError("No se pudieron cargar las inspecciones.");
          setInitialLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  function handleTypeChange(next: keyof typeof INSPECTION_TEMPLATES) {
    setType(next);
    setItems(
      INSPECTION_TEMPLATES[next].items.map((item) => ({
        item,
        status: "CONFORME",
        observation: "",
      }))
    );
  }

  const liveMetrics = computeInspectionMetrics(items);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setModalError(null);
    try {
      const res = await fetch("/api/inspecciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          environmentId: envId,
          type,
          items,
          summary,
          autoCreateCapa,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error ?? "No se pudo guardar la inspección.");
        return;
      }
      setShowNew(false);
      setSummary("");
      setToast({
        type: "ok",
        text: data.createdCapaCode
          ? `Inspección ${data.inspection.code} guardada. Se generó ${data.createdCapaCode} por hallazgos.`
          : `Inspección ${data.inspection.code} registrada (${data.inspection.conformityPct}% conformidad).`,
      });
      await load();
    } catch {
      setModalError("Error de conexión al guardar la inspección.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      title="Inspecciones Internas de SST (R.M. 050-2013-TR)"
      subtitle="Checklists digitales por laboratorio, bioseguridad RC-SBQR y generación automática de CAPA"
      actions={
        user && user.role !== "COMUNIDAD" ? (
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setShowNew(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#133863]"
          >
            <Plus className="h-4 w-4" />
            Nueva Inspección
          </button>
        ) : undefined
      }
    >
      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      <div className="mb-2 h-5 flex justify-end">
        {refreshing && (
          <span className="text-xs text-slate-600 animate-pulse">Actualizando...</span>
        )}
      </div>

      <div className="min-h-[420px]">
        {restricted ? (
          <RestrictedAccessCard title="Inspecciones Internas de Seguridad y Bioseguridad" />
        ) : loadError ? (
          <div role="alert" className="p-5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-sm">
            {loadError}
          </div>
        ) : initialLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 rounded-xl bg-white border border-slate-200" />
            ))}
          </div>
        ) : inspections.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-600">
            No existen inspecciones registradas.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {inspections.map((insp) => (
              <div
                key={insp.id}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-slate-700">
                        {insp.code}
                      </span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                        {TYPE_LABELS[insp.type] ?? insp.type}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                        insp.status === "CONFORME"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                          : "bg-amber-50 text-amber-900 border-amber-300"
                      }`}
                    >
                      {insp.status === "CONFORME" ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      )}
                      {insp.conformityPct}% Conforme
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <ClipboardCheck className="h-4 w-4 text-[#0B2545]" />
                    {insp.environment.code} — {insp.environment.name}
                  </h3>
                  <p className="text-sm text-slate-700">{insp.summary}</p>
                </div>

                <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                  <span>
                    Inspector: <strong>{insp.inspectorName}</strong> ·{" "}
                    {new Date(insp.inspectedAt).toLocaleDateString("es-PE")}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetail(insp)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-semibold hover:bg-slate-50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Ver Checklist
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Detalle Checklist */}
      <AccessibleModal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `Checklist ${detail.code}` : ""}
        subtitle={detail ? `${detail.environment.name} · ${detail.conformityPct}% conformidad` : ""}
        maxWidth="max-w-2xl"
      >
        {detail && (
          <div className="space-y-2.5 text-sm">
            {safeParseChecklist(detail.checklistJson).map((c, i) => (
              <div
                key={i}
                className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-start justify-between gap-3"
              >
                <div>
                  <p className="font-semibold text-slate-900">{c.item}</p>
                  {c.observation && (
                    <p className="text-xs text-rose-800 mt-1">
                      <strong>Observación:</strong> {c.observation}
                    </p>
                  )}
                </div>
                <span
                  className={`shrink-0 text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                    c.status === "CONFORME"
                      ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                      : c.status === "NO_CONFORME"
                      ? "bg-rose-50 text-rose-800 border-rose-300"
                      : "bg-slate-100 text-slate-700 border-slate-300"
                  }`}
                >
                  {c.status === "CONFORME"
                    ? "Conforme"
                    : c.status === "NO_CONFORME"
                    ? "No conforme"
                    : "N/A"}
                </span>
              </div>
            ))}
          </div>
        )}
      </AccessibleModal>

      {/* Modal Nueva Inspección */}
      <AccessibleModal
        open={showNew}
        onClose={() => setShowNew(false)}
        title="Ejecutar Inspección Interna SST"
        subtitle="Seleccione plantilla y evalúe cada ítem in situ"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4 text-sm">
          {modalError && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="in-env" className="block text-xs font-bold text-slate-800 mb-1">
                Ambiente / Laboratorio
              </label>
              <select
                id="in-env"
                value={envId}
                onChange={(e) => setEnvId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {environments.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.code} — {e.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="in-type" className="block text-xs font-bold text-slate-800 mb-1">
                Tipo de Checklist
              </label>
              <select
                id="in-type"
                value={type}
                onChange={(e) =>
                  handleTypeChange(e.target.value as keyof typeof INSPECTION_TEMPLATES)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {Object.entries(INSPECTION_TEMPLATES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {items.map((it, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label htmlFor={`chk-st-${idx}`} className="text-xs font-semibold text-slate-900">
                    {it.item}
                  </label>
                  <select
                    id={`chk-st-${idx}`}
                    value={it.status}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = {
                        ...next[idx],
                        status: e.target.value as ChecklistItem["status"],
                      };
                      setItems(next);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold shrink-0"
                  >
                    <option value="CONFORME">Conforme</option>
                    <option value="NO_CONFORME">No conforme</option>
                    <option value="NA">No aplica</option>
                  </select>
                </div>
                {it.status === "NO_CONFORME" && (
                  <input
                    aria-label={`Observación para: ${it.item}`}
                    value={it.observation ?? ""}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = { ...next[idx], observation: e.target.value };
                      setItems(next);
                    }}
                    placeholder="Detalle del hallazgo encontrado..."
                    className="w-full rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs"
                  />
                )}
              </div>
            ))}
          </div>

          <div className="p-3 rounded-xl bg-slate-100 flex items-center justify-between text-xs font-bold">
            <span>Conformidad calculada: {liveMetrics.conformityPct}%</span>
            <span className={liveMetrics.findingsCount > 0 ? "text-rose-700" : "text-emerald-700"}>
              {liveMetrics.findingsCount} hallazgo(s)
            </span>
          </div>

          <div>
            <label htmlFor="in-sum" className="block text-xs font-bold text-slate-800 mb-1">
              Conclusión general de la inspección
            </label>
            <textarea
              id="in-sum"
              required
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Resumen de condiciones observadas..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {liveMetrics.findingsCount > 0 && (
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={autoCreateCapa}
                onChange={(e) => setAutoCreateCapa(e.target.checked)}
                className="h-4 w-4 accent-[#0B2545]"
              />
              Generar automáticamente una acción CAPA por los ítems No Conformes
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold disabled:opacity-50"
            >
              {saving ? "Guardando..." : "Registrar Inspección"}
            </button>
          </div>
        </form>
      </AccessibleModal>
    </AppShell>
  );
}
