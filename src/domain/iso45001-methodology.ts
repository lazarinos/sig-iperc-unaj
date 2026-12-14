/**
 * Dominio Puro ISO 45001:2018 & Formato Institucional SG-SST-DI-003
 * Single Source of Truth (SSOT) para:
 *  - Parámetros cuantitativos 5x5 (R = Probabilidad x Severidad, escala 1..5, Umbral Crítico R >= 15)
 *  - Equivalencia con Formato Línea Base SG-SST-DI-003 (Probabilidad A..E, Clasificación Alto/Medio/Bajo)
 *  - Jerarquía de Controles ISO 45001:8.1.2 y orden de efectividad preventiva
 *  - Cadena causal SST (Peligro -> Riesgo -> Accidente/Enfermedad -> Daño -> Pérdida)
 *  - Catálogo oficial de Consecuencias (33 ítems estandarizados)
 *  - Ciclo de Validación y Seguimiento ISO 45001 (Monitoreo mensual, Objetivos trimestrales / Meta -30%, Revisión semestral)
 */

export const ISO45001_CRITICAL_THRESHOLD_5X5 = 15;
export const ISO45001_INCIDENT_REDUCTION_TARGET_PCT = 30;
export const SG_SST_FORMAT_CODE = "SG-SST-DI-003";

export type Scale1To5 = 1 | 2 | 3 | 4 | 5;
export type ProbabilityBandLetter = "A" | "B" | "C" | "D" | "E";
export type Matrix5x5Classification = "ALTO" | "MEDIO" | "BAJO";

export interface Matrix5x5Projection {
  probability5: Scale1To5;
  probabilityLetter: ProbabilityBandLetter;
  probabilityLabel: string;
  severity5: Scale1To5;
  severityLabel: string;
  score5x5: number; // 1..25 (R = P x S)
  classification: Matrix5x5Classification;
  requiresImmediateAction: boolean; // R >= 15 (Umbral Crítico ISO 45001)
}

const PROBABILITY_5_META: Record<
  Scale1To5,
  { letter: ProbabilityBandLetter; label: string }
> = {
  1: { letter: "E", label: "Prácticamente imposible que suceda" },
  2: { letter: "D", label: "Raro que suceda" },
  3: { letter: "C", label: "Podría suceder" },
  4: { letter: "B", label: "Ha sucedido" },
  5: { letter: "A", label: "Común / Frecuente" },
};

const SEVERITY_5_META: Record<Scale1To5, string> = {
  1: "Menor (sin incapacidad)",
  2: "Temporal leve",
  3: "Temporal incapacitante",
  4: "Permanente",
  5: "Mortalidad / Catastrófico",
};

/**
 * Proyecta de forma determinista y monótona la evaluación R.M. 050-2013-TR
 * (P in 4..12, S in 1..3) a la matriz cuantitativa 5x5 ISO 45001 (R = P x S in 1..25).
 * Preserva el invariante ISO 45001: S_5 depende exclusivamente de la Severidad intrínseca S.
 */
export function mapRm050ProbabilityTo5(probability: number): Scale1To5 {
  if (probability <= 4) return 1;
  if (probability === 5) return 2;
  if (probability <= 7) return 3;
  if (probability <= 9) return 4;
  return 5;
}

export function mapRm050SeverityTo5(severity: 1 | 2 | 3): Scale1To5 {
  if (severity === 1) return 1;
  if (severity === 2) return 3;
  return 5;
}

export function classifyMatrix5x5Score(score5x5: number): Matrix5x5Classification {
  if (score5x5 >= ISO45001_CRITICAL_THRESHOLD_5X5) return "ALTO";
  if (score5x5 >= 8) return "MEDIO";
  return "BAJO";
}

export function projectToMatrix5x5(params: {
  probability: number;
  severity: 1 | 2 | 3;
}): Matrix5x5Projection {
  const probability5 = mapRm050ProbabilityTo5(params.probability);
  const severity5 = mapRm050SeverityTo5(params.severity);
  const score5x5 = probability5 * severity5;
  const probMeta = PROBABILITY_5_META[probability5];

  return {
    probability5,
    probabilityLetter: probMeta.letter,
    probabilityLabel: probMeta.label,
    severity5,
    severityLabel: SEVERITY_5_META[severity5],
    score5x5,
    classification: classifyMatrix5x5Score(score5x5),
    requiresImmediateAction: score5x5 >= ISO45001_CRITICAL_THRESHOLD_5X5,
  };
}

export type ControlHierarchyKey =
  | "ELIMINACION"
  | "SUSTITUCION"
  | "INGENIERIA"
  | "ADMINISTRATIVO"
  | "EPP";

export interface ControlHierarchySpec {
  key: ControlHierarchyKey;
  priority: 1 | 2 | 3 | 4 | 5;
  title: string;
  shortTitle: string;
  effectivenessRefPct: number;
  canReduceSeverity: boolean;
  mechanism: string;
  examples: string;
}

export const CONTROL_HIERARCHY_SPECS: readonly ControlHierarchySpec[] = [
  {
    key: "ELIMINACION",
    priority: 1,
    title: "1. Eliminación",
    shortTitle: "Eliminación",
    effectivenessRefPct: 90,
    canReduceSeverity: true,
    mechanism: "Suprime el peligro desde el origen de manera definitiva.",
    examples: "Eliminar proceso peligroso, simulación digital previa, bancos a nivel de piso.",
  },
  {
    key: "SUSTITUCION",
    priority: 2,
    title: "2. Sustitución",
    shortTitle: "Sustitución",
    effectivenessRefPct: 70,
    canReduceSeverity: true,
    mechanism: "Reemplaza material, reactivo, equipo o proceso por otro de menor peligrosidad.",
    examples: "Reactivos menos tóxicos, fuentes 24V DC, pisos antideslizantes, cargas < 15 kg.",
  },
  {
    key: "INGENIERIA",
    priority: 3,
    title: "3. Controles de Ingeniería",
    shortTitle: "Controles de Ingeniería",
    effectivenessRefPct: 50,
    canReduceSeverity: false,
    mechanism: "Aísla el peligro mediante barreras físicas, ventilación, enclavamientos o protección colectiva.",
    examples: "Interruptores diferenciales 30 mA, guardas con microswitch, extracción localizada, líneas de vida.",
  },
  {
    key: "ADMINISTRATIVO",
    priority: 4,
    title: "4. Señalización, Alertas y Controles Administrativos",
    shortTitle: "Control Administrativo",
    effectivenessRefPct: 30,
    canReduceSeverity: false,
    mechanism: "Organiza el trabajo: procedimientos PETS/PETAR, rotación contra fatiga, capacitación y señalética.",
    examples: "Protocolos PETS, bloqueo LOTO, rotación de turnos, pausas activas, señalización normativa.",
  },
  {
    key: "EPP",
    priority: 5,
    title: "5. Equipo de Protección Personal (EPP Certificado)",
    shortTitle: "EPP Adecuado",
    effectivenessRefPct: 15,
    canReduceSeverity: false,
    mechanism: "Barrera individual directa certificada (ej. ISO 20345) complementaria a controles superiores.",
    examples: "Calzado y guantes certificados ISO 20345, respirador N95/P100, lentes herméticos, arnés.",
  },
] as const;

export const SST_CAUSAL_CHAIN = [
  { step: 1, label: "Peligro", detail: "Fuente o situación intrínseca capaz de causar daño" },
  { step: 2, label: "Riesgo", detail: "Probabilidad × Severidad de materialización del peligro" },
  { step: 3, label: "Evento", detail: "Accidente de trabajo o enfermedad ocupacional" },
  { step: 4, label: "Daño", detail: "Afectación a Personas, Propiedad o Procesos" },
  { step: 5, label: "Pérdida", detail: "Impacto humano, operativo, legal e institucional" },
] as const;

export const ISO45001_VALIDATION_PILLARS = [
  {
    id: "MONITOREO_MENSUAL",
    step: 1,
    title: "Monitoreo: Auditorías e Inspecciones Mensuales",
    normRef: "ISO 45001:9.1 / 9.2",
    cadence: "Mensual",
    description:
      "Inspecciones y auditorías periódicas estrictas para detectar desviaciones y activar CAPA oportunas.",
  },
  {
    id: "INDICADORES_TRIMESTRALES",
    step: 2,
    title: "Indicadores: Tasa de Accidentes vs. Objetivos Trimestrales",
    normRef: "ISO 45001:6.2 · Meta Preventiva ≥ 30%",
    cadence: "Trimestral",
    description:
      "Seguimiento de índices IF, IG, IA y reducción efectiva de riesgos frente a metas preventivas trimestrales.",
  },
  {
    id: "REVISION_SEMESTRAL",
    step: 3,
    title: "Actualización: Revisión Semestral y Vigencia Anual",
    normRef: "ISO 45001:6.1.2 · D.S. 002-2020-TR (< 1 año)",
    cadence: "Semestral / Anual",
    description:
      "Reevaluación cada 6 meses (y obligatoria < 1 año) o ante cambios de proceso, equipos o incidentes.",
  },
] as const;

export const OFFICIAL_CONSEQUENCES_CATALOG: readonly string[] = [
  "Muerte múltiple",
  "Muerte / Fatalidad",
  "Traumatismo encéfalo craneano (TEC) grave",
  "Traumatismo encéfalo craneano (TEC) moderado",
  "Traumatismo encéfalo craneano (TEC) leve",
  "Traumatismos múltiples / Politraumatismo",
  "Quemaduras térmicas, químicas o eléctricas",
  "Amputaciones traumáticas",
  "Heridas punzantes",
  "Heridas cortantes",
  "Herida contusa",
  "Lumbalgia / Sobreesfuerzo osteomuscular",
  "Silicosis",
  "Neumoconiosis / Afección respiratoria por polvo o fibras",
  "Intoxicaciones múltiples o agudas",
  "Laceraciones",
  "Irritación dérmica, ocular o respiratoria",
  "Contusiones",
  "Fracturas",
  "Luxaciones / Esguinces",
  "Infecciones por agentes biológicos",
  "Paraplejia",
  "Policontusiones",
  "Hipoacusia / Pérdida de capacidad auditiva",
  "Fatiga o pérdida de capacidad visual",
  "Estrés laboral / Fatiga y cansancio ocupacional",
  "Cuerpos extraños oculares o dérmicos",
] as const;
