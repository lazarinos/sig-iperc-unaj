"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck,
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  QrCode,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/RoleContext";

const DEMO_ACCOUNTS = [
  {
    email: "csst@unaj.edu.pe",
    name: "Ing. Roberto Quispe",
    role: "CSST / Aprobador SST",
    desc: "Aprueba/observa IPERC, verifica eficacia CAPA y aprueba documentos.",
  },
  {
    email: "chuanca@unaj.edu.pe",
    name: "Blga. Carmen Rosa Huanca",
    role: "Jefa de Laboratorio (FCI)",
    desc: "Crea/edita sus IPERC, clona periodos y sube evidencia CAPA.",
  },
  {
    email: "wmamani@unaj.edu.pe",
    name: "Ing. Wilber Mamani",
    role: "Jefe de Taller Textil (FPI)",
    desc: "Gestiona riesgos de FPI y levanta observaciones CSST.",
  },
  {
    email: "calidad@unaj.edu.pe",
    name: "Dra. Elena Paredes",
    role: "Rectorado / Calidad SUNEDU",
    desc: "Supervisión ejecutiva, auditoría y aprobación institucional.",
  },
  {
    email: "lmamani@unaj.edu.pe",
    name: "Est. Luz Clarita Mamani",
    role: "Estudiante / Comunidad",
    desc: "Consulta matrices aprobadas, protocolos vigentes y reporta peligros.",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showDemo, setShowDemo] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo iniciar sesión.");
        setSubmitting(false);
        return;
      }
      await refreshUser();
      router.push("/");
    } catch {
      setError("Error de conexión con el servidor.");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#07172C] relative flex items-center justify-center p-4 sm:p-6 overflow-hidden">
      {/* Fondo ambiental sutil desenfocado */}
      <div
        className="absolute inset-0 bg-cover bg-center opacity-25 scale-105 blur-md pointer-events-none"
        style={{ backgroundImage: "url('/images/unaj-login-hero.jpg')" }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-br from-[#07172C]/90 via-[#0B2545]/80 to-[#07172C]/95 pointer-events-none"
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 bg-white rounded-3xl shadow-2xl shadow-black/40 overflow-hidden border border-white/15">
        {/* Panel arquitectónico izquierdo */}
        <div className="lg:col-span-6 relative min-h-[240px] lg:min-h-[600px] flex flex-col justify-between p-8 sm:p-10 text-white overflow-hidden">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: "url('/images/unaj-login-hero.jpg')" }}
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#071930]/95 via-[#0B2545]/60 to-[#071930]/75"
            aria-hidden="true"
          />

          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-[#D9B13B] to-[#B6891B] flex items-center justify-center shadow-lg shadow-black/25">
                <ShieldCheck className="h-6 w-6 text-[#071930]" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-200/95">
                  UNAJ · Juliaca
                </p>
                <p className="text-sm font-bold tracking-tight text-white">
                  SIG-IPERC Institucional
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 space-y-5 mt-8 lg:mt-0">
            <div className="space-y-2.5">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight text-white">
                Seguridad y Salud en el Trabajo con trazabilidad auditable
              </h1>
              <p className="text-sm text-slate-200/90 leading-relaxed max-w-md">
                Gestión integral de matrices IPERC, controles jerárquicos,
                acciones CAPA y gobernanza preventiva para las sedes,
                facultades y laboratorios de la Universidad Nacional de Juliaca.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {["Ley N.° 29783", "R.M. 050-2013-TR", "ISO 45001:2018"].map(
                (tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/10 border border-white/20 backdrop-blur-xs text-slate-100"
                  >
                    {tag}
                  </span>
                )
              )}
            </div>

            <div className="pt-4 border-t border-white/15 flex items-center justify-between text-xs text-slate-300">
              <span>Segregación de funciones · Cookie HttpOnly</span>
              <Link
                href="/qr/LAB-AMB-01"
                className="inline-flex items-center gap-1.5 text-amber-200 hover:text-amber-100 font-semibold transition-colors"
              >
                <QrCode className="h-3.5 w-3.5" />
                Reporte QR
              </Link>
            </div>
          </div>
        </div>

        {/* Panel derecho — Formulario limpio */}
        <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center bg-white">
          <div className="max-w-md w-full mx-auto space-y-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#B6891B]">
                Portal Corporativo SST
              </p>
              <h2 className="text-2xl font-bold text-slate-900 mt-1">
                Iniciar sesión
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Accede con tu correo institucional{" "}
                <span className="font-medium text-slate-800">@unaj.edu.pe</span>.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-bold uppercase tracking-wide text-slate-700 mb-1.5"
                >
                  Correo institucional
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    placeholder="usuario@unaj.edu.pe"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 text-base sm:text-sm rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2545] focus:border-transparent transition-all"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-bold uppercase tracking-wide text-slate-700 mb-1.5"
                >
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    id="login-password"
                    type="password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 text-base sm:text-sm rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2545] focus:border-transparent transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#0B2545] text-white text-sm font-semibold hover:bg-[#133863] disabled:opacity-50 inline-flex items-center justify-center gap-2 shadow-sm transition-all"
              >
                {submitting ? "Verificando credenciales..." : "Ingresar al SIG-IPERC"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* Selector colapsable para evaluación / demo sin saturar la vista */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <button
                type="button"
                onClick={() => setShowDemo((v) => !v)}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-[#C59B27]" />
                  Cuentas de evaluación por rol (Demo UNAJ)
                </span>
                {showDemo ? (
                  <ChevronUp className="h-4 w-4 text-slate-500" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-500" />
                )}
              </button>

              {showDemo && (
                <div className="space-y-2">
                  <p className="text-[11px] text-slate-500 px-1">
                    Selecciona un perfil para autocompletar credenciales (clave:{" "}
                    <code className="font-mono text-slate-700">Unaj2026!</code>):
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {DEMO_ACCOUNTS.map((acc) => (
                      <button
                        key={acc.email}
                        type="button"
                        onClick={() => {
                          setEmail(acc.email);
                          setPassword("Unaj2026!");
                        }}
                        className={`text-left px-3 py-2 rounded-xl border transition-all ${
                          email === acc.email
                            ? "border-[#0B2545] bg-[#0B2545]/5"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            {acc.role}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500 truncate">
                            {acc.email}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          {acc.desc}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="text-center pt-1">
                <Link
                  href="/"
                  className="text-xs font-medium text-slate-500 hover:text-[#0B2545] transition-colors"
                >
                  Continuar en portal público de consulta (solo matrices aprobadas) →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
