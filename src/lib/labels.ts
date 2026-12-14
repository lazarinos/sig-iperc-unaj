/**
 * Etiquetas legibles en español (sin enums crudos en UI) y sanitización Excel.
 */
import { CONTROL_HIERARCHY_SPECS } from "../domain/iso45001-methodology";

export const CONDITION_LABELS: Record<string, string> = {
  RUTINARIA: "Rutinaria",
  NO_RUTINARIA: "No rutinaria",
  EMERGENCIA: "Emergencia",
};

export const CATEGORY_LABELS: Record<string, string> = {
  SEGURIDAD: "Seguridad",
  FISICO: "Físico",
  QUIMICO: "Químico",
  BIOLOGICO: "Biológico",
  ERGONOMICO: "Ergonómico",
  PSICOSOCIAL: "Psicosocial",
  EMERGENCIA: "Emergencia",
};

export const IPERC_STATUS_LABELS: Record<
  string,
  { label: string; badgeClass: string }
> = {
  BORRADOR: {
    label: "Borrador",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
  },
  EN_REVISION: {
    label: "En revisión CSST",
    badgeClass: "bg-amber-50 text-amber-900 border-amber-300",
  },
  OBSERVADO: {
    label: "Observado (Corregir)",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-300",
  },
  APROBADO: {
    label: "Aprobado CSST",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-300",
  },
};

export const HIERARCHY_LABELS: Record<string, string> = Object.fromEntries(
  CONTROL_HIERARCHY_SPECS.map((spec) => [spec.key, spec.title])
);

export const INCIDENT_TYPE_LABELS: Record<string, string> = {
  CONDICION_SUBESTANDAR: "Condición insegura",
  ACTO_SUBESTANDAR: "Acto inseguro",
  CUASI_ACCIDENTE: "Cuasi-accidente",
  INCIDENTE: "Incidente",
  ACCIDENTE_LEVE: "Accidente leve",
  EMERGENCIA: "Emergencia",
};

export const INCIDENT_STATUS_LABELS: Record<
  string,
  { label: string; badgeClass: string }
> = {
  REPORTADO: {
    label: "Reportado",
    badgeClass: "bg-amber-50 text-amber-900 border-amber-300",
  },
  EN_EVALUACION: {
    label: "En investigación",
    badgeClass: "bg-blue-50 text-blue-800 border-blue-300",
  },
  EN_ACCION: {
    label: "En acción (CAPA)",
    badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-300",
  },
  CERRADO: {
    label: "Cerrado",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-300",
  },
};

export const REPORTER_ROLE_LABELS: Record<string, string> = {
  ESTUDIANTE: "Estudiante",
  DOCENTE: "Docente",
  TECNICO_LAB: "Técnico de laboratorio",
  ADMINISTRATIVO: "Administrativo",
};

export const DOC_STATUS_LABELS: Record<
  string,
  { label: string; badgeClass: string }
> = {
  BORRADOR: {
    label: "Borrador",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
  },
  EN_APROBACION: {
    label: "En aprobación CSST",
    badgeClass: "bg-amber-50 text-amber-900 border-amber-300",
  },
  VIGENTE: {
    label: "Vigente",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-300",
  },
  OBSOLETO: {
    label: "Obsoleto",
    badgeClass: "bg-slate-200 text-slate-600 border-slate-300",
  },
};

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  LOGIN: "Inicio de sesión",
  LOGOUT: "Cierre de sesión",
  LOGIN_FAILED: "Intento fallido",
  CREATE_IPERC: "Creó IPERC",
  UPDATE_IPERC: "Editó IPERC",
  SUBMIT_IPERC: "Envió IPERC a revisión",
  CLONE_IPERC: "Clonó IPERC",
  APPROVE_IPERC: "Aprobó IPERC",
  OBSERVE_IPERC: "Observó IPERC",
  ARCHIVE_IPERC: "Archivó IPERC",
  EXPORT_IPERC: "Exportó Excel Oficial",
  CREATE_CAPA: "Creó CAPA",
  TRANSITION_CAPA: "Avanzó CAPA",
  VERIFY_CAPA: "Verificó y cerró CAPA",
  CREATE_INCIDENT: "Registró reporte",
  CREATE_INCIDENT_QR: "Reporte vía QR",
  UPDATE_INCIDENT: "Investigó/actualizó reporte",
  CREATE_DOC: "Registró documento",
  APPROVE_DOC: "Aprobó documento",
  OBSOLETE_DOC: "Marcó obsoleto",
  CREATE_INSPECTION: "Registró inspección",
  CREATE_TRAINING: "Registró capacitación",
  COMPLETE_TRAINING: "Ejecutó capacitación",
  UPDATE_LEGAL: "Evaluó requisito legal",
  CREATE_LEGAL: "Registró requisito legal",
  CREATE_CSST_ACTA: "Emitió acta CSST",
  APPROVE_CSST_ACTA: "Aprobó acta CSST",
  RECORD_STATS: "Registró estadística SST",
};

/**
 * Mitiga Excel Formula Injection (CSV/XLSX) prefijando con apóstrofe
 * cualquier texto que inicie con caracteres interpretables como fórmula.
 */
export function sanitizeExcelCell(value: string | null | undefined): string {
  const s = (value ?? "").trim();
  if (!s) return "";
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}
