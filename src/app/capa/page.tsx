"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AccessibleModal } from "@/components/AccessibleModal";
import { ToastBanner, type ToastMessage } from "@/components/ToastBanner";
import { RestrictedAccessCard } from "@/components/RestrictedAccessCard";
import { useAuth } from "@/components/RoleContext";
import {
  CAPA_STATUS_META,
  getNextCapaStates,
  isCapaOverdue,
  type CapaStatus,
} from "@/lib/capa-state-machine";
import { HIERARCHY_LABELS } from "@/lib/labels";

interface CapaItem {
  id: string;
  code: string;
  title: string;
  description: string;
  hierarchyLevel: string;
  sourceType: string;
  priority: string;
  responsible: string;
  dueDate: string;
  status: CapaStatus;
  progressNote: string | null;
  evidenceSummary: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  effectivenessNote: string | null;
  ipercRecord?: {
    code: string;
    hazardName: string;
    environment: { code: string; name: string };
  } | null;
  incidentReport?: {
    code: string;
    title: string;
    environment: { code: string; name: string };
  } | null;
}

const COLUMNS: CapaStatus[] = [
  "ABIERTA",
  "EN_PROGRESO",
  "EN_VERIFICACION",
  "CERRADA",
];

export default function CapaPage() {
  const { user } = useAuth();
  const [capas, setCapas] = useState<CapaItem[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [restricted, setRestricted] = useState(false);
  const [mobileTab, setMobileTab] = useState<CapaStatus>("ABIERTA");
  const [activeModal, setActiveModal] = useState<{
    capa: CapaItem;
    targetStatus: CapaStatus;
  } | null>(null);
  const [noteInput, setNoteInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  async function loadCapas() {
    try {
      const r = await fetch("/api/capa");
      if (!r.ok) throw new Error("Error");
      const res = await r.json();
      setCapas(res.capas ?? []);
    } catch {
      setToast({ type: "err", text: "Error al actualizar acciones CAPA." });
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/capa")
      .then((r) => {
        if (r.status === 401 || r.status === 403) {
          if (active) {
            setRestricted(true);
            setInitialLoading(false);
          }
          return null;
        }
        return r.ok ? r.json() : Promise.reject();
      })
      .then((res) => {
        if (active && res) {
          setCapas(res.capas ?? []);
          setInitialLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setToast({ type: "err", text: "No se pudieron cargar las acciones CAPA." });
          setInitialLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function executeTransition(e: React.FormEvent) {
    e.preventDefault();
    if (!activeModal) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const { capa, targetStatus } = activeModal;
      const payload: Record<string, string> = { targetStatus };

      if (targetStatus === "EN_PROGRESO") payload.progressNote = noteInput;
      if (targetStatus === "EN_VERIFICACION") payload.evidenceSummary = noteInput;
      if (targetStatus === "CERRADA") payload.effectivenessNote = noteInput;

      const res = await fetch(`/api/capa/${capa.id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Transición rechazada por el servidor.");
        return;
      }

      setActiveModal(null);
      setNoteInput("");
      setToast({
        type: "ok",
        text: `CAPA ${capa.code} actualizada a ${CAPA_STATUS_META[targetStatus].label}.`,
      });
      await loadCapas();
    } catch {
      setErrorMsg("Error de conexión al ejecutar la transición.");
    } finally {
      setSubmitting(false);
    }
  }

  const minChars =
    activeModal?.targetStatus === "CERRADA"
      ? 15
      : activeModal?.targetStatus === "EN_VERIFICACION"
      ? 10
      : 0;

  return (
    <AppShell
      title="Acciones Correctivas y Preventivas (CAPA)"
      subtitle="Al cerrar todas las CAPAs de un peligro IPERC, se activa automáticamente su Riesgo Residual verificado"
      actions={
        !user ? (
          <Link
            href="/login"
            className="px-3.5 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold"
          >
            Iniciar sesión para gestionar
          </Link>
        ) : undefined
      }
    >
      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      {/* Pestañas en móvil */}
      <div className="flex xl:hidden gap-1.5 overflow-x-auto pb-3 mb-4">
        {COLUMNS.map((st) => {
          const count = capas.filter((c) => c.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setMobileTab(st)}
              className={`shrink-0 px-3 py-2 rounded-lg text-xs font-bold border ${
                mobileTab === st
                  ? "bg-[#0B2545] text-white border-[#0B2545]"
                  : "bg-white text-slate-700 border-slate-300"
              }`}
            >
              {CAPA_STATUS_META[st].label} ({count})
            </button>
          );
        })}
      </div>

      {restricted ? (
        <RestrictedAccessCard title="Acciones Correctivas y Preventivas (CAPA)" />
      ) : initialLoading ? (
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-4 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-64 rounded-xl bg-white border border-slate-200" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-4 items-start">
          {COLUMNS.map((status) => {
            const list = capas.filter((c) => c.status === status);
            const meta = CAPA_STATUS_META[status];
            return (
              <div
                key={status}
                className={`bg-white rounded-xl border border-slate-200 p-4 shadow-2xs ${
                  mobileTab === status ? "block" : "hidden xl:block"
                }`}
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-3">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                      {meta.label}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {meta.description}
                    </p>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800">
                    {list.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {list.length === 0 ? (
                    <p className="text-xs text-slate-600 text-center py-6">
                      Sin acciones en esta etapa.
                    </p>
                  ) : (
                    list.map((c) => {
                      const overdue = isCapaOverdue(c.dueDate, c.status);
                      const nextStates = getNextCapaStates(c.status);
                      return (
                        <div
                          key={c.id}
                          className={`rounded-xl border p-3.5 space-y-2 ${
                            overdue
                              ? "border-rose-300 bg-rose-50/50"
                              : "border-slate-200 bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-mono font-bold text-slate-700">
                              {c.code}
                            </span>
                            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-white border border-slate-300 text-slate-800">
                              {HIERARCHY_LABELS[c.hierarchyLevel] ?? c.hierarchyLevel}
                            </span>
                          </div>

                          <p className="text-sm font-bold text-slate-900 leading-snug">
                            {c.title}
                          </p>
                          <p className="text-xs text-slate-700 leading-relaxed">
                            {c.description}
                          </p>

                          {(c.ipercRecord || c.incidentReport) && (
                            <p className="text-xs text-[#0B2545] bg-blue-50 rounded px-2 py-1 font-medium">
                              Origen:{" "}
                              {c.ipercRecord
                                ? `${c.ipercRecord.code} · ${c.ipercRecord.environment.code}`
                                : `${c.incidentReport?.code} · ${c.incidentReport?.environment.code}`}
                            </p>
                          )}

                          {c.evidenceSummary && (
                            <p className="text-xs text-slate-800 bg-white border border-slate-200 rounded p-2">
                              <strong>Evidencia:</strong> {c.evidenceSummary}
                            </p>
                          )}

                          {c.effectivenessNote && (
                            <p className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-300 rounded p-2">
                              <strong className="inline-flex items-center gap-1">
                                <ShieldCheck className="h-3.5 w-3.5" /> Eficacia verificada:
                              </strong>{" "}
                              {c.effectivenessNote}
                            </p>
                          )}

                          <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                            <span className="truncate">{c.responsible}</span>
                            <span
                              className={`inline-flex items-center gap-1 shrink-0 ${
                                overdue ? "text-rose-700 font-bold" : ""
                              }`}
                            >
                              <Clock className="h-3.5 w-3.5" />
                              {new Date(c.dueDate).toLocaleDateString("es-PE")}
                            </span>
                          </div>

                          {user && user.role !== "COMUNIDAD" && (
                            <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-1.5">
                              {nextStates.map((target) => {
                                const needsVerifier =
                                  target === "CERRADA" && !user.canVerifyCapa;
                                return (
                                  <button
                                    key={target}
                                    type="button"
                                    disabled={needsVerifier}
                                    title={
                                      needsVerifier
                                        ? "Solo el CSST o la Oficina de Calidad puede verificar eficacia y cerrar una CAPA"
                                        : undefined
                                    }
                                    onClick={() => {
                                      setErrorMsg(null);
                                      setNoteInput("");
                                      setActiveModal({ capa: c, targetStatus: target });
                                    }}
                                    className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-colors ${
                                      target === "CERRADA"
                                        ? "bg-emerald-700 text-white hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-500"
                                        : "bg-[#0B2545] text-white hover:bg-[#133863]"
                                    }`}
                                  >
                                    {target === "CERRADA" ? (
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                    ) : (
                                      <ArrowRight className="h-3.5 w-3.5" />
                                    )}
                                    {CAPA_STATUS_META[target].label}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Accesible de Transición */}
      <AccessibleModal
        open={Boolean(activeModal)}
        onClose={() => setActiveModal(null)}
        title={
          activeModal
            ? `Transición CAPA: ${activeModal.capa.code} → ${
                CAPA_STATUS_META[activeModal.targetStatus].label
              }`
            : ""
        }
        subtitle="Se valida segregación de funciones en servidor y se registra en AuditLog"
        maxWidth="max-w-lg"
      >
        {errorMsg && (
          <div
            role="alert"
            className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex items-start gap-2"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={executeTransition} className="space-y-4 text-sm">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="capa-note"
                className="text-xs font-bold text-slate-800"
              >
                {activeModal?.targetStatus === "EN_VERIFICACION"
                  ? "Evidencia de implementación realizada (mín. 10 caracteres)"
                  : activeModal?.targetStatus === "CERRADA"
                  ? "Nota de verificación de eficacia en campo (mín. 15 caracteres)"
                  : "Nota de avance / observación"}
              </label>
              {minChars > 0 && (
                <span
                  className={`text-xs font-semibold ${
                    noteInput.trim().length >= minChars
                      ? "text-emerald-700"
                      : "text-slate-600"
                  }`}
                >
                  {noteInput.trim().length}/{minChars}
                </span>
              )}
            </div>
            <textarea
              id="capa-note"
              rows={4}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Describa la evidencia observada en campo..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B2545]"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#133863] disabled:opacity-50"
            >
              {submitting ? "Registrando..." : "Confirmar Transición"}
            </button>
          </div>
        </form>
      </AccessibleModal>
    </AppShell>
  );
}
