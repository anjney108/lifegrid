"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  DollarSign,
  ImagePlus,
  KeyRound,
  Loader2,
  Mail,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Settings,
  Sliders,
  Trash2,
  XCircle,
} from "lucide-react";
import { LogoutButton } from "@/components/layout/LogoutButton";
import { MapPinPicker } from "@/components/hospital/MapPinPicker";

interface AdminHospitalBed {
  bedTypeId: number;
  slug: string;
  name: string;
  totalBeds: number;
  availableBeds: number;
  bookingFee: number;
  dailyCharge: number | null;
  commissionPercent: number;
}

interface AdminHospital {
  id: string;
  name: string;
  type: "government" | "private";
  registrationNumber: string | null;
  phone: string;
  address: string;
  city: string;
  state: string;
  bookingFee: number;
  rating: number;
  totalReviews: number;
  isVerified: boolean;
  isActive: boolean;
  operator: { id: string; name: string; email: string } | null;
  bookingsCount: number;
  beds: AdminHospitalBed[];
}

interface AdminAdmission {
  id: string;
  patientName: string;
  patientPhone: string;
  status: string;
  isEmergency: boolean;
  admissionCode: string | null;
  admittedAt: string | null;
  stayAlertNotifiedAt: string | null;
  stayExtensionReason: string | null;
  hoursStayed: number;
  isOverStayLimit: boolean;
  hospital: { id: string; name: string; city: string; type: string };
  bedType: { id: number; name: string };
}

interface AdminSettlement {
  id: string;
  month: string;
  totalBookings: number;
  totalBillAmount: number;
  totalCommissionDue: number;
  status: string;
  settledAt: string | null;
  hospital: { id: string; name: string; type: string; city: string };
}

interface GlobalBedPricingItem {
  bedTypeId: number;
  slug: string;
  name: string;
  bookingFee: number;
  commissionPercent: number;
}

interface AdminSettingsState {
  arrival_grace_minutes: number;
  default_speed_kmph: number;
  stay_alert_hours: number;
  max_booking_fee: number;
}

interface AdminPolicy {
  slug: "terms" | "privacy" | "refund-policy";
  title: string;
  body: string;
  version: number;
  updatedAt?: string;
}

interface ContactMsg {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  isResolved: boolean;
  createdAt: string;
}

interface AdminPendingPayment {
  id: string;
  bookingId: string;
  purpose: "booking_advance" | "final_bill";
  orderId: string;
  utrNumber: string | null;
  amountInr: number;
  patientName: string;
  patientPhone: string;
  hospitalName: string;
  hospitalCity: string;
  bedTypeName: string;
  submittedAt: string;
}

interface AdminRefundRequest {
  paymentId: string;
  bookingId: string;
  patientId: string;
  hospitalId: string;
  hospitalName: string;
  hospitalCity: string;
  patientName: string;
  patientPhone: string;
  bedTypeName: string;
  bookingStatus: string;
  amountPaise: number;
  utrNumber: string | null;
  reason: string;
  status: "pending" | "approved" | "rejected";
  requestedAt: string;
  resolvedAt: string | null;
}

type AdminTab =
  | "hospitals"
  | "payments"
  | "refunds"
  | "admissions"
  | "settlements"
  | "settings"
  | "messages";

export function AdminDashboardClient({
  adminEmail,
}: {
  adminEmail: string;
}) {
  const [tab, setTab] = useState<AdminTab>("hospitals");
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [hospitals, setHospitals] = useState<AdminHospital[]>([]);
  const [pendingPayments, setPendingPayments] = useState<
    AdminPendingPayment[]
  >([]);
  const [verifyingPaymentId, setVerifyingPaymentId] = useState<string | null>(
    null
  );
  const [refundRequests, setRefundRequests] = useState<AdminRefundRequest[]>(
    []
  );
  const [processingRefundId, setProcessingRefundId] = useState<string | null>(
    null
  );
  const [hospitalSearch, setHospitalSearch] = useState("");
  const [showGlobalPricingModal, setShowGlobalPricingModal] = useState(false);
  const [deletingHospital, setDeletingHospital] =
    useState<AdminHospital | null>(null);
  const [deletingHospitalBusy, setDeletingHospitalBusy] = useState(false);
  const [admissions, setAdmissions] = useState<AdminAdmission[]>([]);
  const [stayAlertHours, setStayAlertHours] = useState(48);
  const [settlements, setSettlements] = useState<AdminSettlement[]>([]);
  const [settings, setSettings] = useState<AdminSettingsState>({
    arrival_grace_minutes: 30,
    default_speed_kmph: 30,
    stay_alert_hours: 48,
    max_booking_fee: 5000,
  });
  const [globalBedPricing, setGlobalBedPricing] = useState<GlobalBedPricingItem[]>([]);
  const [applyingGlobalFees, setApplyingGlobalFees] = useState(false);
  const [uploadingImageId, setUploadingImageId] = useState<string | null>(null);
  const [policies, setPolicies] = useState<Record<string, AdminPolicy>>({
    terms: { slug: "terms", title: "Terms of Service", body: "", version: 1 },
    privacy: { slug: "privacy", title: "Privacy Policy", body: "", version: 1 },
    "refund-policy": {
      slug: "refund-policy",
      title: "Refund & Cancellation Policy",
      body: "",
      version: 1,
    },
  });
  const [messages, setMessages] = useState<ContactMsg[]>([]);
  const [messageSubTab, setMessageSubTab] = useState<"open" | "resolved">("open");
  const [resolvingMsgId, setResolvingMsgId] = useState<string | null>(null);

  // Create hospital modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newHospital, setNewHospital] = useState({
    hospitalName: "",
    type: "private" as "government" | "private",
    registrationNumber: "",
    phone: "",
    address: "",
    city: "Gwalior",
    state: "Madhya Pradesh",
    pincode: "",
    latitude: "26.2183",
    longitude: "78.1828",
    bookingFee: "0",
    operatorName: "",
    operatorEmail: "",
    operatorPassword: "",
  });
// Assign / change operator login modal
  const [operatorModalHospital, setOperatorModalHospital] =
    useState<AdminHospital | null>(null);
  const [operatorForm, setOperatorForm] = useState({
    operatorName: "",
    operatorEmail: "",
    operatorPassword: "",
  });
  const [assigningOperator, setAssigningOperator] = useState(false);
  // Selected policy editor
  const [activePolicySlug, setActivePolicySlug] = useState<
    "terms" | "privacy" | "refund-policy"
  >("terms");
  const [savingSettings, setSavingSettings] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [hRes, pRes, rRes, aRes, sRes, stRes, mRes] = await Promise.all([
        fetch("/api/admin/hospitals", { cache: "no-store" }),
        fetch("/api/admin/payments", { cache: "no-store" }),
        fetch("/api/admin/refunds", { cache: "no-store" }),
        fetch("/api/admin/admissions", { cache: "no-store" }),
        fetch("/api/admin/settlements", { cache: "no-store" }),
        fetch("/api/admin/settings", { cache: "no-store" }),
        fetch("/api/admin/contact-messages", { cache: "no-store" }),
      ]);

      if (hRes.ok) {
        const d = (await hRes.json()) as { hospitals: AdminHospital[] };
        setHospitals(d.hospitals);
      }
      if (pRes.ok) {
        const d = (await pRes.json()) as { payments: AdminPendingPayment[] };
        setPendingPayments(d.payments);
      }
      if (rRes.ok) {
        const d = (await rRes.json()) as { refunds: AdminRefundRequest[] };
        setRefundRequests(d.refunds);
      }
      if (aRes.ok) {
        const d = (await aRes.json()) as {
          admissions: AdminAdmission[];
          stayAlertHours: number;
        };
        setAdmissions(d.admissions);
        setStayAlertHours(d.stayAlertHours);
      }
      if (sRes.ok) {
        const d = (await sRes.json()) as { settlements: AdminSettlement[] };
        setSettlements(d.settlements);
      }
      if (stRes.ok) {
        const d = (await stRes.json()) as {
          settings: AdminSettingsState;
          globalBedPricing?: GlobalBedPricingItem[];
          policies: AdminPolicy[];
        };
        setSettings(d.settings);
        if (Array.isArray(d.globalBedPricing)) {
          setGlobalBedPricing(
            d.globalBedPricing.filter((bp) => bp.slug.toLowerCase() !== "oxygen")
          );
        }
        if (d.policies.length > 0) {
          setPolicies((prev) => {
            const next = { ...prev };
            for (const p of d.policies) next[p.slug] = p;
            return next;
          });
        }
      }
      if (mRes.ok) {
        const d = (await mRes.json()) as { messages: ContactMsg[] };
        setMessages(d.messages);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!banner || banner.type !== "success") return;
    const t = window.setTimeout(() => setBanner(null), 2500);
    return () => window.clearTimeout(t);
  }, [banner]);

  async function handleToggleHospital(
    hospital: AdminHospital,
    patch: { isVerified?: boolean; isActive?: boolean }
  ) {
    setBanner(null);
    const res = await fetch(`/api/admin/hospitals/${hospital.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const d = (await res.json()) as { error?: string };
      setBanner({ type: "error", text: d.error ?? "Failed to update hospital." });
      return;
    }
    setBanner({ type: "success", text: `Updated ${hospital.name}.` });
    await loadAll();
  }

  async function handleCreateHospital(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCreating(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/hospitals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newHospital,
          latitude: Number(newHospital.latitude),
          longitude: Number(newHospital.longitude),
          bookingFee:
            newHospital.type === "government"
              ? 0
              : Number(newHospital.bookingFee || 0),
          isVerified: true,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({
          type: "error",
          text: data.error ?? "Could not create hospital.",
        });
        return;
      }
      setShowCreateModal(false);
      setBanner({
        type: "success",
        text: `Hospital "${newHospital.hospitalName}" & login created.`,
      });
      await loadAll();
    } finally {
      setCreating(false);
    }
  }
function openOperatorModal(hospital: AdminHospital) {
    setOperatorModalHospital(hospital);
    setOperatorForm({
      operatorName: hospital.operator?.name ?? `${hospital.name} Desk`,
      operatorEmail: hospital.operator?.email ?? "",
      operatorPassword: "",
    });
  }

  async function handleAssignOperator(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!operatorModalHospital) return;
    setAssigningOperator(true);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/admin/hospitals/${operatorModalHospital.id}/operator`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(operatorForm),
        }
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({
          type: "error",
          text: data.error ?? "Unable to assign hospital login.",
        });
        return;
      }
      setBanner({
        type: "success",
        text: `Login saved for ${operatorModalHospital.name} (${operatorForm.operatorEmail}).`,
      });
      setOperatorModalHospital(null);
      await loadAll();
    } finally {
      setAssigningOperator(false);
    }
  }
  async function handleDeleteHospital() {
    if (!deletingHospital) return;
    setDeletingHospitalBusy(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/hospitals/${deletingHospital.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setBanner({
          type: "error",
          text: data.error ?? "Unable to delete hospital.",
        });
        return;
      }
      setDeletingHospital(null);
      setBanner({
        type: "success",
        text: data.message ?? "Hospital removed.",
      });
      await loadAll();
    } finally {
      setDeletingHospitalBusy(false);
    }
  }

  async function handleProcessRefund(
    refund: AdminRefundRequest,
    action: "approve" | "reject"
  ) {
    setProcessingRefundId(refund.paymentId);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/refunds/${refund.paymentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({
          type: "error",
          text: data.error ?? "Unable to process refund request.",
        });
        return;
      }
      setBanner({
        type: "success",
        text:
          action === "approve"
            ? `Refund approved for ${refund.patientName} (₹${Math.round(refund.amountPaise / 100)}).`
            : `Refund rejected for ${refund.patientName}.`,
      });
      await loadAll();
    } finally {
      setProcessingRefundId(null);
    }
  }

  async function handleMarkSettlementPaid(id: string) {
    setBanner(null);
    const res = await fetch(`/api/admin/settlements/${id}`, {
      method: "PATCH",
    });
    if (!res.ok) {
      setBanner({ type: "error", text: "Unable to mark settlement paid." });
      return;
    }
    setBanner({ type: "success", text: "Settlement marked as paid." });
    await loadAll();
  }

  async function handleVerifyUpiPayment(
    payment: AdminPendingPayment,
    action: "approve" | "reject"
  ) {
    setVerifyingPaymentId(payment.id);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/payments/${payment.id}/verify`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, purpose: payment.purpose }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({
          type: "error",
          text: data.error ?? "Failed to update payment verification.",
        });
        return;
      }
      setBanner({
        type: "success",
        text:
          action === "approve"
            ? `Approved UTR ${payment.utrNumber ?? ""} for ${payment.patientName}.`
            : `Rejected UTR ${payment.utrNumber ?? ""} for ${payment.patientName}.`,
      });
      await loadAll();
    } finally {
      setVerifyingPaymentId(null);
    }
  }

  async function handleSaveSettings(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingSettings(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "settings", data: settings }),
      });
      if (!res.ok) {
        const d = (await res.json()) as { error?: string };
        setBanner({ type: "error", text: d.error ?? "Failed to save settings." });
        return;
      }
      setBanner({ type: "success", text: "Platform settings saved." });
      await loadAll();
    } finally {
      setSavingSettings(false);
    }
  }

  function updateGlobalBedRow(
    bedTypeId: number,
    field: "bookingFee" | "commissionPercent",
    rawValue: string
  ) {
    const num = Math.max(0, Number(rawValue) || 0);
    setGlobalBedPricing((prev) =>
      prev.map((row) =>
        row.bedTypeId === bedTypeId
          ? {
              ...row,
              [field]: field === "commissionPercent" ? Math.min(100, num) : num,
            }
          : row
      )
    );
  }

  async function handleApplyGlobalFees(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (globalBedPricing.length === 0) {
      setBanner({ type: "error", text: "No bed types loaded to update." });
      return;
    }
    setApplyingGlobalFees(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "global_fees",
          data: {
            bedPricing: globalBedPricing.map((row) => ({
              bedTypeId: row.bedTypeId,
              bookingFee: Math.max(0, Number(row.bookingFee) || 0),
              commissionPercent: Math.min(
                100,
                Math.max(0, Number(row.commissionPercent) || 0)
              ),
            })),
          },
        }),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({
          type: "error",
          text: d.error ?? "Failed to apply global pricing.",
        });
        return;
      }
      setShowGlobalPricingModal(false);
      setBanner({
        type: "success",
        text: "Per-bed-type global pricing & commission applied to all private hospitals (Govt hospitals kept at ₹0).",
      });
      await loadAll();
    } finally {
      setApplyingGlobalFees(false);
    }
  }

  async function handleUploadHospitalImage(
    hospital: AdminHospital,
    file: File
  ) {
    setUploadingImageId(hospital.id);
    setBanner(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/admin/hospitals/${hospital.id}/image`, {
        method: "POST",
        body: formData,
      });
      const d = (await res.json()) as { imageUrl?: string; error?: string };
      if (!res.ok) {
        setBanner({
          type: "error",
          text: d.error ?? "Failed to upload hospital image.",
        });
        return;
      }
      setBanner({
        type: "success",
        text: `Updated photo for ${hospital.name}.`,
      });
      await loadAll();
    } catch {
      setBanner({
        type: "error",
        text: "Network error while uploading hospital image.",
      });
    } finally {
      setUploadingImageId(null);
    }
  }

  async function handleSavePolicy(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const current = policies[activePolicySlug];
    if (!current) return;
    setSavingSettings(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "policy",
          data: {
            slug: current.slug,
            title: current.title,
            body: current.body,
          },
        }),
      });
      if (!res.ok) {
        const d = (await res.json()) as { error?: string };
        setBanner({ type: "error", text: d.error ?? "Failed to save policy." });
        return;
      }
      setBanner({
        type: "success",
        text: `Published "${current.title}" (version incremented).`,
      });
      await loadAll();
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleResolveMessage(id: string) {
    setResolvingMsgId(id);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/messages/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isResolved: true }),
      });
      if (!res.ok) {
        const d = (await res.json()) as { error?: string };
        setBanner({
          type: "error",
          text: d.error ?? "Failed to mark message as resolved.",
        });
        return;
      }
      setMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...m, isResolved: true } : m))
      );
      setBanner({ type: "success", text: "Message marked as resolved." });
    } finally {
      setResolvingMsgId(null);
    }
  }

  const openMessages = messages.filter((m) => !m.isResolved);
  const resolvedMessages = messages.filter((m) => m.isResolved);
  const pendingRefundsCount = refundRequests.filter(
    (r) => r.status === "pending"
  ).length;
  const filteredHospitals = hospitals.filter((h) => {
    const q = hospitalSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      h.name.toLowerCase().includes(q) ||
      h.city.toLowerCase().includes(q) ||
      h.address.toLowerCase().includes(q) ||
      (h.operator?.email?.toLowerCase().includes(q) ?? false)
    );
  });
  const overStayCount = admissions.filter((a) => a.isOverStayLimit).length;
  const pendingCommissionTotal = settlements
    .filter((s) => s.status !== "paid")
    .reduce((sum, s) => sum + s.totalCommissionDue, 0);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090D16]">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl shadow-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-500/20"
            >
              <Activity className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="text-lg font-bold text-[#0F172A] dark:text-slate-100 sm:text-xl">
                LifeGrid Admin Console
              </h1>
              <p className="text-xs text-[#64748B] dark:text-slate-400">Signed in as {adminEmail}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowGlobalPricingModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F5F3FF] hover:text-[#7C3AED] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <Sliders className="h-3.5 w-3.5 text-[#7C3AED] dark:text-purple-400" />
              Global Pricing
            </button>
            <Link
              href="/hospitals"
              className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#7C3AED] hover:bg-[#F5F3FF] dark:border-slate-700 dark:bg-slate-800 dark:text-purple-300 dark:hover:bg-slate-700"
            >
              Public Directory
            </Link>
            <LogoutButton redirectTo="/login" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Top Stats */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
              Hospitals
            </p>
            <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#0F172A] dark:text-slate-100">
              {hospitals.length}
            </p>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
              {hospitals.filter((h) => h.isVerified).length} verified
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
              Active Admissions
            </p>
            <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#7C3AED] dark:text-purple-400">
              {admissions.length}
            </p>
            <p className="mt-0.5 text-xs text-[#E04F5F]">
              {overStayCount} exceeding {stayAlertHours}h
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
              Pending Commission
            </p>
            <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#0F172A] dark:text-slate-100">
              ₹{pendingCommissionTotal.toFixed(0)}
            </p>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
              {settlements.filter((s) => s.status !== "paid").length} open
              settlements
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
              Contact Messages
            </p>
            <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#0F172A] dark:text-slate-100">
              {openMessages.length}
            </p>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
              {resolvedMessages.length} resolved
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200/80 dark:border-white/10 pb-3">
          {[
            { id: "hospitals" as const, label: "Hospitals", icon: Building2 },
            {
              id: "payments" as const,
              label: `Verify UPI Payments (${pendingPayments.length})`,
              icon: QrCode,
            },
            {
              id: "refunds" as const,
              label: `Pending Refunds (${pendingRefundsCount})`,
              icon: RotateCcw,
            },
            {
              id: "admissions" as const,
              label: `Active Admissions & Stay Alerts (${overStayCount})`,
              icon: AlertTriangle,
            },
            {
              id: "settlements" as const,
              label: "Monthly Settlements",
              icon: DollarSign,
            },
            {
              id: "settings" as const,
              label: "Settings & Policies",
              icon: Settings,
            },
            {
              id: "messages" as const,
              label: `Messages (${openMessages.length})`,
              icon: Mail,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  tab === item.id
                    ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-500/20"
                    : "border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {banner ? (
          <div
            role={banner.type === "error" ? "alert" : "status"}
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              banner.type === "success"
                ? "border-purple-200 bg-purple-50 text-[#7C3AED] dark:border-violet-800 dark:bg-violet-950/80 dark:text-violet-200"
                : "border-rose-200 bg-rose-50 text-[#E04F5F] dark:border-rose-800 dark:bg-rose-950/80 dark:text-rose-200"
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss notification"
              className="shrink-0 rounded-lg px-1.5 py-0.5 text-base font-semibold leading-none opacity-75 transition hover:opacity-100"
            >
              ×
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className="flex items-center justify-center py-12 text-sm text-[#64748B] dark:text-slate-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading admin data...
          </div>
        ) : null}

        {/* TAB 1: HOSPITALS */}
        {!loading && tab === "hospitals" ? (
          <section className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
                Registered Hospitals ({filteredHospitals.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 sm:w-72 sm:flex-initial">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={hospitalSearch}
                    onChange={(e) => setHospitalSearch(e.target.value)}
                    placeholder="Search name, city, area, email..."
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2 pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#7C3AED] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98]"
                >
                  <Plus className="h-4 w-4" />
                  Add Hospital & Login
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {filteredHospitals.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/75 p-8 text-center text-sm text-[#64748B] dark:text-slate-400">
                  No hospitals match &quot;{hospitalSearch}&quot;.
                </div>
              ) : (
                filteredHospitals.map((h) => (
                  <div
                    key={h.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-5 shadow-xs sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#0F172A] dark:text-slate-100">{h.name}</span>
                        <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-semibold capitalize text-[#0F172A] dark:text-slate-100">
                          {h.type}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            h.isVerified
                              ? "bg-purple-50 text-[#7C3AED] dark:bg-purple-950/50 dark:text-purple-400"
                              : "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                          }`}
                        >
                          {h.isVerified ? "Verified" : "Unverified"}
                        </span>
                        {!h.isActive ? (
                          <span className="rounded-full bg-red-50 dark:bg-rose-950/50 px-2.5 py-0.5 text-xs font-semibold text-[#E04F5F]">
                            Inactive
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                        {h.address}, {h.city} • Operator:{" "}
                        {h.operator?.email ?? "Unassigned"} • Bookings:{" "}
                        {h.bookingsCount}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void handleToggleHospital(h, {
                            isVerified: !h.isVerified,
                          })
                        }
                        className="rounded-xl border border-slate-200/80 dark:border-white/10 px-3 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        {h.isVerified ? "Unverify" : "Verify"}
                      </button>
                      <label
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200/80 px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-white/10 dark:text-slate-100 dark:hover:bg-slate-800"
                        title="Upload hospital photo (JPG, PNG, WebP, max 5 MB)"
                      >
                        {uploadingImageId === h.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ImagePlus className="h-3.5 w-3.5" />
                        )}
                        {uploadingImageId === h.id ? "Uploading..." : "Photo"}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          disabled={uploadingImageId === h.id}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = "";
                            if (f) void handleUploadHospitalImage(h, f);
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => openOperatorModal(h)}
                        className="inline-flex items-center gap-1 rounded-xl border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-[#7C3AED] hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-300 dark:hover:bg-violet-950/70"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        {h.operator ? "Change Login" : "Assign Login"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleToggleHospital(h, { isActive: !h.isActive })
                        }
                        className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                          h.isActive
                            ? "border border-red-200 dark:border-rose-800 text-[#E04F5F] hover:bg-red-50 dark:hover:bg-rose-950/40"
                            : "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-500/20"
                        }`}
                      >
                        {h.isActive ? "Deactivate" : "Activate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingHospital(h)}
                        aria-label={`Delete ${h.name}`}
                        title={
                          h.bookingsCount > 0
                            ? "Soft-delete (deactivate) hospital"
                            : "Delete hospital permanently"
                        }
                        className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-rose-50/60 p-1.5 text-[#E04F5F] hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:hover:bg-rose-950/70"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        ) : null}

        {/* TAB 2: VERIFY UPI PAYMENTS */}
        {!loading && tab === "payments" ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-xs">
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
              Pending UPI UTR Verifications
            </h2>
            <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
              Verify patient-submitted 12-digit UTRs before releasing private
              hospital bookings or marking final bills paid.
            </p>

            {pendingPayments.length === 0 ? (
              <p className="mt-6 text-sm text-[#64748B] dark:text-slate-400">
                No pending UPI payments waiting for verification.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {pendingPayments.map((p) => {
                  const isBusy = verifyingPaymentId === p.id;
                  return (
                    <div
                      key={`${p.id}-${p.purpose}`}
                      className="flex flex-col justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50/40 p-4 dark:border-amber-500/30 dark:bg-amber-950/25 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#0F172A] dark:text-slate-100">
                            ₹{p.amountInr.toFixed(2)}
                          </span>
                          <span className="rounded-full bg-white dark:bg-slate-900/75 dark:backdrop-blur-xl px-2.5 py-0.5 font-semibold text-[#7C3AED] dark:text-purple-400 ring-1 ring-purple-200">
                            {p.purpose === "final_bill"
                              ? "Final Bill"
                              : "Booking Advance"}
                          </span>
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-mono font-bold text-amber-900">
                            UTR: {p.utrNumber ?? "N/A"}
                          </span>
                        </div>
                        <p className="text-[#0F172A] dark:text-slate-100">
                          <strong>{p.patientName}</strong> ({p.patientPhone}) •{" "}
                          {p.hospitalName} ({p.hospitalCity}) • {p.bedTypeName}
                        </p>
                        <p className="font-mono text-[11px] text-[#64748B] dark:text-slate-400">
                          Order: {p.orderId} • Submitted{" "}
                          {new Date(p.submittedAt).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleVerifyUpiPayment(p, "reject")}
                          className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white dark:bg-slate-900/75 dark:backdrop-blur-xl px-3.5 py-2 text-xs font-semibold text-[#E04F5F] hover:bg-red-50 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleVerifyUpiPayment(p, "approve")
                          }
                          className="inline-flex items-center gap-1 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:brightness-95 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {isBusy ? "Processing..." : "Approve & Mark Paid"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}

        {/* TAB 2.5: PENDING REFUNDS */}
        {!loading && tab === "refunds" ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-xs">
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
              Patient Refund Requests
            </h2>
            <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
              Review advance refund requests for expired, rejected, or cancelled bookings.
            </p>

            {refundRequests.length === 0 ? (
              <p className="mt-6 text-sm text-[#64748B] dark:text-slate-400">
                No refund requests submitted yet.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {refundRequests.map((r) => {
                  const isBusy = processingRefundId === r.paymentId;
                  return (
                    <div
                      key={r.paymentId}
                      className={`flex flex-col justify-between gap-4 rounded-xl border p-4 sm:flex-row sm:items-center ${
                        r.status === "pending"
                          ? "border-amber-200 bg-amber-50/40 dark:border-amber-700/60 dark:bg-amber-950/30"
                          : "border-slate-200/80 bg-slate-50/50 dark:border-white/10 dark:bg-slate-900/40"
                      }`}
                    >
                      <div className="space-y-1 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#0F172A] dark:text-slate-100">
                            ₹{Math.round(r.amountPaise / 100)}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-semibold capitalize ${
                              r.status === "pending"
                                ? "bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200"
                                : r.status === "approved"
                                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200"
                                  : "bg-rose-100 text-[#E04F5F] dark:bg-rose-900/60 dark:text-rose-200"
                            }`}
                          >
                            {r.status}
                          </span>
                          <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 font-medium capitalize text-[#0F172A] dark:text-slate-200">
                            Booking: {r.bookingStatus}
                          </span>
                          {r.utrNumber ? (
                            <span className="rounded-full bg-white dark:bg-slate-900 px-2.5 py-0.5 font-mono text-[11px] text-[#64748B] dark:text-slate-300">
                              UTR: {r.utrNumber}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-[#0F172A] dark:text-slate-100">
                          <strong>{r.patientName}</strong> ({r.patientPhone}) •{" "}
                          {r.hospitalName} ({r.hospitalCity}) • {r.bedTypeName}
                        </p>
                        <p className="text-[#64748B] dark:text-slate-400">
                          Reason: {r.reason} • Requested{" "}
                          {new Date(r.requestedAt).toLocaleString()}
                        </p>
                      </div>

                      {r.status === "pending" ? (
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleProcessRefund(r, "reject")}
                            className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white dark:border-rose-800 dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-[#E04F5F] hover:bg-red-50 dark:hover:bg-rose-950/40 disabled:opacity-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleProcessRefund(r, "approve")}
                            className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:from-violet-700 hover:to-indigo-700 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {isBusy ? "Processing..." : "Approve Refund"}
                          </button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}

        {/* TAB 3: ACTIVE ADMISSIONS & STAY ALERTS */}
        {!loading && tab === "admissions" ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-xs">
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
              Active Admissions Without Final Bill / PDF
            </h2>
            <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
              Patients staying beyond {stayAlertHours} hours are highlighted.
            </p>

            {admissions.length === 0 ? (
              <p className="mt-6 text-sm text-[#64748B] dark:text-slate-400">
                No unbilled active admissions right now.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {admissions.map((a) => (
                  <div
                    key={a.id}
                    className={`rounded-xl border p-4 ${
                      a.isOverStayLimit
                        ? "border-red-300 bg-red-50/50 dark:border-rose-500/40 dark:bg-rose-950/35"
                        : "border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#0F172A] dark:text-slate-100">
                          {a.patientName}
                        </span>
                        <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-[#0F172A] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
                          {a.status}
                        </span>
                        <span className="rounded-full border border-purple-200 bg-[#F5F3FF] px-2.5 py-0.5 text-xs font-semibold text-[#7C3AED] dark:border-purple-700 dark:bg-purple-950/60 dark:text-purple-300">
                          {a.bedType.name}
                        </span>
                        {a.admissionCode ? (
                          <span className="font-mono text-xs font-bold text-[#7C3AED] dark:text-purple-400">
                            {a.admissionCode}
                          </span>
                        ) : null}
                      </div>

                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          a.isOverStayLimit
                            ? "bg-[#E04F5F] text-white"
                            : "border border-slate-200 bg-slate-100 text-[#0F172A] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        }`}
                      >
                        {a.hoursStayed}h stay
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                      {a.hospital.name} ({a.hospital.city}) • Phone:{" "}
                      {a.patientPhone}
                    </p>

                    {a.stayExtensionReason ? (
                      <p className="mt-2 rounded-lg bg-white px-3 py-2 text-xs text-[#E04F5F] ring-1 ring-red-200 dark:bg-slate-950/80 dark:text-rose-300 dark:ring-rose-500/30">
                        <strong>Stay Extension Reason:</strong>{" "}
                        {a.stayExtensionReason}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {/* TAB 3: MONTHLY SETTLEMENTS */}
        {!loading && tab === "settlements" ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-xs">
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
              Monthly Hospital Settlements
            </h2>
            {settlements.length === 0 ? (
              <p className="mt-4 text-sm text-[#64748B] dark:text-slate-400">
                No monthly settlements recorded yet.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200/80 dark:border-white/10 text-xs uppercase text-[#64748B] dark:text-slate-400">
                      <th className="py-3 pr-4">Month</th>
                      <th className="py-3 pr-4">Hospital</th>
                      <th className="py-3 pr-4">Bookings</th>
                      <th className="py-3 pr-4">Total Billed</th>
                      <th className="py-3 pr-4">Commission Due</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {settlements.map((s) => (
                      <tr key={s.id}>
                        <td className="py-3 pr-4 font-mono text-xs font-semibold">
                          {s.month}
                        </td>
                        <td className="py-3 pr-4 font-semibold text-[#0F172A] dark:text-slate-100">
                          {s.hospital.name}
                        </td>
                        <td className="py-3 pr-4">{s.totalBookings}</td>
                        <td className="py-3 pr-4">
                          ₹{s.totalBillAmount.toFixed(2)}
                        </td>
                        <td className="py-3 pr-4 font-bold text-[#7C3AED] dark:text-purple-400">
                          ₹{s.totalCommissionDue.toFixed(2)}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                              s.status === "paid"
                                ? "bg-purple-50 text-[#7C3AED] dark:bg-purple-950/50 dark:text-purple-300"
                                : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td className="py-3">
                          {s.status !== "paid" ? (
                            <button
                              type="button"
                              onClick={() => void handleMarkSettlementPaid(s.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98]"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Mark as Paid
                            </button>
                          ) : (
                            <span className="text-xs text-[#64748B] dark:text-slate-400">
                              {s.settledAt
                                ? new Date(s.settledAt).toLocaleDateString()
                                : "Settled"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : null}

        {/* TAB 4: SETTINGS & POLICIES */}
        {!loading && tab === "settings" ? (
          <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
            <div className="space-y-6">
              <form
                onSubmit={handleSaveSettings}
                className="h-fit space-y-4 rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-xs"
              >
                <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
                  Platform Thresholds
                </h2>

                {[
                  {
                    key: "arrival_grace_minutes" as const,
                    label: "Arrival Grace Period (minutes)",
                  },
                  {
                    key: "default_speed_kmph" as const,
                    label: "Fallback Speed (km/h)",
                  },
                  {
                    key: "stay_alert_hours" as const,
                    label: "Stay Alert Threshold (hours)",
                  },
                  {
                    key: "max_booking_fee" as const,
                    label: "Max Private Booking Fee (INR)",
                  },
                ].map((field) => (
                  <div key={field.key}>
                    <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                      {field.label}
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={settings[field.key]}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          [field.key]: Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-[#0F172A] dark:text-slate-100 focus:border-[#7C3AED] focus:outline-none"
                    />
                  </div>
                ))}

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:opacity-60"
                >
                  {savingSettings ? "Saving..." : "Save Settings"}
                </button>
              </form>

              <form
                onSubmit={handleApplyGlobalFees}
                className="h-fit space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl"
              >
                <div>
                  <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
                    Global Booking Fee &amp; Commission %
                  </h2>
                  <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                    Bulk-updates all private hospital beds. Government hospitals
                    stay Free (₹0 / 0%).
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="grid grid-cols-[1.2fr_1fr_1fr] gap-2 text-[11px] font-semibold uppercase tracking-wide text-[#64748B] dark:text-slate-400">
                    <span>Bed Type</span>
                    <span>Fee (₹)</span>
                    <span>Comm (%)</span>
                  </div>
                  {globalBedPricing.map((row) => (
                    <div
                      key={row.bedTypeId}
                      className="grid grid-cols-[1.2fr_1fr_1fr] items-center gap-2"
                    >
                      <span className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                        {row.name}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        required
                        aria-label={`${row.name} booking fee`}
                        value={row.bookingFee}
                        onChange={(e) =>
                          updateGlobalBedRow(
                            row.bedTypeId,
                            "bookingFee",
                            e.target.value
                          )
                        }
                        className="w-full rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none dark:border-white/10 dark:bg-slate-950 dark:text-slate-100 dark:[color-scheme:dark]"
                      />
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        required
                        aria-label={`${row.name} commission percent`}
                        value={row.commissionPercent}
                        onChange={(e) =>
                          updateGlobalBedRow(
                            row.bedTypeId,
                            "commissionPercent",
                            e.target.value
                          )
                        }
                        className="w-full rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none dark:border-white/10 dark:bg-slate-950 dark:text-slate-100 dark:[color-scheme:dark]"
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={applyingGlobalFees}
                  className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:opacity-60"
                >
                  {applyingGlobalFees
                    ? "Applying..."
                    : "Apply to All Private Hospitals"}
                </button>
              </form>
            </div>

            <form
              onSubmit={handleSavePolicy}
              className="space-y-4 rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
                  Policy Pages Editor
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { slug: "terms", label: "Terms & Conditions" },
                      { slug: "privacy", label: "Privacy Policy" },
                      { slug: "refund-policy", label: "Refund Policy" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.slug}
                      type="button"
                      onClick={() => setActivePolicySlug(item.slug)}
                      className={`rounded-lg border px-3 py-1 text-xs font-semibold transition ${
                        activePolicySlug === item.slug
                          ? "border-[#7C3AED] bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-500/20"
                          : "border-slate-200 bg-slate-100 text-[#64748B] hover:bg-slate-200/70 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                  Page Title (v{policies[activePolicySlug]?.version ?? 1})
                </label>
                <input
                  type="text"
                  required
                  value={policies[activePolicySlug]?.title ?? ""}
                  onChange={(e) =>
                    setPolicies((prev) => ({
                      ...prev,
                      [activePolicySlug]: {
                        ...prev[activePolicySlug]!,
                        title: e.target.value,
                      },
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 px-3.5 py-2 text-sm focus:border-[#7C3AED] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                  Policy Content
                </label>
                <textarea
                  rows={10}
                  required
                  minLength={10}
                  value={policies[activePolicySlug]?.body ?? ""}
                  onChange={(e) =>
                    setPolicies((prev) => ({
                      ...prev,
                      [activePolicySlug]: {
                        ...prev[activePolicySlug]!,
                        body: e.target.value,
                      },
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 p-3 text-sm focus:border-[#7C3AED] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between">
                <Link
                  href={`/${activePolicySlug}`}
                  target="_blank"
                  className="text-xs font-semibold text-[#7C3AED] dark:text-purple-400 hover:underline"
                >
                  Preview /{activePolicySlug} →
                </Link>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:opacity-60"
                >
                  Publish Policy
                </button>
              </div>
            </form>
          </div>
        ) : null}

        {/* TAB 5: MESSAGES */}
        {!loading && tab === "messages" ? (
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
                Contact Messages
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMessageSubTab("open")}
                  className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                    messageSubTab === "open"
                      ? "border-[#7C3AED] bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-500/20"
                      : "border-[#E2E8F0] bg-slate-50 text-[#0F172A] hover:bg-slate-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  }`}
                >
                  Open ({openMessages.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMessageSubTab("resolved")}
                  className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                    messageSubTab === "resolved"
                      ? "border-[#7C3AED] bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-500/20"
                      : "border-[#E2E8F0] bg-slate-50 text-[#0F172A] hover:bg-slate-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  }`}
                >
                  History (Resolved) ({resolvedMessages.length})
                </button>
              </div>
            </div>

            {(messageSubTab === "open" ? openMessages : resolvedMessages)
              .length === 0 ? (
              <p className="mt-4 text-sm text-[#64748B] dark:text-slate-400">
                {messageSubTab === "open"
                  ? "No open contact messages."
                  : "No resolved messages yet."}
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {(messageSubTab === "open"
                  ? openMessages
                  : resolvedMessages
                ).map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-[#E2E8F0] bg-slate-50 p-4 text-sm dark:border-slate-700 dark:bg-slate-800/60"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="font-bold text-[#0F172A] dark:text-slate-100">
                          {m.name} ({m.email})
                        </span>
                        {m.phone ? (
                          <span className="ml-2 text-xs text-[#64748B] dark:text-slate-400">
                            • {m.phone}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-[#64748B] dark:text-slate-400">
                          {new Date(m.createdAt).toLocaleString()}
                        </span>
                        {!m.isResolved ? (
                          <button
                            type="button"
                            disabled={resolvingMsgId === m.id}
                            onClick={() => void handleResolveMessage(m.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 px-2.5 py-1 text-xs font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:opacity-60"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {resolvingMsgId === m.id
                              ? "Resolving..."
                              : "Mark Resolved"}
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-[#F5F3FF] px-2.5 py-0.5 text-xs font-semibold text-[#7C3AED] dark:border-purple-700 dark:bg-purple-950/50 dark:text-purple-300">
                            Resolved
                          </span>
                        )}
                      </div>
                    </div>
                    {m.subject ? (
                      <p className="mt-1 text-xs font-semibold text-[#7C3AED] dark:text-purple-400">
                        {m.subject}
                      </p>
                    ) : null}
                    <p className="mt-1 text-xs text-[#0F172A] dark:text-slate-100">
                      {m.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : null}
      </main>

      {/* Create Hospital Modal */}
      {showCreateModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4">
          <form
            onSubmit={handleCreateHospital}
            className="max-h-[90vh] w-full max-w-2xl space-y-3 overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
              Onboard New Hospital
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                  Hospital Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Birla Institute of Medical Research"
                  value={newHospital.hospitalName}
                  onChange={(e) =>
                    setNewHospital((p) => ({
                      ...p,
                      hospitalName: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                  Hospital Type
                </label>
                <select
                  value={newHospital.type}
                  onChange={(e) =>
                    setNewHospital((p) => ({
                      ...p,
                      type: e.target.value as "government" | "private",
                    }))
                  }
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="private" className="dark:bg-slate-900 dark:text-slate-100">Private</option>
                  <option value="government" className="dark:bg-slate-900 dark:text-slate-100">Government (Free)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                  Hospital Phone
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+91 751 240 0000"
                  value={newHospital.phone}
                  onChange={(e) =>
                    setNewHospital((p) => ({ ...p, phone: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                  Street Address
                </label>
                <input
                  type="text"
                  required
                  placeholder="Full hospital street address"
                  value={newHospital.address}
                  onChange={(e) =>
                    setNewHospital((p) => ({ ...p, address: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                  City
                </label>
                <input
                  type="text"
                  required
                  placeholder="Gwalior"
                  value={newHospital.city}
                  onChange={(e) =>
                    setNewHospital((p) => ({ ...p, city: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                  State
                </label>
                <input
                  type="text"
                  required
                  placeholder="Madhya Pradesh"
                  value={newHospital.state}
                  onChange={(e) =>
                    setNewHospital((p) => ({ ...p, state: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                  Pincode
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  placeholder="474005"
                  value={newHospital.pincode}
                  onChange={(e) =>
                    setNewHospital((p) => ({
                      ...p,
                      pincode: e.target.value.replace(/[^\d]/g, ""),
                    }))
                  }
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                  Default Booking Fee (INR)
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={newHospital.type === "government"}
                  placeholder="0"
                  value={
                    newHospital.type === "government"
                      ? "0"
                      : newHospital.bookingFee
                  }
                  onChange={(e) =>
                    setNewHospital((p) => ({
                      ...p,
                      bookingFee: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                  Hospital Location (Pin on Map)
                </label>
                <MapPinPicker
                  lat={Number(newHospital.latitude) || 26.2183}
                  lng={Number(newHospital.longitude) || 78.1828}
                  zoom={14}
                  heightClass="h-48"
                  onChange={(lat, lng) =>
                    setNewHospital((p) => ({
                      ...p,
                      latitude: lat.toFixed(6),
                      longitude: lng.toFixed(6),
                    }))
                  }
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                  Operator Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Reception Desk / Operator Name"
                  value={newHospital.operatorName}
                  onChange={(e) =>
                    setNewHospital((p) => ({
                      ...p,
                      operatorName: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                  Operator Login Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="desk@hospital.in"
                  value={newHospital.operatorEmail}
                  onChange={(e) =>
                    setNewHospital((p) => ({
                      ...p,
                      operatorEmail: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                  Operator Password (8+ chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="Minimum 8 characters"
                  value={newHospital.operatorPassword}
                  onChange={(e) =>
                    setNewHospital((p) => ({
                      ...p,
                      operatorPassword: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#64748B] hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:opacity-60"
              >
                {creating ? "Creating..." : "Create Hospital"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Global Pricing Modal */}
      {showGlobalPricingModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleApplyGlobalFees}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xl dark:border-white/10 dark:bg-slate-900 dark:backdrop-blur-xl"
          >
            <div className="flex items-center gap-2">
              <Sliders className="h-5 w-5 text-[#7C3AED] dark:text-purple-400" />
              <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
                Global Pricing Settings (Per Bed Type)
              </h2>
            </div>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Set advance booking fee &amp; commission % separately for each bed
              type. Saved in <code className="font-mono">platform_settings</code>{" "}
              and applied to all private hospitals (Government stays ₹0 free).
            </p>

            <div className="space-y-2.5">
              <div className="grid grid-cols-[1.2fr_1fr_1fr] gap-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#64748B] dark:text-slate-400">
                <span>Bed Type</span>
                <span>Booking Fee (₹)</span>
                <span>Commission (%)</span>
              </div>
              {globalBedPricing.map((row) => (
                <div
                  key={row.bedTypeId}
                  className="grid grid-cols-[1.2fr_1fr_1fr] items-center gap-2.5"
                >
                  <span className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                    {row.name}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    required
                    aria-label={`${row.name} booking fee`}
                    value={row.bookingFee}
                    onChange={(e) =>
                      updateGlobalBedRow(
                        row.bedTypeId,
                        "bookingFee",
                        e.target.value
                      )
                    }
                    className="w-full rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:[color-scheme:dark]"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    required
                    aria-label={`${row.name} commission percent`}
                    value={row.commissionPercent}
                    onChange={(e) =>
                      updateGlobalBedRow(
                        row.bedTypeId,
                        "commissionPercent",
                        e.target.value
                      )
                    }
                    className="w-full rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:[color-scheme:dark]"
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowGlobalPricingModal(false)}
                className="rounded-xl border border-slate-200/80 px-4 py-2 text-xs font-semibold text-[#64748B] dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={applyingGlobalFees}
                className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-violet-500/20 hover:from-violet-700 hover:to-indigo-700 disabled:opacity-60"
              >
                {applyingGlobalFees ? "Applying..." : "Apply Global Pricing"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Delete Hospital Confirmation Modal */}
      {deletingHospital ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xl dark:border-white/10 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-[#E04F5F]">
              <Trash2 className="h-5 w-5" />
              <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
                Delete {deletingHospital.name}?
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-[#64748B] dark:text-slate-300">
              {deletingHospital.bookingsCount > 0
                ? `This hospital has ${deletingHospital.bookingsCount} historical booking(s), so it will be soft-deleted (marked inactive and unverified) to preserve patient & billing records.`
                : "This hospital has no bookings and will be permanently deleted from the directory."}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingHospital(null)}
                disabled={deletingHospitalBusy}
                className="rounded-xl border border-slate-200/80 px-4 py-2 text-xs font-semibold text-[#64748B] dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingHospitalBusy}
                onClick={() => void handleDeleteHospital()}
                className="rounded-xl bg-[#E04F5F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C83E4D] disabled:opacity-60"
              >
                {deletingHospitalBusy
                  ? "Removing..."
                  : deletingHospital.bookingsCount > 0
                    ? "Confirm Soft-Delete"
                    : "Confirm Permanent Delete"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {operatorModalHospital ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xl dark:border-white/10 dark:bg-slate-900">
            <h3 className="text-base font-bold text-[#0F172A] dark:text-slate-100">
              {operatorModalHospital.operator
                ? "Change Hospital Login"
                : "Assign Hospital Login"}
            </h3>
            <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
              {operatorModalHospital.name} ({operatorModalHospital.city})
            </p>

            <form onSubmit={handleAssignOperator} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                  Operator Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={operatorForm.operatorName}
                  onChange={(e) =>
                    setOperatorForm((p) => ({
                      ...p,
                      operatorName: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                  Operator Email
                </label>
                <input
                  type="email"
                  required
                  value={operatorForm.operatorEmail}
                  onChange={(e) =>
                    setOperatorForm((p) => ({
                      ...p,
                      operatorEmail: e.target.value,
                    }))
                  }
                  placeholder="desk@hospital.in"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                  Password (min 8 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={operatorForm.operatorPassword}
                  onChange={(e) =>
                    setOperatorForm((p) => ({
                      ...p,
                      operatorPassword: e.target.value,
                    }))
                  }
                  placeholder="Minimum 8 characters"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={assigningOperator}
                  onClick={() => setOperatorModalHospital(null)}
                  className="rounded-xl border border-slate-200/80 px-4 py-2 text-xs font-semibold text-[#64748B] dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assigningOperator}
                  className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:from-violet-700 hover:to-indigo-700 disabled:opacity-60"
                >
                  {assigningOperator ? "Saving..." : "Save Login"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
