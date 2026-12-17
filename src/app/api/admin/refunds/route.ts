import { jsonOk } from "@/lib/api";
import { getAllRefundRequests } from "@/lib/refunds";
import { requireSessionUser } from "@/lib/session";

export async function GET() {
  const auth = await requireSessionUser(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const refunds = await getAllRefundRequests();
  return jsonOk({ refunds }, 200);
}
