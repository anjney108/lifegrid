"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Activity, Building2, Loader2, Lock, Mail, Phone, User } from "lucide-react";

type AuthMode = "login" | "register" | "hospital-login";

interface AuthFormProps {
  mode: AuthMode;
}

interface AuthResponse {
  user?: {
    id: string;
    name: string;
    email: string;
    role: "patient" | "hospital" | "admin";
  };
  error?: string;
}

function getSafeNextPath(rawNext: string | null): string | null {
  if (!rawNext) return null;
  if (!rawNext.startsWith("/") || rawNext.startsWith("//")) return null;
  return rawNext;
}

function getRedirectForRole(role: "patient" | "hospital" | "admin"): string {
  switch (role) {
    case "hospital":
      return "/hospital/dashboard";
    case "admin":
      return "/admin";
    case "patient":
    default:
      return "/my-bookings";
  }
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isRegister = mode === "register";
  const isHospitalLogin = mode === "hospital-login";

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const payload = isRegister
        ? { name, email, phone, password }
        : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as AuthResponse;
      if (!res.ok || !data.user) {
        setError(data.error ?? "Authentication failed. Please try again.");
        return;
      }

      if (isHospitalLogin && data.user.role !== "hospital") {
        await fetch("/api/auth/logout", { method: "POST" });
        setError("Please use a hospital operator account on this portal.");
        return;
      }

      const nextPath = getSafeNextPath(searchParams.get("next"));
      const destination = nextPath ?? getRedirectForRole(data.user.role);
      router.push(destination);
      router.refresh();
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <div className="mb-6 flex flex-col items-center text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
          {isHospitalLogin ? (
            <Building2 className="h-6 w-6" />
          ) : (
            <Activity className="h-6 w-6" />
          )}
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {isRegister
            ? "Create Patient Account"
            : isHospitalLogin
              ? "Hospital Operator Login"
              : "Sign in to LifeGrid"}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {isRegister
            ? "Track your bed requests and receive live hospital updates."
            : isHospitalLogin
              ? "Manage live bed counts and incoming patient requests."
              : "Access your bookings, hospital portal, or admin dashboard."}
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        {isRegister ? (
          <div>
            <label
              htmlFor="auth-name"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Full Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Sharma"
                className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>
        ) : null}

        <div>
          <label
            htmlFor="auth-email"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        {isRegister ? (
          <div>
            <label
              htmlFor="auth-phone"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Phone Number <span className="text-slate-400">(optional)</span>
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="auth-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>
        ) : null}

        <div>
          <label
            htmlFor="auth-password"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="auth-password"
              type="password"
              required
              minLength={isRegister ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isRegister ? "Minimum 8 characters" : "Enter your password"}
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Please wait...
            </>
          ) : isRegister ? (
            "Create Account"
          ) : (
            "Sign In"
          )}
        </button>
      </form>

      <div className="mt-6 space-y-2 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
        {isRegister ? (
          <p>
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-teal-600 hover:text-teal-700">
              Sign in
            </Link>
          </p>
        ) : isHospitalLogin ? (
          <p>
            Hospital onboarding is handled by LifeGrid administrators.{" "}
            <Link href="/login" className="font-semibold text-teal-600 hover:text-teal-700">
              Patient login
            </Link>
          </p>
        ) : (
          <>
            <p>
              New to LifeGrid?{" "}
              <Link href="/register" className="font-semibold text-teal-600 hover:text-teal-700">
                Create patient account
              </Link>
            </p>
            <p>
              Hospital staff?{" "}
              <Link
                href="/hospital/login"
                className="font-semibold text-sky-700 hover:text-sky-800"
              >
                Hospital portal login
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
