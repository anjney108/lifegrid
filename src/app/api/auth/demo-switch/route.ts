import { jsonError } from "@/lib/api";

export async function POST() {
  return jsonError("Demo role switching is disabled", 403);
}
