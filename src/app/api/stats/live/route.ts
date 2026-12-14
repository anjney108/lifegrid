import { jsonError, jsonOk } from "@/lib/api";
import { getLiveNetworkStats } from "@/lib/hospitalQueries";

export async function GET() {
  try {
    const stats = await getLiveNetworkStats();
    return jsonOk(stats, 200);
  } catch (err) {
    console.error("GET /api/stats/live error:", err instanceof Error ? err.message : "unknown");
    return jsonError("Unable to load live bed statistics", 500);
  }
}
