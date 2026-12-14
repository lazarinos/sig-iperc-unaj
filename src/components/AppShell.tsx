"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  ShieldAlert,
  ClipboardCheck,
  CheckCircle2,
  AlertTriangle,
  Scale,
  FileText,
  History,
  Menu,
  X,
  QrCode,
  ShieldCheck,
  LogIn,
  LogOut,
  UserCheck,
} from "lucide-react";
import { useAuth } from "./RoleContext";

type NavRole = "CSST_APROBADOR" | "JEFE_LABORATORIO" | "AUTORIDAD_SIG" | "COMUNIDAD";

const ALL_ROLES: NavRole[] = [
  "CSST_APROBADOR",
  "JEFE_LABORATORIO",
  "AUTORIDAD_SIG",
  "COMUNIDAD",
];
const INTERNAL_ROLES: NavRole[] = [
  "CSST_APROBADOR",
  "JEFE_LABORATORIO",
  "AUTORIDAD_SIG",
];
const AUDIT_ROLES: NavRole[] = ["CSST_APROBADOR", "AUTORIDAD_SIG"];

const NAV_GROUPS: Array<{
  group: string;
  items: Array<{
    href: string;
    label: string;
    communityLabel?: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
    roles: NavRole[];
  }>;
}> = [
  {
    group: "Operación SST",
    items: [
      { href: "/", label: "Panel Ejecutivo", icon: LayoutDashboard, roles: ALL_ROLES },
      { href: "/estructura", label: "Sedes y Laboratorios", icon: Building2, roles: ALL_ROLES },
      { href: "/iperc", label: "Matriz IPERC", icon: ShieldAlert, badge: "RM 050", roles: ALL_ROLES },
      { href: "/inspecciones", label: "Inspecciones", icon: ClipboardCheck, roles: INTERNAL_ROLES },
      { href: "/capa", label: "Acciones CAPA", icon: CheckCircle2, roles: INTERNAL_ROLES },
      { href: "/reportes", label: "Reportes e Incidentes", communityLabel: "Reportar Peligro", icon: AlertTriangle, roles: ALL_ROLES },
    ],
  },
  {
    group: "Gobernanza ISO 45001",
    items: [
      { href: "/gobernanza", label: "Legal, CSST y Estadísticas", icon: Scale, roles: INTERNAL_ROLES },
      { href: "/documentos", label: "Manuales y Protocolos", icon: FileText, roles: ALL_ROLES },
      { href: "/auditoria", label: "Bitácora de Auditoría", icon: History, roles: AUDIT_ROLES },
    ],
  },
];

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Fuerza redirección a /login si la sesión expiró o no está autenticada
  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  const visibleNavGroups = NAV_GROUPS.map((grp) => ({
    ...grp,
    items: grp.items.filter((item) =>
      user ? item.roles.includes(user.role) : false
    ),
  })).filter((grp) => grp.items.length > 0);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  async function handleLogout() {
    await logout();
    router.push("/login");
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Sidebar Desktop — Identidad UNAJ */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0B2545] text-slate-100 border-r border-[#133863]">
        <div className="px-5 py-5 border-b border-white/10 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#C59B27] to-amber-500 flex items-center justify-center shadow-sm shrink-0">
            <ShieldCheck className="h-5 w-5 text-[#0B2545]" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-white truncate">
              SIG-IPERC UNAJ
            </p>
            <p className="text-xs text-slate-300 truncate">
              Ley 29783 · ISO 45001
            </p>
          </div>
        </div>

        <nav
          className="flex-1 px-3 py-4 space-y-5 overflow-y-auto"
          aria-label="Navegación principal"
        >
          {visibleNavGroups.map((grp) => (
            <div key={grp.group}>
              <p className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300/80">
                {grp.group}
              </p>
              <div className="space-y-1">
                {grp.items.map((item) => {
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        active
                          ? "bg-white/15 text-white border border-[#C59B27]/60"
                          : "text-slate-200 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? "text-[#F0C85B]" : "text-slate-300"
                          }`}
                        />
                        <span className="truncate">
                          {user?.role === "COMUNIDAD" && item.communityLabel
                            ? item.communityLabel
                            : item.label}
                        </span>
                      </span>
                      {item.badge && (
                        <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-white/15 text-amber-200 shrink-0">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2.5">
          <Link
            href="/qr/LAB-AMB-01"
            className="flex items-center justify-center gap-2 w-full px-3 py-2.5 rounded-lg bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 text-xs font-semibold hover:bg-emerald-500/30 transition-colors"
          >
            <QrCode className="h-4 w-4" />
            Vista QR Estudiantil
          </Link>
          <p className="text-xs text-slate-300 text-center">
            Universidad Nacional de Juliaca
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menú de navegación"
        >
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#0B2545] text-slate-100 flex flex-col z-10">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <span className="font-bold text-sm text-white">SIG-IPERC UNAJ</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Cerrar menú"
                className="p-2 rounded-lg text-slate-200 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto">
              {visibleNavGroups.map((grp) => (
                <div key={grp.group}>
                  <p className="px-3 mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-300/80">
                    {grp.group}
                  </p>
                  <div className="space-y-1">
                    {grp.items.map((item) => {
                      const active =
                        item.href === "/"
                          ? pathname === "/"
                          : pathname.startsWith(item.href);
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          onClick={() => setMobileOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium ${
                            active
                              ? "bg-white/15 text-white"
                              : "text-slate-200 hover:bg-white/10"
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          {user?.role === "COMUNIDAD" && item.communityLabel
                            ? item.communityLabel
                            : item.label}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
            <div className="p-4 border-t border-white/10 space-y-2.5">
              <Link
                href="/qr/LAB-AMB-01"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-2 w-full px-3 py-2 rounded-lg bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 text-xs font-semibold"
              >
                <QrCode className="h-4 w-4" />
                Vista QR Estudiantil
              </Link>
              {user ? (
                <div className="space-y-2">
                  <div className="text-xs text-slate-200">
                    <p className="font-semibold text-white">{user.name}</p>
                    <p className="text-slate-300">{user.roleLabel}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-white/10 text-white text-xs font-semibold hover:bg-white/20"
                  >
                    <LogOut className="h-4 w-4" />
                    Cerrar sesión / Cambiar cuenta
                  </button>
                </div>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#C59B27] text-[#0B2545] text-xs font-bold"
                >
                  <LogIn className="h-4 w-4" />
                  Iniciar sesión institucional
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="print-reset-layout flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="no-print lg:sticky lg:top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3.5 min-h-[72px] flex items-center">
          <div className="w-full flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100"
                aria-label="Abrir menú"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs sm:text-sm text-slate-600 truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {actions}
              <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-slate-200 w-[235px] justify-end">
                {loading ? (
                  <div className="h-8 w-36 rounded-lg bg-slate-100 animate-pulse" />
                ) : user ? (
                  <div className="flex items-center gap-2">
                    <div className="text-right leading-tight">
                      <p className="text-xs font-bold text-slate-900 flex items-center gap-1 justify-end">
                        <UserCheck className="h-3.5 w-3.5 text-emerald-700" />
                        {user.name}
                      </p>
                      <p className="text-xs text-slate-600">{user.roleLabel}</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleLogout}
                      title="Cerrar sesión o cambiar de cuenta"
                      aria-label="Cerrar sesión"
                      className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
                    >
                      <LogOut className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#133863]"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Iniciar sesión UNAJ
                  </Link>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="print-reset-layout flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
