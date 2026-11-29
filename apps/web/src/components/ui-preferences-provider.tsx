'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { UiLang, UiTheme } from '@/lib/types';

interface UiPreferencesContextValue {
  lang: UiLang;
  theme: UiTheme;
  isDark: boolean;
  isRtl: boolean;
  setLang: (next: UiLang) => void;
  setTheme: (next: UiTheme) => void;
  toggleLang: () => void;
  toggleTheme: () => void;
}

const UiPreferencesContext = createContext<UiPreferencesContextValue>({
  lang: 'ar',
  theme: 'light',
  isDark: false,
  isRtl: true,
  setLang: () => undefined,
  setTheme: () => undefined,
  toggleLang: () => undefined,
  toggleTheme: () => undefined,
});

function persistLang(next: UiLang) {
  try {
    window.localStorage.setItem('tamam_lang', next);
    window.localStorage.setItem('tamam_landing_lang', next);
  } catch {
    // Ignore storage access errors
  }
}

function persistTheme(next: UiTheme) {
  try {
    window.localStorage.setItem('tamam_theme', next);
    window.localStorage.setItem('tamam_landing_theme', next);
  } catch {
    // Ignore storage access errors
  }
}

export function UiPreferencesProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<UiLang>('ar');
  const [theme, setThemeState] = useState<UiTheme>('light');

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const qLang = params.get('lang');
      const qTheme = params.get('theme');

      const storedLang =
        window.localStorage.getItem('tamam_lang') ??
        window.localStorage.getItem('tamam_landing_lang');
      const storedTheme =
        window.localStorage.getItem('tamam_theme') ??
        window.localStorage.getItem('tamam_landing_theme');

      if (qLang === 'en' || qLang === 'ar') {
        setLangState(qLang);
      } else if (storedLang === 'en' || storedLang === 'ar') {
        setLangState(storedLang);
      }

      if (qTheme === 'dark' || qTheme === 'light') {
        setThemeState(qTheme);
      } else if (storedTheme === 'dark' || storedTheme === 'light') {
        setThemeState(storedTheme);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'en' ? 'ltr' : 'rtl';
    root.classList.toggle('landing-dark', theme === 'dark');
  }, [lang, theme]);

  const setLang = useCallback((next: UiLang) => {
    setLangState(next);
    persistLang(next);
  }, []);

  const setTheme = useCallback((next: UiTheme) => {
    setThemeState(next);
    persistTheme(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: UiLang = prev === 'ar' ? 'en' : 'ar';
      persistLang(next);
      return next;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: UiTheme = prev === 'dark' ? 'light' : 'dark';
      persistTheme(next);
      return next;
    });
  }, []);

  return (
    <UiPreferencesContext.Provider
      value={{
        lang,
        theme,
        isDark: theme === 'dark',
        isRtl: lang === 'ar',
        setLang,
        setTheme,
        toggleLang,
        toggleTheme,
      }}
    >
      {children}
    </UiPreferencesContext.Provider>
  );
}

export function useUiPreferences(): UiPreferencesContextValue {
  return useContext(UiPreferencesContext);
}
