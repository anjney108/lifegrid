import type { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";

const uuidSchema = z.string().uuid();
const patchBodySchema = z
  .object({
    isResolved: z.boolean().optional(),
  })
  .optional();

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSessionUser(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return jsonError("Invalid message ID", 400);
  }

  let isResolved = true;
  const rawBody = await parseJsonBody(req);
  if (rawBody !== null) {
    const parsed = patchBodySchema.safeParse(rawBody);
    if (parsed.success && typeof parsed.data?.isResolved === "boolean") {
      isResolved = parsed.data.isResolved;
    }
  }

  try {
    const updated = await prisma.contactMessage.update({
      where: { id },
      data: { isResolved },
      select: {
        id: true,
        isResolved: true,
      },
    });

    return jsonOk({ message: updated }, 200);
  } catch (err) {
    console.error(
      "PATCH /api/admin/messages/[id] error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to update contact message", 500);
  }
}
