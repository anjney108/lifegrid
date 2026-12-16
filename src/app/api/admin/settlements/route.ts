import { jsonError, jsonOk } from "@/lib/api";
import { toNumber } from "@/lib/geo";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";

export async function GET() {
  const auth = await requireSessionUser(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const rows = await prisma.hospital_settlements.findMany({
      orderBy: [{ month: "desc" }, { total_commission_due: "desc" }],
      select: {
        id: true,
        month: true,
        total_bookings: true,
        total_bill_amount: true,
        total_commission_due: true,
        status: true,
        settled_at: true,
        hospitals: {
          select: { id: true, name: true, type: true, city: true },
        },
      },
    });

    return jsonOk(
      {
        settlements: rows.map((s) => ({
          id: s.id,
          month: s.month,
          totalBookings: s.total_bookings,
          totalBillAmount: toNumber(s.total_bill_amount),
          totalCommissionDue: toNumber(s.total_commission_due),
          status: s.status,
          settledAt: s.settled_at ? s.settled_at.toISOString() : null,
          hospital: s.hospitals,
        })),
      },
      200
    );
  } catch (err) {
    console.error(
      "GET /api/admin/settlements error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to load monthly settlements", 500);
  }
}
