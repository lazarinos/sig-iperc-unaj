"use client";

import React, { useEffect, useState } from "react";
import { FileText, Plus, ShieldCheck, CheckCircle2, Archive, AlertCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AccessibleModal } from "@/components/AccessibleModal";
import { ToastBanner, type ToastMessage } from "@/components/ToastBanner";
import { useAuth } from "@/components/RoleContext";
import { DOC_STATUS_LABELS } from "@/lib/labels";

interface DocItem {
  id: string;
  code: string;
  title: string;
  level: string;
  version: string;
  area: string;
  isoClause: string;
  status: string;
  owner: string;
  approvedBy: string | null;
  reviewDate: string;
  summary: string;
}

const LEVEL_LABELS: Record<string, string> = {
  L1_MANUAL: "L1 · Manual / Reglamento",
  L2_POLITICA: "L2 · Política SIG",
  L3_PROCEDIMIENTO: "L3 · Procedimiento / PETAR",
  L4_PROTOCOLO_PETS: "L4 · Protocolo / PETS",
  L5_REGISTRO: "L5 · Registro / Auditoría",
};

export default function DocumentosPage() {
  const { user } = useAuth();
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    code: "",
    title: "",
    level: "L4_PROTOCOLO_PETS",
    version: "R01",
    area: "Facultad de Ciencias de la Ingeniería",
    isoClause: "ISO 45001:8.1 · Ley 29783",
    summary: "",
    reviewDate: "2027-06-30",
  });

  async function load() {
    try {
      const r = await fetch("/api/documentos");
      if (!r.ok) throw new Error("Error");
      const res = await r.json();
      setDocs(res.documents ?? []);
    } catch {
      setToast({ type: "err", text: "Error al actualizar documentos." });
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/documentos")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((res) => {
        if (active) {
          setDocs(res.documents ?? []);
          setInitialLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setToast({ type: "err", text: "No se pudieron cargar los documentos." });
          setInitialLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/documentos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "No se pudo registrar el documento.");
        return;
      }
      setShowModal(false);
      setForm((p) => ({ ...p, code: "", title: "", summary: "" }));
      setToast({ type: "ok", text: `Documento ${data.document.code} registrado para aprobación CSST.` });
      await load();
    } catch {
      setErrorMsg("Error de conexión al guardar documento.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDocStatus(doc: DocItem, status: "VIGENTE" | "OBSOLETO") {
    try {
      const res = await fetch(`/api/documentos/${doc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "err", text: data.error ?? "No se pudo cambiar el estado." });
        return;
      }
      setToast({ type: "ok", text: `Documento ${doc.code} marcado como ${status}.` });
      await load();
    } catch {
      setToast({ type: "err", text: "Error de red al cambiar estado." });
    }
  }

  return (
    <AppShell
      title="Manuales, Protocolos y Documentos SIG"
      subtitle="Control documental ISO 7.5: RISST, Políticas, PETAR, PETS y Protocolos RC-SBQR"
      actions={
        user && user.role !== "COMUNIDAD" ? (
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setForm((p) => ({
                ...p,
                code: `UNAJ-LAB-PETS-${String(docs.length + 1).padStart(3, "0")}-R01`,
              }));
              setShowModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#133863]"
          >
            <Plus className="h-4 w-4" />
            Registrar Documento
          </button>
        ) : undefined
      }
    >
      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-700">
                <th className="py-3 px-4">Código / Nivel</th>
                <th className="py-3 px-4">Documento y Alcance</th>
                <th className="py-3 px-4">Cláusula ISO / Norma</th>
                <th className="py-3 px-4 text-center">Estado</th>
                {user?.canApproveDocs && (
                  <th className="py-3 px-4 text-right">Gobernanza</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {initialLoading ? (
                <tr>
                  <td colSpan={user?.canApproveDocs ? 5 : 4} className="py-8 text-center text-slate-600">
                    Cargando documentos controlados...
                  </td>
                </tr>
              ) : docs.length === 0 ? (
                <tr>
                  <td colSpan={user?.canApproveDocs ? 5 : 4} className="py-8 text-center text-slate-600">
                    No existen documentos registrados.
                  </td>
                </tr>
              ) : (
                docs.map((doc) => {
                  const stMeta =
                    DOC_STATUS_LABELS[doc.status] ?? DOC_STATUS_LABELS.EN_APROBACION;
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50 align-top">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-mono text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <FileText className="h-4 w-4 text-[#0B2545]" />
                          {doc.code}
                        </div>
                        <span className="inline-block mt-1 text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {LEVEL_LABELS[doc.level] ?? doc.level}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 max-w-md">
                        <p className="font-bold text-slate-900">{doc.title}</p>
                        <p className="text-xs text-slate-700 mt-0.5">{doc.summary}</p>
                        <p className="text-xs text-slate-600 mt-1">
                          Área: {doc.area} · Revisión:{" "}
                          {new Date(doc.reviewDate).toLocaleDateString("es-PE")}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-800">
                        {doc.isoClause}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${stMeta.badgeClass}`}
                        >
                          {doc.status === "VIGENTE" && (
                            <ShieldCheck className="h-3.5 w-3.5" />
                          )}
                          {stMeta.label}
                        </span>
                        <p className="text-xs text-slate-600 mt-1">
                          {doc.approvedBy ?? "Pendiente CSST"}
                        </p>
                      </td>
                      {user?.canApproveDocs && (
                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                          {doc.status !== "VIGENTE" && (
                            <button
                              type="button"
                              onClick={() => handleDocStatus(doc, "VIGENTE")}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Aprobar
                            </button>
                          )}
                          {doc.status === "VIGENTE" && (
                            <button
                              type="button"
                              onClick={() => handleDocStatus(doc, "OBSOLETO")}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100"
                            >
                              <Archive className="h-3.5 w-3.5" />
                              Obsoletar
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AccessibleModal
        open={showModal}
        onClose={() => setShowModal(false)}
        title="Registrar Documento Controlado SIG"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreate} className="space-y-3 text-sm">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex items-start gap-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="doc-code" className="block text-xs font-bold text-slate-800 mb-1">
                Código Documental
              </label>
              <input
                id="doc-code"
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="doc-lvl" className="block text-xs font-bold text-slate-800 mb-1">
                Nivel Documental
              </label>
              <select
                id="doc-lvl"
                value={form.level}
                onChange={(e) => setForm({ ...form, level: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {Object.entries(LEVEL_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="doc-title" className="block text-xs font-bold text-slate-800 mb-1">
              Título del Documento
            </label>
            <input
              id="doc-title"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="doc-area" className="block text-xs font-bold text-slate-800 mb-1">
                Área / Facultad
              </label>
              <input
                id="doc-area"
                required
                value={form.area}
                onChange={(e) => setForm({ ...form, area: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="doc-iso" className="block text-xs font-bold text-slate-800 mb-1">
                Cláusula ISO / Norma
              </label>
              <input
                id="doc-iso"
                required
                value={form.isoClause}
                onChange={(e) => setForm({ ...form, isoClause: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label htmlFor="doc-sum" className="block text-xs font-bold text-slate-800 mb-1">
              Resumen / Propósito
            </label>
            <textarea
              id="doc-sum"
              required
              rows={3}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold disabled:opacity-50"
            >
              {submitting ? "Guardando..." : "Registrar Documento"}
            </button>
          </div>
        </form>
      </AccessibleModal>
    </AppShell>
  );
}
