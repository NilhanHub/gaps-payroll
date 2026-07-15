import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { DashboardShell } from "@/components/DashboardShell";
import { AppShellProviders } from "@/components/AppShellProviders";
import { resolveCanonicalPayrollAppOrigin } from "@/lib/payroll-auth-contract";
import "@demo-payroll/ui/src/index.css";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Demo Payroll - Professional SaaS",
  description: "Enterprise-grade payroll management",
  metadataBase: new URL(resolveCanonicalPayrollAppOrigin()),
  alternates: {
    canonical: "/",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <AppShellProviders>
          <DashboardShell>
            {children}
          </DashboardShell>
        </AppShellProviders>
      </body>
    </html>
  );
}
