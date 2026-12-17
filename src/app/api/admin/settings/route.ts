import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import { getPlatformThresholds } from "@/lib/eta";
import {
  getGlobalBedPricing,
  GLOBAL_BED_PRICING_KEY,
} from "@/lib/globalPricing";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";
import {
  adminGlobalFeesSchema,
  adminPolicyUpdateSchema,
  adminSettingsUpdateSchema,
} from "@/lib/validators";

const putPayloadSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("settings"), data: adminSettingsUpdateSchema }),
  z.object({ kind: z.literal("policy"), data: adminPolicyUpdateSchema }),
  z.object({ kind: z.literal("global_fees"), data: adminGlobalFeesSchema }),
]);

export async function GET() {
  const auth = await requireSessionUser(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const [thresholds, policies, globalBedPricing] = await Promise.all([
      getPlatformThresholds(),
      prisma.policy_pages.findMany({
        orderBy: { slug: "asc" },
      }),
      getGlobalBedPricing(),
    ]);

    return jsonOk(
      {
        settings: {
          arrival_grace_minutes: thresholds.arrivalGraceMinutes,
          default_speed_kmph: thresholds.defaultSpeedKmph,
          stay_alert_hours: thresholds.stayAlertHours,
          max_booking_fee: thresholds.maxBookingFee,
        },
        globalBedPricing,
        policies: policies.map((p) => ({
          slug: p.slug,
          title: p.title,
          body: p.body,
          version: p.version,
          updatedAt: p.updated_at.toISOString(),
        })),
      },
      200
    );
  } catch (err) {
    console.error(
      "GET /api/admin/settings error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to load settings and policies", 500);
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireSessionUser(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await parseJsonBody(req);
  if (body === null) return jsonError("Invalid JSON request body", 400);

  const parsed = putPayloadSchema.safeParse(body);
  if (!parsed.success) return jsonError(formatZodError(parsed.error), 400);

  try {
    const now = new Date();
    if (parsed.data.kind === "settings") {
      const s = parsed.data.data;
      const entries: Array<[string, number]> = [
        ["arrival_grace_minutes", s.arrival_grace_minutes],
        ["default_speed_kmph", s.default_speed_kmph],
        ["stay_alert_hours", s.stay_alert_hours],
        ["max_booking_fee", s.max_booking_fee],
      ];

      await prisma.$transaction(
        entries.map(([key, value]) =>
          prisma.platform_settings.upsert({
            where: { key },
            update: { value, updated_at: now },
            create: { key, value, updated_at: now },
          })
        )
      );

      return jsonOk({ ok: true, kind: "settings" }, 200);
    }

    if (parsed.data.kind === "global_fees") {
      const { bedPricing } = parsed.data.data;
      const bedTypes = await prisma.bedType.findMany({
        orderBy: { displayOrder: "asc" },
        select: { id: true, slug: true, name: true },
      });
      const btMap = new Map(bedTypes.map((bt) => [bt.id, bt]));

      const normalized = bedPricing
        .filter((item) => btMap.has(item.bedTypeId))
        .map((item) => {
          const bt = btMap.get(item.bedTypeId)!;
          return {
            bedTypeId: bt.id,
            slug: bt.slug,
            name: bt.name,
            bookingFee: item.bookingFee,
            commissionPercent: item.commissionPercent,
          };
        });

      const emergencyOrFirstFee =
        normalized.find((item) => item.slug === "emergency")?.bookingFee ??
        normalized[0]?.bookingFee ??
        0;

      await prisma.$transaction(
        async (tx) => {
          await tx.platform_settings.upsert({
            where: { key: GLOBAL_BED_PRICING_KEY },
            update: {
              value: normalized as unknown as Prisma.InputJsonValue,
              updated_at: now,
            },
            create: {
              key: GLOBAL_BED_PRICING_KEY,
              value: normalized as unknown as Prisma.InputJsonValue,
              updated_at: now,
            },
          });

          // Bulk-update each bed_type_id for all private hospitals; keep Govt at 0
          for (const item of normalized) {
            await tx.hospitalBed.updateMany({
              where: {
                bedTypeId: item.bedTypeId,
                hospital: { type: "private" },
              },
              data: {
                booking_fee: item.bookingFee,
                commission_percent: item.commissionPercent,
              },
            });
          }

          await tx.hospital.updateMany({
            where: { type: "private" },
            data: { bookingFee: Math.round(emergencyOrFirstFee) },
          });
          await tx.hospital.updateMany({
            where: { type: "government" },
            data: { bookingFee: 0 },
          });
          await tx.hospitalBed.updateMany({
            where: { hospital: { type: "government" } },
            data: { booking_fee: 0, commission_percent: 0 },
          });
        },
        { maxWait: 10000, timeout: 15000 }
      );

      return jsonOk(
        {
          ok: true,
          kind: "global_fees",
          globalBedPricing: normalized,
        },
        200
      );
    }

    const p = parsed.data.data;
    const saved = await prisma.policy_pages.upsert({
      where: { slug: p.slug },
      update: {
        title: p.title,
        body: p.body,
        version: { increment: 1 },
        updated_at: now,
      },
      create: {
        slug: p.slug,
        title: p.title,
        body: p.body,
        version: 1,
        updated_at: now,
      },
    });

    return jsonOk(
      {
        ok: true,
        kind: "policy",
        policy: {
          slug: saved.slug,
          title: saved.title,
          body: saved.body,
          version: saved.version,
          updatedAt: saved.updated_at.toISOString(),
        },
      },
      200
    );
  } catch (err) {
    console.error(
      "PUT /api/admin/settings error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to save settings or policy", 500);
  }
}
