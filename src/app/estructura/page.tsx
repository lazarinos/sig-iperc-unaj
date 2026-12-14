"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  MapPin,
  Building2,
  FlaskConical,
  QrCode,
  ExternalLink,
  Printer,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AccessibleModal } from "@/components/AccessibleModal";
import { RISK_LEVEL_META, type RiskLevel } from "@/lib/iperc-engine";

interface EnvNode {
  id: string;
  code: string;
  name: string;
  type: string;
  building: string;
  responsible: string;
  capacity: number;
  riskProfile: string | null;
  ipercRecords: Array<{
    id: string;
    riskLevel: RiskLevel;
    riskScore: number;
    resRiskScore: number;
    residualActive: boolean;
    status: string;
  }>;
  incidents: Array<{ id: string; status: string }>;
}

interface CampusNode {
  id: string;
  code: string;
  name: string;
  address: string;
  district: string;
  summary: string | null;
  faculties: Array<{
    id: string;
    code: string;
    name: string;
    dean: string | null;
    schools: Array<{
      id: string;
      code: string;
      name: string;
      director: string | null;
      environments: EnvNode[];
    }>;
  }>;
}

export default function EstructuraPage() {
  const [campuses, setCampuses] = useState<CampusNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [campusFilter, setCampusFilter] = useState("");
  const [qrModal, setQrModal] = useState<{
    env: EnvNode;
    dataUrl: string;
    url: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/estructura")
      .then((r) => r.json())
      .then((d) => {
        setCampuses(d.campuses ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  async function openQr(env: EnvNode) {
    const url = `${window.location.origin}/qr/${env.code}`;
    const dataUrl = await QRCode.toDataURL(url, { width: 260, margin: 2 });
    setQrModal({ env, dataUrl, url });
  }

  const visibleCampuses = campusFilter
    ? campuses.filter((c) => c.code === campusFilter)
    : campuses;

  return (
    <AppShell
      title="Sedes, Facultades y Laboratorios — UNAJ"
      subtitle="Cobertura completa: 3 Sedes · Facultades / Órganos · 10 Escuelas Profesionales · 12 Ambientes"
    >
      <div className="no-print mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCampusFilter("")}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold border ${
            campusFilter === ""
              ? "bg-[#0B2545] text-white border-[#0B2545]"
              : "bg-white text-slate-700 border-slate-300"
          }`}
        >
          Todas las Sedes (3)
        </button>
        {campuses.map((c) => (
          <button
            key={c.code}
            type="button"
            onClick={() => setCampusFilter(c.code)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border ${
              campusFilter === c.code
                ? "bg-[#0B2545] text-white border-[#0B2545]"
                : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4 animate-pulse">
          <div className="h-44 rounded-xl bg-white border border-slate-200" />
        </div>
      ) : (
        <div className="no-print space-y-6">
          {visibleCampuses.map((campus) => (
            <section
              key={campus.id}
              className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs"
            >
              <div className="bg-[#0B2545] text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-[#F0C85B]" />
                    <h2 className="text-base font-bold">{campus.name}</h2>
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-white/15 text-slate-200">
                      {campus.code}
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 mt-0.5">
                    {campus.address} · {campus.district}
                  </p>
                </div>
                <p className="text-xs text-slate-300 max-w-md">{campus.summary}</p>
              </div>

              <div className="p-5 space-y-5">
                {campus.faculties.map((fac) => (
                  <div
                    key={fac.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-[#0B2545]" />
                        <h3 className="text-sm font-bold text-slate-900">
                          {fac.name}
                        </h3>
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-blue-50 text-[#0B2545] border border-blue-200">
                          {fac.code}
                        </span>
                      </div>
                      {fac.dean && (
                        <span className="text-xs text-slate-700">
                          Órgano directivo: {fac.dean}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                      {fac.schools.map((school) => (
                        <div
                          key={school.id}
                          className="bg-white rounded-xl border border-slate-200 p-4"
                        >
                          <div className="mb-2.5">
                            <p className="text-sm font-bold text-slate-900">
                              {school.name}
                            </p>
                            <p className="text-xs text-slate-600">
                              {school.code} · {school.director}
                            </p>
                          </div>

                          <div className="space-y-2">
                            {school.environments.map((env) => {
                              const maxRec = env.ipercRecords.reduce(
                                (best, r) =>
                                  r.riskScore > (best?.riskScore ?? 0) ? r : best,
                                env.ipercRecords[0]
                              );
                              return (
                                <div
                                  key={env.id}
                                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex flex-col gap-2"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5">
                                        <FlaskConical className="h-4 w-4 text-[#0B2545] shrink-0" />
                                        <span className="text-sm font-bold text-slate-900 truncate">
                                          {env.name}
                                        </span>
                                      </div>
                                      <p className="text-xs text-slate-600 mt-0.5">
                                        {env.code} · {env.building} · Cargo resp.:{" "}
                                        {env.responsible}
                                      </p>
                                    </div>
                                    {maxRec && (
                                      <span
                                        className={`shrink-0 text-xs font-bold px-2 py-0.5 rounded border ${
                                          RISK_LEVEL_META[maxRec.riskLevel].badgeClass
                                        }`}
                                      >
                                        NR {maxRec.riskScore}
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                                    <div className="flex items-center gap-3 text-xs text-slate-600">
                                      <span className="inline-flex items-center gap-1">
                                        <Users className="h-3.5 w-3.5" />
                                        Aforo {env.capacity}
                                      </span>
                                      <span>{env.ipercRecords.length} IPERC</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <Link
                                        href={`/iperc?environmentId=${env.id}`}
                                        className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 hover:bg-slate-100"
                                      >
                                        Ver IPERC
                                        <ExternalLink className="h-3.5 w-3.5" />
                                      </Link>
                                      <button
                                        type="button"
                                        onClick={() => openQr(env)}
                                        className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-[#0B2545] text-white hover:bg-[#133863]"
                                      >
                                        <QrCode className="h-3.5 w-3.5" />
                                        Cartel QR
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <AccessibleModal
        open={Boolean(qrModal)}
        onClose={() => setQrModal(null)}
        title="Cartel QR de Seguridad — Laboratorio UNAJ"
        maxWidth="max-w-md"
      >
        {qrModal && (
          <>
            <div className="border-2 border-[#0B2545] rounded-xl p-5 text-center space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-[#0B2545]">
                Universidad Nacional de Juliaca · CSST
              </p>
              <h4 className="text-base font-bold text-slate-900">
                {qrModal.env.name}
              </h4>
              <p className="text-xs font-mono text-slate-700">
                Código: {qrModal.env.code} · {qrModal.env.building}
              </p>
              <div className="flex justify-center py-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrModal.dataUrl}
                  alt={`QR ${qrModal.env.code}`}
                  className="w-52 h-52 rounded-lg border border-slate-200"
                />
              </div>
              <p className="text-xs text-slate-800 font-medium">
                Escanea para ver EPP obligatorios, teléfonos de emergencia o
                enviar un reporte anónimo con foto en 30 segundos.
              </p>
            </div>

            <div className="no-print mt-4 flex items-center justify-end gap-2">
              <Link
                href={`/qr/${qrModal.env.code}`}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Abrir página QR
              </Link>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#133863]"
              >
                <Printer className="h-4 w-4" />
                Imprimir Cartel
              </button>
            </div>
          </>
        )}
      </AccessibleModal>
    </AppShell>
  );
}
