"use client";

import { useEffect, useRef, useState } from "react";
import Pusher from "pusher-js";

export interface LiveBedUpdateEvent {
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

export interface LiveBookingUpdateEvent {
  bookingId: string;
  hospitalId: string;
  patientId: string | null;
  status: string;
  isEmergency: boolean;
  updatedAt: string;
}

export interface LivePatientLocationEvent {
  bookingId: string;
  hospitalId: string;
  lastLat: number;
  lastLng: number;
  lastLocationAt: string;
  remainingEtaMinutes: number;
}

interface UseLiveBedsOptions {
  channelName: "beds" | `hospital-${string}` | `private-user-${string}`;
  onBedUpdate?: (event: LiveBedUpdateEvent) => void;
  onBookingUpdate?: (event: LiveBookingUpdateEvent) => void;
  onPatientLocation?: (event: LivePatientLocationEvent) => void;
  onPoll: () => void | Promise<void>;
  pollIntervalMs?: number;
  enabled?: boolean;
}

export function useLiveBeds({
  channelName,
  onBedUpdate,
  onBookingUpdate,
  onPatientLocation,
  onPoll,
  pollIntervalMs = 5000,
  enabled = true,
}: UseLiveBedsOptions) {
  const [connected, setConnected] = useState(false);

  const onBedUpdateRef = useRef(onBedUpdate);
  const onBookingUpdateRef = useRef(onBookingUpdate);
  const onPatientLocationRef = useRef(onPatientLocation);
  const onPollRef = useRef(onPoll);

  useEffect(() => {
    onBedUpdateRef.current = onBedUpdate;
  }, [onBedUpdate]);

  useEffect(() => {
    onBookingUpdateRef.current = onBookingUpdate;
  }, [onBookingUpdate]);

  useEffect(() => {
    onPatientLocationRef.current = onPatientLocation;
  }, [onPatientLocation]);

  useEffect(() => {
    onPollRef.current = onPoll;
  }, [onPoll]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const pusherKey = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const pusherCluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;

    let pusher: Pusher | null = null;
    let channel: ReturnType<Pusher["subscribe"]> | null = null;

    if (pusherKey && pusherCluster) {
      pusher = new Pusher(pusherKey, {
        cluster: pusherCluster,
        channelAuthorization: {
          endpoint: "/api/pusher/auth",
          transport: "ajax",
        },
      });

      const handleStateChange = (states: { current: string }) => {
        setConnected(states.current === "connected");
      };

      pusher.connection.bind("state_change", handleStateChange);
      if (pusher.connection.state === "connected") {
        setConnected(true);
      }

      channel = pusher.subscribe(channelName);
      channel.bind("bed-update", (payload: LiveBedUpdateEvent) => {
        onBedUpdateRef.current?.(payload);
      });
      channel.bind("booking-update", (payload: LiveBookingUpdateEvent) => {
        onBookingUpdateRef.current?.(payload);
      });
      channel.bind("patient-location", (payload: LivePatientLocationEvent) => {
        onPatientLocationRef.current?.(payload);
      });
    }

    const intervalId = window.setInterval(() => {
      if (!pusher || pusher.connection.state !== "connected") {
        void onPollRef.current();
      }
    }, pollIntervalMs);

    return () => {
      window.clearInterval(intervalId);
      if (channel) {
        channel.unbind_all();
        pusher?.unsubscribe(channelName);
      }
      if (pusher) {
        pusher.connection.unbind_all();
        pusher.disconnect();
      }
      setConnected(false);
    };
  }, [channelName, enabled, pollIntervalMs]);

  const isConnected = enabled && connected;

  return {
    connected: isConnected,
    isPolling: enabled && !isConnected,
  };
}
