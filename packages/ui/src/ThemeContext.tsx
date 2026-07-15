'use client';

import { createContext, useContext, useEffect, useMemo } from 'react';
import type { ReactNode, FC } from 'react';
import { usePayrollStore, resolveUiTokensFromSettings } from '@demo-payroll/store';

type Theme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const organizationSettings = usePayrollStore((state) => state.organizationSettings);
  const personalSettings = usePayrollStore((state) => state.personalSettings);
  const appDataHydrated = usePayrollStore((state) => state.appDataHydrated);
  const settingsHydrated = usePayrollStore((state) => state.settingsHydrated);
  const hydrateAppData = usePayrollStore((state) => state.hydrateAppData);
  const hydrateSettings = usePayrollStore((state) => state.hydrateSettings);
  const updateOrganizationSettings = usePayrollStore((state) => state.updateOrganizationSettings);

  const toggleTheme = () => {
    updateOrganizationSettings(
      {
        themeMode: organizationSettings.themeMode === 'light' ? 'dark' : 'light',
      },
      'theme-toggle'
    );
  };

  const tokens = useMemo(
    () => resolveUiTokensFromSettings(organizationSettings, personalSettings),
    [organizationSettings, personalSettings]
  );

  useEffect(() => {
    if (!appDataHydrated) {
      hydrateAppData();
    }
  }, [appDataHydrated, hydrateAppData]);

  useEffect(() => {
    if (!settingsHydrated) {
      hydrateSettings();
    }
  }, [hydrateSettings, settingsHydrated]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', tokens.theme);

    for (const [key, value] of Object.entries(tokens.attributes)) {
      root.setAttribute(
        `data-${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`,
        String(value)
      );
    }

    for (const [key, value] of Object.entries(tokens.cssVariables)) {
      root.style.setProperty(key, value);
    }

    root.style.setProperty('--background', tokens.cssVariables['--surface-base']);
    root.style.setProperty('--foreground', tokens.cssVariables['--text-primary']);
    root.style.setProperty('--card', tokens.cssVariables['--surface-panel']);
    root.style.setProperty('--primary', tokens.cssVariables['--primary']);
    root.style.setProperty('--muted', organizationSettings.themeMode === 'light' ? '#F2E5CF' : '#161b27');
    root.style.setProperty('--muted-foreground', tokens.cssVariables['--text-muted']);
    root.style.setProperty('--border', tokens.cssVariables['--surface-border']);

    document.title = `${organizationSettings.companyName} - ${organizationSettings.workspaceLabel}`;
  }, [organizationSettings.companyName, organizationSettings.themeMode, organizationSettings.workspaceLabel, tokens]);

  return (
    <ThemeContext.Provider value={{ theme: organizationSettings.themeMode, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
