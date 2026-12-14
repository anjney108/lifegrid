import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LifeGrid — Real-Time Hospital Bed Availability",
  description:
    "Find live ICU, Oxygen, Ventilator, Emergency, and General hospital beds near you in real time.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
