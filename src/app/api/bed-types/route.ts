import { jsonError, jsonOk } from "@/lib/api";
import { getBedTypes } from "@/lib/hospitalQueries";

export async function GET() {
  try {
    const bedTypes = await getBedTypes();
    return jsonOk({ bedTypes }, 200);
  } catch (err) {
    console.error("GET /api/bed-types error:", err instanceof Error ? err.message : "unknown");
    return jsonError("Unable to load bed types", 500);
  }
}
