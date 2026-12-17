import { prisma } from "./prisma";

export type RefundRequestStatus = "pending" | "approved" | "rejected";

export interface RefundRequestRecord {
  paymentId: string;
  bookingId: string;
  patientId: string;
  hospitalId: string;
  hospitalName: string;
  hospitalCity: string;
  patientName: string;
  patientPhone: string;
  bedTypeName: string;
  bookingStatus: string;
  amountPaise: number;
  utrNumber: string | null;
  reason: string;
  status: RefundRequestStatus;
  requestedAt: string;
  resolvedAt: string | null;
}

export const REFUND_KEY_PREFIX = "refund_request:";

export function getRefundKey(paymentId: string): string {
  return `${REFUND_KEY_PREFIX}${paymentId}`;
}

export async function getAllRefundRequests(): Promise<RefundRequestRecord[]> {
  const rows = await prisma.platform_settings.findMany({
    where: { key: { startsWith: REFUND_KEY_PREFIX } },
    orderBy: { updated_at: "desc" },
    select: { value: true },
  });
  return rows
    .map((r) => r.value as unknown as RefundRequestRecord)
    .filter((item) => Boolean(item && item.paymentId && item.bookingId));
}

export async function getRefundMapForUser(
  patientId: string
): Promise<Map<string, RefundRequestRecord>> {
  const all = await getAllRefundRequests();
  const map = new Map<string, RefundRequestRecord>();
  for (const item of all) {
    if (item.patientId === patientId) {
      map.set(item.bookingId, item);
    }
  }
  return map;
}
