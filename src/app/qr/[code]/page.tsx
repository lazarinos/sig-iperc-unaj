"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Camera,
  PhoneCall,
  EyeOff,
  AlertCircle,
} from "lucide-react";
import { RISK_LEVEL_META, type RiskLevel } from "@/lib/iperc-engine";

interface EnvDetail {
  id: string;
  code: string;
  name: string;
  building: string;
  responsible?: string;
  riskProfile: string | null;
  school: {
    name: string;
    faculty: { code: string; name: string; campus: { name: string } };
  };
  ipercRecords: Array<{
    id: string;
    code: string;
    hazardName: string;
    riskLevel: RiskLevel;
    riskScore: number;
    ctrlEpp: string | null;
  }>;
}

const INITIAL_FORM = {
  type: "CONDICION_SUBESTANDAR",
  severity: "ALTA",
  title: "",
  description: "",
  immediateAction: "",
  isAnonymous: true,
  reporterName: "",
  reporterRole: "ESTUDIANTE",
  reporterEmail: "",
};

/** Comprime foto de cámara móvil a JPEG liviano (< 150 KB) en el cliente */
async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 900;
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas no disponible"));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function QrReportContent() {
  const params = useParams<{ code: string }>();
  const [env, setEnv] = useState<EnvDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const photoInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!params?.code) return;
    fetch(`/api/ambientes/${params.code}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setEnv(d?.environment ?? null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [params?.code]);

  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingPhoto(true);
    setErrorMsg(null);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setPhotoDataUrl(dataUrl);
    } catch {
      setErrorMsg("No se pudo procesar la foto. Intente con otra imagen.");
    } finally {
      setCompressingPhoto(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!env) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/incidentes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          photoDataUrl,
          environmentId: env.id,
          sourceChannel: "QR_LABORATORIO",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "No se pudo enviar el reporte.");
        setSubmitting(false);
        return;
      }
      setSubmittedCode(data.incident.code);
      setForm(INITIAL_FORM);
      setPhotoDataUrl(null);
    } catch {
      setErrorMsg("Sin conexión con el servidor. Verifique su red.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 py-5 px-4">
      <div className="max-w-lg mx-auto space-y-4">
        {/* Cabecera pública limpia sin fuga al panel administrativo */}
        <div className="flex items-center justify-between bg-white px-4 py-3 rounded-2xl border border-slate-200">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#0B2545]" />
            <span className="text-sm font-bold text-[#0B2545]">
              Seguridad en Laboratorios · UNAJ
            </span>
          </div>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
            Canal QR
          </span>
        </div>

        {loading ? (
          <div className="h-48 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        ) : !env ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center">
            <p className="text-base font-bold text-slate-900">
              Ambiente no encontrado ({params?.code})
            </p>
            <p className="text-sm text-slate-600 mt-1">
              Verifique el código QR impreso en la puerta del laboratorio.
            </p>
          </div>
        ) : (
          <>
            {/* Ficha del Laboratorio */}
            <div className="bg-[#0B2545] text-white rounded-2xl p-5 shadow-sm">
              <div className="flex items-center gap-2 text-amber-300 text-xs font-bold">
                <FlaskConical className="h-4 w-4" />
                {env.code} · {env.school.faculty.campus.name}
              </div>
              <h1 className="text-lg font-bold mt-1 leading-snug">{env.name}</h1>
              <p className="text-xs text-slate-200 mt-1">
                {env.school.faculty.name} · {env.school.name}
              </p>
              <p className="text-xs text-slate-300 mt-1">
                Ubicación: {env.building}
                {env.responsible ? ` · Responsable: ${env.responsible}` : ""}
              </p>
            </div>

            {/* Teléfonos de Emergencia UNAJ / Juliaca */}
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4">
              <div className="flex items-center gap-2 text-rose-900 font-bold text-xs uppercase tracking-wider mb-2">
                <PhoneCall className="h-4 w-4" />
                Teléfonos de Emergencia — Juliaca / UNAJ
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                {[
                  { label: "Bomberos", tel: "116" },
                  { label: "SAMU Salud", tel: "106" },
                  { label: "PNP", tel: "105" },
                  { label: "Tópico UNAJ", tel: "(051) 323-200" },
                ].map((e) => (
                  <a
                    key={e.label}
                    href={`tel:${e.tel.replace(/[^0-9]/g, "")}`}
                    className="bg-white rounded-xl border border-rose-200 py-2 px-2 hover:bg-rose-100 transition-colors"
                  >
                    <p className="text-xs font-semibold text-slate-700">{e.label}</p>
                    <p className="text-sm font-bold text-rose-800">{e.tel}</p>
                  </a>
                ))}
              </div>
            </div>

            {/* Peligros Críticos y EPP */}
            {env.ipercRecords.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Antes de ingresar: Peligros y EPP Obligatorio
                </h2>
                {env.ipercRecords.map((r) => (
                  <div
                    key={r.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-slate-900 leading-snug">
                        {r.hazardName}
                      </span>
                      <span
                        className={`shrink-0 text-xs font-bold px-2 py-0.5 rounded border ${
                          RISK_LEVEL_META[r.riskLevel].badgeClass
                        }`}
                      >
                        {RISK_LEVEL_META[r.riskLevel].label}
                      </span>
                    </div>
                    {r.ctrlEpp && r.ctrlEpp !== "N/A" && (
                      <p className="text-xs text-slate-700">
                        <strong>EPP obligatorio:</strong> {r.ctrlEpp}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Formulario Rápido 16px (sin auto-zoom iOS) + Foto + Anónimo */}
            {submittedCode ? (
              <div
                role="status"
                aria-live="polite"
                className="bg-emerald-50 border border-emerald-300 rounded-2xl p-6 text-center space-y-3"
              >
                <CheckCircle2 className="h-12 w-12 text-emerald-700 mx-auto" />
                <h2 className="text-lg font-bold text-emerald-950">
                  ¡Reporte enviado ({submittedCode})!
                </h2>
                <p className="text-sm text-emerald-900">
                  El CSST y el equipo responsable del laboratorio ya recibieron tu
                  alerta con foto/ubicación. Gracias por cuidar a la comunidad
                  UNAJ.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmittedCode(null)}
                  className="w-full py-3 rounded-xl bg-emerald-700 text-white text-sm font-bold hover:bg-emerald-800"
                >
                  Enviar otro reporte en este laboratorio
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-2xs"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-amber-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    Reportar Peligro o Incidente (30 seg)
                  </h2>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-sm flex items-start gap-2"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="qr-type"
                      className="block text-sm font-semibold text-slate-800 mb-1"
                    >
                      Tipo de evento
                    </label>
                    <select
                      id="qr-type"
                      value={form.type}
                      onChange={(e) => setForm({ ...form, type: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-3 text-base"
                    >
                      <option value="CONDICION_SUBESTANDAR">Condición insegura</option>
                      <option value="ACTO_SUBESTANDAR">Acto inseguro</option>
                      <option value="CUASI_ACCIDENTE">Cuasi-accidente</option>
                      <option value="INCIDENTE">Incidente</option>
                      <option value="EMERGENCIA">Emergencia</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="qr-sev"
                      className="block text-sm font-semibold text-slate-800 mb-1"
                    >
                      Urgencia
                    </label>
                    <select
                      id="qr-sev"
                      value={form.severity}
                      onChange={(e) =>
                        setForm({ ...form, severity: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-3 text-base"
                    >
                      <option value="BAJA">Baja</option>
                      <option value="MEDIA">Media</option>
                      <option value="ALTA">Alta</option>
                      <option value="CRITICA">Crítica (Inmediata)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="qr-title"
                    className="block text-sm font-semibold text-slate-800 mb-1"
                  >
                    ¿Qué observaste?
                  </label>
                  <input
                    id="qr-title"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Ej. Cable pelado o fuga en mesa 2"
                    className="w-full rounded-xl border border-slate-300 px-3 py-3 text-base"
                  />
                </div>

                <div>
                  <label
                    htmlFor="qr-desc"
                    className="block text-sm font-semibold text-slate-800 mb-1"
                  >
                    Breve detalle
                  </label>
                  <textarea
                    id="qr-desc"
                    required
                    rows={3}
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    placeholder="Indica el equipo o zona exacta del problema..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-3 text-base"
                  />
                </div>

                <div>
                  <label
                    htmlFor="qr-action"
                    className="block text-sm font-semibold text-slate-800 mb-1"
                  >
                    ¿Tomaste alguna acción inmediata? (opcional)
                  </label>
                  <input
                    id="qr-action"
                    value={form.immediateAction}
                    onChange={(e) =>
                      setForm({ ...form, immediateAction: e.target.value })
                    }
                    placeholder="Ej. Se avisó al docente y se apagó la llave"
                    className="w-full rounded-xl border border-slate-300 px-3 py-3 text-base"
                  />
                </div>

                {/* Captura de foto real desde cámara */}
                <div>
                  <label
                    htmlFor="qr-photo"
                    className="flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-sm font-semibold text-slate-800 cursor-pointer hover:bg-slate-100 focus-within:ring-2 focus-within:ring-[#0B2545]"
                  >
                    <Camera className="h-5 w-5 text-[#0B2545]" />
                    {compressingPhoto
                      ? "Procesando foto..."
                      : photoDataUrl
                      ? "Cambiar foto tomada"
                      : "Tomar o adjuntar foto de evidencia (opcional)"}
                    <input
                      ref={photoInputRef}
                      id="qr-photo"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoChange}
                      className="sr-only"
                    />
                  </label>
                  {photoDataUrl && (
                    <div className="mt-2 relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photoDataUrl}
                        alt="Evidencia capturada"
                        className="w-full max-h-52 object-cover rounded-xl border border-slate-200"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoDataUrl(null);
                          if (photoInputRef.current) photoInputRef.current.value = "";
                        }}
                        className="mt-1 text-xs font-semibold text-rose-700 underline"
                      >
                        Quitar foto
                      </button>
                    </div>
                  )}
                </div>

                {/* Toggle Anonimato */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <EyeOff className="h-4 w-4 text-[#0B2545]" />
                      Enviar de forma anónima
                    </span>
                    <input
                      type="checkbox"
                      checked={form.isAnonymous}
                      onChange={(e) =>
                        setForm({ ...form, isAnonymous: e.target.checked })
                      }
                      className="h-5 w-5 rounded accent-[#0B2545]"
                    />
                  </label>
                  <p className="text-xs text-slate-600">
                    Tu identidad queda protegida para fomentar reportes seguros sin temor a represalias.
                  </p>

                  {!form.isAnonymous && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div>
                        <label
                          htmlFor="qr-name"
                          className="block text-sm font-semibold text-slate-800 mb-1"
                        >
                          Cargo o Unidad Académica
                        </label>
                        <input
                          id="qr-name"
                          required={!form.isAnonymous}
                          value={form.reporterName}
                          onChange={(e) =>
                            setForm({ ...form, reporterName: e.target.value })
                          }
                          placeholder="Ej. Docente de turno / Delegación de aula"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="qr-role"
                          className="block text-sm font-semibold text-slate-800 mb-1"
                        >
                          Rol UNAJ
                        </label>
                        <select
                          id="qr-role"
                          value={form.reporterRole}
                          onChange={(e) =>
                            setForm({ ...form, reporterRole: e.target.value })
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base"
                        >
                          <option value="ESTUDIANTE">Estudiante</option>
                          <option value="DOCENTE">Docente</option>
                          <option value="TECNICO_LAB">Técnico de Lab</option>
                          <option value="ADMINISTRATIVO">Administrativo</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 rounded-xl bg-[#0B2545] text-white text-base font-bold hover:bg-[#133863] disabled:opacity-50 transition-colors"
                >
                  {submitting ? "Enviando alerta..." : "Enviar Alerta al CSST UNAJ"}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function QrReportPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-100 flex items-center justify-center text-sm text-slate-700">
          Cargando ficha QR del laboratorio UNAJ...
        </div>
      }
    >
      <QrReportContent />
    </Suspense>
  );
}
