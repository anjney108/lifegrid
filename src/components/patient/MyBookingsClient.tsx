"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Loader2,
  Navigation,
  Phone,
  QrCode,
  RefreshCw,
  RotateCcw,
  Star,
  X,
  XCircle,
} from "lucide-react";
import { LiveDot } from "@/components/hospital/LiveDot";
import { BackButton } from "@/components/layout/BackButton";
import { LogoutButton } from "@/components/layout/LogoutButton";
import { brand } from "@/config/brand";
import { useLiveBeds } from "@/hooks/useLiveBeds";

interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
}

type RazorpayConstructor = new (options: {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: { name: string; email: string; contact: string };
  theme: { color: string };
  handler: (response: RazorpaySuccessResponse) => void;
}) => RazorpayInstance;

function loadRazorpayCheckout(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  const w = window as unknown as { Razorpay?: RazorpayConstructor };
  if (w.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export interface PatientBookingItem {
  id: string;
  hospital: {
    id: string;
    name: string;
    type: "government" | "private";
    phone: string;
    address: string;
    city: string;
    bookingFee: number;
  };
  bedType: {
    id: number;
    name: string;
    slug: string;
  };
  patientName: string;
  patientPhone: string;
  patientArea: string | null;
  notes: string | null;
  isEmergency: boolean;
  status:
    | "pending"
    | "accepted"
    | "rejected"
    | "cancelled"
    | "completed"
    | "arrived"
    | "admitted"
    | "expired";
  rejectionReason: string | null;
  admissionCode: string | null;
  etaMinutes: number | null;
  arriveBy: string | null;
  arrivedAt: string | null;
  admittedAt: string | null;
  dischargedAt: string | null;
  finalBillAmount: number | null;
  advanceAdjusted: number;
  patientDue: number;
  finalPaymentStatus: string;
  lastLat?: number | null;
  lastLng?: number | null;
  lastLocationAt?: string | null;
  remainingEtaMinutes?: number | null;
  advanceFeeDue: number;
  payment: {
    status: string;
    amountPaise: number;
    utrNumber?: string | null;
    paidAt: string | null;
  } | null;
  documents: Array<{
    id: string;
    docType: string;
    fileName: string;
    fileUrl: string;
    uploadedAt: string;
  }>;
  hasReviewedHospital: boolean;
  refundStatus?: "pending" | "approved" | "rejected" | null;
  refundReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

interface DemoCheckoutState {
  booking: PatientBookingItem;
  purpose: "booking_advance" | "final_bill";
  orderId: string;
  amount: number;
  currency: string;
  upiId: string;
  upiUri: string;
  qrDataUrl: string;
}

const TIMELINE_STEPS = ["pending", "accepted", "admitted", "completed"] as const;

function getTimelineIndex(status: PatientBookingItem["status"]): number {
  switch (status) {
    case "pending":
      return 0;
    case "accepted":
    case "arrived":
      return 1;
    case "admitted":
      return 2;
    case "completed":
      return 3;
    default:
      return -1;
  }
}

function getStatusBadge(status: PatientBookingItem["status"]): string {
  switch (status) {
    case "pending":
      return "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800";
    case "accepted":
    case "arrived":
      return "bg-[#F5F3FF] text-[#7C3AED] ring-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:ring-purple-700";
    case "admitted":
      return "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:ring-sky-800";
    case "completed":
      return "bg-purple-50 text-[#7C3AED] ring-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:ring-purple-700";
    case "expired":
    case "rejected":
      return "bg-rose-50 text-[#E04F5F] ring-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800";
    case "cancelled":
    default:
      return "bg-slate-100 text-[#64748B] ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700";
  }
}

export function MyBookingsClient({
  user,
  initialBookings,
}: {
  user: { id: string; name: string; email: string };
  initialBookings: PatientBookingItem[];
}) {
  const searchParams = useSearchParams();
  const autoOpenedPayRef = useRef(false);

  const [bookings, setBookings] =
    useState<PatientBookingItem[]>(initialBookings);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!message || message.type !== "success") return;
    const t = window.setTimeout(() => setMessage(null), 2500);
    return () => window.clearTimeout(t);
  }, [message]);

  const [reviewTarget, setReviewTarget] = useState<PatientBookingItem | null>(
    null
  );
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const [demoCheckout, setDemoCheckout] = useState<DemoCheckoutState | null>(
    null
  );
  const [utrNumber, setUtrNumber] = useState("");
  const [demoError, setDemoError] = useState<string | null>(null);
  const [verifyingDemo, setVerifyingDemo] = useState(false);

  // Live GPS sharing for accepted bookings
  const [locationConsent, setLocationConsent] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const lastGpsSentRef = useRef<number>(0);

  const acceptedBookingIds = useMemo(
    () => bookings.filter((b) => b.status === "accepted").map((b) => b.id),
    [bookings]
  );

  useEffect(() => {
    if (!locationConsent || acceptedBookingIds.length === 0) return;
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGpsStatus("Geolocation is not supported in this browser.");
      return;
    }

    const sendCoords = async (lat: number, lng: number) => {
      const now = Date.now();
      if (now - lastGpsSentRef.current < 24_000) return;
      lastGpsSentRef.current = now;

      await Promise.all(
        acceptedBookingIds.map(async (id) => {
          try {
            const res = await fetch(`/api/bookings/${id}/location`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ lat, lng }),
            });
            if (!res.ok) return;
            const data = (await res.json()) as {
              remainingEtaMinutes?: number;
              lastLocationAt?: string;
            };
            setBookings((prev) =>
              prev.map((row) =>
                row.id === id
                  ? {
                      ...row,
                      lastLat: lat,
                      lastLng: lng,
                      remainingEtaMinutes:
                        data.remainingEtaMinutes ?? row.remainingEtaMinutes,
                      lastLocationAt: data.lastLocationAt ?? row.lastLocationAt,
                    }
                  : row
              )
            );
          } catch {
            // Retry on next watch tick
          }
        })
      );
      setGpsStatus(
        `Live GPS shared at ${new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })}`
      );
    };

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        void sendCoords(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        setGpsStatus(`Location paused: ${err.message}`);
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 15_000 }
    );

    const intervalId = window.setInterval(() => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void sendCoords(pos.coords.latitude, pos.coords.longitude);
        },
        () => undefined,
        { enableHighAccuracy: true, maximumAge: 10_000, timeout: 10_000 }
      );
    }, 25_000);

    return () => {
      navigator.geolocation.clearWatch(watchId);
      window.clearInterval(intervalId);
    };
  }, [locationConsent, acceptedBookingIds]);

  const refreshBookings = useCallback(async () => {
    try {
      const res = await fetch("/api/bookings/mine", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { bookings: PatientBookingItem[] };
      setBookings(data.bookings);
    } catch {
      // Retry on next poll
    }
  }, []);

  const { connected } = useLiveBeds({
    channelName: `private-user-${user.id}`,
    onBookingUpdate: () => {
      void refreshBookings();
    },
    onPoll: refreshBookings,
  });

  async function handleCancel(bookingId: string) {
    setBusyId(bookingId);
    setMessage(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/cancel`, {
        method: "PATCH",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMessage({
          type: "error",
          text: data.error ?? "Unable to cancel booking.",
        });
        return;
      }
      setMessage({
        type: "success",
        text: "Booking cancelled successfully.",
      });
      await refreshBookings();
    } catch {
      setMessage({ type: "error", text: "Network error while cancelling." });
    } finally {
      setBusyId(null);
    }
  }

  const handleCheckout = useCallback(async (
    b: PatientBookingItem,
    purpose: "booking_advance" | "final_bill"
  ) => {
    setBusyId(b.id);
    setMessage(null);
    try {
      const orderRes = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: b.id, purpose }),
      });

      const orderData = (await orderRes.json()) as {
        mode?: "razorpay" | "demo";
        orderId?: string;
        amount?: number;
        amountPaise?: number;
        currency?: string;
        keyId?: string;
        error?: string;
      };

      if (!orderRes.ok || !orderData.orderId) {
        setMessage({
          type: "error",
          text: orderData.error ?? "Unable to initialize payment.",
        });
        return;
      }

      if (orderData.mode === "demo" || orderData.orderId.startsWith("order_demo_")) {
        const upiId = (
          process.env.NEXT_PUBLIC_DEMO_UPI_ID || "lifegrid@upi"
        ).trim();
        const amountInr =
          typeof orderData.amount === "number"
            ? orderData.amount
            : Number(((orderData.amountPaise ?? 0) / 100).toFixed(2));
        const currency = orderData.currency ?? "INR";
        const upiUri = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(
          brand.name
        )}&am=${amountInr}&tn=${encodeURIComponent(
          orderData.orderId
        )}&cu=${encodeURIComponent(currency)}`;

        const qrDataUrl = await QRCode.toDataURL(upiUri, {
          width: 220,
          margin: 2,
          errorCorrectionLevel: "M",
        });

        setUtrNumber("");
        setDemoError(null);
        setDemoCheckout({
          booking: b,
          purpose,
          orderId: orderData.orderId,
          amount: amountInr,
          currency,
          upiId,
          upiUri,
          qrDataUrl,
        });
        return;
      }

      const loaded = await loadRazorpayCheckout();
      if (!loaded) {
        setMessage({
          type: "error",
          text: "Could not load Razorpay Checkout. Check your internet connection.",
        });
        return;
      }

      if (!orderData.amountPaise || !orderData.keyId) {
        setMessage({
          type: "error",
          text: "Invalid Razorpay order response from server.",
        });
        return;
      }

      const RazorpayCtor = (
        window as unknown as { Razorpay?: RazorpayConstructor }
      ).Razorpay;
      if (!RazorpayCtor) {
        setMessage({ type: "error", text: "Razorpay SDK unavailable." });
        return;
      }

      const rzp = new RazorpayCtor({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency ?? "INR",
        name: brand.name,
        description:
          purpose === "final_bill"
            ? `Final Hospital Due — ${b.hospital.name}`
            : `Bed Booking Advance — ${b.hospital.name}`,
        order_id: orderData.orderId,
        prefill: {
          name: b.patientName,
          email: user.email,
          contact: b.patientPhone,
        },
        theme: { color: "#7C3AED" },
        handler: (response) => {
          void (async () => {
            try {
              const verifyRes = await fetch("/api/payments/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  bookingId: b.id,
                  purpose,
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                }),
              });
              const verifyData = (await verifyRes.json()) as {
                error?: string;
              };
              if (!verifyRes.ok) {
                setMessage({
                  type: "error",
                  text: verifyData.error ?? "Payment verification failed.",
                });
                return;
              }
              setMessage({
                type: "success",
                text:
                  purpose === "final_bill"
                    ? "Final bill payment verified!"
                    : "Booking fee verified! Your request is now visible to the hospital.",
              });
              await refreshBookings();
            } catch {
              setMessage({
                type: "error",
                text: "Network error verifying payment.",
              });
            }
          })();
        },
      });

      rzp.open();
    } catch {
      setMessage({ type: "error", text: "Unable to start payment." });
    } finally {
      setBusyId(null);
    }
  }, [refreshBookings, user.email]);

  useEffect(() => {
    const payId = searchParams.get("pay");
    if (!payId || autoOpenedPayRef.current) return;
    const target = bookings.find((b) => b.id === payId);
    if (
      target &&
      target.advanceFeeDue > 0 &&
      target.payment?.status !== "paid" &&
      target.payment?.status !== "pending_verification" &&
      target.status !== "cancelled" &&
      target.status !== "rejected" &&
      target.status !== "expired"
    ) {
      autoOpenedPayRef.current = true;
      void handleCheckout(target, "booking_advance");
    }
  }, [searchParams, bookings, handleCheckout]);

  async function handleConfirmDemoPayment(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!demoCheckout) return;

    const cleanUtr = utrNumber.trim();
    if (!/^\d{12}$/.test(cleanUtr)) {
      setDemoError("Please enter a valid 12-digit UPI UTR / Ref No.");
      return;
    }

    setVerifyingDemo(true);
    setDemoError(null);
    try {
      const verifyRes = await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: demoCheckout.booking.id,
          purpose: demoCheckout.purpose,
          razorpayOrderId: demoCheckout.orderId,
          utrNumber: cleanUtr,
        }),
      });
      const verifyData = (await verifyRes.json()) as {
        error?: string;
        status?: string;
      };
      if (!verifyRes.ok) {
        setDemoError(verifyData.error ?? "Unable to submit UTR.");
        return;
      }

      setDemoCheckout(null);
      setUtrNumber("");
      setMessage({
        type: "success",
        text: "UTR submitted! Payment is pending admin verification.",
      });
      await refreshBookings();
    } catch {
      setDemoError("Network error while verifying payment.");
    } finally {
      setVerifyingDemo(false);
    }
  }

  async function handleSubmitReview(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!reviewTarget) return;
    setSubmittingReview(true);
    setMessage(null);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hospitalId: reviewTarget.hospital.id,
          bookingId: reviewTarget.id,
          rating,
          comment,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMessage({
          type: "error",
          text: data.error ?? "Unable to post review.",
        });
        return;
      }
      setReviewTarget(null);
      setComment("");
      setRating(5);
      setMessage({ type: "success", text: "Thank you for your review!" });
      await refreshBookings();
    } catch {
      setMessage({ type: "error", text: "Network error submitting review." });
    } finally {
      setSubmittingReview(false);
    }
  }

  async function handleRequestRefund(booking: PatientBookingItem) {
    setBusyId(booking.id);
    setMessage(null);
    try {
      const res = await fetch(`/api/bookings/${booking.id}/refund-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: `Booking ${booking.status} at ${booking.hospital.name}`,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMessage({
          type: "error",
          text: data.error ?? "Unable to submit refund request.",
        });
        return;
      }
      setMessage({
        type: "success",
        text: "Refund request submitted. Admin will review it shortly.",
      });
      await refreshBookings();
    } catch {
      setMessage({
        type: "error",
        text: "Network error submitting refund request.",
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090D16]">
      <header className="border-b border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl shadow-xs">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <BackButton fallbackHref="/hospitals" />
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-bold text-[#0F172A] dark:text-slate-100">My Bookings</h1>
                <LiveDot connected={connected} />
              </div>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                {user.name} ({user.email})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              href="/hospitals"
              className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98]"
            >
              Find Hospitals
            </Link>
            <LogoutButton redirectTo="/login" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        {message ? (
          <div
            role={message.type === "error" ? "alert" : "status"}
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              message.type === "success"
                ? "border-purple-200 bg-purple-50 text-[#7C3AED] dark:border-violet-800 dark:bg-violet-950/80 dark:text-violet-200"
                : "border-rose-200 bg-rose-50 text-[#E04F5F] dark:border-rose-800 dark:bg-rose-950/80 dark:text-rose-200"
            }`}
          >
            <span>{message.text}</span>
            <button
              type="button"
              onClick={() => setMessage(null)}
              aria-label="Dismiss notification"
              className="shrink-0 rounded-lg px-1.5 py-0.5 text-base font-semibold leading-none opacity-75 transition hover:opacity-100"
            >
              ×
            </button>
          </div>
        ) : null}

        {acceptedBookingIds.length > 0 ? (
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-purple-200 bg-[#F5F3FF] dark:bg-purple-950/40 p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <Navigation className="mt-0.5 h-5 w-5 shrink-0 text-[#7C3AED] dark:text-purple-400" />
              <div className="text-xs">
                <p className="font-bold text-[#0F172A] dark:text-slate-100">
                  Live Arrival Tracking Available ({acceptedBookingIds.length}{" "}
                  accepted booking)
                </p>
                <p className="mt-0.5 text-[#64748B] dark:text-slate-400">
                  Keep this page open while traveling so the hospital reception
                  can track your live GPS & ETA every ~25s.
                  {gpsStatus ? ` (${gpsStatus})` : ""}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLocationConsent((prev) => !prev)}
              className={`shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                locationConsent
                  ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-500/20"
                  : "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-500/20 hover:bg-[#6D28D9]"
              }`}
            >
              {locationConsent
                ? "Sharing Live Location (Click to Pause)"
                : "Share Live Location"}
            </button>
          </div>
        ) : null}

        {bookings.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-10 text-center">
            <Building2 className="mx-auto h-10 w-10 text-[#7C3AED] dark:text-purple-400" />
            <h2 className="mt-3 text-lg font-bold text-[#0F172A] dark:text-slate-100">
              No bed requests yet
            </h2>
            <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
              Search verified hospitals to request a bed or check live
              availability.
            </p>
            <Link
              href="/hospitals"
              className="mt-5 inline-block rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98]"
            >
              Browse Hospitals
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((b) => {
              const timelineIdx = getTimelineIndex(b.status);
              const advancePendingVerify =
                b.payment?.status === "pending_verification";
              const advanceRejected = b.payment?.status === "failed";
              const canPayAdvance =
                b.advanceFeeDue > 0 &&
                !advancePendingVerify &&
                b.status !== "cancelled" &&
                b.status !== "rejected" &&
                b.status !== "expired";
              const finalPendingVerify =
                b.finalPaymentStatus === "pending_verification";
              const canPayFinalDue =
                b.finalBillAmount !== null &&
                b.patientDue > 0 &&
                b.finalPaymentStatus !== "paid" &&
                !finalPendingVerify;
              const canCancel =
                b.status === "pending" ||
                b.status === "accepted" ||
                b.status === "arrived";
              const canRequestRefund =
                b.payment?.status === "paid" &&
                (b.status === "expired" ||
                  b.status === "rejected" ||
                  b.status === "cancelled") &&
                !b.refundStatus;
              const canRetryNearby =
                b.status === "expired" || b.status === "rejected";
              const canReview =
                !b.hasReviewedHospital &&
                (b.status === "accepted" ||
                  b.status === "arrived" ||
                  b.status === "admitted" ||
                  b.status === "completed");

              return (
                <article
                  key={b.id}
                  className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-5 shadow-xs sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        {b.isEmergency ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#E04F5F] px-2.5 py-0.5 text-[11px] font-bold uppercase text-white">
                            <AlertCircle className="h-3 w-3" />
                            Emergency
                          </span>
                        ) : null}
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ${getStatusBadge(
                            b.status
                          )}`}
                        >
                          {b.status}
                        </span>
                        <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-[#0F172A] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
                          {b.bedType.name} Bed
                        </span>
                      </div>
                      <Link
                        href={`/hospitals/${b.hospital.id}`}
                        className="mt-2 block text-lg font-bold text-[#0F172A] dark:text-slate-100 hover:text-[#7C3AED] dark:text-purple-400"
                      >
                        {b.hospital.name}
                      </Link>
                      <p className="text-xs text-[#64748B] dark:text-slate-400">
                        {b.hospital.address}, {b.hospital.city}
                      </p>
                    </div>

                    <div className="text-right text-xs text-[#64748B] dark:text-slate-400">
                      <p>
                        {new Date(b.createdAt).toLocaleString([], {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </p>
                      <a
                        href={`tel:${b.hospital.phone.replace(/\s+/g, "")}`}
                        className="mt-1 inline-flex items-center gap-1 font-semibold text-[#7C3AED] dark:text-purple-400 hover:underline"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        {b.hospital.phone}
                      </a>
                    </div>
                  </div>

                  {/* Admission Code & ETA */}
                  {b.admissionCode || b.arriveBy ? (
                    <div className="mt-4 grid gap-3 rounded-xl border border-purple-200 bg-[#F5F3FF] dark:bg-purple-950/40 p-3.5 text-xs sm:grid-cols-3">
                      {b.admissionCode ? (
                        <div>
                          <span className="text-[#64748B] dark:text-slate-400">Admission Code</span>
                          <p className="font-mono text-sm font-bold text-[#7C3AED] dark:text-purple-400">
                            {b.admissionCode}
                          </p>
                        </div>
                      ) : null}
                      {b.etaMinutes !== null || b.remainingEtaMinutes != null ? (
                        <div>
                          <span className="text-[#64748B] dark:text-slate-400">
                            {b.remainingEtaMinutes != null
                              ? "Live Remaining ETA"
                              : "Estimated ETA"}
                          </span>
                          <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                            ~{b.remainingEtaMinutes ?? b.etaMinutes} mins
                          </p>
                        </div>
                      ) : null}
                      {b.arriveBy && b.status === "accepted" ? (
                        <div>
                          <span className="text-[#64748B] dark:text-slate-400">Arrive By</span>
                          <p className="inline-flex items-center gap-1 font-semibold text-[#E04F5F]">
                            <Clock className="h-3.5 w-3.5" />
                            {new Date(b.arriveBy).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {/* Timeline */}
                  {timelineIdx >= 0 ? (
                    <div className="mt-4 grid grid-cols-4 gap-2 text-center text-[11px] font-semibold">
                      {TIMELINE_STEPS.map((step, idx) => (
                        <div
                          key={step}
                          className={`rounded-lg border px-2 py-1.5 capitalize ${
                            idx <= timelineIdx
                              ? "border-[#7C3AED] bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-500/20"
                              : "border-slate-200 bg-slate-100 text-[#64748B] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {step}
                        </div>
                      ))}
                    </div>
                  ) : b.rejectionReason ? (
                    <p className="mt-3 text-xs text-[#E04F5F]">
                      Reason: {b.rejectionReason}
                    </p>
                  ) : null}

                  {/* Billing & Discharge PDF */}
                  {b.finalBillAmount !== null || b.documents.length > 0 ? (
                    <div className="mt-4 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs">
                      {b.finalBillAmount !== null ? (
                        <div className="flex flex-wrap gap-4 text-[#0F172A] dark:text-slate-100">
                          <span>
                            Final Bill:{" "}
                            <strong>₹{b.finalBillAmount.toFixed(2)}</strong>
                          </span>
                          <span>
                            Advance Adjusted:{" "}
                            <strong>₹{b.advanceAdjusted.toFixed(2)}</strong>
                          </span>
                          <span>
                            Patient Due:{" "}
                            <strong className="text-[#7C3AED] dark:text-purple-400">
                              ₹{b.patientDue.toFixed(2)}
                            </strong>
                          </span>
                        </div>
                      ) : null}
                      {b.documents.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {b.documents.map((doc) => (
                            <a
                              key={doc.id}
                              href={doc.fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 font-semibold text-[#7C3AED] hover:bg-[#F5F3FF] dark:border-slate-700 dark:bg-slate-800 dark:text-purple-300 dark:hover:bg-slate-700"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              {doc.fileName}
                            </a>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {/* Actions */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-3">
                    <span className="text-xs text-[#64748B] dark:text-slate-400">
                      Patient: {b.patientName} ({b.patientPhone})
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      {advancePendingVerify ? (
                        <span className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800">
                          Advance UTR Pending Verification
                          {b.payment?.utrNumber
                            ? ` (${b.payment.utrNumber})`
                            : ""}
                        </span>
                      ) : null}

                      {advanceRejected && b.advanceFeeDue > 0 ? (
                        <span className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-[#E04F5F] ring-1 ring-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800">
                          Previous UTR Rejected — Retry
                        </span>
                      ) : null}

                      {canPayAdvance ? (
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() =>
                            void handleCheckout(b, "booking_advance")
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:opacity-50"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          Pay Advance (₹{b.advanceFeeDue})
                        </button>
                      ) : null}

                      {finalPendingVerify ? (
                        <span className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800">
                          Final Bill UTR Pending Verification
                        </span>
                      ) : null}

                      {canPayFinalDue ? (
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() =>
                            void handleCheckout(b, "final_bill")
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:opacity-50"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          Pay Final Bill (₹{b.patientDue.toFixed(2)})
                        </button>
                      ) : null}

                      {canReview ? (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewTarget(b);
                            setRating(5);
                            setComment("");
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#7C3AED] hover:bg-[#F5F3FF] dark:border-slate-700 dark:bg-slate-800 dark:text-purple-300 dark:hover:bg-slate-700"
                        >
                          <Star className="h-3.5 w-3.5" />
                          Leave Review
                        </button>
                      ) : null}

                      {b.refundStatus === "pending" ? (
                        <span className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800">
                          Refund Requested (Pending Admin)
                        </span>
                      ) : b.refundStatus === "approved" ||
                        b.payment?.status === "refunded" ? (
                        <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800">
                          Refund Approved
                        </span>
                      ) : b.refundStatus === "rejected" ? (
                        <span className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-[#E04F5F] ring-1 ring-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800">
                          Refund Declined
                        </span>
                      ) : null}

                      {canRequestRefund ? (
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() => void handleRequestRefund(b)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-900/60"
                        >
                          {busyId === b.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="h-3.5 w-3.5" />
                          )}
                          Request Refund (₹{Math.round((b.payment?.amountPaise ?? 0) / 100)})
                        </button>
                      ) : null}

                      {canRetryNearby ? (
                        <Link
                          href={`/hospitals?city=${encodeURIComponent(b.hospital.city)}&bedType=${encodeURIComponent(b.bedType.slug)}&availableOnly=true`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm shadow-violet-500/20 hover:from-violet-700 hover:to-indigo-700"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Retry Nearby Hospital
                        </Link>
                      ) : null}

                      {canCancel ? (
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() => void handleCancel(b.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-[#E04F5F] hover:bg-red-50 disabled:opacity-50"
                        >
                          {busyId === b.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5" />
                          )}
                          Cancel Request
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Review Modal */}
      {reviewTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSubmitReview}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-xl"
          >
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
              Review {reviewTarget.hospital.name}
            </h2>
            <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
              Share your experience to help other patients.
            </p>

            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                Rating
              </label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${
                      rating === n
                        ? "border-[#7C3AED] bg-[#F5F3FF] dark:bg-purple-950/40 text-[#7C3AED] dark:text-purple-400"
                        : "border-slate-200/80 dark:border-white/10 text-[#64748B] dark:text-slate-400"
                    }`}
                  >
                    {n} ★
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <label
                htmlFor="review-comment"
                className="mb-1.5 block text-xs font-semibold text-[#0F172A] dark:text-slate-100"
              >
                Comment (optional)
              </label>
              <textarea
                id="review-comment"
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Cleanliness, admission speed, staff care..."
                className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 p-3 text-sm focus:border-[#7C3AED] focus:outline-none"
              />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="rounded-xl border border-slate-200/80 dark:border-white/10 px-4 py-2 text-xs font-semibold text-[#64748B] dark:text-slate-400"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReview}
                className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:opacity-60"
              >
                {submittingReview ? "Submitting..." : "Submit Review"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Demo UPI QR Checkout Modal */}
      {demoCheckout ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleConfirmDemoPayment}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200">
                  <QrCode className="h-3 w-3" />
                  Demo UPI Checkout
                </span>
                <h2 className="mt-2 text-lg font-bold text-[#0F172A] dark:text-slate-100">
                  {demoCheckout.purpose === "final_bill"
                    ? "Pay Final Bill"
                    : "Pay Booking Advance"}
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  {demoCheckout.booking.hospital.name} •{" "}
                  {demoCheckout.booking.bedType.name} Bed
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDemoCheckout(null)}
                className="rounded-lg p-1.5 text-[#64748B] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close payment modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50 dark:bg-slate-950 p-4 text-center">
              <p className="text-xs font-medium text-[#64748B] dark:text-slate-400">Amount Payable</p>
              <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-[#7C3AED] dark:text-purple-400">
                ₹{demoCheckout.amount.toFixed(2)}
              </p>

              <div className="mx-auto mt-3 inline-block rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-2.5 shadow-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={demoCheckout.qrDataUrl}
                  alt="Dynamic UPI QR Code"
                  width={200}
                  height={200}
                  className="h-48 w-48"
                />
              </div>

              <p className="mt-2.5 text-xs text-[#64748B] dark:text-slate-400">
                Scan with any UPI app (GPay, PhonePe, Paytm, BHIM)
              </p>
              <p className="mt-1 font-mono text-[11px] font-semibold text-[#0F172A] dark:text-slate-100">
                UPI ID: {demoCheckout.upiId}
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-[#64748B] dark:text-slate-400">
                Order: {demoCheckout.orderId}
              </p>
              <a
                href={demoCheckout.upiUri}
                className="mt-2 inline-block text-xs font-semibold text-[#7C3AED] dark:text-purple-400 hover:underline"
              >
                Open in UPI App
              </a>
            </div>

            <div className="mt-4">
              <label
                htmlFor="demo-utr"
                className="mb-1.5 block text-xs font-semibold text-[#0F172A] dark:text-slate-100"
              >
                12-digit UPI UTR / Ref No (Required)
              </label>
              <input
                id="demo-utr"
                type="text"
                inputMode="numeric"
                required
                minLength={12}
                maxLength={12}
                pattern="\d{12}"
                value={utrNumber}
                onChange={(e) => {
                  setUtrNumber(e.target.value.replace(/\D/g, "").slice(0, 12));
                  setDemoError(null);
                }}
                placeholder="Enter 12-digit UTR after paying"
                className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 px-3.5 py-2 font-mono text-sm focus:border-[#7C3AED] focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-[#64748B] dark:text-slate-400">
                After scanning and paying via UPI, enter your 12-digit UTR for
                admin verification.
              </p>
            </div>

            {demoError ? (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#E04F5F]"
              >
                {demoError}
              </div>
            ) : null}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDemoCheckout(null)}
                className="rounded-xl border border-slate-200/80 dark:border-white/10 px-4 py-2 text-xs font-semibold text-[#64748B] dark:text-slate-400"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={verifyingDemo || utrNumber.trim().length !== 12}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:opacity-60"
              >
                {verifyingDemo ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                {verifyingDemo ? "Submitting..." : "Confirm / Submit UTR"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
