import { NextResponse } from "next/server";
import type { ZodError } from "zod";

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function jsonError(
  error: string,
  status = 400,
  headers?: HeadersInit
): NextResponse {
  return NextResponse.json({ error }, { status, headers });
}

export function formatZodError(err: ZodError): string {
  const first = err.errors[0];
  if (!first) return "Invalid request data";
  const path = first.path.length > 0 ? `${first.path.join(".")}: ` : "";
  return `${path}${first.message}`;
}

export async function parseJsonBody(req: Request): Promise<unknown | null> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}
