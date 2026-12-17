import { toNumber } from "./geo";
import { prisma } from "./prisma";

export const GLOBAL_BED_PRICING_KEY = "global_bed_pricing";

export interface GlobalBedPricingItem {
  bedTypeId: number;
  slug: string;
  name: string;
  bookingFee: number;
  commissionPercent: number;
}

export async function getGlobalBedPricing(): Promise<GlobalBedPricingItem[]> {
  const [bedTypes, setting] = await Promise.all([
    prisma.bedType.findMany({
      orderBy: { displayOrder: "asc" },
      select: { id: true, slug: true, name: true },
    }),
    prisma.platform_settings.findUnique({
      where: { key: GLOBAL_BED_PRICING_KEY },
      select: { value: true },
    }),
  ]);

  const savedMap = new Map<
    number,
    { bookingFee: number; commissionPercent: number }
  >();

  if (setting && Array.isArray(setting.value)) {
    for (const raw of setting.value) {
      if (!raw || typeof raw !== "object") continue;
      const row = raw as Record<string, unknown>;
      const bedTypeId = Number(row.bedTypeId);
      if (!Number.isInteger(bedTypeId) || bedTypeId <= 0) continue;
      savedMap.set(bedTypeId, {
        bookingFee: Math.max(0, Number(row.bookingFee) || 0),
        commissionPercent: Math.min(
          100,
          Math.max(0, Number(row.commissionPercent) || 0)
        ),
      });
    }
  }

  // Fallback from existing private hospital_beds for any bed type missing from global_bed_pricing
  const missingIds = bedTypes
    .map((bt) => bt.id)
    .filter((id) => !savedMap.has(id));

  if (missingIds.length > 0) {
    const existingPrivateBeds = await prisma.hospitalBed.findMany({
      where: {
        bedTypeId: { in: missingIds },
        hospital: { type: "private", isActive: true },
      },
      orderBy: { updatedAt: "desc" },
      select: {
        bedTypeId: true,
        booking_fee: true,
        commission_percent: true,
      },
    });

    for (const row of existingPrivateBeds) {
      const fee = toNumber(row.booking_fee, 0);
      const comm = toNumber(row.commission_percent, 0);
      const prev = savedMap.get(row.bedTypeId);
      if (!prev || (prev.bookingFee === 0 && prev.commissionPercent === 0 && (fee > 0 || comm > 0))) {
        savedMap.set(row.bedTypeId, {
          bookingFee: Math.max(0, fee),
          commissionPercent: Math.min(100, Math.max(0, comm)),
        });
      }
    }
  }

  return bedTypes.map((bt) => {
    const entry = savedMap.get(bt.id);
    return {
      bedTypeId: bt.id,
      slug: bt.slug,
      name: bt.name,
      bookingFee: entry?.bookingFee ?? 0,
      commissionPercent: entry?.commissionPercent ?? 0,
    };
  });
}
