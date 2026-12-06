import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "./api";

export type User = {
  id: number;
  email: string;
  nickname: string;
  major: string;
  grade: string;
  campus: string;
  campusPref?: string;
  avatarUrl?: string;
  photos?: string[];
  bio?: string;
  idealType?: string;
  mbti?: string;
  heightCm?: number | null;
  hometown?: string;
  contact_type: string;
  contact_value: string;
  role: "user" | "organizer";
};

export type PublicConfig = {
  product: string;
  unofficial: boolean;
  devMode: boolean;
  devAllowTestEmails: boolean;
  allowedEmailDomains: string[];
  devTestEmailDomains: string[];
  smtpEnabled: boolean;
};

type AuthState = {
  loading: boolean;
  user: User | null;
  survey: { complete: boolean; completed: number; total: number } | null;
  config: PublicConfig | null;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [survey, setSurvey] = useState<AuthState["survey"]>(null);
  const [config, setConfig] = useState<PublicConfig | null>(null);

  const refresh = async () => {
    const cfg = await api<PublicConfig>("/api/auth/config");
    setConfig(cfg);
    try {
      const me = await api<{ user: User; survey: AuthState["survey"] }>("/api/me");
      setUser(me.user);
      setSurvey(me.survey);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setUser(null);
        setSurvey(null);
      } else {
        setUser(null);
      }
    }
  };

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, []);

  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" });
    setUser(null);
    setSurvey(null);
  };

  const value = useMemo(
    () => ({ loading, user, survey, config, refresh, logout }),
    [loading, user, survey, config],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth 必须在 AuthProvider 内使用");
  return ctx;
}
