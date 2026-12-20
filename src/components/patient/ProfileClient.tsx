"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  User,
} from "lucide-react";
import { BackButton } from "@/components/layout/BackButton";

export interface ProfileUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: "patient" | "hospital" | "admin";
  authProvider: string;
  avatarUrl: string | null;
  city: string | null;
  emergencyContact: string | null;
  createdAt: string;
}

export interface ProfileMedicalRecord {
  id: string;
  title: string;
  notes: string;
  fileName: string | null;
  fileUrl: string | null;
  createdAt: string;
}

export interface ProfileBookingSummary {
  id: string;
  admissionCode: string | null;
  status: string;
  isEmergency: boolean;
  hospitalName: string;
  hospitalCity: string;
  bedTypeName: string;
  finalBillAmount: number | null;
  patientDue: number;
  finalPaymentStatus: string;
  payment: {
    status: string;
    amountPaise: number;
    utrNumber: string | null;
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
}

export interface ProfileMedicalRecord {
  id: string;
  title: string;
  notes: string;
  fileName: string | null;
  fileUrl: string | null;
  createdAt: string;
}

const STATUS_BADGE: Record<string, string> = {
  pending:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
  accepted:
    "bg-purple-50 text-[#7C3AED] border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800",
  arrived:
    "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800",
  admitted:
    "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800",
  completed:
    "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800",
  cancelled:
    "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  rejected:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800",
  expired:
    "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
};

function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
}

export function ProfileClient({
  initialUser,
  initialBookings,
  initialRecords = [],
}: {
  initialUser: ProfileUser;
  initialBookings: ProfileBookingSummary[];
  initialRecords?: ProfileMedicalRecord[];
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [user, setUser] = useState<ProfileUser>(initialUser);
  const [name, setName] = useState(initialUser.name);
  const [phone, setPhone] = useState(initialUser.phone ?? "");
  const [city, setCity] = useState(initialUser.city ?? "");
  const [emergencyContact, setEmergencyContact] = useState(
    initialUser.emergencyContact ?? ""
  );

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [records, setRecords] = useState<ProfileMedicalRecord[]>(initialRecords);
  const [recordTitle, setRecordTitle] = useState("");
  const [recordNotes, setRecordNotes] = useState("");
  const [recordFile, setRecordFile] = useState<File | null>(null);
  const [savingRecord, setSavingRecord] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!feedback || feedback.type !== "success") return;
    const t = window.setTimeout(() => setFeedback(null), 2500);
    return () => window.clearTimeout(t);
  }, [feedback]);

  const isLocalAuth = user.authProvider === "local";

  async function handleAvatarChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setFeedback({
        type: "error",
        text: "Please select a JPG, PNG, or WebP image.",
      });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFeedback({
        type: "error",
        text: "Profile photo must be 2 MB or smaller.",
      });
      return;
    }

    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/profile/avatar", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as {
        avatarUrl?: string;
        error?: string;
      };

      if (!res.ok || !data.avatarUrl) {
        setFeedback({
          type: "error",
          text: data.error ?? "Unable to upload profile photo.",
        });
        return;
      }

      setUser((prev) => ({ ...prev, avatarUrl: data.avatarUrl ?? prev.avatarUrl }));
      setFeedback({
        type: "success",
        text: "Profile photo updated.",
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while uploading photo.",
      });
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);

    if (newPassword && newPassword !== confirmPassword) {
      setFeedback({
        type: "error",
        text: "New password and confirmation do not match.",
      });
      return;
    }
if (
      phone.trim() &&
      !/^(?:\+[1-9]\d{0,2}[\s-]?)?\d{5}[\s-]?\d{5}$/.test(phone.trim())
    ) {
      setFeedback({
        type: "error",
        text: "Enter a valid 10-digit phone number (optional country code, e.g. +91 98765 43210).",
      });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          city,
          emergencyContact,
          ...(isLocalAuth && newPassword
            ? { currentPassword, newPassword }
            : {}),
        }),
      });

      const data = (await res.json()) as {
        user?: ProfileUser;
        error?: string;
      };

      if (!res.ok || !data.user) {
        setFeedback({
          type: "error",
          text: data.error ?? "Unable to update profile.",
        });
        return;
      }

      setUser(data.user);
      setName(data.user.name);
      setPhone(data.user.phone ?? "");
      setCity(data.user.city ?? "");
      setEmergencyContact(data.user.emergencyContact ?? "");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setFeedback({
        type: "success",
        text: newPassword
          ? "Profile and password updated successfully."
          : "Profile updated successfully.",
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while saving profile.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleAddRecord(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);
    setSavingRecord(true);
    try {
      const formData = new FormData();
      formData.append("title", recordTitle.trim());
      formData.append("notes", recordNotes.trim());
      if (recordFile) formData.append("file", recordFile);

      const res = await fetch("/api/profile/records", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        record?: ProfileMedicalRecord;
        error?: string;
      };
      if (!res.ok || !data.record) {
        setFeedback({
          type: "error",
          text: data.error ?? "Unable to save medical record.",
        });
        return;
      }

      setRecords((prev) => [data.record!, ...prev]);
      setRecordTitle("");
      setRecordNotes("");
      setRecordFile(null);
      setFeedback({ type: "success", text: "Medical record saved." });
    } catch {
      setFeedback({
        type: "error",
        text: "Network error saving medical record.",
      });
    } finally {
      setSavingRecord(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <BackButton fallbackHref="/" />
      </div>
      {/* Header Card */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:flex-row sm:items-center dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl">
        <div className="flex items-center gap-4">
          <div className="relative">
            {user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatarUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-full border border-[#E2E8F0] object-cover dark:border-slate-700"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F5F3FF] text-[#7C3AED] dark:bg-purple-950/60 dark:text-purple-300">
                <User className="h-7 w-7" />
              </div>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingAvatar}
              title="Upload profile photo"
              className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-white bg-[#7C3AED] text-white shadow-xs transition hover:bg-[#6D28D9] disabled:opacity-60 dark:border-slate-900"
            >
              {uploadingAvatar ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleAvatarChange(e)}
              className="hidden"
            />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-[#0F172A] dark:text-slate-100">
                {user.name}
              </h1>
              <span className="rounded-full border border-purple-200 bg-[#F5F3FF] px-2.5 py-0.5 text-xs font-semibold capitalize text-[#7C3AED] dark:border-purple-800 dark:bg-purple-950/50 dark:text-purple-300">
                {user.role}
              </span>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {isLocalAuth ? "Email & Password" : "Google Sign-In"}
              </span>
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-[#64748B] dark:text-slate-400">
              <Mail className="h-3.5 w-3.5" />
              {user.email}
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingAvatar}
              className="mt-1.5 text-xs font-semibold text-[#7C3AED] hover:underline disabled:opacity-60 dark:text-purple-400"
            >
              {uploadingAvatar ? "Uploading photo..." : "Change photo (JPG/PNG/WebP, max 2MB)"}
            </button>
          </div>
        </div>

        <Link
          href="/my-bookings"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98]"
        >
          My Bookings
          <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-purple-200 bg-purple-50 text-[#7C3AED] dark:border-violet-800 dark:bg-violet-950/80 dark:text-violet-200"
              : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/80 dark:text-rose-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : null}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="shrink-0 rounded-lg px-1.5 py-0.5 text-base font-semibold leading-none opacity-75 transition hover:opacity-100"
          >
            ×
          </button>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Profile Form */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-5 dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl">
          <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
            Account Details
          </h2>
          <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
            Update your personal info and emergency contact.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="profile-name"
                className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200"
              >
                Full Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="profile-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-phone"
                className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200"
              >
                Phone Number
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="profile-phone"
                  type="tel"
                  maxLength={16}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-city"
                className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200"
              >
                City
              </label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="profile-city"
                  type="text"
                  maxLength={100}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Bhopal"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-emergency-contact"
                className="mb-1 block text-xs font-semibold text-[#0F172A] dark:text-slate-200"
              >
                Emergency Contact
              </label>
              <div className="relative">
                <ShieldCheck className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="profile-emergency-contact"
                  type="text"
                  maxLength={120}
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  placeholder="Name & phone (e.g. Riya +91 98...)"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            {isLocalAuth ? (
              <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                  <KeyRound className="h-3.5 w-3.5 text-[#7C3AED] dark:text-purple-400" />
                  Change Password (optional)
                </div>

                <div className="relative">
                  <input
                    type={showCurrentPw ? "text" : "password"}
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Current password"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((p) => !p)}
                    aria-label={showCurrentPw ? "Hide current password" : "Show current password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showNewPw ? "text" : "password"}
                    autoComplete="new-password"
                    minLength={newPassword ? 8 : undefined}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (min 8 characters)"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((p) => !p)}
                    aria-label={showNewPw ? "Hide new password" : "Show new password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showConfirmPw ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPw((p) => !p)}
                    aria-label={showConfirmPw ? "Hide confirm password" : "Show confirm password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            ) : (
              <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
                Signed in with Google. Password settings are managed through your
                Google account.
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </button>
          </form>
        </section>

        {/* Booking & Payment History Summary */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-7 dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
                Booking & Payment History
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                Recent bed requests, admission codes, payments, and hospital PDFs.
              </p>
            </div>
            <Link
              href="/my-bookings"
              className="text-xs font-semibold text-[#7C3AED] hover:underline dark:text-purple-400"
            >
              Manage in My Bookings →
            </Link>
          </div>

          {initialBookings.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-8 text-center dark:border-slate-700">
              <Building2 className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-[#0F172A] dark:text-slate-100">
                No bookings yet
              </p>
              <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                Your bed bookings and payment receipts will appear here.
              </p>
              <Link
                href="/hospitals"
                className="mt-4 inline-block rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
              >
                Find Hospitals
              </Link>
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {initialBookings.map((b) => {
                const badgeClass =
                  STATUS_BADGE[b.status] ??
                  "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
                const advanceRupees = b.payment
                  ? b.payment.amountPaise / 100
                  : 0;

                return (
                  <div
                    key={b.id}
                    className="rounded-xl border border-[#E2E8F0] p-4 transition hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-[#0F172A] dark:text-slate-100">
                            {b.hospitalName}
                          </h3>
                          {b.isEmergency ? (
                            <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold uppercase text-[#E04F5F] dark:bg-rose-950/50 dark:text-rose-300">
                              Emergency
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                          {b.bedTypeName} • {b.hospitalCity} •{" "}
                          {new Date(b.createdAt).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {b.admissionCode ? (
                          <span className="rounded-lg border border-purple-200 bg-[#F5F3FF] px-2.5 py-1 font-mono text-xs font-bold text-[#7C3AED] dark:border-purple-800 dark:bg-purple-950/50 dark:text-purple-300">
                            {b.admissionCode}
                          </span>
                        ) : null}
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeClass}`}
                        >
                          {b.status}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-2.5 text-xs tabular-nums text-[#64748B] dark:border-white/10 dark:text-slate-400">
                      {b.payment ? (
                        <span className="inline-flex items-center gap-1">
                          <CreditCard className="h-3.5 w-3.5 text-[#7C3AED] dark:text-purple-400" />
                          Advance: {formatRupees(advanceRupees)} (
                          <span className="font-medium capitalize text-[#0F172A] dark:text-slate-200">
                            {b.payment.status.replace("_", " ")}
                          </span>
                          )
                        </span>
                      ) : (
                        <span>No advance payment</span>
                      )}

                      {b.finalBillAmount !== null ? (
                        <span>
                          Final Bill: {formatRupees(b.finalBillAmount)} (Due:{" "}
                          {formatRupees(b.patientDue)},{" "}
                          <span className="font-medium capitalize text-[#0F172A] dark:text-slate-200">
                            {b.finalPaymentStatus}
                          </span>
                          )
                        </span>
                      ) : null}
                    </div>

                    {b.documents.length > 0 ? (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {b.documents.map((doc) => (
                          <a
                            key={doc.id}
                            href={doc.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-[#7C3AED] hover:bg-[#F5F3FF] dark:border-slate-700 dark:bg-slate-800 dark:text-purple-300 dark:hover:bg-purple-950/40"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            {doc.fileName}
                          </a>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Optional Medical Records Section */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl">
        <div>
          <h2 className="text-lg font-bold text-[#0F172A] dark:text-slate-100">
            Medical Records (Optional)
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
            Keep allergies, prescriptions, or past medical summary PDFs handy
            for quick admissions.
          </p>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleAddRecord} className="space-y-3 lg:col-span-5">
            <input
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={recordTitle}
              onChange={(e) => setRecordTitle(e.target.value)}
              placeholder="Record title (e.g. Blood Group & Allergies)"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <textarea
              rows={3}
              maxLength={1000}
              value={recordNotes}
              onChange={(e) => setRecordNotes(e.target.value)}
              placeholder="Notes (medications, conditions, allergies...)"
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-[#0F172A] focus:border-[#7C3AED] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => setRecordFile(e.target.files?.[0] ?? null)}
              className="w-full rounded-xl border border-slate-300 bg-white p-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
            />
            <button
              type="submit"
              disabled={savingRecord}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:opacity-60"
            >
              {savingRecord ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {savingRecord ? "Saving..." : "Add Medical Record"}
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {records.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-[#64748B] dark:border-slate-700 dark:text-slate-400">
                No medical records uploaded yet.
              </div>
            ) : (
              records.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-xl border border-slate-200/80 p-4 dark:border-white/10"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#0F172A] dark:text-slate-100">
                      {rec.title}
                    </h3>
                    <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                      {new Date(rec.createdAt).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  {rec.notes ? (
                    <p className="mt-1.5 text-xs text-[#64748B] dark:text-slate-300">
                      {rec.notes}
                    </p>
                  ) : null}
                  {rec.fileUrl ? (
                    <a
                      href={rec.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2.5 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-[#7C3AED] hover:bg-[#F5F3FF] dark:border-slate-700 dark:bg-slate-800 dark:text-purple-300 dark:hover:bg-purple-950/40"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      {rec.fileName ?? "View PDF"}
                    </a>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
