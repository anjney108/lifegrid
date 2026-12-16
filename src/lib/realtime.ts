import Pusher from "pusher";

export interface BedUpdatePayload {
  hospitalId: string;
  updatedAt: string;
  beds: Array<{
    bedTypeId: number;
    slug: string;
    name: string;
    totalBeds: number;
    availableBeds: number;
  }>;
}

export interface BookingUpdatePayload {
  bookingId: string;
  hospitalId: string;
  patientId: string | null;
  status: string;
  isEmergency: boolean;
  updatedAt: string;
}

export interface PatientLocationPayload {
  bookingId: string;
  hospitalId: string;
  lastLat: number;
  lastLng: number;
  lastLocationAt: string;
  remainingEtaMinutes: number;
}

export function isRealtimeConfigured(): boolean {
  return Boolean(
    process.env.PUSHER_APP_ID &&
      process.env.PUSHER_KEY &&
      process.env.PUSHER_SECRET &&
      process.env.PUSHER_CLUSTER &&
      process.env.NEXT_PUBLIC_PUSHER_KEY &&
      process.env.NEXT_PUBLIC_PUSHER_CLUSTER
  );
}

let pusherSingleton: Pusher | null = null;

export function getPusherServer(): Pusher | null {
  if (!isRealtimeConfigured()) return null;
  if (!pusherSingleton) {
    pusherSingleton = new Pusher({
      appId: process.env.PUSHER_APP_ID!,
      key: process.env.PUSHER_KEY!,
      secret: process.env.PUSHER_SECRET!,
      cluster: process.env.PUSHER_CLUSTER!,
      useTLS: true,
    });
  }
  return pusherSingleton;
}

/**
 * Publishes live bed inventory updates to `beds` and `hospital-{id}`.
 * Safely no-ops if Pusher env keys are not configured.
 */
export async function publishBedUpdate(
  payload: BedUpdatePayload
): Promise<void> {
  const pusher = getPusherServer();
  if (!pusher) return;

  try {
    await Promise.all([
      pusher.trigger("beds", "bed-update", payload),
      pusher.trigger(`hospital-${payload.hospitalId}`, "bed-update", payload),
    ]);
  } catch (err) {
    console.error(
      "publishBedUpdate error:",
      err instanceof Error ? err.message : "unknown"
    );
  }
}

/**
 * Publishes booking status updates to hospital and private user channels.
 */
export async function publishBookingUpdate(
  payload: BookingUpdatePayload
): Promise<void> {
  const pusher = getPusherServer();
  if (!pusher) return;

  try {
    const triggers: Array<Promise<unknown>> = [
      pusher.trigger(`hospital-${payload.hospitalId}`, "booking-update", payload),
    ];
    if (payload.patientId) {
      triggers.push(
        pusher.trigger(`private-user-${payload.patientId}`, "booking-update", payload)
      );
    }
    await Promise.all(triggers);
  } catch (err) {
    console.error(
      "publishBookingUpdate error:",
      err instanceof Error ? err.message : "unknown"
    );
  }
}

/**
 * Publishes live patient GPS location updates to the hospital reception channel.
 */
export async function publishPatientLocation(
  payload: PatientLocationPayload
): Promise<void> {
  const pusher = getPusherServer();
  if (!pusher) return;

  try {
    await pusher.trigger(
      `hospital-${payload.hospitalId}`,
      "patient-location",
      payload
    );
  } catch (err) {
    console.error(
      "publishPatientLocation error:",
      err instanceof Error ? err.message : "unknown"
    );
  }
}
