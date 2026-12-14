import { jsonError, jsonOk } from "@/lib/api";
import { getSessionUser } from "@/lib/session";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return jsonError("Unauthorized", 401);
    }
    return jsonOk({ user }, 200);
  } catch (err) {
    console.error("Auth me error:", err instanceof Error ? err.message : "unknown");
    return jsonError("Unable to verify session", 500);
  }
}
