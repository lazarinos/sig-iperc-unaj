import type { Prisma } from "@prisma/client";

/**
 * Generador atómico de códigos secuenciales dentro de una transacción Prisma.
 * Evita colisiones concurrentes y bloqueos permanentes tras archivado/eliminación.
 */
export async function nextSequentialCode(
  tx: Prisma.TransactionClient,
  prefix: "IPERC-UNAJ" | "CAPA" | "REP-UNAJ" | "INSP" | "CAP" | "ACTA-CSST" | "LEG"
): Promise<string> {
  const year = new Date().getFullYear();
  const key = prefix === "LEG" ? "LEG" : `${prefix}-${year}`;

  const seq = await tx.sequence.upsert({
    where: { key },
    create: { key, value: 1 },
    update: { value: { increment: 1 } },
  });

  return `${key}-${String(seq.value).padStart(3, "0")}`;
}
