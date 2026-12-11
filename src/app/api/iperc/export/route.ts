import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { getEffectiveRisk } from "@/lib/iperc-engine";
import { sanitizeExcelCell } from "@/lib/labels";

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
