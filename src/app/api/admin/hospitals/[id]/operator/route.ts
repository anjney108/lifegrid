import type { NextRequest } from "next/server";
import { z } from "zod";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";
import { assignHospitalOperatorSchema } from "@/lib/validators";

const uuidSchema = z.string().uuid();

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSessionUser(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return jsonError("Invalid hospital ID", 400);
  }

  const body = await parseJsonBody(req);
  if (body === null) return jsonError("Invalid JSON request body", 400);

  const parsed = assignHospitalOperatorSchema.safeParse(body);
  if (!parsed.success) return jsonError(formatZodError(parsed.error), 400);

  const { operatorName, operatorEmail, operatorPassword } = parsed.data;

  try {
    const hospital = await prisma.hospital.findUnique({
      where: { id },
      select: { id: true, name: true },
    });
    if (!hospital) return jsonError("Hospital not found", 404);

    const existingUser = await prisma.user.findUnique({
      where: { email: operatorEmail },
      select: { id: true, role: true },
    });
    if (existingUser && existingUser.role !== "hospital") {
      return jsonError(
        "This email is already used by a patient or admin account.",
        409
      );
    }
if (existingUser) {
      const linkedOther = await prisma.hospital.findFirst({
        where: {
          userId: existingUser.id,
          id: { not: hospital.id },
        },
        select: { name: true },
      });
      if (linkedOther) {
        return jsonError(
          `This email is already assigned to "${linkedOther.name}". Use a different email.`,
          409
        );
      }
    }
    const passwordHash = await hashPassword(operatorPassword);

    const operator = await prisma.$transaction(async (tx) => {
      const user = await tx.user.upsert({
        where: { email: operatorEmail },
        update: {
          name: operatorName,
          passwordHash,
          role: "hospital",
          isActive: true,
        },
        create: {
          name: operatorName,
          email: operatorEmail,
          passwordHash,
          role: "hospital",
          isActive: true,
        },
        select: { id: true, name: true, email: true },
      });

     

      await tx.hospital.update({
        where: { id: hospital.id },
        data: { userId: user.id },
      });

      return user;
    });

    return jsonOk({ ok: true, operator }, 200);
  } catch (err) {
    console.error(
      "POST /api/admin/hospitals/[id]/operator error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to assign hospital operator login", 500);
  }
}