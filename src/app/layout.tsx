import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Family Atlas (Open Source · AGPL-3.0) — Offline-First Genealogy & Cold Storage",
  description:
    "Self-hostable interactive family tree, GEDCOM 5.5.1/7.0 privacy auditor, 300-DPI vector poster studio, and zero-internet Cold Storage HTML exporter.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
