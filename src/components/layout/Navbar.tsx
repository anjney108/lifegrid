"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Activity, AlertCircle, LogOut, Menu, X } from "lucide-react";

export interface NavbarUser {
  id: string;
  name: string;
  email: string;
  role: "patient" | "hospital" | "admin";
}

function getRoleLink(role: NavbarUser["role"]): { href: string; label: string } {
  switch (role) {
    case "hospital":
      return { href: "/hospital/dashboard", label: "Dashboard" };
    case "admin":
      return { href: "/admin", label: "Admin Panel" };
    case "patient":
    default:
      return { href: "/my-bookings", label: "My Bookings" };
  }
}

const navLinks = [
  { href: "/", label: "Home" },
  { href: "/hospitals", label: "Find Hospitals" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/contact", label: "Contact" },
];

export function Navbar({ user }: { user: NavbarUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const roleLink = user ? getRoleLink(user.role) : null;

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
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 shadow-xs backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          href="/"
          className="flex items-center gap-2.5 text-[#0F172A] transition hover:opacity-90"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E] text-white shadow-xs">
            <Activity className="h-5 w-5" />
          </span>
          <span className="text-xl font-bold tracking-tight">
            Life<span className="text-[#0F766E]">Grid</span>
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
                    ? "bg-[#F0FDFA] text-[#0F766E]"
                    : "text-[#64748B] hover:bg-slate-50 hover:text-[#0F172A]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Right Actions */}
        <div className="hidden items-center gap-2.5 md:flex">
          {user && roleLink ? (
            <>
              <Link
                href={roleLink.href}
                className="rounded-lg border border-[#E2E8F0] bg-[#F0FDFA] px-3.5 py-2 text-sm font-semibold text-[#0F766E] transition hover:bg-teal-100/70"
              >
                {roleLink.label}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-medium text-[#64748B] transition hover:bg-slate-50 hover:text-[#0F172A] disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" />
                {loggingOut ? "..." : "Logout"}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3.5 py-2 text-sm font-medium text-[#0F172A] transition hover:bg-slate-100"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="rounded-lg border border-[#0F766E] bg-white px-3.5 py-2 text-sm font-semibold text-[#0F766E] transition hover:bg-[#F0FDFA]"
              >
                Sign Up
              </Link>
            </>
          )}

          <Link
            href="/emergency"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-red-700"
          >
            <AlertCircle className="h-4 w-4" />
            Emergency
          </Link>
        </div>

        {/* Mobile Right Actions (Emergency always reachable + Hamburger) */}
        <div className="flex items-center gap-2 md:hidden">
          <Link
            href="/emergency"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC2626] px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-red-700"
          >
            <AlertCircle className="h-3.5 w-3.5" />
            Emergency
          </Link>
          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="border-t border-[#E2E8F0] bg-white px-4 py-4 md:hidden">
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
                      ? "bg-[#F0FDFA] text-[#0F766E]"
                      : "text-[#0F172A] hover:bg-slate-50"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-4 flex flex-col gap-2 border-t border-[#E2E8F0] pt-4">
            {user && roleLink ? (
              <>
                <Link
                  href={roleLink.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-[#0F766E] px-4 py-2.5 text-center text-sm font-semibold text-white"
                >
                  {roleLink.label}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="rounded-xl border border-[#E2E8F0] px-4 py-2.5 text-sm font-medium text-[#0F172A]"
                >
                  {loggingOut ? "Signing out..." : "Sign Out"}
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl border border-[#E2E8F0] px-4 py-2.5 text-center text-sm font-semibold text-[#0F172A]"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-[#0F766E] px-4 py-2.5 text-center text-sm font-semibold text-white"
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
