import { Prisma, type HospitalType } from "@prisma/client";
import { toNumber } from "./geo";
import { prisma } from "./prisma";

export interface BedInventoryDTO {
  bedTypeId: number;
  slug: string;
  name: string;
  displayOrder: number;
  totalBeds: number;
  availableBeds: number;
  bookingFee: number;
  dailyCharge: number | null;
  updatedAt: string | null;
}

export interface PublicHospitalDTO {
  id: string;
  name: string;
  type: HospitalType;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string | null;
  latitude: number;
  longitude: number;
  bookingFee: number;
  rating: number;
  totalReviews: number;
  imageUrl: string | null;
  description: string | null;
  distanceKm: number | null;
  totalBedsCount: number;
  totalAvailableCount: number;
  beds: BedInventoryDTO[];
}

export interface HospitalSearchParams {
  city?: string;
  q?: string;
  lat?: number | null;
  lng?: number | null;
  radiusKm?: number;
  bedType?: string;
  type?: HospitalType | "";
  availableOnly?: boolean;
  sort?: "distance" | "rating";
  page?: number;
  limit?: number;
}

export interface LiveNetworkStatsDTO {
  hospitalCount: number;
  totalAvailableBeds: number;
  totalBeds: number;
  byBedType: Array<{
    bedTypeId: number;
    slug: string;
    name: string;
    totalBeds: number;
    availableBeds: number;
  }>;
  updatedAt: string;
}

interface NearbyHospitalRow {
  id: string;
  name: string;
  type: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string | null;
  latitude: Prisma.Decimal | number | string;
  longitude: Prisma.Decimal | number | string;
  booking_fee: number;
  rating: Prisma.Decimal | number | string;
  total_reviews: number;
  image_url: string | null;
  description: string | null;
  is_verified: boolean;
  is_active: boolean;
  distance_km: number;
}

export async function getBedTypes() {
  return prisma.bedType.findMany({
    orderBy: { displayOrder: "asc" },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      displayOrder: true,
    },
  });
}

function buildNormalizedBeds(
  allBedTypes: Array<{ id: number; slug: string; name: string; displayOrder: number }>,
  rows: Array<{
    bedTypeId: number;
    totalBeds: number;
    availableBeds: number;
    booking_fee: Prisma.Decimal | number | string;
    daily_charge: Prisma.Decimal | number | string | null;
    updatedAt: Date;
  }>,
  hospitalType: HospitalType | "government" | "private",
  hospitalDefaultBookingFee: number
): BedInventoryDTO[] {
  const byType = new Map(rows.map((r) => [r.bedTypeId, r]));
  return allBedTypes.map((bt) => {
    const match = byType.get(bt.id);
    const bedFee = match ? toNumber(match.booking_fee, 0) : 0;
    const effectiveFee =
      hospitalType === "private"
        ? bedFee > 0
          ? bedFee
          : hospitalDefaultBookingFee
        : 0;
    return {
      bedTypeId: bt.id,
      slug: bt.slug,
      name: bt.name,
      displayOrder: bt.displayOrder,
      totalBeds: match?.totalBeds ?? 0,
      availableBeds: match?.availableBeds ?? 0,
      bookingFee: effectiveFee,
      dailyCharge:
        match && match.daily_charge !== null
          ? toNumber(match.daily_charge, 0)
          : null,
      updatedAt: match ? match.updatedAt.toISOString() : null,
    };
  });
}

export async function queryPublicHospitals(params: HospitalSearchParams) {
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(50, Math.max(1, params.limit ?? 10));
  const radiusKm = Math.min(250, Math.max(1, params.radiusKm ?? 50));
  const cityFilter = params.city?.trim() ?? "";
  const queryFilter = params.q?.trim().toLowerCase() ?? "";
  const bedTypeFilter = params.bedType?.trim().toLowerCase() ?? "";
  const typeFilter =
    params.type === "government" || params.type === "private" ? params.type : null;
  const availableOnly = Boolean(params.availableOnly);
  const hasCoords =
    typeof params.lat === "number" &&
    Number.isFinite(params.lat) &&
    typeof params.lng === "number" &&
    Number.isFinite(params.lng);
  const sort = params.sort ?? (hasCoords ? "distance" : "rating");

  const allBedTypes = await getBedTypes();

  let items: PublicHospitalDTO[] = [];

  if (hasCoords) {
    const lat = params.lat as number;
    const lng = params.lng as number;

    const nearbyRows = await prisma.$queryRaw<NearbyHospitalRow[]>`
      SELECT
        id,
        name,
        type::text AS type,
        phone,
        address,
        city,
        state,
        pincode,
        latitude,
        longitude,
        booking_fee,
        rating,
        total_reviews,
        image_url,
        description,
        is_verified,
        is_active,
        distance_km
      FROM nearby_hospitals(
        ${lat}::double precision,
        ${lng}::double precision,
        ${radiusKm}::double precision
      )
    `;

    const ids = nearbyRows.map((r) => r.id);
    const beds =
      ids.length > 0
        ? await prisma.hospitalBed.findMany({
            where: { hospitalId: { in: ids } },
            select: {
              hospitalId: true,
              bedTypeId: true,
              totalBeds: true,
              availableBeds: true,
              booking_fee: true,
              daily_charge: true,
              updatedAt: true,
            },
          })
        : [];

    const bedsByHospital = new Map<string, typeof beds>();
    for (const bed of beds) {
      const list = bedsByHospital.get(bed.hospitalId) ?? [];
      list.push(bed);
      bedsByHospital.set(bed.hospitalId, list);
    }

    items = nearbyRows.map((row) => {
      const hType = row.type === "government" ? "government" : "private";
      const normalizedBeds = buildNormalizedBeds(
        allBedTypes,
        bedsByHospital.get(row.id) ?? [],
        hType,
        row.booking_fee
      );
      return {
        id: row.id,
        name: row.name,
        type: row.type === "government" ? "government" : "private",
        phone: row.phone,
        address: row.address,
        city: row.city,
        state: row.state,
        pincode: row.pincode,
        latitude: toNumber(row.latitude),
        longitude: toNumber(row.longitude),
        bookingFee: row.booking_fee,
        rating: toNumber(row.rating),
        totalReviews: row.total_reviews,
        imageUrl: row.image_url,
        description: row.description,
        distanceKm: Number(toNumber(row.distance_km).toFixed(2)),
        totalBedsCount: normalizedBeds.reduce((acc, b) => acc + b.totalBeds, 0),
        totalAvailableCount: normalizedBeds.reduce(
          (acc, b) => acc + b.availableBeds,
          0
        ),
        beds: normalizedBeds,
      };
    });
  } else {
    const where: Prisma.HospitalWhereInput = {
      isVerified: true,
      isActive: true,
      ...(typeFilter ? { type: typeFilter } : {}),
      ...(cityFilter
        ? { city: { contains: cityFilter, mode: "insensitive" } }
        : {}),
    };

    const rows = await prisma.hospital.findMany({
      where,
      orderBy: [{ rating: "desc" }, { totalReviews: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        type: true,
        phone: true,
        address: true,
        city: true,
        state: true,
        pincode: true,
        latitude: true,
        longitude: true,
        bookingFee: true,
        rating: true,
        totalReviews: true,
        imageUrl: true,
        description: true,
        hospitalBeds: {
          select: {
            bedTypeId: true,
            totalBeds: true,
            availableBeds: true,
            booking_fee: true,
            daily_charge: true,
            updatedAt: true,
          },
        },
      },
    });

    items = rows.map((row) => {
      const normalizedBeds = buildNormalizedBeds(
        allBedTypes,
        row.hospitalBeds,
        row.type,
        row.bookingFee
      );
      return {
        id: row.id,
        name: row.name,
        type: row.type,
        phone: row.phone,
        address: row.address,
        city: row.city,
        state: row.state,
        pincode: row.pincode,
        latitude: toNumber(row.latitude),
        longitude: toNumber(row.longitude),
        bookingFee: row.bookingFee,
        rating: toNumber(row.rating),
        totalReviews: row.totalReviews,
        imageUrl: row.imageUrl,
        description: row.description,
        distanceKm: null,
        totalBedsCount: normalizedBeds.reduce((acc, b) => acc + b.totalBeds, 0),
        totalAvailableCount: normalizedBeds.reduce(
          (acc, b) => acc + b.availableBeds,
          0
        ),
        beds: normalizedBeds,
      };
    });
  }

  // Apply uniform post-filters across both coordinate and city paths
  let filtered = items.filter((h) => {
    if (typeFilter && h.type !== typeFilter) return false;
    if (
      cityFilter &&
      !h.city.toLowerCase().includes(cityFilter.toLowerCase())
    ) {
      return false;
    }
    if (
      queryFilter &&
      !(
        h.name.toLowerCase().includes(queryFilter) ||
        h.address.toLowerCase().includes(queryFilter) ||
        h.city.toLowerCase().includes(queryFilter)
      )
    ) {
      return false;
    }
    if (bedTypeFilter) {
      const targetBed = h.beds.find(
        (b) =>
          b.slug.toLowerCase() === bedTypeFilter ||
          String(b.bedTypeId) === bedTypeFilter
      );
      if (!targetBed) return false;
      if (availableOnly && targetBed.availableBeds <= 0) return false;
    } else if (availableOnly && h.totalAvailableCount <= 0) {
      return false;
    }
    return true;
  });

  if (sort === "rating") {
    filtered = [...filtered].sort(
      (a, b) => b.rating - a.rating || b.totalReviews - a.totalReviews
    );
  } else if (hasCoords) {
    filtered = [...filtered].sort(
      (a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity)
    );
  }

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;
  const paginated = filtered.slice(start, start + limit);

  return {
    hospitals: paginated,
    total,
    page: safePage,
    limit,
    totalPages,
  };
}

export async function getPublicHospitalById(id: string) {
  const allBedTypes = await getBedTypes();

  const hospital = await prisma.hospital.findFirst({
    where: {
      id,
      isVerified: true,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      type: true,
      registrationNumber: true,
      phone: true,
      address: true,
      city: true,
      state: true,
      pincode: true,
      latitude: true,
      longitude: true,
      bookingFee: true,
      rating: true,
      totalReviews: true,
      imageUrl: true,
      description: true,
      hospitalBeds: {
        select: {
          bedTypeId: true,
          totalBeds: true,
          availableBeds: true,
          booking_fee: true,
          daily_charge: true,
          updatedAt: true,
        },
      },
      reviews: {
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          user: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  });

  if (!hospital) return null;

  const normalizedBeds = buildNormalizedBeds(
    allBedTypes,
    hospital.hospitalBeds,
    hospital.type,
    hospital.bookingFee
  );

  return {
    id: hospital.id,
    name: hospital.name,
    type: hospital.type,
    registrationNumber: hospital.registrationNumber,
    phone: hospital.phone,
    address: hospital.address,
    city: hospital.city,
    state: hospital.state,
    pincode: hospital.pincode,
    latitude: toNumber(hospital.latitude),
    longitude: toNumber(hospital.longitude),
    bookingFee: hospital.bookingFee,
    rating: toNumber(hospital.rating),
    totalReviews: hospital.totalReviews,
    imageUrl: hospital.imageUrl,
    description: hospital.description,
    distanceKm: null,
    totalBedsCount: normalizedBeds.reduce((acc, b) => acc + b.totalBeds, 0),
    totalAvailableCount: normalizedBeds.reduce(
      (acc, b) => acc + b.availableBeds,
      0
    ),
    beds: normalizedBeds,
    reviews: hospital.reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
      authorName: r.user.name,
    })),
  };
}

export async function getLiveNetworkStats(): Promise<LiveNetworkStatsDTO> {
  const [hospitalCount, bedTypes, grouped] = await Promise.all([
    prisma.hospital.count({
      where: { isVerified: true, isActive: true },
    }),
    getBedTypes(),
    prisma.hospitalBed.groupBy({
      by: ["bedTypeId"],
      where: {
        hospital: {
          isVerified: true,
          isActive: true,
        },
      },
      _sum: {
        totalBeds: true,
        availableBeds: true,
      },
    }),
  ]);

  const totalsMap = new Map(grouped.map((g) => [g.bedTypeId, g._sum]));

  const byBedType = bedTypes.map((bt) => {
    const sum = totalsMap.get(bt.id);
    return {
      bedTypeId: bt.id,
      slug: bt.slug,
      name: bt.name,
      totalBeds: sum?.totalBeds ?? 0,
      availableBeds: sum?.availableBeds ?? 0,
    };
  });

  return {
    hospitalCount,
    totalAvailableBeds: byBedType.reduce((acc, b) => acc + b.availableBeds, 0),
    totalBeds: byBedType.reduce((acc, b) => acc + b.totalBeds, 0),
    byBedType,
    updatedAt: new Date().toISOString(),
  };
}

export async function getRecentPublicReviews(limit = 6) {
  const rows = await prisma.review.findMany({
    where: {
      hospital: {
        isVerified: true,
        isActive: true,
      },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      rating: true,
      comment: true,
      createdAt: true,
      user: { select: { name: true } },
      hospital: { select: { id: true, name: true, city: true } },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    createdAt: r.createdAt.toISOString(),
    authorName: r.user.name,
    hospitalId: r.hospital.id,
    hospitalName: r.hospital.name,
    hospitalCity: r.hospital.city,
  }));
}

export async function getAvailableCities(): Promise<string[]> {
  const rows = await prisma.hospital.findMany({
    where: { isVerified: true, isActive: true },
    distinct: ["city"],
    orderBy: { city: "asc" },
    select: { city: true },
  });
  return rows.map((r) => r.city);
}
