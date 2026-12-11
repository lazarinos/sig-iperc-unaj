"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Lock, LogIn, QrCode } from "lucide-react";
import { useAuth } from "./RoleContext";

export function RestrictedAccessCard({
  title = "Módulo de gestión interna SIG",
  description = "Por control de acceso institucional (Ley N.° 29783 e ISO 45001), este módulo está restringido a personal autorizado del CSST, Jefes de Laboratorio y Oficina de Calidad.",
}: {
  title?: string;
  description?: string;
}) {
  const { user } = useAuth();

  return (
    <div className="max-w-xl mx-auto my-8 bg-white rounded-2xl border border-slate-200 shadow-xs p-8 text-center space-y-5">
      <div className="h-12 w-12 rounded-2xl bg-[#0B2545]/10 text-[#0B2545] flex items-center justify-center mx-auto">
        <Lock className="h-6 w-6" />
      </div>
      <div className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        {user ? (
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B2545] text-white text-sm font-semibold hover:bg-[#133863] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al Panel Ejecutivo
          </Link>
        ) : (
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B2545] text-white text-sm font-semibold hover:bg-[#133863] transition-colors"
          >
            <LogIn className="h-4 w-4" />
            Iniciar sesión institucional
          </Link>
        )}
        <Link
          href="/qr/LAB-AMB-01"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors"
        >
          <QrCode className="h-4 w-4" />
          Reportar peligro por QR
        </Link>
      </div>
    </div>
  );
}
