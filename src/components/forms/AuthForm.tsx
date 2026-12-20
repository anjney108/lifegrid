"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Activity, Building2, Eye, EyeOff, Loader2, Lock, Mail, Phone, User } from "lucide-react";

type AuthMode = "login" | "register" | "hospital-login";

interface AuthFormProps {
  mode: AuthMode;
  googleEnabled?: boolean;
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

export function AuthForm({ mode, googleEnabled = false }: AuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [selectedRole, setSelectedRole] = useState<
    "patient" | "hospital" | "admin"
  >(mode === "hospital-login" ? "hospital" : "patient");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(
    searchParams.get("error")
  );
  const [submitting, setSubmitting] = useState(false);

  const isRegister = mode === "register";
  const isHospitalLogin = mode === "hospital-login";
  const showGoogleButton =
    isRegister || (!isHospitalLogin && selectedRole === "patient");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (
      isRegister &&
      phone.trim() &&
      !/^(?:\+[1-9]\d{0,2}[\s-]?)?\d{5}[\s-]?\d{5}$/.test(phone.trim())
    ) {
      setError(
        "Enter a valid 10-digit phone number (optional country code, e.g. +91 98765 43210)."
      );
      return;
    }

    setSubmitting(true);

    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const payload = isRegister
        ? { name, email, phone, password }
        : {
            email,
            password,
            role: isHospitalLogin ? "hospital" : selectedRole,
          };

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
      const destination = isRegister
        ? nextPath ?? "/"
        : nextPath ?? getRedirectForRole(data.user.role);
      router.push(destination);
      router.refresh();
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-8 shadow-lg shadow-slate-200/60 transition-all duration-200 dark:border-white/10 dark:bg-slate-900/75 dark:shadow-none dark:backdrop-blur-xl">
      <div className="mb-6 flex flex-col items-center text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-500/25">
          {isHospitalLogin ? (
            <Building2 className="h-6 w-6" />
          ) : (
            <Activity className="h-6 w-6" />
          )}
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {isRegister
            ? "Create Patient Account"
            : isHospitalLogin
              ? "Hospital Operator Login"
              : "Sign in to LifeGrid"}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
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

      <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
        {!isRegister && !isHospitalLogin ? (
          <div>
            <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
              Sign in as
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "patient", label: "Patient" },
                  { id: "hospital", label: "Hospital" },
                  { id: "admin", label: "Admin" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedRole(item.id);
                    setError(null);
                  }}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    selectedRole === item.id
                      ? "border-purple-600 bg-purple-50 text-purple-700"
                      : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {isRegister ? (
          <div>
            <label
              htmlFor="auth-name"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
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
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2.5 pl-10 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-purple-600 focus:outline-none"
              />
            </div>
          </div>
        ) : null}

        <div>
          <label
            htmlFor="auth-email"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="auth-email"
              name="login_email"
              type="email"
              autoComplete="off"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2.5 pl-10 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-purple-600 focus:outline-none"
            />
          </div>
        </div>

        {isRegister ? (
          <div>
            <label
              htmlFor="auth-phone"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Phone Number <span className="text-slate-400">(optional)</span>
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="auth-phone"
                type="tel"
                maxLength={16}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/[^\d+\s-]/g, ""))}
                placeholder="+91 98765 43210"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2.5 pl-10 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-purple-600 focus:outline-none"
              />
            </div>
          </div>
        ) : null}

        <div>
          <label
            htmlFor="auth-password"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="auth-password"
              name="login_password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={isRegister ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isRegister ? "Minimum 8 characters" : "Enter your password"}
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-purple-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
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

      {showGoogleButton ? (
        <div className="mt-4">
          <div className="relative mb-4 flex items-center">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            <span className="mx-3 shrink-0 text-xs font-medium uppercase text-slate-400">
              or
            </span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
          </div>

          {googleEnabled ? (
            <a
              href="/api/auth/google"
              className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 transition hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              Continue with Google
            </a>
          ) : (
            <button
              type="button"
              disabled
              title="Google Sign-In is not configured (GOOGLE_CLIENT_ID missing)"
              className="flex w-full cursor-not-allowed items-center justify-center gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm font-semibold text-slate-400"
            >
              Continue with Google
            </button>
          )}
        </div>
      ) : null}

      <div className="mt-6 space-y-2 border-t border-slate-100 dark:border-slate-800 pt-5 text-center text-sm text-slate-600 dark:text-slate-300">
        {isRegister ? (
          <p>
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-purple-600 hover:text-purple-700">
              Sign in
            </Link>
          </p>
        ) : isHospitalLogin ? (
          <p>
            Hospital onboarding is handled by LifeGrid administrators.{" "}
            <Link href="/login" className="font-semibold text-purple-600 hover:text-purple-700">
              Patient login
            </Link>
          </p>
        ) : (
          <>
            <p>
              New to LifeGrid?{" "}
              <Link href="/register" className="font-semibold text-purple-600 hover:text-purple-700">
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
