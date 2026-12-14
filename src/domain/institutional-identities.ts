import type { UserRole } from "../lib/auth";

/**
 * Single Source of Truth (SSOT) de Identidades Institucionales por Cargo.
 * Regla de privacidad y neutralidad institucional:
 * Ningún registro, usuario demo, acta, aprobación o exportación utiliza nombres
 * propios de personas naturales; toda trazabilidad se asocia a cargos, órganos
 * o unidades orgánicas oficiales.
 */

export interface InstitutionalAccountSpec {
  key: "CSST" | "LAB_FCI" | "TALLER_FPI" | "CALIDAD" | "COMUNIDAD";
  email: string;
  displayName: string;
  role: UserRole;
  roleLabel: string;
  department: string;
  demoDescription: string;
}

export const INSTITUTIONAL_ACCOUNTS: readonly InstitutionalAccountSpec[] = [
  {
    key: "CSST",
    email: "csst@unaj.edu.pe",
    displayName: "Presidencia del CSST",
    role: "CSST_APROBADOR",
    roleLabel: "CSST / Especialista SST",
    department: "Comité de Seguridad y Salud en el Trabajo",
    demoDescription:
      "Acceso integral: aprueba matrices IPERC, verifica eficacia CAPA, actas CSST y auditoría.",
  },
  {
    key: "LAB_FCI",
    email: "lab.fci@unaj.edu.pe",
    displayName: "Jefatura de Laboratorio FCI",
    role: "JEFE_LABORATORIO",
    roleLabel: "Responsable de Laboratorio (FCI)",
    department: "Facultad de Ciencias de la Ingeniería",
    demoDescription:
      "Elabora y actualiza matrices IPERC, ejecuta inspecciones y registra evidencias CAPA.",
  },
  {
    key: "TALLER_FPI",
    email: "taller.fpi@unaj.edu.pe",
    displayName: "Jefatura de Taller FPI",
    role: "JEFE_LABORATORIO",
    roleLabel: "Responsable de Taller (FPI)",
    department: "Facultad de Ingeniería de Procesos Industriales",
    demoDescription:
      "Gestiona matrices operativas de talleres y plantas piloto, levantando observaciones CSST.",
  },
  {
    key: "CALIDAD",
    email: "calidad@unaj.edu.pe",
    displayName: "Dirección de Gestión de la Calidad",
    role: "AUTORIDAD_SIG",
    roleLabel: "Autoridad SIG / Calidad Universitaria",
    department: "Oficina de Gestión de la Calidad",
    demoDescription:
      "Supervisión ejecutiva ISO 45001, matriz legal, desempeño trimestral, actas y bitácora.",
  },
  {
    key: "COMUNIDAD",
    email: "comunidad@unaj.edu.pe",
    displayName: "Representación Estudiantil y Comunidad",
    role: "COMUNIDAD",
    roleLabel: "Comunidad Universitaria",
    department: "Estamentos Universitarios (Ley N° 29783 Art. 19.d)",
    demoDescription:
      "Consulta matrices IPERC aprobadas (D.S. 005-2012-TR Art. 32.c), protocolos y reporta peligros.",
  },
] as const;

export const CSST_GOVERNANCE_DEFAULTS = {
  presidentRole: "Presidencia del CSST",
  secretaryRole: "Secretaría Técnica del CSST",
  evaluationTeam: [
    "Alta Dirección / Comisión Institucional",
    "Representación del Comité de SST (CSST)",
    "Representación de Trabajadores y Usuarios de Área",
  ],
} as const;

/**
 * Patrón de verificación automatizada para garantizar que ningún dato semilla,
 * cuenta institucional o catálogo incluya títulos nominales o nombres propios.
 */
const EXPLICIT_PERSON_NAME_PATTERNS: readonly RegExp[] = [
  /\b(Dra\.|Dr\.|Blga\.|Mg\.|Econ\.|Téc\.)\s+[A-ZÁÉÍÓÚÑ]/,
  /\bLic\.\s+Nut\./i,
  /\bEst\.\s+[A-ZÁÉÍÓÚÑ]/,
  /\bIng\.\s+(?!Ambiental|en\s+Energ|de\s+Software|Mecatr|en\s+Industrias|Textil|Industrial|Energ)[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+/,
  /\b(Roberto|Carmen\s+Rosa|Wilber|Elena|Luz\s+Clarita|Jhonatan|José\s+Luis|Pineda|Quispe|Mamani|Huanca|Paredes|Choquehuanca|Condori|Ccama|Sucasaca|Calsina|Ticona|Calcina|Coila)\b/i,
];

export function hasExplicitPersonalName(value: string): boolean {
  return EXPLICIT_PERSON_NAME_PATTERNS.some((rx) => rx.test(value));
}
