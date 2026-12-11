/**
 * Fórmulas deterministas de Estadísticas SST — R.M. N° 050-2013-TR (Perú)
 * y cálculo de conformidad en Inspecciones Internas.
 */

export interface SafetyStatInput {
  hoursWorked: number;
  disablingInjuries: number;
  daysLost: number;
  fatalities?: number;
}

export interface SafetyIndices {
  freqIndex: number; // IF = ((Accidentes incapacitantes + mortales) * 1,000,000) / HHT
  sevIndex: number;  // IG = ((Días perdidos + mortales * 6,000) * 1,000,000) / HHT
  accIndex: number;  // IA = (IF * IG) / 1,000
}

/**
 * R.M. N° 050-2013-TR / ANSI Z16.1:
 * Cada accidente mortal suma al numerador del Índice de Frecuencia (IF)
 * y carga 6,000 días perdidos en el Índice de Gravedad (IG).
 */
export const FATALITY_DAYS_LOST_CHARGE = 6_000;

export function computeSafetyIndices(input: SafetyStatInput): SafetyIndices {
  if (input.hoursWorked <= 0) {
    return { freqIndex: 0, sevIndex: 0, accIndex: 0 };
  }
  const fatalities = Math.max(0, input.fatalities ?? 0);
  const totalInjuries = input.disablingInjuries + fatalities;
  const totalDaysLost = input.daysLost + fatalities * FATALITY_DAYS_LOST_CHARGE;

  const freq = (totalInjuries * 1_000_000) / input.hoursWorked;
  const sev = (totalDaysLost * 1_000_000) / input.hoursWorked;
  const acc = (freq * sev) / 1_000;

  return {
    freqIndex: Math.round(freq * 100) / 100,
    sevIndex: Math.round(sev * 100) / 100,
    accIndex: Math.round(acc * 100) / 100,
  };
}

export interface ChecklistItem {
  item: string;
  status: "CONFORME" | "NO_CONFORME" | "NA";
  observation?: string;
}

export function computeInspectionMetrics(items: ChecklistItem[]): {
  conformityPct: number;
  findingsCount: number;
  status: "CONFORME" | "CON_HALLAZGOS";
} {
  const applicable = items.filter((i) => i.status !== "NA");
  const conformes = applicable.filter((i) => i.status === "CONFORME").length;
  const findingsCount = applicable.filter((i) => i.status === "NO_CONFORME").length;
  const conformityPct =
    applicable.length === 0 ? 100 : Math.round((conformes / applicable.length) * 100);

  return {
    conformityPct,
    findingsCount,
    status: findingsCount > 0 ? "CON_HALLAZGOS" : "CONFORME",
  };
}

export const INSPECTION_TEMPLATES: Record<
  "PROGRAMADA" | "BIOSEGURIDAD_RC_SBQR" | "EMERGENCIA" | "PRE_OPERACIONAL",
  { label: string; items: string[] }
> = {
  PROGRAMADA: {
    label: "Inspección General de Laboratorio / Taller",
    items: [
      "Orden y limpieza 5S en pasillos y mesas de trabajo",
      "Señalización de seguridad y Mapa de Riesgos visible (Ley 29783)",
      "Tablero eléctrico rotulado con interruptores diferenciales operativos",
      "Uso efectivo de EPP obligatorio por docentes y estudiantes",
      "Matriz IPERC y PETS del ambiente exhibidos y vigentes",
    ],
  },
  BIOSEGURIDAD_RC_SBQR: {
    label: "Bioseguridad y Reactivos Químicos (Comité RC-SBQR)",
    items: [
      "Campana extractora de gases con tiro operativo y mantenimiento vigente",
      "Ducha de emergencia y lavaojos despejados con caudal continuo",
      "Reactivos rotulados según SGA y Hojas FDS/MSDS accesibles",
      "Almacenamiento compatible de ácidos, bases e inflamables",
      "Segregación correcta de residuos peligrosos / biocontaminados",
    ],
  },
  EMERGENCIA: {
    label: "Equipos de Emergencia y Evacuación (INDECI)",
    items: [
      "Extintores con carga vigente, manómetro en verde y sin obstrucciones",
      "Luces de emergencia operativas ante corte eléctrico",
      "Rutas de evacuación y puertas de salida libres sin candados",
      "Botiquín de primeros auxilios abastecido y sin insumos vencidos",
      "Alarma sonora / detectores de humo o GLP operativos",
    ],
  },
  PRE_OPERACIONAL: {
    label: "Checklist Pre-Operacional de Maquinaria / Planta Piloto",
    items: [
      "Guardas fijas y paradas de emergencia (botón seta) operativas",
      "Ausencia de fugas de vapor, gas o lubricantes en piso",
      "Manómetros y válvulas de alivio calibrados dentro de vigencia",
      "Personal sin prendas sueltas, anillos o cabello suelto",
    ],
  },
};
