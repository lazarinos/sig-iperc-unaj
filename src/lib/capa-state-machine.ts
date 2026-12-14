/**
 * Máquina de Estados CAPA (Acciones Correctivas y Preventivas)
 * Combina la disciplina de transición de SMS-Hazard con el principio
 * "Instalación != Eficacia" de Autonomous-EHS-Management.
 */

export type CapaStatus = "ABIERTA" | "EN_PROGRESO" | "EN_VERIFICACION" | "CERRADA";

const ALLOWED_TRANSITIONS: Record<CapaStatus, CapaStatus[]> = {
  ABIERTA: ["EN_PROGRESO"],
  EN_PROGRESO: ["EN_VERIFICACION", "ABIERTA"],
  EN_VERIFICACION: ["CERRADA", "EN_PROGRESO"],
  CERRADA: ["ABIERTA"], // Reapertura auditable por recurrencia
};

export const CAPA_STATUS_META: Record<
  CapaStatus,
  { label: string; badgeClass: string; description: string }
> = {
  ABIERTA: {
    label: "Abierta",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    description: "Asignada al responsable, pendiente de ejecución.",
  },
  EN_PROGRESO: {
    label: "En Progreso",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    description: "Control en implementación en el laboratorio o área.",
  },
  EN_VERIFICACION: {
    label: "En Verificación",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    description: "Implementada; requiere verificación de eficacia por el CSST/SST.",
  },
  CERRADA: {
    label: "Cerrada y Verificada",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    description: "Eficacia verificada con evidencia en campo.",
  },
};

export function canTransitionCapa(from: CapaStatus, to: CapaStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function getNextCapaStates(from: CapaStatus): CapaStatus[] {
  return ALLOWED_TRANSITIONS[from] ?? [];
}

export interface CapaTransitionValidation {
  ok: boolean;
  error?: string;
}

export function validateCapaTransition(
  from: CapaStatus,
  to: CapaStatus,
  payload: {
    evidenceSummary?: string | null;
    effectivenessNote?: string | null;
    verifiedBy?: string | null;
  }
): CapaTransitionValidation {
  if (!canTransitionCapa(from, to)) {
    return {
      ok: false,
      error: `Transición no permitida de ${from} a ${to}.`,
    };
  }

  if (to === "EN_VERIFICACION") {
    const ev = (payload.evidenceSummary ?? "").trim();
    if (ev.length < 10) {
      return {
        ok: false,
        error: "Debe registrar evidencia de implementación (mín. 10 caracteres) antes de solicitar verificación.",
      };
    }
  }

  if (to === "CERRADA") {
    const note = (payload.effectivenessNote ?? "").trim();
    const verifier = (payload.verifiedBy ?? "").trim();
    if (note.length < 15) {
      return {
        ok: false,
        error: "Instalación ≠ Eficacia: registre una nota de verificación en campo (mín. 15 caracteres) para cerrar la CAPA.",
      };
    }
    if (!verifier) {
      return {
        ok: false,
        error: "Debe indicar el cargo o unidad verificadora autorizada (CSST / Especialista SST).",
      };
    }
  }

  return { ok: true };
}

export function isCapaOverdue(dueDate: Date | string, status: CapaStatus, now = new Date()): boolean {
  if (status === "CERRADA") return false;
  const due = typeof dueDate === "string" ? new Date(dueDate) : dueDate;
  return due.getTime() < now.getTime();
}
