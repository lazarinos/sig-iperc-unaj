import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { nextSequentialCode } from "@/lib/sequences";

const createLegalSchema = z.object({
  normName: z.string().min(3),
  article: z.string().min(2),
  category: z.enum([
    "SST_GENERAL",
    "BIOSEGURIDAD",
    "EMERGENCIA",
    "ERGONOMIA",
    "AMBIENTAL",
    "SUNEDU_CBC",
  ]),
  requirement: z.string().min(8),
  applicableArea: z.string().min(2),
  complianceStatus: z.enum(["CUMPLE", "PARCIAL", "NO_CUMPLE"]).default("PARCIAL"),
  evidence: z.string().optional().default(""),
  responsible: z.string().min(2),
  nextReviewDate: z.coerce.date(),
});

const patchLegalSchema = z.object({
  id: z.string().min(1),
  complianceStatus: z.enum(["CUMPLE", "PARCIAL", "NO_CUMPLE"]),
  evidence: z.string().min(5),
});

export async function GET() {
  try {
    const auth = await requireSession([
      "CSST_APROBADOR",
      "JEFE_LABORATORIO",
      "AUTORIDAD_SIG",
    ]);
    if (auth.error) return auth.error;

    const requirements = await prisma.legalRequirement.findMany({
      orderBy: [{ complianceStatus: "desc" }, { code: "asc" }],
    });
    return NextResponse.json({ requirements });
  } catch (error) {
    console.error("GET /api/legal error:", error);
    return NextResponse.json(
      { error: "Error cargando matriz legal." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireSession(["CSST_APROBADOR", "AUTORIDAD_SIG"]);
    if (auth.error) return auth.error;

    const body = await request.json().catch(() => null);
    const parsed = createLegalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Complete los campos del requisito legal." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const created = await prisma.$transaction(async (tx) => {
      const code = await nextSequentialCode(tx, "LEG");
      const req = await tx.legalRequirement.create({
        data: {
          code,
          normName: d.normName,
          article: d.article,
          category: d.category,
          requirement: d.requirement,
          applicableArea: d.applicableArea,
          complianceStatus: d.complianceStatus,
          evidence: d.evidence || null,
          responsible: d.responsible,
          nextReviewDate: d.nextReviewDate,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action: "UPDATE_LEGAL",
          entityType: "LEGAL",
          entityId: req.code,
          summary: `Registró requisito legal ${req.code} (${req.normName} — ${req.complianceStatus}).`,
        },
      });
      return req;
    });

    return NextResponse.json({ requirement: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/legal error:", error);
    return NextResponse.json(
      { error: "No se pudo registrar el requisito legal." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireSession(["CSST_APROBADOR", "AUTORIDAD_SIG"]);
    if (auth.error) return auth.error;

    const body = await request.json().catch(() => null);
    const parsed = patchLegalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Ingrese el estado de cumplimiento y evidencia (mín. 5 caracteres)." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      const req = await tx.legalRequirement.update({
        where: { id: d.id },
        data: {
          complianceStatus: d.complianceStatus,
          evidence: d.evidence,
          lastEvaluatedAt: new Date(),
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action: "UPDATE_LEGAL",
          entityType: "LEGAL",
          entityId: req.code,
          summary: `Evaluó ${req.code} (${req.normName}) → ${d.complianceStatus}.`,
        },
      });
      return req;
    });

    return NextResponse.json({ requirement: updated });
  } catch (error) {
    console.error("PATCH /api/legal error:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el requisito legal." },
      { status: 500 }
    );
  }
}
