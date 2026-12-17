import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { getRefundKey, type RefundRequestRecord } from "@/lib/refunds";
import { requireSessionUser } from "@/lib/session";

const uuidSchema = z.string().uuid();
const actionSchema = z.object({
  action: z.enum(["approve", "reject"]),
  note: z.string().trim().max(400).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ paymentId: string }> }
) {
  const auth = await requireSessionUser(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { paymentId } = await context.params;
  if (!uuidSchema.safeParse(paymentId).success) {
    return jsonError("Invalid payment ID", 400);
  }

  const raw = await parseJsonBody(req);
  if (raw === null) return jsonError("Invalid JSON request body", 400);

  const parsed = actionSchema.safeParse(raw);
  if (!parsed.success) return jsonError(formatZodError(parsed.error), 400);

  const { action, note } = parsed.data;
  const key = getRefundKey(paymentId);
  const setting = await prisma.platform_settings.findUnique({ where: { key } });
  if (!setting) {
    return jsonError("Refund request not found", 404);
  }

  const record = setting.value as unknown as RefundRequestRecord | null;
  if (!record || !record.paymentId) {
    return jsonError("Corrupted refund record", 500);
  }

  if (record.status !== "pending") {
    return jsonError(`Refund request is already ${record.status}.`, 409);
  }

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: {
      id: true,
      status: true,
      bookingId: true,
      patientId: true,
      amountPaise: true,
    },
  });

  if (!payment) {
    return jsonError("Payment record not found", 404);
  }

  const nextStatus = action === "approve" ? "approved" : "rejected";
  const updatedRecord: RefundRequestRecord & {
    resolvedBy?: string;
    adminNote?: string | null;
  } = {
    ...record,
    status: nextStatus,
    resolvedAt: new Date().toISOString(),
    resolvedBy: auth.user.id,
    adminNote: note ?? null,
  };

  await prisma.$transaction(async (tx) => {
    if (action === "approve") {
      await tx.payment.update({
        where: { id: paymentId },
        data: { status: "refunded" },
      });
    }

    await tx.platform_settings.update({
      where: { key },
      data: {
        value: updatedRecord as unknown as Prisma.InputJsonValue,
        updated_at: new Date(),
      },
    });

    if (payment.patientId) {
      await tx.notification.create({
        data: {
          userId: payment.patientId,
          bookingId: payment.bookingId,
          title:
            action === "approve" ? "Refund Approved" : "Refund Request Rejected",
          message:
            action === "approve"
              ? `Your refund of ₹${Math.round(payment.amountPaise / 100)} for ${record.hospitalName} has been approved.`
              : `Your refund request for ${record.hospitalName} was declined.${note ? ` Note: ${note}` : ""}`,
        },
      });
    }
  });

  return jsonOk({ refund: updatedRecord }, 200);
}
