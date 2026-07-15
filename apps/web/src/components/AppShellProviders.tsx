"use client";

import { ThemeProvider } from "@demo-payroll/ui";
import { PayrollAuthProvider } from "@/lib/payroll-auth-client";

export function AppShellProviders({ children }: { children: React.ReactNode }) {
  return (
    <PayrollAuthProvider>
      <ThemeProvider>{children}</ThemeProvider>
    </PayrollAuthProvider>
  );
}
