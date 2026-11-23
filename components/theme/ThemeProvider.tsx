'use client';

import React, { createContext, useContext, useEffect, useLayoutEffect, useState, useCallback } from 'react';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export type Theme = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const DEFAULT_PRIMARY_COLOR = '#17AA5C';
export const DEFAULT_SECONDARY_COLOR = '#111827';

interface ThemeContextType {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  primaryColor: string;
  secondaryColor: string;
  setPrimaryColor: (color: string) => void;
  setSecondaryColor: (color: string) => void;
  resetBrandColors: () => void;
}

const STORAGE_KEY = 'crm-theme';
const PRIMARY_STORAGE_KEY = 'crm-primary-color';
const SECONDARY_STORAGE_KEY = 'crm-secondary-color';

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('system');
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('light');
  const [primaryColor, setPrimaryColorState] = useState<string>(DEFAULT_PRIMARY_COLOR);
  const [secondaryColor, setSecondaryColorState] = useState<string>(DEFAULT_SECONDARY_COLOR);
  const [mounted, setMounted] = useState(false);

  // Apply CSS variables to root element
  const applyColors = useCallback((primary: string, secondary: string) => {
    if (typeof window === 'undefined') return;
    const root = document.documentElement;
    root.style.setProperty('--primary', primary);
    root.style.setProperty('--ring', primary);
    root.style.setProperty('--secondary', secondary);
  }, []);

  // Apply theme to HTML root element
  const applyTheme = useCallback((targetTheme: Theme) => {
    if (typeof window === 'undefined') return;

    const root = document.documentElement;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const isDark =
      targetTheme === 'dark' || (targetTheme === 'system' && mediaQuery.matches);
    const resolved: ResolvedTheme = isDark ? 'dark' : 'light';

    setResolvedTheme(resolved);

    if (isDark) {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.setAttribute('data-theme', 'light');
      root.style.colorScheme = 'light';
    }
  }, []);

  // Initialize from localStorage or system preference synchronously before paint
  useIsomorphicLayoutEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as Theme | null;
      const initialTheme: Theme = saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
      setThemeState(initialTheme);
      applyTheme(initialTheme);

      const savedPrimary = localStorage.getItem(PRIMARY_STORAGE_KEY);
      const initialPrimary = savedPrimary && savedPrimary.startsWith('#') ? savedPrimary : DEFAULT_PRIMARY_COLOR;
      setPrimaryColorState(initialPrimary);

      const savedSecondary = localStorage.getItem(SECONDARY_STORAGE_KEY);
      const initialSecondary = savedSecondary && savedSecondary.startsWith('#') ? savedSecondary : DEFAULT_SECONDARY_COLOR;
      setSecondaryColorState(initialSecondary);

      applyColors(initialPrimary, initialSecondary);
    } catch {
      applyTheme('system');
      applyColors(DEFAULT_PRIMARY_COLOR, DEFAULT_SECONDARY_COLOR);
    }
    setMounted(true);
  }, [applyTheme, applyColors]);

  // Set primary color
  const setPrimaryColor = useCallback((color: string) => {
    setPrimaryColorState(color);
    try {
      localStorage.setItem(PRIMARY_STORAGE_KEY, color);
    } catch {}
    if (typeof window !== 'undefined') {
      document.documentElement.style.setProperty('--primary', color);
      document.documentElement.style.setProperty('--ring', color);
    }
  }, []);

  // Set secondary color
  const setSecondaryColor = useCallback((color: string) => {
    setSecondaryColorState(color);
    try {
      localStorage.setItem(SECONDARY_STORAGE_KEY, color);
    } catch {}
    if (typeof window !== 'undefined') {
      document.documentElement.style.setProperty('--secondary', color);
    }
  }, []);

  // Reset colors to default #17AA5C and #111827
  const resetBrandColors = useCallback(() => {
    setPrimaryColor(DEFAULT_PRIMARY_COLOR);
    setSecondaryColor(DEFAULT_SECONDARY_COLOR);
  }, [setPrimaryColor, setSecondaryColor]);

  // Listen to system OS theme changes when theme is 'system'
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      if (theme === 'system') {
        applyTheme('system');
      }
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [theme, applyTheme]);

  const setTheme = useCallback(
    (newTheme: Theme) => {
      setThemeState(newTheme);
      try {
        localStorage.setItem(STORAGE_KEY, newTheme);
      } catch {}
      applyTheme(newTheme);
    },
    [applyTheme]
  );

  const toggleTheme = useCallback(() => {
    const nextTheme: Theme = resolvedTheme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
  }, [resolvedTheme, setTheme]);

  // Avoid flash during SSR by providing the current state
  return (
    <ThemeContext.Provider
      value={{
        theme,
        resolvedTheme,
        setTheme,
        toggleTheme,
        primaryColor,
        secondaryColor,
        setPrimaryColor,
        setSecondaryColor,
        resetBrandColors,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
