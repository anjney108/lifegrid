"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  LogOut,
  Menu,
  Moon,
  Sun,
  User,
  X,
} from "lucide-react";
import { NotificationBell } from "./NotificationBell";

export interface NavbarUser {
  id: string;
  name: string;
  email: string;
  role: "patient" | "hospital" | "admin";
  avatarUrl?: string | null;
}

const navLinks = [
  { href: "/", label: "Home" },
  { href: "/hospitals", label: "Find Hospitals" },
  { href: "/contact", label: "Contact" },
];

export function Navbar({ user }: { user: NavbarUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [isDark, setIsDark] = useState(false);

  const isHospital = user?.role === "hospital";
  const isAdmin = user?.role === "admin";

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggleTheme() {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle("dark", nextDark);
    try {
      localStorage.setItem("lifegrid_theme", nextDark ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setMobileOpen(false);
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 shadow-xs backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          href="/"
          className="flex items-center gap-2.5 text-[#0F172A] transition hover:opacity-90 dark:text-slate-100"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7C3AED] text-white shadow-xs">
            <Activity className="h-5 w-5" />
          </span>
          <span className="text-xl font-bold tracking-tight">
            Life<span className="text-[#7C3AED] dark:text-purple-400">Grid</span>
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-1 md:flex"
        >
          {navLinks.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-[#F5F3FF] text-[#7C3AED] dark:bg-purple-950/50 dark:text-purple-300"
                    : "text-[#64748B] hover:bg-slate-50 hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Right Actions */}
        <div className="hidden items-center gap-2 md:flex">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <>
              <NotificationBell userId={user.id} />
              <Link
                href="/my-bookings"
                className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-semibold text-[#7C3AED] transition hover:bg-[#F5F3FF] dark:border-slate-700 dark:bg-slate-900 dark:text-purple-300 dark:hover:bg-purple-950/50"
              >
                My Bookings
              </Link>
              <Link
                href="/profile"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm font-medium text-[#0F172A] transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                {user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="h-5 w-5 rounded-full object-cover"
                  />
                ) : (
                  <User className="h-4 w-4 text-[#7C3AED] dark:text-purple-400" />
                )}
                Profile
              </Link>
              {isHospital ? (
                <Link
                  href="/hospital/dashboard"
                  className="rounded-lg border border-[#E2E8F0] bg-[#F5F3FF] px-3 py-2 text-sm font-semibold text-[#7C3AED] transition hover:bg-purple-100/70 dark:border-purple-800 dark:bg-purple-950/50 dark:text-purple-300 dark:hover:bg-purple-900/50"
                >
                  Hospital Dashboard
                </Link>
              ) : null}
              {isAdmin ? (
                <Link
                  href="/admin"
                  className="rounded-lg border border-[#E2E8F0] bg-[#F5F3FF] px-3 py-2 text-sm font-semibold text-[#7C3AED] transition hover:bg-purple-100/70 dark:border-purple-800 dark:bg-purple-950/50 dark:text-purple-300 dark:hover:bg-purple-900/50"
                >
                  Admin Panel
                </Link>
              ) : null}
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-medium text-[#64748B] transition hover:bg-slate-50 hover:text-[#0F172A] disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <LogOut className="h-4 w-4" />
                {loggingOut ? "..." : "Logout"}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3.5 py-2 text-sm font-medium text-[#0F172A] transition hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="rounded-lg border border-[#7C3AED] bg-white px-3.5 py-2 text-sm font-semibold text-[#7C3AED] transition hover:bg-[#F5F3FF] dark:border-purple-500 dark:bg-slate-900 dark:text-purple-300 dark:hover:bg-purple-950/50"
              >
                Sign Up
              </Link>
            </>
          )}

          <Link
            href="/emergency"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E04F5F] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#C83E4D]"
          >
            <AlertCircle className="h-4 w-4" />
            Emergency
          </Link>
        </div>

        {/* Mobile Right Actions */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>
          {user ? <NotificationBell userId={user.id} /> : null}
          <Link
            href="/emergency"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E04F5F] px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#C83E4D]"
          >
            <AlertCircle className="h-3.5 w-3.5" />
            Emergency
          </Link>
          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="border-t border-[#E2E8F0] bg-white px-4 py-4 md:hidden dark:border-slate-800 dark:bg-slate-950">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {navLinks.map((link) => {
              const active =
                link.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                    active
                      ? "bg-[#F5F3FF] text-[#7C3AED] dark:bg-purple-950/50 dark:text-purple-300"
                      : "text-[#0F172A] hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-900"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-4 flex flex-col gap-2 border-t border-[#E2E8F0] pt-4 dark:border-slate-800">
            {user ? (
              <>
                <Link
                  href="/my-bookings"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-[#7C3AED] px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-[#6D28D9]"
                >
                  My Bookings
                </Link>
                <Link
                  href="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {user.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="h-5 w-5 rounded-full object-cover"
                    />
                  ) : (
                    <User className="h-4 w-4 text-[#7C3AED] dark:text-purple-400" />
                  )}
                  Profile
                </Link>
                {isHospital ? (
                  <Link
                    href="/hospital/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl border border-[#7C3AED] bg-[#F5F3FF] px-4 py-2.5 text-center text-sm font-semibold text-[#7C3AED] dark:border-purple-700 dark:bg-purple-950/50 dark:text-purple-300"
                  >
                    Hospital Dashboard
                  </Link>
                ) : null}
                {isAdmin ? (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl border border-[#7C3AED] bg-[#F5F3FF] px-4 py-2.5 text-center text-sm font-semibold text-[#7C3AED] dark:border-purple-700 dark:bg-purple-950/50 dark:text-purple-300"
                  >
                    Admin Panel
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="rounded-xl border border-[#E2E8F0] px-4 py-2.5 text-sm font-medium text-[#0F172A] dark:border-slate-700 dark:text-slate-200"
                >
                  {loggingOut ? "Signing out..." : "Sign Out"}
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl border border-[#E2E8F0] px-4 py-2.5 text-center text-sm font-semibold text-[#0F172A] dark:border-slate-700 dark:text-slate-100"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-[#7C3AED] px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-[#6D28D9]"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
