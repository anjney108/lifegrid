import { jsonError, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";

export async function GET() {
  const auth = await requireSessionUser(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const messages = await prisma.contactMessage.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return jsonOk(
      {
        messages: messages.map((m) => ({
          id: m.id,
          name: m.name,
          email: m.email,
          phone: m.phone,
          subject: m.subject,
          message: m.message,
          isResolved: m.isResolved,
          createdAt: m.createdAt.toISOString(),
        })),
      },
      200
    );
  } catch (err) {
    console.error(
      "GET /api/admin/contact-messages error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to load contact messages", 500);
  }
}
