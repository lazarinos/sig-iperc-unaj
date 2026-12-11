import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const environment = await prisma.environment.findUnique({
      where: { code: code.toUpperCase() },
      include: {
        school: {
          include: {
            faculty: { include: { campus: true } },
          },
        },
        ipercRecords: {
          where: { archivedAt: null, status: "APROBADO" },
          orderBy: { riskScore: "desc" },
          take: 5,
        },
      },
    });

    if (!environment) {
      return NextResponse.json(
        { error: "Ambiente o laboratorio no encontrado." },
        { status: 404 }
      );
    }

    return NextResponse.json({ environment });
  } catch (error) {
    console.error("GET /api/ambientes/[code] error:", error);
    return NextResponse.json(
      { error: "Error buscando ambiente." },
      { status: 500 }
    );
  }
}
