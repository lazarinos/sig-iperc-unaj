import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const campuses = await prisma.campus.findMany({
      include: {
        faculties: {
          include: {
            schools: {
              include: {
                environments: {
                  include: {
                    ipercRecords: {
                      where: { archivedAt: null },
                      select: {
                        id: true,
                        riskLevel: true,
                        riskScore: true,
                        resRiskScore: true,
                        residualActive: true,
                        status: true,
                      },
                    },
                    incidents: {
                      select: {
                        id: true,
                        status: true,
                        severity: true,
                      },
                    },
                  },
                  orderBy: { code: "asc" },
                },
              },
              orderBy: { name: "asc" },
            },
          },
          orderBy: { code: "asc" },
        },
      },
      orderBy: { code: "asc" },
    });

    return NextResponse.json({ campuses });
  } catch (error) {
    console.error("Estructura API error:", error);
    return NextResponse.json(
      { error: "Error cargando la estructura institucional UNAJ." },
      { status: 500 }
    );
  }
}
