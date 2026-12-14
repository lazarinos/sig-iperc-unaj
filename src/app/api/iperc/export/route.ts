import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { getEffectiveRisk, type IndexValue } from "@/lib/iperc-engine";
import { sanitizeExcelCell } from "@/lib/labels";
import {
  ISO45001_CRITICAL_THRESHOLD_5X5,
  projectToMatrix5x5,
  SG_SST_FORMAT_CODE,
} from "@/domain/iso45001-methodology";
import { CSST_GOVERNANCE_DEFAULTS } from "@/domain/institutional-identities";

const LEVEL_FILL: Record<string, string> = {
  INTOLERABLE: "FFFECDD3",
  IMPORTANTE: "FFFED7AA",
  MODERADO: "FFFEF3C7",
  TOLERABLE: "FFE0F2FE",
  TRIVIAL: "FFD1FAE5",
};

export async function GET(request: NextRequest) {
  const auth = await requireSession([
    "CSST_APROBADOR",
    "JEFE_LABORATORIO",
    "AUTORIDAD_SIG",
  ]);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const environmentId = searchParams.get("environmentId");
  const riskLevel = searchParams.get("riskLevel");
  const requestedStatus = searchParams.get("status");
  // Por defecto exporta registros APROBADOS (evita mezclar borradores en auditoría SUNAFIL);
  // CSST / Autoridad pueden solicitar ?status=ALL o un estado puntual.
  const canExportDrafts =
    auth.user.role === "CSST_APROBADOR" || auth.user.role === "AUTORIDAD_SIG";
  const statusFilter =
    requestedStatus === "ALL" && canExportDrafts
      ? undefined
      : requestedStatus && canExportDrafts
        ? requestedStatus
        : "APROBADO";

  try {
    const records = await prisma.ipercRecord.findMany({
      where: {
        archivedAt: null,
        ...(environmentId ? { environmentId } : {}),
        ...(riskLevel ? { riskLevel } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      },
      include: {
        environment: {
          include: {
            school: {
              include: { faculty: { include: { campus: true } } },
            },
          },
        },
        capas: {
          select: { code: true, title: true, status: true, responsible: true },
        },
      },
      orderBy: [{ riskScore: "desc" }, { code: "asc" }],
    });

    const wb = new ExcelJS.Workbook();
    wb.creator = "SIG-IPERC UNAJ";
    wb.created = new Date();

    const ws = wb.addWorksheet("Matriz IPERC RM050", {
      pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1 },
    });

    // Encabezado oficial R.M. 050-2013-TR
    ws.mergeCells("A1:AH1");
    ws.getCell("A1").value =
      "UNIVERSIDAD NACIONAL DE JULIACA (UNAJ) — MATRIZ IPERC (R.M. N° 050-2013-TR — MÉTODO 2)";
    ws.getCell("A1").font = { bold: true, size: 13, color: { argb: "FFFFFFFF" } };
    ws.getCell("A1").fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0B2545" },
    };
    ws.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };
    ws.getRow(1).height = 28;

    ws.mergeCells("A2:K2");
    ws.getCell("A2").value = "RAZÓN SOCIAL: Universidad Nacional de Juliaca · RUC: 20448536031";
    ws.mergeCells("L2:W2");
    ws.getCell("L2").value = "DOMICILIO: Av. Nueva Zelandia N° 631, Juliaca — Puno · CIIU: 8530";
    ws.mergeCells("X2:AH2");
    ws.getCell("X2").value = `EMISIÓN: ${new Date().toLocaleDateString("es-PE")} · LEY N° 29783 / D.S. 002-2020-TR`;
    ws.getRow(2).font = { size: 9, bold: true };
    ws.getRow(2).height = 20;

    const headers = [
      "Código",
      "Periodo",
      "Sede",
      "Facultad",
      "Escuela / Unidad",
      "Ambiente / Laboratorio",
      "Puesto de Trabajo",
      "Personal Vulnerable / Género",
      "Proceso",
      "Actividad",
      "Tarea",
      "Condición",
      "Cód. Peligro",
      "Peligro",
      "Riesgo / Evento",
      "Consecuencia",
      "Requisito Legal",
      "Controles Existentes",
      "A",
      "B",
      "C",
      "D",
      "P (A+B+C+D)",
      "S",
      "NR Inicial",
      "Nivel Inicial",
      "Jerarquía de Controles (Elim./Sust./Ing./Admin./EPP)",
      "A'",
      "B'",
      "C'",
      "D'",
      "P' Residual",
      "S' Residual",
      "NR Residual Proyectado / Efectivo",
    ];

    const headerRow = ws.addRow(headers);
    headerRow.font = { bold: true, size: 9, color: { argb: "FFFFFFFF" } };
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1E3A5F" },
      };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    });
    headerRow.height = 26;

    records.forEach((r, idx) => {
      const rowNum = idx + 4;
      const eff = getEffectiveRisk(r);
      const controlsJoined = [
        r.ctrlElimination && r.ctrlElimination !== "N/A"
          ? `1. Elim: ${r.ctrlElimination}`
          : "",
        r.ctrlSubstitution && r.ctrlSubstitution !== "N/A"
          ? `2. Sust: ${r.ctrlSubstitution}`
          : "",
        r.ctrlEngineering ? `3. Ing: ${r.ctrlEngineering}` : "",
        r.ctrlAdmin ? `4. Admin: ${r.ctrlAdmin}` : "",
        r.ctrlEpp ? `5. EPP: ${r.ctrlEpp}` : "",
      ]
        .filter(Boolean)
        .join(" | ");

      const row = ws.addRow([
        sanitizeExcelCell(r.code),
        sanitizeExcelCell(r.period),
        sanitizeExcelCell(r.environment.school.faculty.campus.name),
        sanitizeExcelCell(r.environment.school.faculty.name),
        sanitizeExcelCell(r.environment.school.name),
        sanitizeExcelCell(`${r.environment.code} - ${r.environment.name}`),
        sanitizeExcelCell(r.jobPosition),
        sanitizeExcelCell(r.vulnerableGroup),
        sanitizeExcelCell(r.processName),
        sanitizeExcelCell(r.activity),
        sanitizeExcelCell(r.task),
        sanitizeExcelCell(r.condition),
        sanitizeExcelCell(r.hazardCode),
        sanitizeExcelCell(r.hazardName),
        sanitizeExcelCell(r.riskEvent),
        sanitizeExcelCell(r.consequence),
        sanitizeExcelCell(r.legalRequirement),
        sanitizeExcelCell(r.existingControls),
        r.idxA,
        r.idxB,
        r.idxC,
        r.idxD,
        { formula: `SUM(S${rowNum}:V${rowNum})`, result: r.probability },
        r.severity,
        { formula: `W${rowNum}*X${rowNum}`, result: r.riskScore },
        sanitizeExcelCell(r.riskLevel),
        sanitizeExcelCell(controlsJoined),
        r.resIdxA,
        r.resIdxB,
        r.resIdxC,
        r.resIdxD,
        { formula: `SUM(AB${rowNum}:AE${rowNum})`, result: r.resProbability },
        r.resSeverity,
        r.residualActive
          ? { formula: `AF${rowNum}*AG${rowNum}`, result: r.resRiskScore }
          : sanitizeExcelCell(
              `VIGENTE ${eff.score} ${eff.level} (CAPA pend. · Proy. ${r.resRiskScore})`
            ),
      ]);

      row.font = { size: 9 };
      row.alignment = { vertical: "top", wrapText: true };

      const levelCell = row.getCell(26);
      levelCell.font = { bold: true, size: 9 };
      levelCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: LEVEL_FILL[r.riskLevel] ?? "FFFFFFFF" },
      };
    });

    // Bloque de firmas legales
    ws.addRow([]);
    const signRow = ws.addRow([
      "ELABORADO POR:",
      "Responsables de Laboratorio / Escuelas UNAJ",
      "",
      "",
      "REVISADO POR:",
      "Comité de Seguridad y Salud en el Trabajo (CSST UNAJ)",
      "",
      "",
      "APROBADO POR:",
      "Rectorado / Oficina de Gestión de la Calidad UNAJ",
    ]);
    signRow.font = { bold: true, size: 9 };

    ws.columns.forEach((col, i) => {
      col.width = i >= 18 && i <= 24 ? 10 : i >= 27 && i <= 30 ? 8 : 24;
    });

    // Hoja 2: Formato Institucional Línea Base SG-SST-DI-003 (ISO 45001 / Matriz 5x5 P x S)
    const wsBase = wb.addWorksheet(`Linea Base ${SG_SST_FORMAT_CODE}`, {
      pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1 },
    });

    wsBase.mergeCells("A1:T1");
    wsBase.getCell("A1").value =
      `IDENTIFICACIÓN DE PELIGROS, EVALUACIÓN DE RIESGOS Y MEDIDAS DE CONTROL — LÍNEA BASE (CÓDIGO: ${SG_SST_FORMAT_CODE} · VERSIÓN: 00 · ISO 45001:2018)`;
    wsBase.getCell("A1").font = { bold: true, size: 12, color: { argb: "FFFFFFFF" } };
    wsBase.getCell("A1").fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0B2545" },
    };
    wsBase.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };
    wsBase.getRow(1).height = 26;

    wsBase.mergeCells("A2:J2");
    wsBase.getCell("A2").value =
      `EQUIPO EVALUADOR (CARGOS): ${CSST_GOVERNANCE_DEFAULTS.evaluationTeam.join(" · ")}`;
    wsBase.mergeCells("K2:T2");
    wsBase.getCell("K2").value =
      `JERARQUÍA DE CONTROLES (1→5): 1. Eliminación | 2. Sustitución | 3. Ingeniería | 4. Señalización/Admin. | 5. EPP · UMBRAL CRÍTICO: R ≥ ${ISO45001_CRITICAL_THRESHOLD_5X5}`;
    wsBase.getRow(2).font = { size: 9, bold: true };
    wsBase.getRow(2).height = 20;

    const baseHeaders = [
      "Área / Ambiente",
      "Puesto de Trabajo",
      "Actividad",
      "Tarea",
      "Peligros",
      "Riesgos",
      "Consecuencias",
      "Nivel Prob. P (1-5)",
      "Nivel Sev. S (1-5)",
      "Clasificación Riesgo (P×S)",
      "1. Eliminación",
      "2. Sustitución",
      "3. Controles de Ingeniería",
      "4. Señalización y Control Admin.",
      "5. EPP Adecuado",
      "Reeval. P'",
      "Reeval. S'",
      "Reeval. P'×S'",
      "Acción de Mejora",
      "Cargo Responsable",
    ];

    const baseHeaderRow = wsBase.addRow(baseHeaders);
    baseHeaderRow.font = { bold: true, size: 9, color: { argb: "FFFFFFFF" } };
    baseHeaderRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1E3A5F" },
      };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    });
    baseHeaderRow.height = 26;

    const CLASS_5X5_FILL: Record<string, string> = {
      ALTO: "FFFECDD3",
      MEDIO: "FFFEF3C7",
      BAJO: "FFD1FAE5",
    };

    records.forEach((r) => {
      const init5 = projectToMatrix5x5({
        probability: r.probability,
        severity: r.severity as IndexValue,
      });
      const res5 = projectToMatrix5x5({
        probability: r.resProbability,
        severity: r.resSeverity as IndexValue,
      });
      const improvementText =
        r.capas.length > 0
          ? r.capas.map((c) => `${c.code}: ${c.title} (${c.status})`).join(" | ")
          : "Monitoreo mensual e inspección periódica ISO 45001";
      const responsibleCargo =
        r.capas[0]?.responsible ?? r.environment.responsible ?? r.assessedBy;

      const bRow = wsBase.addRow([
        sanitizeExcelCell(`${r.environment.code} — ${r.environment.name}`),
        sanitizeExcelCell(r.jobPosition),
        sanitizeExcelCell(r.activity),
        sanitizeExcelCell(r.task),
        sanitizeExcelCell(r.hazardName),
        sanitizeExcelCell(r.riskEvent),
        sanitizeExcelCell(r.consequence),
        `${init5.probability5} (${init5.probabilityLetter})`,
        init5.severity5,
        `${init5.score5x5} · ${init5.classification}${init5.requiresImmediateAction ? " (ACCIÓN INMEDIATA)" : ""}`,
        sanitizeExcelCell(r.ctrlElimination || "—"),
        sanitizeExcelCell(r.ctrlSubstitution || "—"),
        sanitizeExcelCell(r.ctrlEngineering || "—"),
        sanitizeExcelCell(r.ctrlAdmin || "—"),
        sanitizeExcelCell(r.ctrlEpp || "—"),
        `${res5.probability5} (${res5.probabilityLetter})`,
        res5.severity5,
        r.residualActive
          ? `${res5.score5x5} · ${res5.classification} (VERIFICADO)`
          : `${init5.score5x5} VIGENTE (Proy. ${res5.score5x5})`,
        sanitizeExcelCell(improvementText),
        sanitizeExcelCell(responsibleCargo),
      ]);

      bRow.font = { size: 9 };
      bRow.alignment = { vertical: "top", wrapText: true };

      const initCell = bRow.getCell(10);
      initCell.font = { bold: true, size: 9 };
      initCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: CLASS_5X5_FILL[init5.classification] ?? "FFFFFFFF" },
      };
    });

    wsBase.columns.forEach((col, i) => {
      col.width =
        i === 7 || i === 8 || i === 15 || i === 16 ? 12 : i === 9 || i === 17 ? 20 : 24;
    });

    const buffer = await wb.xlsx.writeBuffer();

    await prisma.auditLog
      .create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action: "EXPORT_IPERC",
          entityType: "IPERC",
          entityId: environmentId ?? "MATRIZ_INSTITUCIONAL",
          summary: `Exportó Excel oficial R.M. 050-2013-TR (${records.length} filas, estado: ${statusFilter ?? "TODOS"}).`,
        },
      })
      .catch(() => {});

    return new NextResponse(Buffer.from(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="Matriz_IPERC_UNAJ_RM050_Oficial.xlsx"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/iperc/export error:", error);
    return NextResponse.json(
      { error: "No se pudo generar el archivo Excel oficial." },
      { status: 500 }
    );
  }
}
