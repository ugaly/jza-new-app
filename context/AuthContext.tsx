import * as SecureStore from "expo-secure-store";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { type ApiUser, loginApi } from "@/api/auth";
import { TOKEN_KEY, USER_KEY, resolveUrl } from "@/api/config";
import { onAuthExpired } from "./auth-events";

// ─── Legacy driver shape (kept so existing screens compile unchanged) ─────────
export interface Driver {
  id: string;
  name: string;
  username: string;
  avatar?: string;
  vehicleType: string;
  licensePlate: string;
  trailerPlate?: string;
  horseModel?: string;
  trailerModel?: string;
  rating: number;
  totalDeliveries: number;
  status: "online" | "offline" | "on_trip";
  location: string;
}

// ─── Context contract ─────────────────────────────────────────────────────────
interface AuthContextValue {
  /** Full API user object (null when logged out). */
  user: ApiUser | null;
  /** Convenience driver-shaped object for screens that depend on it. */
  driver: Driver | null;
  /** True when the logged-in user is a boss / fleet manager (userType === "INTERNAL_USER"). */
  isOwner: boolean;
  isAuthenticated: boolean;
  /** True while making the login request. */
  isLoading: boolean;
  /** True during the initial SecureStore session restore on app launch. */
  isInitializing: boolean;
  /** Call login. Returns { success } or { success: false, error }. */
  login: (
    username: string,
    password: string,
  ) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// ─── Helpers ──────────────────────────────────────────────────────────────────

function mapToDriver(user: ApiUser): Driver {
  const horse = user.currentDriverAssignment?.vehicle?.horse;
  const trailer = user.currentDriverAssignment?.vehicle?.trailer;
  return {
    id: user.id,
    name: user.fullName,
    username: user.username,
    avatar: resolveUrl(user.avatarUrl),
    vehicleType: user.currentDriverAssignment?.vehicle?.model ?? "Truck",
    licensePlate:
      horse?.plateNumber ??
      user.currentDriverAssignment?.vehicle?.plateNumber ??
      user.driverDetails?.licenseNumber ??
      "—",
    trailerPlate: trailer?.plateNumber ?? undefined,
    horseModel: horse?.model ?? undefined,
    trailerModel: trailer?.model ?? undefined,
    rating: 0,
    totalDeliveries: 0,
    status: "online",
    location: "",
  };
}

async function persistSession(token: string, user: ApiUser): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
}

async function clearSession(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await SecureStore.deleteItemAsync(USER_KEY);
}

async function restoreSession(): Promise<ApiUser | null> {
  try {
    const raw = await SecureStore.getItemAsync(USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ApiUser;
  } catch {
    return null;
  }
}

// ─── Provider ─────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);

  // Restore session from SecureStore on app launch
  useEffect(() => {
    restoreSession()
      .then((saved) => {
        if (saved) setUser(saved);
      })
      .finally(() => setIsInitializing(false));
  }, []);

  // Global unauthorized hook from api client (401). Immediately drop in-memory
  // session so route guards can redirect to login.
  useEffect(() => {
    return onAuthExpired(() => {
      setUser(null);
    });
  }, []);

  const login = useCallback(
    async (
      username: string,
      password: string,
    ): Promise<{ success: boolean; error?: string }> => {
      setIsLoading(true);
      try {
        const result = await loginApi({ username, password });
        if (!result.success) {
          return { success: false, error: result.error };
        }
        const { token, user: apiUser } = result.data;
        await persistSession(token, apiUser);
        setUser(apiUser);
        return { success: true };
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    await clearSession();
    setUser(null);
  }, []);

  // Only userType determines the role. The `owner` flag can be true for
  // drivers too (company ownership unrelated to the fleet-manager role).
  const isOwner = user?.userType === "INTERNAL_USER";

  const driver = user?.userType === "DRIVER" ? mapToDriver(user) : null;

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      driver,
      isOwner,
      isAuthenticated: !!user,
      isLoading,
      isInitializing,
      login,
      logout,
    }),
    [user, driver, isOwner, isLoading, isInitializing, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
