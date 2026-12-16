import type { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";
import { createReviewSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  const auth = await requireSessionUser(["patient", "hospital", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await parseJsonBody(req);
  if (body === null) {
    return jsonError("Invalid JSON request body", 400);
  }

  const parsed = createReviewSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), 400);
  }

  const { hospitalId, bookingId, rating, comment } = parsed.data;

  if (auth.user.hospital?.id === hospitalId) {
    return jsonError("You cannot review your own hospital.", 403);
  }

  try {
    const eligibleBooking = await prisma.booking.findFirst({
      where: {
        patientId: auth.user.id,
        hospitalId,
        ...(bookingId ? { id: bookingId } : {}),
        status: { in: ["accepted", "arrived", "admitted", "completed"] },
      },
      select: { id: true },
    });

    if (!eligibleBooking) {
      return jsonError(
        "You can only review a hospital after an accepted or completed booking.",
        403
      );
    }

    const review = await prisma.review.create({
      data: {
        userId: auth.user.id,
        hospitalId,
        bookingId: bookingId ?? eligibleBooking.id,
        rating,
        comment: comment || null,
      },
      select: {
        id: true,
        rating: true,
        comment: true,
        createdAt: true,
      },
    });

    return jsonOk(
      {
        review: {
          ...review,
          createdAt: review.createdAt.toISOString(),
        },
      },
      201
    );
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return jsonError("You have already reviewed this hospital.", 409);
    }
    console.error(
      "POST /api/reviews error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to submit review", 500);
  }
}
