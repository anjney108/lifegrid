import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { jsonError } from "@/lib/api";
import { getPusherServer } from "@/lib/realtime";
import { getSessionUser } from "@/lib/session";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  const pusher = getPusherServer();
  if (!pusher) {
    return jsonError("Realtime service is not configured", 503);
  }

  let socketId = "";
  let channelName = "";

  const contentType = req.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("application/json")) {
      const body = (await req.json()) as {
        socket_id?: unknown;
        channel_name?: unknown;
      };
      socketId = typeof body.socket_id === "string" ? body.socket_id : "";
      channelName =
        typeof body.channel_name === "string" ? body.channel_name : "";
    } else {
      const text = await req.text();
      const params = new URLSearchParams(text);
      socketId = params.get("socket_id") ?? "";
      channelName = params.get("channel_name") ?? "";
    }
  } catch {
    return jsonError("Invalid Pusher auth payload", 400);
  }

  if (!socketId || !channelName) {
    return jsonError("socket_id and channel_name are required", 400);
  }

  const expectedChannel = `private-user-${user.id}`;
  if (channelName !== expectedChannel) {
    return jsonError("Forbidden channel subscription", 403);
  }

  const authResponse = pusher.authorizeChannel(socketId, channelName);
  return NextResponse.json(authResponse, { status: 200 });
}
