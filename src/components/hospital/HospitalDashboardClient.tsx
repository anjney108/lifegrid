"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  BedDouble,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  Loader2,
  Minus,
  Phone,
  Plus,
  Save,
  ShieldAlert,
  X,
} from "lucide-react";
import { LiveDot } from "@/components/hospital/LiveDot";
import { LogoutButton } from "@/components/layout/LogoutButton";
import { useLiveBeds } from "@/hooks/useLiveBeds";

export interface DashboardBedRow {
  bedTypeId: number;
  slug: string;
  name: string;
  displayOrder: number;
  totalBeds: number;
  availableBeds: number;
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
  notes: string | null;
  isEmergency: boolean;
  status: "pending" | "accepted" | "rejected" | "cancelled" | "completed";
  rejectionReason: string | null;
  bedDeducted: boolean;
  bedType: {
    id: number;
    slug: string;
    name: string;
  };
  payment: {
    status: string;
    amountPaise: number;
    paidAt: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
}

interface HospitalDashboardClientProps {
  hospital: {
    id: string;
    name: string;
    type: "government" | "private";
    city: string;
    bookingFee: number;
    isVerified: boolean;
    isActive: boolean;
  };
  operatorEmail: string;
  initialBeds: DashboardBedRow[];
  initialLogs: DashboardBedLog[];
  initialBookings: DashboardBooking[];
}

function getStatusBadgeClass(status: DashboardBooking["status"]): string {
  switch (status) {
    case "pending":
      return "bg-amber-50 text-amber-700 ring-amber-200";
    case "accepted":
      return "bg-[#F0FDFA] text-[#0F766E] ring-teal-200";
    case "completed":
      return "bg-green-50 text-[#16A34A] ring-green-200";
    case "rejected":
    case "cancelled":
    default:
      return "bg-slate-100 text-[#64748B] ring-slate-200";
  }
}

export function HospitalDashboardClient({
  hospital,
  operatorEmail,
  initialBeds,
  initialLogs,
  initialBookings,
}: HospitalDashboardClientProps) {
  const [beds, setBeds] = useState<DashboardBedRow[]>(initialBeds);
  const [logs, setLogs] = useState<DashboardBedLog[]>(initialLogs);
  const [bookings, setBookings] = useState<DashboardBooking[]>(initialBookings);
  const [dirtyBeds, setDirtyBeds] = useState(false);

  const [savingBeds, setSavingBeds] = useState(false);
  const [bedMessage, setBedMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [tab, setTab] = useState<"active" | "history">("active");
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [bookingMessage, setBookingMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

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
    action: "accept" | "reject" | "complete",
    reason?: string
  ) {
    setBusyBookingId(bookingId);
    setBookingMessage(null);
    try {
      const res = await fetch(`/api/hospital/me/bookings/${bookingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          ...(reason ? { rejectionReason: reason } : {}),
        }),
      });
      const data = (await res.json()) as { error?: string };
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
            ? "Request accepted and 1 bed reserved."
            : action === "reject"
              ? "Request rejected."
              : "Booking marked completed.",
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

  const totalCapacity = beds.reduce((s, b) => s + b.totalBeds, 0);
  const totalAvailable = beds.reduce((s, b) => s + b.availableBeds, 0);
  const activeBookings = bookings.filter(
    (b) => b.status === "pending" || b.status === "accepted"
  );
  const historyBookings = bookings.filter(
    (b) =>
      b.status === "completed" ||
      b.status === "rejected" ||
      b.status === "cancelled"
  );
  const pendingCount = bookings.filter((b) => b.status === "pending").length;
  const emergencyPendingCount = bookings.filter(
    (b) => b.status === "pending" && b.isEmergency
  ).length;

  const displayedBookings = tab === "active" ? activeBookings : historyBookings;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white shadow-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E] text-white"
            >
              <Activity className="h-5 w-5" />
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-[#0F172A] sm:text-xl">
                  {hospital.name}
                </h1>
                <span className="rounded-full bg-[#F0FDFA] px-2.5 py-0.5 text-xs font-semibold text-[#0F766E] ring-1 ring-teal-200">
                  {hospital.type === "government" ? "Government" : "Private"}
                </span>
                <LiveDot connected={connected} />
              </div>
              <p className="text-xs text-[#64748B]">
                {hospital.city} • Signed in as {operatorEmail}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {hospital.isVerified ? (
              <Link
                href={`/hospitals/${hospital.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F766E] hover:bg-[#F0FDFA]"
              >
                Public Listing
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            ) : null}
            <LogoutButton redirectTo="/hospital/login" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {!hospital.isVerified ? (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">Pending Admin Verification</p>
              <p className="text-xs text-amber-800">
                Your hospital is not yet visible in public search or able to
                receive public requests until verified by a LifeGrid admin.
              </p>
            </div>
          </div>
        ) : null}

        {/* Summary Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Available Beds
            </p>
            <p className="mt-2 text-3xl font-bold tabular-nums text-[#0F766E]">
              {totalAvailable}
            </p>
            <p className="mt-0.5 text-xs text-[#64748B]">
              of {totalCapacity} total capacity
            </p>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Pending Requests
            </p>
            <p className="mt-2 text-3xl font-bold tabular-nums text-[#0F172A]">
              {pendingCount}
            </p>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Awaiting admission action
            </p>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Emergency Queue
            </p>
            <p
              className={`mt-2 text-3xl font-bold tabular-nums ${
                emergencyPendingCount > 0 ? "text-[#DC2626]" : "text-[#0F172A]"
              }`}
            >
              {emergencyPendingCount}
            </p>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Urgent requests pending
            </p>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Completed / History
            </p>
            <p className="mt-2 text-3xl font-bold tabular-nums text-[#0F172A]">
              {historyBookings.length}
            </p>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Recent past bookings
            </p>
          </div>
        </div>

        {/* Main 2-column grid */}
        <div className="grid gap-8 lg:grid-cols-[1.15fr_1fr]">
          {/* Left: Bed Steppers */}
          <section className="space-y-6">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <BedDouble className="h-5 w-5 text-[#0F766E]" />
                  <div>
                    <h2 className="text-lg font-bold text-[#0F172A]">
                      Live Bed Inventory
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      Adjust available or total beds and save to broadcast live
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSaveBeds}
                  disabled={savingBeds || !dirtyBeds}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-50"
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
                  className={`mt-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
                    bedMessage.type === "success"
                      ? "border-green-200 bg-green-50 text-[#16A34A]"
                      : "border-red-200 bg-red-50 text-[#DC2626]"
                  }`}
                >
                  {bedMessage.type === "success" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  )}
                  {bedMessage.text}
                </div>
              ) : null}

              <div className="mt-5 space-y-3">
                {beds.map((bed) => (
                  <div
                    key={bed.bedTypeId}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-slate-50/70 p-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="font-bold text-[#0F172A]">{bed.name}</p>
                      <p className="text-xs text-[#64748B]">
                        {bed.availableBeds} available of {bed.totalBeds} total
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      {/* Available stepper */}
                      <div>
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                          Available
                        </span>
                        <div className="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-white">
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
                            className="p-2 text-[#0F172A] hover:bg-slate-50 disabled:opacity-30"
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
                            className="w-14 border-x border-[#E2E8F0] py-1.5 text-center text-sm font-bold tabular-nums text-[#0F766E] focus:outline-none"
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
                            className="p-2 text-[#0F172A] hover:bg-slate-50 disabled:opacity-30"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {/* Total stepper */}
                      <div>
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                          Total
                        </span>
                        <div className="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-white">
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
                            className="p-2 text-[#0F172A] hover:bg-slate-50 disabled:opacity-30"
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
                            className="w-14 border-x border-[#E2E8F0] py-1.5 text-center text-sm font-semibold tabular-nums text-[#0F172A] focus:outline-none"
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
                            className="p-2 text-[#0F172A] hover:bg-slate-50"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Bed Audit Logs (from DB trigger) */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[#0F766E]" />
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Recent Bed Update Audit Trail
                </h3>
              </div>

              {logs.length === 0 ? (
                <p className="mt-3 text-xs text-[#64748B]">
                  No bed changes logged yet.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {logs.slice(0, 6).map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-[#0F172A]">
                        {log.bedTypeName}
                      </span>
                      <span className="text-[#64748B]">
                        Available:{" "}
                        <strong className="text-[#0F172A]">
                          {log.previousAvailable} → {log.newAvailable}
                        </strong>{" "}
                        • Total: {log.previousTotal} → {log.newTotal}
                      </span>
                      <span className="text-[#64748B]">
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
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-[#0F172A]">
                  Bed Requests
                </h2>
                <p className="text-xs text-[#64748B]">
                  Accepting atomically reserves 1 bed; completing keeps count
                  unchanged
                </p>
              </div>

              <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-slate-50 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setTab("active")}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    tab === "active"
                      ? "bg-white text-[#0F766E] shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  Active ({activeBookings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab("history")}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    tab === "history"
                      ? "bg-white text-[#0F766E] shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  History ({historyBookings.length})
                </button>
              </div>
            </div>

            {bookingMessage ? (
              <div
                role={bookingMessage.type === "error" ? "alert" : "status"}
                className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
                  bookingMessage.type === "success"
                    ? "border-green-200 bg-green-50 text-[#16A34A]"
                    : "border-red-200 bg-red-50 text-[#DC2626]"
                }`}
              >
                {bookingMessage.text}
              </div>
            ) : null}

            <div className="mt-5 space-y-4">
              {displayedBookings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-slate-50 p-8 text-center text-sm text-[#64748B]">
                  {tab === "active"
                    ? "No active bed requests right now."
                    : "No completed, rejected, or cancelled bookings yet."}
                </div>
              ) : (
                displayedBookings.map((booking) => {
                  const isBusy = busyBookingId === booking.id;
                  const isRejecting = rejectingId === booking.id;
                  return (
                    <article
                      key={booking.id}
                      className={`rounded-xl border p-4 ${
                        booking.isEmergency && booking.status === "pending"
                          ? "border-red-200 bg-red-50/40"
                          : "border-[#E2E8F0] bg-white"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {booking.isEmergency ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#DC2626] px-2.5 py-0.5 text-[11px] font-bold uppercase text-white">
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
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-[#0F172A]">
                            {booking.bedType.name}
                          </span>
                        </div>

                        <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                          <Clock className="h-3.5 w-3.5" />
                          {new Date(booking.createdAt).toLocaleString([], {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
                        </span>
                      </div>

                      <div className="mt-3">
                        <p className="text-base font-bold text-[#0F172A]">
                          {booking.patientName}
                        </p>
                        <a
                          href={`tel:${booking.patientPhone.replace(/\s+/g, "")}`}
                          className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-medium text-[#0F766E] hover:underline"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          {booking.patientPhone}
                        </a>
                        {booking.notes ? (
                          <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-[#64748B]">
                            {booking.notes}
                          </p>
                        ) : null}
                        {booking.rejectionReason ? (
                          <p className="mt-2 text-xs text-[#DC2626]">
                            Reason: {booking.rejectionReason}
                          </p>
                        ) : null}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <span className="text-xs font-medium text-[#64748B]">
                          {booking.isEmergency
                            ? "Emergency Priority (No Pre-Payment)"
                            : booking.payment?.status === "paid"
                              ? `Paid ₹${Math.round(booking.payment.amountPaise / 100)}`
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
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-red-50 disabled:opacity-50"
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
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-50"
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

                        {booking.status === "accepted" && !isRejecting ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRejectingId(booking.id);
                                setRejectionReason("");
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#64748B] hover:bg-slate-50 disabled:opacity-50"
                            >
                              Release Bed
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleBookingAction(booking.id, "complete")
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-95 disabled:opacity-50"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              )}
                              Mark Completed
                            </button>
                          </div>
                        ) : null}
                      </div>

                      {isRejecting ? (
                        <div className="mt-3 space-y-2 rounded-xl border border-red-200 bg-red-50/60 p-3">
                          <input
                            type="text"
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            placeholder="Optional reason (e.g. ward under sanitization)"
                            className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setRejectingId(null)}
                              className="rounded-lg px-3 py-1 text-xs font-medium text-[#64748B] hover:bg-white"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleBookingAction(
                                  booking.id,
                                  "reject",
                                  rejectionReason
                                )
                              }
                              className="rounded-lg bg-[#DC2626] px-3 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                            >
                              {isBusy ? "Updating..." : "Confirm Reject"}
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </article>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
