import type { NextRequest } from "next/server";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import { requireHospitalSession } from "@/lib/hospitalScope";
import { prisma } from "@/lib/prisma";
import { publishBedUpdate } from "@/lib/realtime";
import { updateBedsSchema } from "@/lib/validators";

async function loadHospitalBedsPayload(hospitalId: string) {
  const [bedTypes, rows, logs] = await Promise.all([
    prisma.bedType.findMany({
      orderBy: { displayOrder: "asc" },
      select: { id: true, slug: true, name: true, displayOrder: true },
    }),
    prisma.hospitalBed.findMany({
      where: { hospitalId },
      select: {
        bedTypeId: true,
        totalBeds: true,
        availableBeds: true,
        updatedAt: true,
      },
    }),
    prisma.bedUpdateLog.findMany({
      where: { hospitalId },
      orderBy: { changedAt: "desc" },
      take: 10,
      select: {
        id: true,
        previousTotal: true,
        newTotal: true,
        previousAvailable: true,
        newAvailable: true,
        changedAt: true,
        bedType: { select: { name: true } },
      },
    }),
  ]);

  const byType = new Map(rows.map((r) => [r.bedTypeId, r]));

  const beds = bedTypes.map((bt) => {
    const match = byType.get(bt.id);
    return {
      bedTypeId: bt.id,
      slug: bt.slug,
      name: bt.name,
      displayOrder: bt.displayOrder,
      totalBeds: match?.totalBeds ?? 0,
      availableBeds: match?.availableBeds ?? 0,
      updatedAt: match ? match.updatedAt.toISOString() : null,
    };
  });

  const recentLogs = logs.map((l) => ({
    id: l.id,
    bedTypeName: l.bedType.name,
    previousTotal: l.previousTotal,
    newTotal: l.newTotal,
    previousAvailable: l.previousAvailable,
    newAvailable: l.newAvailable,
    changedAt: l.changedAt.toISOString(),
  }));

  return { beds, recentLogs };
}

export async function GET() {
  try {
    const scope = await requireHospitalSession();
    if (scope.errorResponse) return scope.errorResponse;

    const payload = await loadHospitalBedsPayload(scope.hospital.id);
    return jsonOk(
      {
        hospital: scope.hospital,
        ...payload,
      },
      200
    );
  } catch (err) {
    console.error(
      "GET /api/hospital/me/beds error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to load hospital bed counts", 500);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const scope = await requireHospitalSession();
    if (scope.errorResponse) return scope.errorResponse;

    const body = await parseJsonBody(req);
    if (body === null) {
      return jsonError("Invalid JSON request body", 400);
    }

    const parsed = updateBedsSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const bedTypeIds = parsed.data.beds.map((b) => b.bedTypeId);
    const validTypes = await prisma.bedType.findMany({
      where: { id: { in: bedTypeIds } },
      select: { id: true },
    });
    const validSet = new Set(validTypes.map((t) => t.id));
    for (const id of bedTypeIds) {
      if (!validSet.has(id)) {
        return jsonError(`Unknown bedTypeId: ${id}`, 400);
      }
    }

    await prisma.$transaction(
      parsed.data.beds.map((item) =>
        prisma.hospitalBed.upsert({
          where: {
            hospitalId_bedTypeId: {
              hospitalId: scope.hospital.id,
              bedTypeId: item.bedTypeId,
            },
          },
          update: {
            totalBeds: item.totalBeds,
            availableBeds: item.availableBeds,
            updatedBy: scope.user.id,
          },
          create: {
            hospitalId: scope.hospital.id,
            bedTypeId: item.bedTypeId,
            totalBeds: item.totalBeds,
            availableBeds: item.availableBeds,
            updatedBy: scope.user.id,
          },
        })
      )
    );

    const updatedAt = new Date().toISOString();
    const payload = await loadHospitalBedsPayload(scope.hospital.id);

    await publishBedUpdate({
      hospitalId: scope.hospital.id,
      updatedAt,
      beds: payload.beds.map((b) => ({
        bedTypeId: b.bedTypeId,
        slug: b.slug,
        name: b.name,
        totalBeds: b.totalBeds,
        availableBeds: b.availableBeds,
      })),
    });

    return jsonOk(
      {
        hospital: scope.hospital,
        updatedAt,
        ...payload,
      },
      200
    );
  } catch (err) {
    console.error(
      "PUT /api/hospital/me/beds error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to update bed counts", 500);
  }
}
