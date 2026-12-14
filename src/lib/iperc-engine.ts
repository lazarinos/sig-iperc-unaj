/**
 * Motor Determinista IPERC — R.M. 050-2013-TR (Método 2, Perú)
 * Incluye validación metodológica ISO 45001:
 *  - No permite reducir la Severidad intrínseca sin Eliminación o Sustitución real.
 *  - Distingue Riesgo Residual Proyectado vs. Riesgo Efectivo Vigente (solo aplica
 *    residual cuando los controles/CAPAs han sido verificados en campo).
 */

import {
  projectToMatrix5x5,
  type Matrix5x5Projection,
} from "../domain/iso45001-methodology";

export type IndexValue = 1 | 2 | 3;

export type RiskLevel =
  | "TRIVIAL"
  | "TOLERABLE"
  | "MODERADO"
  | "IMPORTANTE"
  | "INTOLERABLE";

export interface IpercIndices {
  idxA: number; // Personas expuestas (1: 1-3, 2: 4-12, 3: >12)
  idxB: number; // Procedimientos existentes (1: satisfactorios, 2: parciales, 3: no existen)
  idxC: number; // Capacitación (1: entrenado, 2: parcial, 3: no entrenado)
  idxD: number; // Exposición al riesgo (1: esporádica, 2: eventual, 3: permanente)
  severity: number; // 1: Leve, 2: Dañino, 3: Extremadamente Dañino
}

export interface IpercEvaluation {
  idxA: IndexValue;
  idxB: IndexValue;
  idxC: IndexValue;
  idxD: IndexValue;
  probability: number; // 4..12
  severity: IndexValue;
  riskScore: number; // 4..36
  riskLevel: RiskLevel;
  isSignificant: boolean; // MODERADO, IMPORTANTE o INTOLERABLE requieren controles/CAPA
  actionGuidance: string;
  matrix5x5: Matrix5x5Projection; // Equivalencia cuantitativa 5x5 ISO 45001 (Umbral Crítico R >= 15)
}

function assertIndex(value: number, name: string): IndexValue {
  if (!Number.isInteger(value) || value < 1 || value > 3) {
    throw new RangeError(
      `${name} debe ser un entero entre 1 y 3 (recibido: ${value})`
    );
  }
  return value as IndexValue;
}

export function classifyRiskScore(score: number): RiskLevel {
  if (score < 4 || score > 36) {
    throw new RangeError(
      `El puntaje IPERC debe estar entre 4 y 36 (recibido: ${score})`
    );
  }
  if (score === 4) return "TRIVIAL";
  if (score <= 8) return "TOLERABLE";
  if (score <= 16) return "MODERADO";
  if (score <= 24) return "IMPORTANTE";
  return "INTOLERABLE";
}

export const RISK_LEVEL_META: Record<
  RiskLevel,
  {
    label: string;
    short: string;
    range: string;
    guidance: string;
    badgeClass: string;
    cellClass: string;
    barColor: string;
  }
> = {
  TRIVIAL: {
    label: "Trivial",
    short: "T",
    range: "4",
    guidance: "No se requiere acción específica. Mantener controles actuales.",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-300",
    cellClass: "bg-emerald-100 text-emerald-950 hover:bg-emerald-200",
    barColor: "#059669",
  },
  TOLERABLE: {
    label: "Tolerable",
    short: "TO",
    range: "5 – 8",
    guidance:
      "No se necesita mejorar la acción preventiva; considerar mejoras rentables y monitoreo periódico.",
    badgeClass: "bg-sky-50 text-sky-900 border-sky-300",
    cellClass: "bg-sky-100 text-sky-950 hover:bg-sky-200",
    barColor: "#0284c7",
  },
  MODERADO: {
    label: "Moderado",
    short: "MO",
    range: "9 – 16",
    guidance:
      "Hacer esfuerzos para reducir el riesgo en un periodo determinado. Planificar controles y CAPA.",
    badgeClass: "bg-amber-50 text-amber-900 border-amber-300",
    cellClass: "bg-amber-100 text-amber-950 hover:bg-amber-200",
    barColor: "#d97706",
  },
  IMPORTANTE: {
    label: "Importante",
    short: "IM",
    range: "17 – 24",
    guidance:
      "No debe comenzarse el trabajo/práctica hasta reducir el riesgo. Requiere controles prioritarios y supervisión CSST.",
    badgeClass: "bg-orange-50 text-orange-900 border-orange-300",
    cellClass: "bg-orange-200 text-orange-950 hover:bg-orange-300",
    barColor: "#ea580c",
  },
  INTOLERABLE: {
    label: "Intolerable",
    short: "IN",
    range: "25 – 36",
    guidance:
      "PARALIZACIÓN INMEDIATA. No iniciar ni continuar la actividad hasta reducir el riesgo con controles verificados.",
    badgeClass: "bg-rose-50 text-rose-900 border-rose-300",
    cellClass: "bg-rose-200 text-rose-950 hover:bg-rose-300",
    barColor: "#e11d48",
  },
};

export function evaluateIperc(input: IpercIndices): IpercEvaluation {
  const idxA = assertIndex(input.idxA, "Índice A (Personas expuestas)");
  const idxB = assertIndex(input.idxB, "Índice B (Procedimientos)");
  const idxC = assertIndex(input.idxC, "Índice C (Capacitación)");
  const idxD = assertIndex(input.idxD, "Índice D (Exposición)");
  const severity = assertIndex(input.severity, "Severidad (S)");

  const probability = idxA + idxB + idxC + idxD;
  const riskScore = probability * severity;
  const riskLevel = classifyRiskScore(riskScore);
  const isSignificant = riskScore >= 9;
  const matrix5x5 = projectToMatrix5x5({ probability, severity });

  return {
    idxA,
    idxB,
    idxC,
    idxD,
    probability,
    severity,
    riskScore,
    riskLevel,
    isSignificant,
    actionGuidance: RISK_LEVEL_META[riskLevel].guidance,
    matrix5x5,
  };
}

const NON_CONTROLS = new Set([
  "",
  "N/A",
  "NA",
  "NINGUNO",
  "NINGUNA",
  "NO APLICA",
  "SIN CONTROL",
  "SIN CONTROLES",
  "NINGUN CONTROL",
  "----",
  "---",
]);

export function hasRealControl(val?: string | null): boolean {
  const cleaned = (val ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
  if (cleaned.length < 5 || NON_CONTROLS.has(cleaned)) return false;
  if (
    cleaned.startsWith("NINGUN") ||
    cleaned.startsWith("NO APLICA") ||
    cleaned.startsWith("SIN CONTROL")
  ) {
    return false;
  }
  // Evita cadenas repetitivas tipo "xxxx" o "aaaa"
  if (/^(.)\1+$/.test(cleaned.replace(/\s/g, ""))) return false;
  return /[A-ZÁÉÍÓÚÑ0-9]{4,}/.test(cleaned);
}

/**
 * Valida coherencia metodológica ISO 45001 / R.M. 050-2013-TR del riesgo residual:
 *  1) El puntaje residual no puede superar al puntaje inicial.
 *  2) La Severidad (S) intrínseca del daño solo puede reducirse si existe
 *     Eliminación o Sustitución real (ingeniería/admin/EPP reducen Probabilidad).
 *  3) No se puede reducir la Probabilidad ni aprobar un riesgo INTOLERABLE
 *     sin declarar al menos un control real en la jerarquía de controles.
 */
export function validateResidualCoherence(params: {
  initial: IpercEvaluation;
  residual: IpercEvaluation;
  ctrlElimination?: string | null;
  ctrlSubstitution?: string | null;
  ctrlEngineering?: string | null;
  ctrlAdmin?: string | null;
  ctrlEpp?: string | null;
}): { ok: boolean; error?: string } {
  if (params.residual.riskScore > params.initial.riskScore) {
    return {
      ok: false,
      error: `El puntaje residual (${params.residual.riskScore}) no puede ser mayor que el puntaje inicial (${params.initial.riskScore}).`,
    };
  }

  const hasElimOrSub =
    hasRealControl(params.ctrlElimination) ||
    hasRealControl(params.ctrlSubstitution);

  if (params.residual.severity < params.initial.severity && !hasElimOrSub) {
    return {
      ok: false,
      error:
        "Regla metodológica ISO 45001: No puede reducir la Severidad (S) sin un control real de Eliminación o Sustitución. Los controles de ingeniería, administrativos y EPP reducen la Probabilidad (A+B+C+D).",
    };
  }

  const lowerControlsPassed =
    params.ctrlEngineering !== undefined ||
    params.ctrlAdmin !== undefined ||
    params.ctrlEpp !== undefined;

  if (lowerControlsPassed) {
    const hasAnyControl =
      hasElimOrSub ||
      hasRealControl(params.ctrlEngineering) ||
      hasRealControl(params.ctrlAdmin) ||
      hasRealControl(params.ctrlEpp);

    if (params.residual.probability < params.initial.probability && !hasAnyControl) {
      return {
        ok: false,
        error:
          "Regla metodológica R.M. 050-2013-TR: No puede reducir la Probabilidad residual sin definir al menos un control real en la Jerarquía de Controles.",
      };
    }

    if (params.initial.riskLevel === "INTOLERABLE" && !hasAnyControl) {
      return {
        ok: false,
        error:
          "Ley N.° 29783 / R.M. 050-2013-TR: Un peligro INTOLERABLE exige medidas de control reales documentadas en la Jerarquía de Controles (no puede quedar vacío o N/A).",
      };
    }
  }

  return { ok: true };
}

/**
 * Devuelve el riesgo EFECTIVO vigente de una fila IPERC:
 * Si residualActive=false (controles/CAPAs aún abiertos o sin verificar),
 * el riesgo real sigue siendo el riesgo inicial.
 */
export function getEffectiveRisk(record: {
  riskScore: number;
  riskLevel: string;
  resRiskScore: number;
  resRiskLevel: string;
  residualActive: boolean;
}): { score: number; level: RiskLevel } {
  if (record.residualActive) {
    return {
      score: record.resRiskScore,
      level: record.resRiskLevel as RiskLevel,
    };
  }
  return {
    score: record.riskScore,
    level: record.riskLevel as RiskLevel,
  };
}

export function calculateRiskReductionPct(
  initialScore: number,
  residualScore: number
): number {
  if (initialScore <= 0) return 0;
  const pct = ((initialScore - residualScore) / initialScore) * 100;
  return Math.max(0, Math.round(pct));
}

export type IpercStatus = "BORRADOR" | "EN_REVISION" | "OBSERVADO" | "APROBADO";

const ALLOWED_IPERC_REVIEW_TRANSITIONS: Record<IpercStatus, IpercStatus[]> = {
  BORRADOR: ["EN_REVISION", "OBSERVADO"],
  EN_REVISION: ["APROBADO", "OBSERVADO"],
  OBSERVADO: [], // Debe corregirse mediante edición (PUT) antes de volver a EN_REVISION
  APROBADO: ["OBSERVADO"], // Solo se reabre observando con motivo técnico documentado
};

/**
 * Máquina de estados estricta del ciclo de aprobación IPERC (ISO 45001).
 */
export function validateIpercTransition(
  current: IpercStatus,
  target: IpercStatus,
  reviewNote?: string | null
): { ok: boolean; error?: string } {
  if (current === target) {
    return { ok: false, error: `El registro IPERC ya se encuentra en estado ${current}.` };
  }

  const allowed = ALLOWED_IPERC_REVIEW_TRANSITIONS[current] ?? [];
  if (!allowed.includes(target)) {
    if (current === "OBSERVADO" && target === "APROBADO") {
      return {
        ok: false,
        error:
          "Una matriz OBSERVADA no puede aprobarse directamente: el responsable debe editarla y reenviarla a Revisión primero.",
      };
    }
    return {
      ok: false,
      error: `Transición IPERC no permitida: ${current} → ${target}.`,
    };
  }

  if (target === "OBSERVADO" && (!reviewNote || reviewNote.trim().length < 10)) {
    return {
      ok: false,
      error:
        "Para observar o reabrir una matriz IPERC debe registrar un sustento técnico (mín. 10 caracteres).",
    };
  }

  return { ok: true };
}

export const RM050_RUBRIC = {
  idxA: [
    { value: 1, label: "1 — De 1 a 3 personas" },
    { value: 2, label: "2 — De 4 a 12 personas" },
    { value: 3, label: "3 — Más de 12 personas" },
  ],
  idxB: [
    { value: 1, label: "1 — Existen, son satisfactorios y suficientes" },
    { value: 2, label: "2 — Existen parcialmente / no son suficientes" },
    { value: 3, label: "3 — No existen procedimientos" },
  ],
  idxC: [
    { value: 1, label: "1 — Personal entrenado, conoce y previene" },
    { value: 2, label: "2 — Parcialmente entrenado, no controla" },
    { value: 3, label: "3 — No entrenado, desconoce el peligro" },
  ],
  idxD: [
    { value: 1, label: "1 — Esporádica (al menos 1 vez al año / corto plazo)" },
    { value: 2, label: "2 — Eventual (al menos 1 vez al mes / intermitente)" },
    { value: 3, label: "3 — Permanente (al menos 1 vez al día / prolongado)" },
  ],
  severity: [
    { value: 1, label: "1 — Leve (sin incapacidad / disconfort)" },
    { value: 2, label: "2 — Dañino (incapacidad temporal / reversible)" },
    { value: 3, label: "3 — Extremadamente Dañino (permanente / fatal)" },
  ],
} as const;
