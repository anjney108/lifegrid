import type { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api";
import { getPublicHospitalById } from "@/lib/hospitalQueries";

const uuidSchema = z.string().uuid();

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return jsonError("Invalid hospital ID", 400);
    }

    const hospital = await getPublicHospitalById(id);
    if (!hospital) {
      return jsonError("Hospital not found", 404);
    }

    return jsonOk({ hospital }, 200);
  } catch (err) {
    console.error("GET /api/hospitals/[id] error:", err instanceof Error ? err.message : "unknown");
    return jsonError("Unable to load hospital details", 500);
  }
}
