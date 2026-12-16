import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LifeGrid — Real-Time Hospital Bed Availability",
  description:
    "Find live ICU, Oxygen, Ventilator, Emergency, and General hospital beds near you in real time.",
};

const themeInitScript = `
(function() {
  try {
    var t = localStorage.getItem('lifegrid_theme');
    if (t === 'dark') {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-white text-slate-900 antialiased dark:bg-[#0B0F19] dark:text-slate-100">
        {children}
      </body>
    </html>
  );
}
