import { getLocales } from "expo-localization";
import { I18n } from "i18n-js";
import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

import en from "@/locales/en.json";
import sw from "@/locales/sw.json";

export type Locale = "en" | "sw";

const i18n = new I18n({ en, sw });
i18n.enableFallback = true;
i18n.defaultLocale = "en";

const deviceLocale = getLocales()[0]?.languageCode ?? "en";
i18n.locale = deviceLocale === "sw" ? "sw" : "en";

interface I18nContextValue {
  locale: Locale;
  t: (key: string, opts?: Record<string, unknown>) => string;
  setLocale: (locale: Locale) => void;
  isLocaleSelected: boolean;
  markLocaleSelected: () => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(
    deviceLocale === "sw" ? "sw" : "en",
  );
  const [isLocaleSelected, setIsLocaleSelected] = useState(false);

  const setLocale = useCallback((newLocale: Locale) => {
    i18n.locale = newLocale;
    setLocaleState(newLocale);
  }, []);

  const markLocaleSelected = useCallback(() => {
    setIsLocaleSelected(true);
  }, []);

  const t = useCallback(
    (key: string, opts?: Record<string, unknown>) => {
      return i18n.t(key, opts) as string;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );

  const value = useMemo<I18nContextValue>(
    () => ({ locale, t, setLocale, isLocaleSelected, markLocaleSelected }),
    [locale, t, setLocale, isLocaleSelected, markLocaleSelected],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
