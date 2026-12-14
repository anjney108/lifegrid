import type { NextRequest } from "next/server";
import type { HospitalType } from "@prisma/client";
import { jsonError, jsonOk } from "@/lib/api";
import { queryPublicHospitals } from "@/lib/hospitalQueries";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const city = sp.get("city") ?? undefined;
    const q = sp.get("q") ?? undefined;
    const rawLat = sp.get("lat");
    const rawLng = sp.get("lng");
    const rawRadius = sp.get("radius");
    const bedType = sp.get("bedType") ?? undefined;
    const rawType = sp.get("type");
    const availableOnly = sp.get("availableOnly") === "true";
    const rawSort = sp.get("sort");
    const page = Number.parseInt(sp.get("page") ?? "1", 10);
    const limit = Number.parseInt(sp.get("limit") ?? "10", 10);

    const lat = rawLat !== null && rawLat !== "" ? Number(rawLat) : null;
    const lng = rawLng !== null && rawLng !== "" ? Number(rawLng) : null;
    if (
      (lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) ||
      (lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180))
    ) {
      return jsonError("Invalid latitude or longitude", 400);
    }

    const radiusKm =
      rawRadius !== null && rawRadius !== "" ? Number(rawRadius) : 50;
    const type: HospitalType | "" =
      rawType === "government" || rawType === "private" ? rawType : "";
    const sort =
      rawSort === "rating" || rawSort === "distance" ? rawSort : undefined;

    const result = await queryPublicHospitals({
      city,
      q,
      lat,
      lng,
      radiusKm: Number.isFinite(radiusKm) ? radiusKm : 50,
      bedType,
      type,
      availableOnly,
      sort,
      page: Number.isFinite(page) ? page : 1,
      limit: Number.isFinite(limit) ? limit : 10,
    });

    return jsonOk(result, 200);
  } catch (err) {
    console.error("GET /api/hospitals error:", err instanceof Error ? err.message : "unknown");
    return jsonError("Unable to load hospitals", 500);
  }
}
