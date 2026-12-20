"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  BedDouble,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  History,
  Loader2,
  Minus,
  Navigation,
  Phone,
  Plus,
  Save,
  ShieldAlert,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { LiveDot } from "@/components/hospital/LiveDot";
import { BackButton } from "@/components/layout/BackButton";
import { LogoutButton } from "@/components/layout/LogoutButton";
import { useLiveBeds } from "@/hooks/useLiveBeds";

export interface DashboardBedRow {
  bedTypeId: number;
  slug: string;
  name: string;
  displayOrder: number;
  totalBeds: number;
  availableBeds: number;
  bookingFee: number;
  dailyCharge: number | null;
  commissionPercent: number;
  updatedAt: string | null;
}

export interface DashboardBedLog {
  id: string;
  bedTypeName: string;
  previousTotal: number;
  newTotal: number;
  previousAvailable: number;
  newAvailable: number;
  changedAt: string;
}

export interface DashboardBooking {
  id: string;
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
  bedDeducted: boolean;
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
  commissionAmount: number;
  stayAlertNotifiedAt: string | null;
  stayExtensionReason: string | null;
  lastLat: number | null;
  lastLng: number | null;
  lastLocationAt: string | null;
  remainingEtaMinutes: number | null;
  bedType: {
    id: number;
    slug: string;
    name: string;
  };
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
  createdAt: string;
  updatedAt: string;
}

interface HospitalDashboardClientProps {
  hospital: {
    id: string;
    name: string;
    type: "government" | "private";
    city: string;
    latitude: number;
    longitude: number;
    bookingFee: number;
    imageUrl: string | null;
    isVerified: boolean;
    isActive: boolean;
  };
  operatorEmail: string;
  stayAlertHours: number;
  maxBookingFee: number;
  initialBeds: DashboardBedRow[];
  initialLogs: DashboardBedLog[];
  initialBookings: DashboardBooking[];
}

function getStatusBadgeClass(status: DashboardBooking["status"]): string {
  switch (status) {
    case "pending":
      return "bg-amber-50 text-amber-700 ring-amber-200";
    case "accepted":
    case "arrived":
      return "bg-[#F5F3FF] dark:bg-purple-950/40 text-[#7C3AED] dark:text-purple-400 ring-purple-200";
    case "admitted":
      return "bg-sky-50 text-sky-700 ring-sky-200";
    case "completed":
      return "bg-purple-50 text-[#7C3AED] dark:text-purple-400 ring-purple-200";
    case "expired":
    case "rejected":
    case "cancelled":
    default:
      return "bg-slate-100 dark:bg-slate-800 text-[#64748B] dark:text-slate-400 ring-slate-200";
  }
}

function isBookingOverStayLimit(
  booking: DashboardBooking,
  stayAlertHours: number
): boolean {
  if (
    booking.dischargedAt ||
    booking.stayAlertNotifiedAt ||
    booking.status !== "admitted"
  ) {
    return false;
  }
  const startIso = booking.admittedAt ?? booking.updatedAt;
  const elapsedHours =
    (Date.now() - new Date(startIso).getTime()) / (1000 * 60 * 60);
  return elapsedHours > stayAlertHours;
}

export function HospitalDashboardClient({
  hospital,
  operatorEmail,
  stayAlertHours,
  maxBookingFee,
  initialBeds,
  initialLogs,
  initialBookings,
}: HospitalDashboardClientProps) {
  const router = useRouter();
  const [beds, setBeds] = useState<DashboardBedRow[]>(initialBeds);
  const [logs, setLogs] = useState<DashboardBedLog[]>(initialLogs);
  const [bookings, setBookings] = useState<DashboardBooking[]>(initialBookings);
  const [dirtyBeds, setDirtyBeds] = useState(false);

  const [savingBeds, setSavingBeds] = useState(false);
  const [bedMessage, setBedMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const QUEUE_PAGE_SIZE = 5;
  const [tab, setTab] = useState<"active" | "history">("active");
  const [queuePage, setQueuePage] = useState(1);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [admitInputs, setAdmitInputs] = useState<Record<string, string>>({});
  const [bookingMessage, setBookingMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Discharge modal state
  const [dischargeTarget, setDischargeTarget] =
    useState<DashboardBooking | null>(null);
  const [finalBillAmount, setFinalBillAmount] = useState("");
  const [finalPaymentStatus, setFinalPaymentStatus] = useState<"paid" | "unpaid">(
    "paid"
  );
  const [dischargeFile, setDischargeFile] = useState<File | null>(null);
  const [discharging, setDischarging] = useState(false);

  // Stay alert notify state
  const [stayNotifyTarget, setStayNotifyTarget] =
    useState<DashboardBooking | null>(null);
  const [stayReason, setStayReason] = useState("");
  const [notifyingAdmin, setNotifyingAdmin] = useState(false);

  const [hospitalImageUrl, setHospitalImageUrl] = useState<string | null>(
    hospital.imageUrl
  );
  const [uploadingImage, setUploadingImage] = useState(false);

  useEffect(() => {
    if (!bedMessage || bedMessage.type !== "success") return;
    const t = window.setTimeout(() => setBedMessage(null), 2500);
    return () => window.clearTimeout(t);
  }, [bedMessage]);

  useEffect(() => {
    if (!bookingMessage || bookingMessage.type !== "success") return;
    const t = window.setTimeout(() => setBookingMessage(null), 2500);
    return () => window.clearTimeout(t);
  }, [bookingMessage]);

  const refreshDashboard = useCallback(async () => {
    try {
      const [bedsRes, bookingsRes] = await Promise.all([
        fetch("/api/hospital/me/beds", { cache: "no-store" }),
        fetch("/api/hospital/me/bookings", { cache: "no-store" }),
      ]);

      if (bedsRes.ok) {
        const bedsData = (await bedsRes.json()) as {
          beds: DashboardBedRow[];
          recentLogs: DashboardBedLog[];
        };
        if (!dirtyBeds) {
          setBeds(bedsData.beds);
        }
        setLogs(bedsData.recentLogs);
      }

      if (bookingsRes.ok) {
        const bookingsData = (await bookingsRes.json()) as {
          bookings: DashboardBooking[];
        };
        setBookings(bookingsData.bookings);
      }
    } catch {
      // Retry on next poll tick
    }
  }, [dirtyBeds]);

  const { connected } = useLiveBeds({
    channelName: `hospital-${hospital.id}`,
    onBedUpdate: (event) => {
      if (event.hospitalId !== hospital.id || dirtyBeds) return;
      const map = new Map(event.beds.map((b) => [b.bedTypeId, b]));
      setBeds((prev) =>
        prev.map((row) => {
          const updated = map.get(row.bedTypeId);
          return updated
            ? {
                ...row,
                totalBeds: updated.totalBeds,
                availableBeds: updated.availableBeds,
                updatedAt: event.updatedAt,
              }
            : row;
        })
      );
    },
    onBookingUpdate: () => {
      void refreshDashboard();
    },
    onPatientLocation: (event) => {
      setBookings((prev) =>
        prev.map((row) =>
          row.id === event.bookingId
            ? {
                ...row,
                lastLat: event.lastLat,
                lastLng: event.lastLng,
                lastLocationAt: event.lastLocationAt,
                remainingEtaMinutes: event.remainingEtaMinutes,
              }
            : row
        )
      );
    },
    onPoll: refreshDashboard,
  });

  function updateBedRow(
    bedTypeId: number,
    field: "availableBeds" | "totalBeds",
    nextVal: number
  ) {
    const safeVal = Math.max(0, Math.min(10000, Math.floor(nextVal || 0)));
    setDirtyBeds(true);
    setBedMessage(null);
    setBeds((prev) =>
      prev.map((row) => {
        if (row.bedTypeId !== bedTypeId) return row;
        if (field === "totalBeds") {
          return {
            ...row,
            totalBeds: safeVal,
            availableBeds: Math.min(row.availableBeds, safeVal),
          };
        }
        return {
          ...row,
          availableBeds: Math.min(safeVal, row.totalBeds),
        };
      })
    );
  }

  function updateBedCharge(
    bedTypeId: number,
    field: "bookingFee" | "dailyCharge",
    raw: string
  ) {
    setDirtyBeds(true);
    setBedMessage(null);
    setBeds((prev) =>
      prev.map((row) => {
        if (row.bedTypeId !== bedTypeId) return row;
        if (field === "dailyCharge") {
          if (raw.trim() === "") return { ...row, dailyCharge: null };
          const num = Math.max(0, Math.min(500000, Number(raw) || 0));
          return { ...row, dailyCharge: num };
        }
        const fee = Math.max(0, Math.min(maxBookingFee, Number(raw) || 0));
        return { ...row, bookingFee: fee };
      })
    );
  }

  async function handleSaveBeds() {
    setSavingBeds(true);
    setBedMessage(null);
    try {
      const res = await fetch("/api/hospital/me/beds", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          beds: beds.map((b) => ({
            bedTypeId: b.bedTypeId,
            totalBeds: b.totalBeds,
            availableBeds: b.availableBeds,
            ...(hospital.type === "private"
              ? { dailyCharge: b.dailyCharge }
              : {}),
          })),
        }),
      });
      const data = (await res.json()) as {
        beds?: DashboardBedRow[];
        recentLogs?: DashboardBedLog[];
        error?: string;
      };
      if (!res.ok || !data.beds) {
        setBedMessage({
          type: "error",
          text: data.error ?? "Failed to save bed counts.",
        });
        return;
      }

      setBeds(data.beds);
      if (data.recentLogs) setLogs(data.recentLogs);
      setDirtyBeds(false);
      setBedMessage({
        type: "success",
        text: "Bed counts saved and broadcast live.",
      });
    } catch {
      setBedMessage({
        type: "error",
        text: "Network error while saving bed counts.",
      });
    } finally {
      setSavingBeds(false);
    }
  }

  async function handleBookingAction(
    bookingId: string,
    action: "accept" | "reject" | "complete" | "arrive" | "admit",
    extra?: { rejectionReason?: string; admissionCode?: string }
  ) {
    if (action === "admit" && !extra?.admissionCode?.trim()) {
      setBookingMessage({
        type: "error",
        text: "Please enter the admission code (LG-YYYY-XXXX) before verifying.",
      });
      return;
    }
    setBusyBookingId(bookingId);
    setBookingMessage(null);
    try {
      const res = await fetch(`/api/hospital/me/bookings/${bookingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          ...(extra?.rejectionReason
            ? { rejectionReason: extra.rejectionReason }
            : {}),
          ...(extra?.admissionCode ? { admissionCode: extra.admissionCode } : {}),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        booking?: { admissionCode?: string | null };
      };
      if (!res.ok) {
        setBookingMessage({
          type: "error",
          text: data.error ?? `Unable to ${action} booking.`,
        });
        return;
      }

      setRejectingId(null);
      setRejectionReason("");
      setBookingMessage({
        type: "success",
        text:
          action === "accept"
            ? "Request accepted. Patient received their admission code."
            : action === "admit"
              ? "ID verified and treatment started."
              : action === "reject"
                ? "Request rejected."
                : "Booking updated.",
      });
      await refreshDashboard();
    } catch {
      setBookingMessage({
        type: "error",
        text: "Network error while updating booking.",
      });
    } finally {
      setBusyBookingId(null);
    }
  }

  async function handleDischargeSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!dischargeTarget || !dischargeFile) return;
if (dischargeFile.size > 4 * 1024 * 1024) {
      setBookingMessage({
        type: "error",
        text: "PDF must be 4 MB or smaller on live deployment.",
      });
      return;
    }
    setDischarging(true);
    setBookingMessage(null);
    try {
      const formData = new FormData();
      formData.append("finalBillAmount", finalBillAmount);
      formData.append("finalPaymentStatus", finalPaymentStatus);
      formData.append("file", dischargeFile);

      const res = await fetch(
        `/api/hospital/me/bookings/${dischargeTarget.id}/discharge`,
        {
          method: "POST",
          body: formData,
        }
      );
      const rawText = await res.text();
      let data: {
        error?: string;
        booking?: { patientDue: number; commissionAmount: number };
      } = {};
      try {
        data = JSON.parse(rawText) as typeof data;
      } catch {
        data = {
          error: `Upload failed (${res.status}): ${rawText.slice(0, 120) || "Server error"}`,
        };
      }

      if (!res.ok) {
        setBookingMessage({
          type: "error",
          text: data.error ?? "Unable to complete discharge.",
        });
        return;
      }

      setDischargeTarget(null);
      setFinalBillAmount("");
      setDischargeFile(null);
      setBookingMessage({
        type: "success",
        text: `Discharged & PDF uploaded. Patient due: ₹${
          data.booking?.patientDue ?? 0
        }, Commission: ₹${data.booking?.commissionAmount ?? 0}.`,
      });
      await refreshDashboard();
    } catch {
      setBookingMessage({
        type: "error",
        text: "Network error during discharge.",
      });
    } finally {
      setDischarging(false);
    }
  }

  async function handleImageUpload(file: File | null) {
    if (!file) return;
    setUploadingImage(true);
    setBedMessage(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/hospital/me/image", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as { imageUrl?: string; error?: string };
      if (!res.ok || !data.imageUrl) {
        setBedMessage({
          type: "error",
          text: data.error ?? "Failed to upload hospital image.",
        });
        return;
      }
      setHospitalImageUrl(data.imageUrl);
      setBedMessage({
        type: "success",
        text: "Hospital photo updated.",
      });
      router.refresh();
    } catch {
      setBedMessage({
        type: "error",
        text: "Network error while uploading image.",
      });
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleStayAlertSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!stayNotifyTarget) return;
    setNotifyingAdmin(true);
    setBookingMessage(null);
    try {
      const res = await fetch(
        `/api/hospital/me/bookings/${stayNotifyTarget.id}/stay-alert`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: stayReason }),
        }
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBookingMessage({
          type: "error",
          text: data.error ?? "Failed to notify admin.",
        });
        return;
      }

      setStayNotifyTarget(null);
      setStayReason("");
      setBookingMessage({
        type: "success",
        text: "Admin notified of extended stay.",
      });
      await refreshDashboard();
    } catch {
      setBookingMessage({
        type: "error",
        text: "Network error while notifying admin.",
      });
    } finally {
      setNotifyingAdmin(false);
    }
  }

  const totalCapacity = beds.reduce((s, b) => s + b.totalBeds, 0);
  const totalAvailable = beds.reduce((s, b) => s + b.availableBeds, 0);
  const activeBookings = bookings.filter(
    (b) =>
      b.status === "pending" ||
      b.status === "accepted" ||
      b.status === "arrived" ||
      b.status === "admitted"
  );
  const historyBookings = bookings.filter(
    (b) =>
      b.status === "completed" ||
      b.status === "rejected" ||
      b.status === "cancelled" ||
      b.status === "expired"
  );
  const emergencyPendingCount = bookings.filter(
    (b) => b.status === "pending" && b.isEmergency
  ).length;
  const stayAlerts = bookings.filter((b) =>
    isBookingOverStayLimit(b, stayAlertHours)
  );

  const displayedBookings = tab === "active" ? activeBookings : historyBookings;
  const totalQueuePages = Math.max(
    1,
    Math.ceil(displayedBookings.length / QUEUE_PAGE_SIZE)
  );
  const safeQueuePage = Math.min(queuePage, totalQueuePages);
  const paginatedBookings = displayedBookings.slice(
    (safeQueuePage - 1) * QUEUE_PAGE_SIZE,
    safeQueuePage * QUEUE_PAGE_SIZE
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090D16]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl shadow-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <BackButton fallbackHref="/" />
            <Link
              href="/"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-500/20"
            >
              <Activity className="h-5 w-5" />
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-[#0F172A] dark:text-slate-100 sm:text-xl">
                  {hospital.name}
                </h1>
                <span className="rounded-full bg-[#F5F3FF] dark:bg-purple-950/40 px-2.5 py-0.5 text-xs font-semibold text-[#7C3AED] dark:text-purple-400 ring-1 ring-purple-200">
                  {hospital.type === "government" ? "Government" : "Private"}
                </span>
                <LiveDot connected={connected} />
              </div>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                {hospital.city} • Signed in as {operatorEmail}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {hospitalImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={hospitalImageUrl}
                alt={hospital.name}
                className="h-9 w-9 rounded-lg border border-slate-200/80 dark:border-white/10 object-cover"
              />
            ) : null}
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl px-3 py-2 text-xs font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800">
              <Upload className="h-3.5 w-3.5 text-[#7C3AED] dark:text-purple-400" />
              {uploadingImage ? "Uploading..." : "Hospital Photo"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploadingImage}
                onChange={(e) =>
                  void handleImageUpload(e.target.files?.[0] ?? null)
                }
                className="sr-only"
              />
            </label>
            {hospital.isVerified ? (
              <Link
                href={`/hospitals/${hospital.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl px-3.5 py-2 text-xs font-semibold text-[#7C3AED] dark:text-purple-400 hover:bg-[#F5F3FF] dark:hover:bg-slate-700"
              >
                Public Listing
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            ) : null}
            <LogoutButton redirectTo="/hospital/login" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Forced Stay Alert Banner (> stayAlertHours without discharge) */}
        {stayAlerts.map((alertBooking) => (
          <div
            key={alertBooking.id}
            role="alert"
            className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-[#E04F5F] bg-red-50 p-4 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#E04F5F]" />
              <div className="text-sm">
                <p className="font-bold text-[#E04F5F]">
                  Stay Alert (&gt;{stayAlertHours}h): {alertBooking.patientName} (
                  {alertBooking.admissionCode ?? alertBooking.bedType.name})
                </p>
                <p className="text-xs text-red-900">
                  Action required: notify an administrator with the extension
                  reason or discharge the patient and upload the PDF summary.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setStayNotifyTarget(alertBooking);
                  setStayReason("");
                }}
                className="rounded-xl border border-red-300 bg-white dark:bg-slate-900/75 dark:backdrop-blur-xl px-3.5 py-2 text-xs font-semibold text-[#E04F5F] hover:bg-red-100"
              >
                Notify Admin (with reason)
              </button>
              <button
                type="button"
                onClick={() => {
                  setDischargeTarget(alertBooking);
                  setFinalBillAmount("");
                  setDischargeFile(null);
                }}
                className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98]"
              >
                Discharge & Upload PDF
              </button>
            </div>
          </div>
        ))}

        {!hospital.isVerified ? (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">Pending Admin Verification</p>
              <p className="text-xs text-amber-800">
                Your hospital is not visible in public search until verified by
                an admin.
              </p>
            </div>
          </div>
        ) : null}

        {/* Summary Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
              Available Beds
            </p>
            <p className="mt-2 text-3xl font-extrabold tabular-nums tabular-nums text-[#7C3AED] dark:text-purple-400">
              {totalAvailable}
            </p>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
              of {totalCapacity} total
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
              Active Cases
            </p>
            <p className="mt-2 text-3xl font-extrabold tabular-nums tabular-nums text-[#0F172A] dark:text-slate-100">
              {activeBookings.length}
            </p>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
              Pending, accepted, or admitted
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
              Emergency Queue
            </p>
            <p
              className={`mt-2 text-3xl font-extrabold tabular-nums tabular-nums ${
                emergencyPendingCount > 0 ? "text-[#E04F5F]" : "text-[#0F172A] dark:text-slate-100"
              }`}
            >
              {emergencyPendingCount}
            </p>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
              Urgent requests pending
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
              History
            </p>
            <p className="mt-2 text-3xl font-extrabold tabular-nums tabular-nums text-[#0F172A] dark:text-slate-100">
              {historyBookings.length}
            </p>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
              Discharged, rejected, expired
            </p>
          </div>
        </div>

        {/* Main 2-column grid */}
        <div className="grid items-start gap-8 lg:grid-cols-[1.05fr_1.15fr]">
          {/* Left: Bed Steppers */}
          <section className="space-y-6">
            <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="flex items-center gap-2.5">
                  <BedDouble className="h-5 w-5 text-[#7C3AED] dark:text-purple-400" />
                  <div>
                    <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
                      Live Bed Inventory
                    </h2>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      Adjust counts and save to broadcast live
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSaveBeds}
                  disabled={savingBeds || !dirtyBeds}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingBeds ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {savingBeds ? "Saving..." : "Save Bed Counts"}
                </button>
              </div>

              {bedMessage ? (
                <div
                  role={bedMessage.type === "error" ? "alert" : "status"}
                  className={`mt-4 flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm ${
                    bedMessage.type === "success"
                      ? "border-purple-200 bg-purple-50 text-[#7C3AED] dark:border-violet-800 dark:bg-violet-950/80 dark:text-violet-200"
                      : "border-rose-200 bg-rose-50 text-[#E04F5F] dark:border-rose-800 dark:bg-rose-950/80 dark:text-rose-200"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {bedMessage.type === "success" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0" />
                    )}
                    <span>{bedMessage.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBedMessage(null)}
                    aria-label="Dismiss notification"
                    className="shrink-0 rounded-lg px-1.5 py-0.5 text-base font-semibold leading-none opacity-75 transition hover:opacity-100"
                  >
                    ×
                  </button>
                </div>
              ) : null}

              <div className="mt-5 space-y-3">
                {beds.map((bed) => (
                  <div
                    key={bed.bedTypeId}
                    className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-slate-800/60"
                  >
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="font-bold text-[#0F172A] dark:text-slate-100">{bed.name}</p>
                      <p className="text-xs text-[#64748B] dark:text-slate-400">
                        {bed.availableBeds} available of {bed.totalBeds} total
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      <div>
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                          Available
                        </span>
                        <div className="inline-flex items-center rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl">
                          <button
                            type="button"
                            aria-label={`Decrease available ${bed.name} beds`}
                            onClick={() =>
                              updateBedRow(
                                bed.bedTypeId,
                                "availableBeds",
                                bed.availableBeds - 1
                              )
                            }
                            disabled={bed.availableBeds <= 0}
                            className="p-2 text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-30"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <input
                            type="number"
                            min={0}
                            max={bed.totalBeds}
                            aria-label={`Available ${bed.name} beds`}
                            value={bed.availableBeds}
                            onChange={(e) =>
                              updateBedRow(
                                bed.bedTypeId,
                                "availableBeds",
                                Number(e.target.value)
                              )
                            }
                            className="w-14 border-x border-slate-200/80 bg-transparent py-1.5 text-center text-sm font-bold tabular-nums text-[#7C3AED] focus:outline-none dark:border-white/10 dark:text-violet-300"
                          />
                          <button
                            type="button"
                            aria-label={`Increase available ${bed.name} beds`}
                            onClick={() =>
                              updateBedRow(
                                bed.bedTypeId,
                                "availableBeds",
                                bed.availableBeds + 1
                              )
                            }
                            disabled={bed.availableBeds >= bed.totalBeds}
                            className="p-2 text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-30"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div>
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                          Total
                        </span>
                        <div className="inline-flex items-center rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl">
                          <button
                            type="button"
                            aria-label={`Decrease total ${bed.name} beds`}
                            onClick={() =>
                              updateBedRow(
                                bed.bedTypeId,
                                "totalBeds",
                                bed.totalBeds - 1
                              )
                            }
                            disabled={bed.totalBeds <= 0}
                            className="p-2 text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-30"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <input
                            type="number"
                            min={0}
                            aria-label={`Total ${bed.name} beds`}
                            value={bed.totalBeds}
                            onChange={(e) =>
                              updateBedRow(
                                bed.bedTypeId,
                                "totalBeds",
                                Number(e.target.value)
                              )
                            }
                            className="w-14 border-x border-slate-200/80 bg-transparent py-1.5 text-center text-sm font-semibold tabular-nums text-[#0F172A] focus:outline-none dark:border-white/10 dark:text-slate-100"
                          />
                          <button
                            type="button"
                            aria-label={`Increase total ${bed.name} beds`}
                            onClick={() =>
                              updateBedRow(
                                bed.bedTypeId,
                                "totalBeds",
                                bed.totalBeds + 1
                              )
                            }
                            className="p-2 text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-3 text-xs dark:border-white/10">
                      <span className="rounded-md bg-white px-2.5 py-1 font-semibold text-violet-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-violet-300 dark:ring-white/10">
                        Booking Fee:{" "}
                        {hospital.type === "private" && bed.bookingFee > 0
                          ? `₹${bed.bookingFee}`
                          : "Free (₹0)"}{" "}
                        (Admin)
                      </span>
                      {hospital.type === "private" ? (
                        <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                          <span>Daily Charge (₹/day):</span>
                          <input
                            type="number"
                            min={0}
                            placeholder="Optional"
                            value={bed.dailyCharge ?? ""}
                            onChange={(e) =>
                              updateBedCharge(
                                bed.bedTypeId,
                                "dailyCharge",
                                e.target.value
                              )
                            }
                            className="w-24 rounded-lg border border-slate-200/80 bg-white px-2 py-1 font-semibold text-slate-900 focus:border-[#7C3AED] focus:outline-none dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                          />
                        </label>
                      ) : bed.dailyCharge !== null ? (
                        <span className="rounded-md bg-white px-2.5 py-1 text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-white/10">
                          Daily: ₹{bed.dailyCharge}
                        </span>
                      ) : null}
                      <span className="rounded-md bg-white px-2.5 py-1 text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-white/10">
                        Commission: {bed.commissionPercent}% (Admin)
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Bed Audit Logs */}
            <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-xs">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[#7C3AED] dark:text-purple-400" />
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-slate-100">
                  Recent Bed Update Audit Trail
                </h3>
              </div>

              {logs.length === 0 ? (
                <p className="mt-3 text-xs text-[#64748B] dark:text-slate-400">
                  No bed changes logged yet.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {logs.slice(0, 6).map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-[#0F172A] dark:text-slate-100">
                        {log.bedTypeName}
                      </span>
                      <span className="text-[#64748B] dark:text-slate-400">
                        Avail:{" "}
                        <strong className="text-[#0F172A] dark:text-slate-100">
                          {log.previousAvailable} → {log.newAvailable}
                        </strong>{" "}
                        • Total: {log.previousTotal} → {log.newTotal}
                      </span>
                      <span className="text-[#64748B] dark:text-slate-400">
                        {new Date(log.changedAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Right: Incoming Requests & History */}
          <section className="self-start rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
                  Admission & Bed Queue
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Emergency requests are prioritized at the top
                </p>
              </div>

              <div className="inline-flex rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50 dark:bg-slate-950 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setTab("active");
                    setQueuePage(1);
                  }}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    tab === "active"
                      ? "bg-white dark:bg-slate-900/75 dark:backdrop-blur-xl text-[#7C3AED] dark:text-purple-400 shadow-xs"
                      : "text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:text-slate-100"
                  }`}
                >
                  Active ({activeBookings.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("history");
                    setQueuePage(1);
                  }}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    tab === "history"
                      ? "bg-white dark:bg-slate-900/75 dark:backdrop-blur-xl text-[#7C3AED] dark:text-purple-400 shadow-xs"
                      : "text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:text-slate-100"
                  }`}
                >
                  History ({historyBookings.length})
                </button>
              </div>
            </div>

            {bookingMessage ? (
              <div
                role={bookingMessage.type === "error" ? "alert" : "status"}
                className={`mt-4 flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm ${
                  bookingMessage.type === "success"
                    ? "border-purple-200 bg-purple-50 text-[#7C3AED] dark:border-violet-800 dark:bg-violet-950/80 dark:text-violet-200"
                    : "border-rose-200 bg-rose-50 text-[#E04F5F] dark:border-rose-800 dark:bg-rose-950/80 dark:text-rose-200"
                }`}
              >
                <span>{bookingMessage.text}</span>
                <button
                  type="button"
                  onClick={() => setBookingMessage(null)}
                  aria-label="Dismiss notification"
                  className="shrink-0 rounded-lg px-1.5 py-0.5 text-base font-semibold leading-none opacity-75 transition hover:opacity-100"
                >
                  ×
                </button>
              </div>
            ) : null}

            <div className="mt-5 space-y-4">
              {displayedBookings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200/80 dark:border-white/10 bg-slate-50 dark:bg-slate-950 p-8 text-center text-sm text-[#64748B] dark:text-slate-400">
                  {tab === "active"
                    ? "No active bed requests right now."
                    : "No completed, rejected, or expired bookings yet."}
                </div>
              ) : (
                paginatedBookings.map((booking) => {
                  const isBusy = busyBookingId === booking.id;
                  const isRejecting = rejectingId === booking.id;
                  return (
                    <article
                      key={booking.id}
                      className={`rounded-xl border p-4 ${
                        booking.isEmergency && booking.status === "pending"
                          ? "border-rose-300 bg-rose-50/50 dark:border-rose-500/40 dark:bg-rose-950/30"
                          : "border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {booking.isEmergency ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#E04F5F] px-2.5 py-0.5 text-[11px] font-bold uppercase text-white">
                              <AlertCircle className="h-3 w-3" />
                              Emergency
                            </span>
                          ) : null}
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ${getStatusBadgeClass(
                              booking.status
                            )}`}
                          >
                            {booking.status}
                          </span>
                          <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                            {booking.bedType.name}
                          </span>
                          {booking.status === "admitted" ||
                          booking.status === "completed" ? (
                            booking.admissionCode ? (
                              <span className="rounded-full bg-[#F5F3FF] dark:bg-purple-950/40 px-2.5 py-0.5 font-mono text-xs font-bold text-[#7C3AED] dark:text-purple-400">
                                {booking.admissionCode}
                              </span>
                            ) : null
                          ) : booking.status === "accepted" ||
                            booking.status === "arrived" ? (
                            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                              Ask patient for code (
                              {booking.admissionCode ?? "LG-****"})
                            </span>
                          ) : null}
                          {booking.payment?.status === "pending_verification" ? (
                            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800">
                              UTR Pending Verification
                              {booking.payment.utrNumber
                                ? ` (${booking.payment.utrNumber})`
                                : ""}
                            </span>
                          ) : booking.payment?.status === "paid" ? (
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800">
                              Advance Paid
                            </span>
                          ) : null}
                        </div>

                        <span className="inline-flex items-center gap-1 text-xs text-[#64748B] dark:text-slate-400">
                          <Clock className="h-3.5 w-3.5" />
                          {new Date(booking.createdAt).toLocaleString([], {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
                        </span>
                      </div>

                      <div className="mt-3">
                        <p className="text-base font-bold text-[#0F172A] dark:text-slate-100">
                          {booking.patientName}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-[#64748B] dark:text-slate-400">
                          <a
                            href={`tel:${booking.patientPhone.replace(/\s+/g, "")}`}
                            className="inline-flex items-center gap-1 font-medium text-[#7C3AED] dark:text-purple-400 hover:underline"
                          >
                            <Phone className="h-3.5 w-3.5" />
                            {booking.patientPhone}
                          </a>
                          {booking.patientArea ? (
                            <span>Area: {booking.patientArea}</span>
                          ) : null}
                          {booking.etaMinutes !== null ||
                          booking.remainingEtaMinutes !== null ? (
                            <span>
                              ETA: ~
                              {booking.remainingEtaMinutes ?? booking.etaMinutes}
                              m
                            </span>
                          ) : null}
                          {booking.arriveBy && booking.status === "accepted" ? (
                            <span className="font-semibold text-[#E04F5F]">
                              Arrive by{" "}
                              {new Date(booking.arriveBy).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          ) : null}
                        </div>

                        {booking.notes ? (
                          <p className="mt-2 rounded-lg bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-[#64748B] dark:text-slate-400">
                            {booking.notes}
                          </p>
                        ) : null}

                        {booking.finalBillAmount !== null ? (
                          <div className="mt-2 flex flex-wrap gap-3 rounded-lg bg-purple-50/70 px-3 py-2 text-xs text-[#0F172A] dark:text-slate-100">
                            <span>
                              Bill: <strong>₹{booking.finalBillAmount}</strong>
                            </span>
                            <span>
                              Due: <strong>₹{booking.patientDue}</strong>
                            </span>
                            <span>
                              Comm: <strong>₹{booking.commissionAmount}</strong>
                            </span>
                            {booking.documents[0] ? (
                              <a
                                href={booking.documents[0].fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-[#7C3AED] dark:text-purple-400 hover:underline"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                PDF
                              </a>
                            ) : null}
                          </div>
                        ) : null}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                        <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                          {booking.isEmergency
                            ? "Emergency Priority"
                            : booking.payment?.status === "paid"
                              ? `Advance Paid ₹${Math.round(
                                  booking.payment.amountPaise / 100
                                )}`
                              : "Free Govt Booking"}
                        </span>

                        {booking.status === "pending" && !isRejecting ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRejectingId(booking.id);
                                setRejectionReason("");
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 dark:border-white/10 px-3 py-1.5 text-xs font-semibold text-[#E04F5F] hover:bg-red-50 disabled:opacity-50"
                            >
                              <X className="h-3.5 w-3.5" />
                              Reject
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleBookingAction(booking.id, "accept")
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:opacity-50"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Check className="h-3.5 w-3.5" />
                              )}
                              Accept
                            </button>
                          </div>
                        ) : null}

                        {(booking.status === "accepted" ||
                          booking.status === "arrived") &&
                        !isRejecting ? (
                          <div className="flex flex-wrap items-center gap-2">
                            {booking.status === "accepted" ? (
                              booking.lastLat !== null &&
                              booking.lastLng !== null ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <a
                                    href={`https://www.google.com/maps?q=${booking.lastLat},${booking.lastLng}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-lg border border-purple-200 bg-[#F5F3FF] px-2.5 py-1.5 text-xs font-semibold text-[#7C3AED] hover:bg-purple-100 dark:border-violet-700 dark:bg-violet-950/50 dark:text-violet-300 dark:hover:bg-violet-900/60"
                                  >
                                    <Navigation className="h-3.5 w-3.5" />
                                    Track Patient Live
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                  <a
                                    href={`https://www.google.com/maps/dir/?api=1&origin=${booking.lastLat},${booking.lastLng}&destination=${hospital.latitude},${hospital.longitude}&travelmode=driving`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                                  >
                                    Route
                                  </a>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setBookingMessage({
                                      type: "error",
                                      text: "Patient has not shared live GPS coordinates yet.",
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:border-white/10 dark:bg-slate-800 dark:text-slate-400"
                                >
                                  <Navigation className="h-3.5 w-3.5" />
                                  Waiting for GPS
                                </button>
                              )
                            ) : null}
                            <input
                              type="text"
                              value={admitInputs[booking.id] ?? ""}
                              onChange={(e) =>
                                setAdmitInputs((prev) => ({
                                  ...prev,
                                  [booking.id]: e.target.value,
                                }))
                              }
                              placeholder="LG-YYYY-XXXX"
                              required
                              className="w-32 rounded-lg border border-slate-200/80 dark:border-white/10 px-2 py-1 text-xs font-mono focus:border-[#7C3AED] focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={isBusy || !(admitInputs[booking.id] ?? "").trim()}
                              onClick={() =>
                                void handleBookingAction(booking.id, "admit", {
                                  admissionCode: admitInputs[booking.id],
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:opacity-50"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Verify ID / Start Treatment
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRejectingId(booking.id);
                                setRejectionReason("");
                              }}
                              className="rounded-lg border border-slate-200/80 dark:border-white/10 px-2.5 py-1.5 text-xs font-semibold text-[#64748B] dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                              Release
                            </button>
                          </div>
                        ) : null}

                        {booking.status === "admitted" ? (
                          <button
                            type="button"
                            onClick={() => {
                              setDischargeTarget(booking);
                              setFinalBillAmount("");
                              setDischargeFile(null);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-95"
                          >
                            <Upload className="h-3.5 w-3.5" />
                            Discharge & Upload PDF
                          </button>
                        ) : null}
                      </div>

                      {isRejecting ? (
                        <div className="mt-3 space-y-2 rounded-xl border border-rose-200 bg-rose-50/60 p-3 dark:border-rose-500/30 dark:bg-rose-950/30">
                          <input
                            type="text"
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            placeholder="Optional reason"
                            className="w-full rounded-lg border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl px-3 py-1.5 text-xs focus:border-[#7C3AED] focus:outline-none"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setRejectingId(null)}
                              className="rounded-lg px-3 py-1 text-xs font-medium text-[#64748B] dark:text-slate-400"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleBookingAction(booking.id, "reject", {
                                  rejectionReason,
                                })
                              }
                              className="rounded-lg bg-[#E04F5F] px-3 py-1 text-xs font-semibold text-white hover:bg-[#C83E4D] disabled:opacity-50"
                            >
                              Confirm Reject
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </article>
                  );
                })
              )}
            </div>

            {displayedBookings.length > QUEUE_PAGE_SIZE ? (
              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-semibold dark:border-slate-800">
                <button
                  type="button"
                  disabled={safeQueuePage <= 1}
                  onClick={() => setQueuePage((p) => Math.max(1, p - 1))}
                  className="rounded-xl border border-slate-200/80 px-3 py-1.5 text-[#0F172A] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  ← Prev
                </button>
                <span className="tabular-nums text-[#64748B] dark:text-slate-400">
                  Page {safeQueuePage} of {totalQueuePages}
                </span>
                <button
                  type="button"
                  disabled={safeQueuePage >= totalQueuePages}
                  onClick={() =>
                    setQueuePage((p) => Math.min(totalQueuePages, p + 1))
                  }
                  className="rounded-xl border border-slate-200/80 px-3 py-1.5 text-[#0F172A] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  Next →
                </button>
              </div>
            ) : null}
          </section>
        </div>
      </main>

      {/* Discharge Modal */}
      {dischargeTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleDischargeSubmit}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-xl"
          >
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
              Discharge {dischargeTarget.patientName}
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Enter the final bill amount and upload the discharge summary PDF.
              Advance paid:{" "}
              <strong>
                ₹
                {dischargeTarget.payment?.status === "paid"
                  ? (dischargeTarget.payment.amountPaise / 100).toFixed(2)
                  : "0.00"}
              </strong>
              .
            </p>
           {bookingMessage?.type === "error" ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
                {bookingMessage.text}
              </div>
            ) : null}
            <div>
              <label
                htmlFor="discharge-bill"
                className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-100"
              >
                Final Bill Amount (INR)
              </label>
              <input
                id="discharge-bill"
                type="number"
                min={0}
                step="0.01"
                required
                value={finalBillAmount}
                onChange={(e) => setFinalBillAmount(e.target.value)}
                placeholder="e.g. 12500"
                className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 px-3.5 py-2 text-sm focus:border-[#7C3AED] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="discharge-pay-status"
                className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-100"
              >
                Final Payment Status
              </label>
              <select
                id="discharge-pay-status"
                value={finalPaymentStatus}
                onChange={(e) =>
                  setFinalPaymentStatus(e.target.value as "paid" | "unpaid")
                }
                className="w-full rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900 dark:text-slate-100 px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none"
              >
                <option value="paid" className="dark:bg-slate-900 dark:text-slate-100">Paid</option>
                <option value="unpaid" className="dark:bg-slate-900 dark:text-slate-100">Unpaid / Pending</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="discharge-pdf"
                className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-100"
              >
                Discharge Summary (PDF, Image, or DOC/DOCX — max 4 MB)
              </label>
              <input
                id="discharge-pdf"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,application/pdf,image/*"
                required
                onChange={(e) =>
                  setDischargeFile(e.target.files?.[0] ?? null)
                }
                className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 p-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDischargeTarget(null)}
                className="rounded-xl border border-slate-200/80 dark:border-white/10 px-4 py-2 text-xs font-semibold text-[#64748B] dark:text-slate-400"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={discharging || !dischargeFile}
                className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:opacity-60"
              >
                {discharging ? "Uploading..." : "Complete Discharge"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Stay Alert Notify Admin Modal */}
      {stayNotifyTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleStayAlertSubmit}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-xl"
          >
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
              Notify Admin: Extended Stay
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Explain why {stayNotifyTarget.patientName} requires extended stay
              beyond {stayAlertHours} hours.
            </p>
            <textarea
              required
              minLength={5}
              rows={3}
              value={stayReason}
              onChange={(e) => setStayReason(e.target.value)}
              placeholder="Clinical observation / ongoing ventilator support..."
              className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 p-3 text-sm focus:border-[#7C3AED] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setStayNotifyTarget(null)}
                className="rounded-xl border border-slate-200/80 dark:border-white/10 px-4 py-2 text-xs font-semibold text-[#64748B] dark:text-slate-400"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={notifyingAdmin}
                className="rounded-xl bg-[#E04F5F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C83E4D] disabled:opacity-60"
              >
                {notifyingAdmin ? "Sending..." : "Send Alert to Admin"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

    </div>
  );
}
