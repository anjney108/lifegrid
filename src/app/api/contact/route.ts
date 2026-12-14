import type { NextRequest } from "next/server";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rateLimit";
import { contactSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, {
    keyPrefix: "public:contact",
    limit: 8,
    windowSeconds: 15 * 60,
  });
  if (!rate.allowed) {
    return jsonError(
      "Too many messages sent. Please try again later.",
      429,
      { "Retry-After": String(rate.retryAfterSeconds) }
    );
  }

  const body = await parseJsonBody(req);
  if (body === null) {
    return jsonError("Invalid JSON request body", 400);
  }

  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), 400);
  }

  const { name, email, phone, subject, message } = parsed.data;

  try {
    const saved = await prisma.contactMessage.create({
      data: {
        name,
        email,
        phone: phone || null,
        subject: subject || null,
        message,
      },
      select: {
        id: true,
        createdAt: true,
      },
    });

    return jsonOk(
      {
        message: "Thank you for contacting LifeGrid. Our team will respond shortly.",
        id: saved.id,
      },
      201
    );
  } catch (err) {
    console.error("POST /api/contact error:", err instanceof Error ? err.message : "unknown");
    return jsonError("Unable to submit contact message", 500);
  }
}
