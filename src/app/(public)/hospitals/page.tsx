import type { HospitalType } from "@prisma/client";
import { HospitalsExplorer } from "@/components/hospital/HospitalsExplorer";
import {
  getAvailableCities,
  getBedTypes,
  queryPublicHospitals,
} from "@/lib/hospitalQueries";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

interface SearchParamsProp {
  [key: string]: string | string[] | undefined;
}

function getStr(sp: SearchParamsProp, key: string): string {
  const val = sp[key];
  return typeof val === "string" ? val : "";
}

export default async function HospitalsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsProp>;
}) {
  const sp = await searchParams;
  const city = getStr(sp, "city");
  const q = getStr(sp, "q");
  const bedType = getStr(sp, "bedType");
  const rawType = getStr(sp, "type");
  const type: "" | HospitalType =
    rawType === "government" || rawType === "private" ? rawType : "";
  const availableOnly = getStr(sp, "availableOnly") === "true";

  const rawLat = getStr(sp, "lat");
  const rawLng = getStr(sp, "lng");
  const lat = rawLat ? Number(rawLat) : null;
  const lng = rawLng ? Number(rawLng) : null;
  const validLat = lat !== null && Number.isFinite(lat) ? lat : null;
  const validLng = lng !== null && Number.isFinite(lng) ? lng : null;

  const rawSort = getStr(sp, "sort");
  const sort: "distance" | "rating" =
    rawSort === "distance" && validLat !== null && validLng !== null
      ? "distance"
      : "rating";

  const [cities, bedTypes, initialData, sessionUser] = await Promise.all([
    getAvailableCities(),
    getBedTypes(),
    queryPublicHospitals({
      city,
      q,
      lat: validLat,
      lng: validLng,
      bedType,
      type,
      availableOnly,
      sort,
      page: 1,
      limit: 10,
    }),
    getSessionUser(),
  ]);

  return (
    <HospitalsExplorer
      userId={sessionUser?.id ?? null}
      cities={cities}
      bedTypes={bedTypes}
      initialData={initialData}
      initialFilters={{
        city,
        q,
        bedType,
        type,
        availableOnly,
        sort,
        lat: validLat,
        lng: validLng,
      }}
    />
  );
}
