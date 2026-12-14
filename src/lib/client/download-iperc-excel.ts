/**
 * Servicio cliente de descarga de Matriz IPERC Oficial (.xlsx) — DRY & SoC.
 * Incluye ambas hojas normativas: R.M. 050-2013-TR (Método 2) y Línea Base SG-SST-DI-003.
 */

export async function downloadOfficialIpercExcel(params?: {
  exportUrl?: string;
  filename?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const url = params?.exportUrl ?? "/api/iperc/export";
  const filename = params?.filename ?? "Matriz_IPERC_Oficial_ISO45001.xlsx";

  try {
    const res = await fetch(url);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return {
        ok: false,
        error: data.error ?? "No se pudo exportar el archivo Excel oficial.",
      };
    }
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(objectUrl);
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Error de conexión al exportar la matriz Excel oficial.",
    };
  }
}
