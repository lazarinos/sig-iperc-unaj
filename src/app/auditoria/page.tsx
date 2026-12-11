"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { History, ShieldCheck, Search, Lock } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AUDIT_ACTION_LABELS } from "@/lib/labels";

interface AuditEntry {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

export default function AuditoriaPage() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [entityFilter, setEntityFilter] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/auditoria")
      .then(async (r) => {
        if (r.status === 401 || r.status === 403) {
          const data = await r.json().catch(() => ({}));
          throw new Error(
            data.error ?? "Inicie sesión como CSST o Oficina de Calidad para ver la bitácora."
          );
        }
        if (!r.ok) throw new Error("Error cargando bitácora.");
        return r.json();
      })
      .then((d) => {
        if (active) {
          setLogs(d.logs ?? []);
          setLoading(false);
        }
      })
      .catch((err: Error) => {
        if (active) {
          setAuthError(err.message);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const visible = logs.filter((l) => {
    if (entityFilter && l.entityType !== entityFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      l.actorName.toLowerCase().includes(q) ||
      l.entityId.toLowerCase().includes(q) ||
      l.summary.toLowerCase().includes(q)
    );
  });

  return (
    <AppShell
      title="Bitácora de Auditoría y Trazabilidad SIG"
      subtitle="Registro transaccional inmutable con identidad autenticada en servidor"
    >
      {authError ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-3 max-w-lg mx-auto">
          <Lock className="h-10 w-10 text-[#0B2545] mx-auto" />
          <h2 className="text-base font-bold text-slate-900">
            Acceso Protegido a Bitácora de Auditoría
          </h2>
          <p className="text-sm text-slate-600">{authError}</p>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B2545] text-white text-xs font-bold hover:bg-[#133863]"
          >
            Iniciar sesión institucional
          </Link>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-xl border border-slate-200 p-4 mb-4 flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="h-4 w-4 text-slate-500 absolute left-3 top-3" />
              <input
                type="text"
                aria-label="Buscar en bitácora de auditoría"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por usuario, código o detalle..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>
            <select
              aria-label="Filtrar por módulo"
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className="text-sm rounded-lg border border-slate-300 px-3 py-2 bg-white text-slate-800"
            >
              <option value="">Todos los módulos</option>
              <option value="IPERC">Matriz IPERC</option>
              <option value="CAPA">Acciones CAPA</option>
              <option value="INSPECCION">Inspecciones</option>
              <option value="INCIDENTE">Reportes / Incidentes</option>
              <option value="DOCUMENTO">Documentos SIG</option>
              <option value="CSST">Actas CSST</option>
              <option value="LEGAL">Matriz Legal</option>
              <option value="ESTADISTICA">Estadísticas SST</option>
              <option value="SESION">Sesiones</option>
            </select>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs min-h-[360px]">
            <div className="px-5 py-3.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <ShieldCheck className="h-4 w-4 text-emerald-700" />
                Cada mutación guarda actor autenticado, entidad y marca temporal dentro de la misma transacción.
              </div>
              <span className="text-xs font-semibold text-slate-700">
                {visible.length} eventos
              </span>
            </div>

            <div className="divide-y divide-slate-200">
              {loading ? (
                <div className="p-8 text-center text-sm text-slate-600">
                  Cargando historial de auditoría...
                </div>
              ) : visible.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-600">
                  No se encontraron eventos con los filtros aplicados.
                </div>
              ) : (
                visible.map((log) => (
                  <div
                    key={log.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm hover:bg-slate-50"
                  >
                    <div className="flex items-start gap-3">
                      <span className="p-2 rounded-lg bg-blue-50 text-[#0B2545] mt-0.5">
                        <History className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900">
                            {log.actorName}
                          </span>
                          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                            {AUDIT_ACTION_LABELS[log.action] ?? log.action}
                          </span>
                          <span className="text-xs font-mono font-bold text-[#0B2545]">
                            {log.entityType} · {log.entityId}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 mt-1">{log.summary}</p>
                      </div>
                    </div>
                    <span className="text-xs text-slate-600 shrink-0 font-mono">
                      {new Date(log.createdAt).toLocaleString("es-PE")}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}
