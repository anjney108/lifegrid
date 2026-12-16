import type { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";

const uuidSchema = z.string().uuid();

export async function PATCH(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireSessionUser();
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return jsonError("Invalid notification ID", 400);
    }

    const updated = await prisma.notification.updateMany({
      where: {
        id,
        userId: auth.user.id,
      },
      data: { isRead: true },
    });

    if (updated.count === 0) {
      return jsonError("Notification not found", 404);
    }

    return jsonOk({ ok: true }, 200);
  } catch (err) {
    console.error(
      "PATCH /api/notifications/[id]/read error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to mark notification as read", 500);
  }
}
