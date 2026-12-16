import type { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";

const uuidSchema = z.string().uuid();

export async function PATCH(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSessionUser(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return jsonError("Invalid settlement ID", 400);
  }

  try {
    const existing = await prisma.hospital_settlements.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!existing) return jsonError("Settlement not found", 404);

    const now = new Date();
    await prisma.hospital_settlements.update({
      where: { id },
      data: {
        status: "paid",
        settled_at: now,
        updated_at: now,
      },
    });

    return jsonOk({ ok: true, status: "paid", settledAt: now.toISOString() }, 200);
  } catch (err) {
    console.error(
      "PATCH /api/admin/settlements/[id] error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to mark settlement as paid", 500);
  }
}
