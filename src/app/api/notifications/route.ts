import { jsonError, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";

export async function GET() {
  try {
    const auth = await requireSessionUser();
    if (auth.errorResponse) return auth.errorResponse;

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: auth.user.id, isRead: false },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          bookingId: true,
          title: true,
          message: true,
          isRead: true,
          createdAt: true,
        },
      }),
      prisma.notification.count({
        where: { userId: auth.user.id, isRead: false },
      }),
    ]);

    return jsonOk(
      {
        unreadCount,
        notifications: notifications.map((n) => ({
          ...n,
          createdAt: n.createdAt.toISOString(),
        })),
      },
      200
    );
  } catch (err) {
    console.error(
      "GET /api/notifications error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to load notifications", 500);
  }
}

export async function PATCH() {
  try {
    const auth = await requireSessionUser();
    if (auth.errorResponse) return auth.errorResponse;

    await prisma.notification.updateMany({
      where: { userId: auth.user.id, isRead: false },
      data: { isRead: true },
    });

    return jsonOk({ ok: true }, 200);
  } catch (err) {
    console.error(
      "PATCH /api/notifications error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to mark all notifications as read", 500);
  }
}
