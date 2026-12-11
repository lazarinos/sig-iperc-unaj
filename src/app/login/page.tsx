"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
    desc: "Acceso total: aprueba IPERC, cierra CAPA, actas CSST y auditoría.",
  },
  {
    email: "chuanca@unaj.edu.pe",
    name: "Blga. Carmen Rosa Huanca",
    role: "Jefa de Laboratorio (FCI)",
    desc: "Elabora/edita sus IPERC, registra inspecciones y sube evidencia CAPA.",
  },
  {
    email: "wmamani@unaj.edu.pe",
    name: "Ing. Wilber Mamani",
    role: "Jefe de Taller Textil (FPI)",
    desc: "Gestiona matrices de FPI y levanta observaciones del CSST.",
  },
  {
    email: "calidad@unaj.edu.pe",
    name: "Dra. Elena Paredes",
    role: "Rectorado / Calidad SUNEDU",
    desc: "Supervisión ejecutiva, aprobaciones, legal, CSST y bitácora.",
  },
  {
    email: "lmamani@unaj.edu.pe",
    name: "Est. Luz Clarita Mamani",
    role: "Estudiante / Comunidad",
    desc: "Consulta matrices aprobadas, protocolos vigentes y reporta peligros.",
  },
];

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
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
      const next = searchParams.get("next");
      const safeNext =
        next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
      router.replace(safeNext);
    } catch {
      setError("Error de conexión con el servidor.");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen relative flex flex-col lg:flex-row items-stretch overflow-hidden bg-[#07172C]">
      {/* Fotografía real mejorada del campus UNAJ a pantalla completa y nitidez total */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/images/unaj-campus-hero.jpg')" }}
        aria-hidden="true"
      />
      {/* Viñeta sutil para legibilidad sin opacar la fachada ni el cielo */}
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#061529]/85 via-[#061529]/20 to-[#061529]/25 lg:bg-gradient-to-r lg:from-[#061529]/60 lg:via-[#061529]/15 lg:to-[#061529]/55"
        aria-hidden="true"
      />

      {/* Columna izquierda — deja visible el campus UNAJ y ancla identidad sobria abajo */}
      <div className="relative z-10 flex-1 flex flex-col justify-between p-6 sm:p-10 lg:p-12 text-white min-h-[210px] lg:min-h-screen">
        <div className="inline-flex items-center gap-3 self-start px-3.5 py-2 rounded-2xl bg-[#071930]/65 backdrop-blur-md border border-white/15 shadow-lg">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#DFB842] to-[#B6891B] flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5 text-[#071930]" />
          </div>
          <div className="leading-tight">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-200">
              Universidad Nacional de Juliaca
            </p>
            <p className="text-sm font-bold text-white">
              Sistema Integrado SIG-IPERC
            </p>
          </div>
        </div>

        <div className="hidden lg:block max-w-lg space-y-3 bg-[#071930]/60 backdrop-blur-md border border-white/15 rounded-2xl p-6 shadow-xl">
          <h1 className="text-2xl font-bold tracking-tight leading-snug text-white">
            Gestión Preventiva de Riesgos y Seguridad Universitaria
          </h1>
          <p className="text-sm text-slate-200 leading-relaxed">
            Plataforma oficial para matrices IPERC, controles jerárquicos,
            acciones CAPA y gobernanza preventiva en sedes, facultades y
            laboratorios de la UNAJ.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {["Ley N.° 29783", "R.M. 050-2013-TR", "ISO 45001:2018"].map(
              (tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/12 border border-white/20 text-slate-100"
                >
                  {tag}
                </span>
              )
            )}
          </div>
        </div>
      </div>

      {/* Columna derecha — Tarjeta limpia flotante de inicio de sesión */}
      <div className="relative z-10 w-full lg:w-[480px] xl:w-[510px] flex items-center justify-center p-4 sm:p-8 lg:p-10">
        <div className="w-full max-w-md bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl shadow-black/35 border border-white/80 p-7 sm:p-9 space-y-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#B6891B]">
              Acceso Institucional
            </p>
            <h2 className="text-2xl font-bold text-slate-900 mt-1">
              Iniciar sesión
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Ingresa con tu cuenta{" "}
              <span className="font-semibold text-slate-800">@unaj.edu.pe</span>{" "}
              para acceder según tu rol.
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
                  className="w-full pl-10 pr-3.5 py-2.5 text-base sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2545] focus:border-transparent transition-all"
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
                  className="w-full pl-10 pr-3.5 py-2.5 text-base sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2545] focus:border-transparent transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#0B2545] text-white text-sm font-semibold hover:bg-[#133863] disabled:opacity-50 inline-flex items-center justify-center gap-2 shadow-md shadow-[#0B2545]/20 transition-all"
            >
              {submitting ? "Verificando credenciales..." : "Ingresar al SIG-IPERC"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* Selector colapsable para evaluación / demo */}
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
                  Selecciona un perfil para probar su nivel de acceso (clave:{" "}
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

            <div className="flex items-center justify-between pt-1 text-xs text-slate-500">
              <span>Segregación ISO 45001</span>
              <Link
                href="/qr/LAB-AMB-01"
                className="inline-flex items-center gap-1.5 font-semibold text-[#0B2545] hover:text-[#133863] transition-colors"
              >
                <QrCode className="h-3.5 w-3.5" />
                Reporte rápido QR
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#07172C] flex items-center justify-center text-white text-sm">
          Cargando portal UNAJ...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
