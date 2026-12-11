"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, Lock, Mail, ArrowRight, AlertCircle } from "lucide-react";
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
    desc: "Crea/edita IPERC, clona periodos y sube evidencia CAPA.",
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
    desc: "Consulta matrices vigentes y reporta peligros/incidentes.",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [email, setEmail] = useState("csst@unaj.edu.pe");
  const [password, setPassword] = useState("Unaj2026!");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-12 bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
        {/* Left institutional panel */}
        <div className="md:col-span-5 bg-[#0B2545] text-white p-8 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-[#C59B27] to-amber-500 flex items-center justify-center">
              <ShieldCheck className="h-6 w-6 text-[#0B2545]" />
            </div>
            <h1 className="text-2xl font-bold leading-tight">
              SIG-IPERC UNAJ
            </h1>
            <p className="text-sm text-slate-200 leading-relaxed">
              Sistema Integrado de Gestión de Seguridad y Salud en el Trabajo de
              la Universidad Nacional de Juliaca (Ley N° 29783 · R.M.
              050-2013-TR · ISO 45001).
            </p>
          </div>
          <div className="pt-8 border-t border-white/15 space-y-2 text-xs text-slate-300">
            <p className="font-semibold text-amber-200">
              Seguridad y Trazabilidad Real
            </p>
            <p>
              Sesión firmada en servidor con cookie HttpOnly, RBAC estricto por
              rol y segregación de funciones en aprobaciones CSST y cierres
              CAPA.
            </p>
          </div>
        </div>

        {/* Right login form + quick institutional demo selector */}
        <div className="md:col-span-7 p-8 space-y-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Acceso Institucional UNAJ
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Ingresa con tu correo institucional `@unaj.edu.pe`.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-sm flex items-start gap-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-sm font-semibold text-slate-800 mb-1"
              >
                Correo institucional
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-500 absolute left-3 top-3.5" />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 text-base sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B2545]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold text-slate-800 mb-1"
              >
                Contraseña
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-500 absolute left-3 top-3.5" />
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 text-base sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B2545]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#0B2545] text-white text-sm font-semibold hover:bg-[#133863] disabled:opacity-50 inline-flex items-center justify-center gap-2 transition-colors"
            >
              {submitting ? "Autenticando..." : "Ingresar al Sistema SIG"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="pt-4 border-t border-slate-200">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2.5">
              Cuentas de evaluación precargadas (clave: Unaj2026!)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword("Unaj2026!");
                  }}
                  className={`text-left p-2.5 rounded-xl border transition-colors ${
                    email === acc.email
                      ? "border-[#0B2545] bg-blue-50/60"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900">{acc.role}</p>
                  <p className="text-xs text-slate-600 truncate">{acc.email}</p>
                </button>
              ))}
            </div>
            <div className="mt-4 text-center">
              <Link
                href="/"
                className="text-xs font-medium text-slate-600 hover:text-slate-900 underline"
              >
                Continuar en modo consulta (solo lectura)
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
