"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client-api";
import type { AuthUser } from "@/shared/types";

type Ctx = {
  user: AuthUser | null;
  /** true khi đang kiểm tra phiên lần đầu. */
  loading: boolean;
  isStaff: boolean;
  setUser: (user: AuthUser | null) => void;
  reload: () => Promise<AuthUser | null>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<Ctx>({
  user: null,
  loading: true,
  isStaff: false,
  setUser: () => undefined,
  reload: async () => null,
  logout: async () => undefined,
});

const hasSessionHint = () => typeof document !== "undefined" && /(?:^|; )zc_session=1/.test(document.cookie);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!hasSessionHint()) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const me = await api.me();
      setUser(me);
      return me;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    const onUnauthorized = () => {
      if (!hasSessionHint()) setUser(null);
    };
    window.addEventListener("zc:unauthorized", onUnauthorized);
    return () => window.removeEventListener("zc:unauthorized", onUnauthorized);
  }, [reload]);

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
    window.location.href = "/";
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      user,
      loading,
      isStaff: ["admin", "moderator"].includes(String(user?.role || "").toLowerCase()),
      setUser,
      reload,
      logout,
    }),
    [user, loading, reload, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
