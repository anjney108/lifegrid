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
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 shadow-xs backdrop-blur-md transition-all duration-200 dark:border-white/10 dark:bg-slate-950/80">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          href="/"
          className="flex items-center gap-2.5 text-slate-900 transition-all duration-200 hover:opacity-90 active:scale-[0.98] dark:text-slate-100"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-500/25">
            <Activity className="h-5 w-5" />
          </span>
          <span className="text-xl font-extrabold tracking-tight">
            Life<span className="bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent dark:from-violet-400 dark:to-indigo-400">Grid</span>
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
                className={`rounded-xl px-3.5 py-2 text-sm font-medium transition-all duration-200 active:scale-[0.98] ${
                  active
                    ? "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-slate-100"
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
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-800 shadow-xs transition-all duration-200 hover:bg-slate-50 active:scale-[0.98] dark:border-white/10 dark:bg-slate-900/75 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <>
              <NotificationBell userId={user.id} />
              <Link
                href="/my-bookings"
                className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-sm font-semibold text-violet-700 shadow-xs transition-all duration-200 hover:bg-violet-50 active:scale-[0.98] dark:border-white/10 dark:bg-slate-900/75 dark:text-violet-300 dark:hover:bg-slate-800"
              >
                My Bookings
              </Link>
              <Link
                href="/profile"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 shadow-xs transition-all duration-200 hover:bg-slate-50 active:scale-[0.98] dark:border-white/10 dark:bg-slate-900/75 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                {user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="h-5 w-5 rounded-full object-cover ring-1 ring-violet-500/30"
                  />
                ) : (
                  <User className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                )}
                Profile
              </Link>
              {isHospital ? (
                <Link
                  href="/hospital/dashboard"
                  className="rounded-xl border border-violet-200/80 bg-violet-50 px-3 py-2 text-sm font-semibold text-violet-700 transition-all duration-200 hover:bg-violet-100/80 active:scale-[0.98] dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300 dark:hover:bg-violet-500/25"
                >
                  Hospital Dashboard
                </Link>
              ) : null}
              {isAdmin ? (
                <Link
                  href="/admin"
                  className="rounded-xl border border-violet-200/80 bg-violet-50 px-3 py-2 text-sm font-semibold text-violet-700 transition-all duration-200 hover:bg-violet-100/80 active:scale-[0.98] dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300 dark:hover:bg-violet-500/25"
                >
                  Admin Panel
                </Link>
              ) : null}
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-sm font-medium text-slate-600 shadow-xs transition-all duration-200 hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98] disabled:opacity-60 dark:border-white/10 dark:bg-slate-900/75 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <LogOut className="h-4 w-4" />
                {loggingOut ? "..." : "Logout"}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-800 transition-all duration-200 hover:bg-slate-100 active:scale-[0.98] dark:text-slate-100 dark:hover:bg-white/5"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="rounded-xl border border-violet-300 bg-white px-3.5 py-2 text-sm font-semibold text-violet-700 shadow-xs transition-all duration-200 hover:bg-violet-50 active:scale-[0.98] dark:border-violet-500/40 dark:bg-slate-900/75 dark:text-violet-300 dark:hover:bg-violet-500/15"
              >
                Sign Up
              </Link>
            </>
          )}

          <Link
            href="/emergency"
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/85 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-all duration-200 hover:bg-rose-600/85 active:scale-[0.98] dark:bg-rose-500/75 dark:hover:bg-rose-500/90"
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
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-900 transition-all duration-200 active:scale-[0.98] dark:border-white/10 dark:bg-slate-900/75 dark:text-slate-100"
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>
          {user ? <NotificationBell userId={user.id} /> : null}
          <Link
            href="/emergency"
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/85 px-3 py-2 text-xs font-semibold text-white shadow-xs transition-all duration-200 hover:bg-rose-600/85 active:scale-[0.98] dark:bg-rose-500/75 dark:hover:bg-rose-500/90"
          >
            <AlertCircle className="h-3.5 w-3.5" />
            Emergency
          </Link>
          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-900 transition-all duration-200 hover:bg-slate-50 active:scale-[0.98] dark:border-white/10 dark:bg-slate-900/75 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="border-t border-slate-200/80 bg-white/95 px-4 py-4 backdrop-blur-xl md:hidden dark:border-white/10 dark:bg-slate-950/95">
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
                  className={`rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 ${
                    active
                      ? "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"
                      : "text-slate-900 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-white/5"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-4 flex flex-col gap-2 border-t border-slate-200/80 pt-4 dark:border-white/10">
            {user ? (
              <>
                <Link
                  href="/my-bookings"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-center text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98]"
                >
                  My Bookings
                </Link>
                <Link
                  href="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition-all duration-200 active:scale-[0.98] dark:border-white/10 dark:bg-slate-900/75 dark:text-slate-100"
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
                    <User className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                  )}
                  Profile
                </Link>
                {isHospital ? (
                  <Link
                    href="/hospital/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl border border-violet-300 bg-violet-50 px-4 py-2.5 text-center text-sm font-semibold text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300"
                  >
                    Hospital Dashboard
                  </Link>
                ) : null}
                {isAdmin ? (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl border border-violet-300 bg-violet-50 px-4 py-2.5 text-center text-sm font-semibold text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300"
                  >
                    Admin Panel
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="rounded-xl border border-slate-200/80 px-4 py-2.5 text-sm font-medium text-slate-900 transition-all duration-200 active:scale-[0.98] dark:border-white/10 dark:bg-slate-900/75 dark:text-slate-200"
                >
                  {loggingOut ? "Signing out..." : "Sign Out"}
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl border border-slate-200/80 px-4 py-2.5 text-center text-sm font-semibold text-slate-900 dark:border-white/10 dark:bg-slate-900/75 dark:text-slate-100"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-center text-sm font-semibold text-white"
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
