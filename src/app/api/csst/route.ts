import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { nextSequentialCode } from "@/lib/sequences";

const createMeetingSchema = z
  .object({
    sessionNumber: z.number().int().min(1),
    sessionType: z.enum(["ORDINARIA", "EXTRAORDINARIA"]).default("ORDINARIA"),
    meetingDate: z.coerce.date(),
    quorumCount: z.number().int().min(1),
    totalMembers: z.number().int().min(2).default(8),
    presidentName: z.string().min(3),
    secretaryName: z.string().min(3),
    agenda: z.string().min(8),
    agreements: z.string().min(8),
  })
  .refine((d) => d.quorumCount <= d.totalMembers, {
    message: "El quórum no puede superar al total de miembros del CSST.",
  })
  .refine((d) => d.quorumCount > d.totalMembers / 2, {
    message:
      "D.S. 005-2012-TR Art. 69: El quórum legal del CSST requiere la mitad más uno de sus miembros.",
  });

export async function GET() {
  try {
    const auth = await requireSession([
      "CSST_APROBADOR",
      "JEFE_LABORATORIO",
      "AUTORIDAD_SIG",
    ]);
    if (auth.error) return auth.error;

    const meetings = await prisma.csstMeeting.findMany({
      orderBy: { meetingDate: "desc" },
    });
    return NextResponse.json({ meetings });
  } catch (error) {
    console.error("GET /api/csst error:", error);
    return NextResponse.json(
      { error: "Error cargando actas del CSST." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireSession(["CSST_APROBADOR", "AUTORIDAD_SIG"]);
    if (auth.error) return auth.error;

    const body = await request.json().catch(() => null);
    const parsed = createMeetingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Complete los campos del acta del CSST.",
        },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const created = await prisma.$transaction(async (tx) => {
      const code = await nextSequentialCode(tx, "ACTA-CSST");
      const meeting = await tx.csstMeeting.create({
        data: {
          code,
          sessionNumber: d.sessionNumber,
          sessionType: d.sessionType,
          meetingDate: d.meetingDate,
          quorumCount: d.quorumCount,
          totalMembers: d.totalMembers,
          presidentName: d.presidentName,
          secretaryName: d.secretaryName,
          agenda: d.agenda,
          agreements: d.agreements,
          status: "BORRADOR",
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action: "CREATE_CSST_ACTA",
          entityType: "CSST",
          entityId: meeting.code,
          summary: `Registró Acta CSST ${meeting.code} (Sesión N° ${d.sessionNumber}, quórum ${d.quorumCount}/${d.totalMembers}).`,
        },
      });
      return meeting;
    });

    return NextResponse.json({ meeting: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/csst error:", error);
    return NextResponse.json(
      { error: "No se pudo registrar el acta CSST." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireSession(["CSST_APROBADOR", "AUTORIDAD_SIG"]);
    if (auth.error) return auth.error;

    const body = await request.json().catch(() => null);
    const id = typeof body?.id === "string" ? body.id : "";
    if (!id) {
      return NextResponse.json({ error: "ID de acta requerido." }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const meeting = await tx.csstMeeting.update({
        where: { id },
        data: { status: "APROBADA" },
      });
      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          actorRole: auth.user.role,
          action: "APPROVE_CSST_ACTA",
          entityType: "CSST",
          entityId: meeting.code,
          summary: `Aprobó Acta oficial del CSST ${meeting.code}.`,
        },
      });
      return meeting;
    });

    return NextResponse.json({ meeting: updated });
  } catch (error) {
    console.error("PATCH /api/csst error:", error);
    return NextResponse.json(
      { error: "No se pudo aprobar el acta CSST." },
      { status: 500 }
    );
  }
}
