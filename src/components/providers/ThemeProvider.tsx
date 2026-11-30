"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type ThemeMode = "light" | "dark" | "system";
const COOKIE = "ui_theme";

/**
 * Script chạy trong <head> TRƯỚC khi vẽ trang: đọc cookie `ui_theme` (và prefers-color-scheme khi
 * chọn "Hệ thống") rồi đặt class `dark` → không chớp màn. Trang vẫn tĩnh (ISR) vì server không đọc cookie.
 */
export const themeInitScript = `(function(){try{var m=(document.cookie.match(/(?:^|; )${COOKIE}=([^;]*)/)||[])[1]||'system';var d=m==='dark'||(m==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',d);r.dataset.theme=m;}catch(e){}})();`;

type Ctx = { mode: ThemeMode; resolved: "light" | "dark"; setMode: (mode: ThemeMode) => void };
const ThemeContext = createContext<Ctx>({ mode: "system", resolved: "light", setMode: () => undefined });

function readMode(): ThemeMode {
  const value = document.documentElement.dataset.theme;
  return value === "light" || value === "dark" ? value : "system";
}

function apply(mode: ThemeMode) {
  const dark = mode === "dark" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.dataset.theme = mode;
  return dark ? "dark" : "light";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("system");
  const [resolved, setResolved] = useState<"light" | "dark">("light");

  useEffect(() => {
    const initial = readMode();
    setModeState(initial);
    setResolved(document.documentElement.classList.contains("dark") ? "dark" : "light");
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (readMode() === "system") setResolved(apply("system"));
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    document.cookie = `${COOKIE}=${next}; path=/; max-age=${365 * 24 * 3600}; samesite=lax`;
    setModeState(next);
    setResolved(apply(next));
  }, []);

  return <ThemeContext.Provider value={{ mode, resolved, setMode }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
