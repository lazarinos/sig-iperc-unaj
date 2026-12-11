import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireSession } from "@/lib/auth";

const createDocSchema = z.object({
  code: z.string().min(4),
  title: z.string().min(5),
  level: z.enum([
    "L1_MANUAL",
    "L2_POLITICA",
    "L3_PROCEDIMIENTO",
    "L4_PROTOCOLO_PETS",
    "L5_REGISTRO",
  ]),
  version: z.string().default("R01"),
  area: z.string().min(2),
  isoClause: z.string().min(3),
  summary: z.string().min(8),
  reviewDate: z.coerce.date(),
  fileName: z.string().optional().nullable(),
});

export async function GET() {
  try {
    const session = await getSessionUser();
    const isInternalStaff =
      session !== null &&
      (session.role === "CSST_APROBADOR" ||
        session.role === "JEFE_LABORATORIO" ||
        session.role === "AUTORIDAD_SIG");

    const documents = await prisma.sigDocument.findMany({
      where: isInternalStaff ? undefined : { status: "VIGENTE" },
      orderBy: [{ level: "asc" }, { code: "asc" }],
    });
    return NextResponse.json({ documents });
  } catch (error) {
    console.error("GET /api/documentos error:", error);
    return NextResponse.json(
      { error: "Error cargando documentos del SIG." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireSession([
      "CSST_APROBADOR",
      "JEFE_LABORATORIO",
      "AUTORIDAD_SIG",
    ]);
    if (auth.error) return auth.error;

    const body = await request.json().catch(() => null);
    const parsed = createDocSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos para el documento SIG." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const code = d.code.toUpperCase().trim();

    const created = await prisma.$transaction(async (tx) => {
      const exists = await tx.sigDocument.findUnique({ where: { code } });
      if (exists) {
        return null;
      }
      const doc = await tx.sigDocument.create({
        data: {
          code,
          title: d.title,
          level: d.level,
          version: d.version,
          area: d.area,
          isoClause: d.isoClause,
          status: "EN_APROBACION",
          owner: auth.user.name,
          summary: d.summary,
          reviewDate: d.reviewDate,
          fileName: d.fileName || null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action: "CREATE_DOC",
          entityType: "DOCUMENTO",
          entityId: doc.code,
          summary: `Registró documento controlado ${doc.code} (${doc.version}): ${doc.title}.`,
        },
      });

      return doc;
    });

    if (!created) {
      return NextResponse.json(
        { error: `El código documental ${code} ya existe. Use otra numeración o versión.` },
        { status: 409 }
      );
    }

    return NextResponse.json({ document: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/documentos error:", error);
    return NextResponse.json(
      { error: "No se pudo registrar el documento." },
      { status: 500 }
    );
  }
}
