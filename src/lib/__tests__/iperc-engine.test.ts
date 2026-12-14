import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  calculateRiskReductionPct,
  classifyRiskScore,
  evaluateIperc,
  getEffectiveRisk,
  validateIpercTransition,
  validateResidualCoherence,
} from "../iperc-engine";
import {
  canTransitionCapa,
  validateCapaTransition,
} from "../capa-state-machine";
import { sanitizeExcelCell } from "../labels";
import {
  computeInspectionMetrics,
  computeSafetyIndices,
} from "../safety-stats";
import {
  createSessionToken,
  hashPassword,
  verifyPasswordAsync,
  verifySessionToken,
} from "../auth";
import { checkRateLimit } from "../rate-limit";
import { flattenEnvironments } from "../structure-mappers";
import { UNAJ_HAZARD_CATALOG } from "../hazard-catalog";
import {
  CONTROL_HIERARCHY_SPECS,
  ISO45001_CRITICAL_THRESHOLD_5X5,
  OFFICIAL_CONSEQUENCES_CATALOG,
  projectToMatrix5x5,
} from "../../domain/iso45001-methodology";
import {
  CSST_GOVERNANCE_DEFAULTS,
  hasExplicitPersonalName,
  INSTITUTIONAL_ACCOUNTS,
} from "../../domain/institutional-identities";

describe("Motor Determinista IPERC — R.M. 050-2013-TR (Método 2)", () => {
  it("calcula correctamente P = A+B+C+D y NR = P * S en los 5 niveles", () => {
    const trivial = evaluateIperc({ idxA: 1, idxB: 1, idxC: 1, idxD: 1, severity: 1 });
    expect(trivial.probability).toBe(4);
    expect(trivial.riskScore).toBe(4);
    expect(trivial.riskLevel).toBe("TRIVIAL");
    expect(trivial.isSignificant).toBe(false);

    const tolerable = evaluateIperc({ idxA: 2, idxB: 2, idxC: 1, idxD: 1, severity: 1 });
    expect(tolerable.riskScore).toBe(6);
    expect(tolerable.riskLevel).toBe("TOLERABLE");

    const moderado = evaluateIperc({ idxA: 2, idxB: 2, idxC: 2, idxD: 2, severity: 2 });
    expect(moderado.riskScore).toBe(16);
    expect(moderado.riskLevel).toBe("MODERADO");
    expect(moderado.isSignificant).toBe(true);

    const importante = evaluateIperc({ idxA: 3, idxB: 2, idxC: 2, idxD: 3, severity: 2 });
    expect(importante.riskScore).toBe(20);
    expect(importante.riskLevel).toBe("IMPORTANTE");

    const intolerable = evaluateIperc({ idxA: 3, idxB: 3, idxC: 3, idxD: 3, severity: 3 });
    expect(intolerable.probability).toBe(12);
    expect(intolerable.riskScore).toBe(36);
    expect(intolerable.riskLevel).toBe("INTOLERABLE");
  });

  it("rechaza índices fuera de rango 1-3", () => {
    expect(() =>
      evaluateIperc({ idxA: 0, idxB: 1, idxC: 1, idxD: 1, severity: 1 })
    ).toThrow(RangeError);
    expect(() => classifyRiskScore(37)).toThrow(RangeError);
  });

  it("bloquea reducción ilegal de Severidad sin Eliminación o Sustitución (ISO 45001)", () => {
    const initial = evaluateIperc({ idxA: 3, idxB: 2, idxC: 2, idxD: 2, severity: 3 });
    const residualLowerS = evaluateIperc({ idxA: 2, idxB: 1, idxC: 1, idxD: 2, severity: 2 });

    const rejected = validateResidualCoherence({
      initial,
      residual: residualLowerS,
      ctrlElimination: "no aplica",
      ctrlSubstitution: "ninguna",
    });
    expect(rejected.ok).toBe(false);

    const accepted = validateResidualCoherence({
      initial,
      residual: residualLowerS,
      ctrlElimination: "N/A",
      ctrlSubstitution: "Sustituir reactivo corrosivo por alternativa inocua",
    });
    expect(accepted.ok).toBe(true);
  });

  it("reporta el riesgo inicial como efectivo mientras residualActive=false", () => {
    const pending = getEffectiveRisk({
      riskScore: 30,
      riskLevel: "INTOLERABLE",
      resRiskScore: 12,
      resRiskLevel: "MODERADO",
      residualActive: false,
    });
    expect(pending.score).toBe(30);
    expect(pending.level).toBe("INTOLERABLE");

    const verified = getEffectiveRisk({
      riskScore: 30,
      riskLevel: "INTOLERABLE",
      resRiskScore: 12,
      resRiskLevel: "MODERADO",
      residualActive: true,
    });
    expect(verified.score).toBe(12);
    expect(verified.level).toBe("MODERADO");
  });

  it("calcula reducción porcentual y sanitiza inyección de fórmulas Excel", () => {
    expect(calculateRiskReductionPct(30, 12)).toBe(60);
    expect(sanitizeExcelCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(sanitizeExcelCell("+1+1")).toBe("'+1+1");
    expect(sanitizeExcelCell("Control normal")).toBe("Control normal");
  });

  it("aplica máquina de estados estricta IPERC (impide aprobar OBSERVADO directamente)", () => {
    expect(validateIpercTransition("OBSERVADO", "APROBADO").ok).toBe(false);
    expect(validateIpercTransition("APROBADO", "EN_REVISION").ok).toBe(false);
    expect(validateIpercTransition("APROBADO", "OBSERVADO", "corto").ok).toBe(false);
    expect(
      validateIpercTransition(
        "APROBADO",
        "OBSERVADO",
        "Reapertura por incidente en laboratorio de química."
      ).ok
    ).toBe(true);
    expect(validateIpercTransition("EN_REVISION", "APROBADO").ok).toBe(true);
  });
});

describe("Máquina de Estados CAPA (Instalación != Eficacia)", () => {
  it("impide saltar directamente de ABIERTA a CERRADA", () => {
    expect(canTransitionCapa("ABIERTA", "CERRADA")).toBe(false);
    const res = validateCapaTransition("ABIERTA", "CERRADA", {
      effectivenessNote: "Nota larga de prueba verificada en campo",
      verifiedBy: "CSST UNAJ",
    });
    expect(res.ok).toBe(false);
  });

  it("exige evidencia para verificación y nota de eficacia para cierre", () => {
    expect(
      validateCapaTransition("EN_PROGRESO", "EN_VERIFICACION", {
        evidenceSummary: "Se instaló guarda metálica con microswitch.",
      }).ok
    ).toBe(true);
    expect(
      validateCapaTransition("EN_VERIFICACION", "CERRADA", {
        effectivenessNote: "Verificado en campo durante práctica sin obstrucciones.",
        verifiedBy: "Presidencia del CSST",
      }).ok
    ).toBe(true);
  });
});

describe("Estadísticas SST (R.M. 050-2013-TR) e Inspecciones", () => {
  it("calcula IF, IG e IA con la fórmula oficial de 1,000,000 HHT", () => {
    const idx = computeSafetyIndices({
      hoursWorked: 200_000,
      disablingInjuries: 1,
      daysLost: 4,
    });
    expect(idx.freqIndex).toBe(5);
    expect(idx.sevIndex).toBe(20);
    expect(idx.accIndex).toBe(0.1);
  });

  it("bloquea reducción de probabilidad sin controles reales y cadenas basura", () => {
    const initial = evaluateIperc({ idxA: 3, idxB: 3, idxC: 3, idxD: 3, severity: 3 });
    const residual = evaluateIperc({ idxA: 2, idxB: 1, idxC: 1, idxD: 2, severity: 3 });

    expect(
      validateResidualCoherence({
        initial,
        residual,
        ctrlElimination: "xxxx",
        ctrlSubstitution: "ninguno aplica",
        ctrlEngineering: "",
        ctrlAdmin: "N/A",
        ctrlEpp: "",
      }).ok
    ).toBe(false);

    expect(
      validateResidualCoherence({
        initial,
        residual,
        ctrlElimination: "N/A",
        ctrlSubstitution: "N/A",
        ctrlEngineering: "Guarda acrílica con microswitch de parada automática",
        ctrlAdmin: "",
        ctrlEpp: "",
      }).ok
    ).toBe(true);
  });

  it("incluye accidentes mortales (fatalities) en IF y carga 6,000 días perdidos en IG", () => {
    const idx = computeSafetyIndices({
      hoursWorked: 1_000_000,
      disablingInjuries: 0,
      daysLost: 0,
      fatalities: 1,
    });
    expect(idx.freqIndex).toBe(1);
    expect(idx.sevIndex).toBe(6000);
    expect(idx.accIndex).toBe(6);
  });

  it("calcula conformidad y hallazgos en checklist de inspección", () => {
    const res = computeInspectionMetrics([
      { item: "Extintores", status: "CONFORME" },
      { item: "Lavaojos", status: "NO_CONFORME" },
      { item: "Caldera", status: "NA" },
    ]);
    expect(res.conformityPct).toBe(50);
    expect(res.findingsCount).toBe(1);
    expect(res.status).toBe("CON_HALLAZGOS");
  });
});

describe("Seguridad Auth (HMAC + scrypt) y Rate Limiting", () => {
  it("firma, verifica y rechaza tokens alterados", () => {
    const token = createSessionToken("user_123");
    const parsed = verifySessionToken(token);
    expect(parsed?.uid).toBe("user_123");
    expect(verifySessionToken(`${token}tampered`)).toBeNull();
    expect(verifySessionToken("fake.token.that.has.more.than.32.characters")).toBeNull();
  });

  it("hashea contraseñas con sal única y verifica correctamente", async () => {
    const h1 = hashPassword("Unaj2026!");
    const h2 = hashPassword("Unaj2026!");
    expect(h1).not.toBe(h2);
    expect(await verifyPasswordAsync("Unaj2026!", h1)).toBe(true);
    expect(await verifyPasswordAsync("WrongPass", h1)).toBe(false);
  });

  it("aplica límite de tasa por clave", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(false);
  });
});

describe("Cumplimiento ISO 45001 (Matriz 5x5 Umbral Crítico R >= 15) y Neutralidad Institucional", () => {
  it("proyecta evaluaciones al modelo cuantitativo 5x5 con Umbral Crítico R >= 15", () => {
    const low = evaluateIperc({ idxA: 1, idxB: 1, idxC: 1, idxD: 1, severity: 1 });
    expect(low.matrix5x5.score5x5).toBe(1);
    expect(low.matrix5x5.probabilityLetter).toBe("E");
    expect(low.matrix5x5.requiresImmediateAction).toBe(false);

    const moderate = projectToMatrix5x5({ probability: 8, severity: 2 });
    expect(moderate.score5x5).toBe(12);
    expect(moderate.classification).toBe("MEDIO");
    expect(moderate.requiresImmediateAction).toBe(false);

    const critical = evaluateIperc({ idxA: 3, idxB: 2, idxC: 2, idxD: 2, severity: 3 });
    expect(critical.matrix5x5.score5x5).toBeGreaterThanOrEqual(
      ISO45001_CRITICAL_THRESHOLD_5X5
    );
    expect(critical.matrix5x5.classification).toBe("ALTO");
    expect(critical.matrix5x5.requiresImmediateAction).toBe(true);
  });

  it("mantiene jerarquía de 5 controles ISO 45001:8.1.2 y catálogo de consecuencias", () => {
    expect(CONTROL_HIERARCHY_SPECS).toHaveLength(5);
    expect(CONTROL_HIERARCHY_SPECS[0].canReduceSeverity).toBe(true);
    expect(CONTROL_HIERARCHY_SPECS[1].canReduceSeverity).toBe(true);
    expect(CONTROL_HIERARCHY_SPECS[2].canReduceSeverity).toBe(false);
    expect(OFFICIAL_CONSEQUENCES_CATALOG.length).toBeGreaterThanOrEqual(25);
    expect(UNAJ_HAZARD_CATALOG.length).toBeGreaterThanOrEqual(25);
  });

  it("aplana jerarquías Campus -> Facultad -> Escuela -> Ambiente sin duplicación (DRY)", () => {
    const flat = flattenEnvironments([
      {
        name: "Sede Central",
        faculties: [
          {
            code: "FCI",
            schools: [
              {
                name: "EP-ISS",
                environments: [{ id: "e1", code: "LAB-01", name: "Lab Software" }],
              },
            ],
          },
        ],
      },
    ]);
    expect(flat).toEqual([
      {
        id: "e1",
        code: "LAB-01",
        name: "Lab Software",
        schoolName: "EP-ISS",
        facultyCode: "FCI",
        campusName: "Sede Central",
      },
    ]);
  });

  it("garantiza cero nombres propios explícitos en cuentas SSOT y prisma/seed.ts", () => {
    for (const acc of INSTITUTIONAL_ACCOUNTS) {
      expect(hasExplicitPersonalName(acc.displayName)).toBe(false);
      expect(hasExplicitPersonalName(acc.email)).toBe(false);
      expect(hasExplicitPersonalName(acc.roleLabel)).toBe(false);
    }
    expect(hasExplicitPersonalName(CSST_GOVERNANCE_DEFAULTS.presidentRole)).toBe(false);
    expect(hasExplicitPersonalName(CSST_GOVERNANCE_DEFAULTS.secretaryRole)).toBe(false);

    const seedPath = path.resolve(process.cwd(), "prisma/seed.ts");
    const seedSource = fs.readFileSync(seedPath, "utf8");
    expect(hasExplicitPersonalName(seedSource)).toBe(false);
  });
});
