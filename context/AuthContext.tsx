import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

export interface Driver {
  id: string;
  name: string;
  username: string;
  avatar?: string;
  vehicleType: string;
  licensePlate: string;
  rating: number;
  totalDeliveries: number;
  status: "online" | "offline" | "on_trip";
  location: string;
}

interface AuthContextValue {
  driver: Driver | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const MOCK_DRIVER: Driver = {
  id: "DRV-001",
  name: "Michael Johnson",
  username: "mjohnson",
  avatar: "https://randomuser.me/api/portraits/men/32.jpg",
  vehicleType: "Heavy Truck",
  licensePlate: "TX-4821-KL",
  rating: 4.8,
  totalDeliveries: 324,
  status: "online",
  location: "Dallas, TX",
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [driver, setDriver] = useState<Driver | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const login = useCallback(
    async (username: string, _password: string): Promise<boolean> => {
      setIsLoading(true);
      await new Promise((r) => setTimeout(r, 1200));
      setDriver({ ...MOCK_DRIVER, username });
      setIsLoading(false);
      return true;
    },
    [],
  );

  const logout = useCallback(() => {
    setDriver(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      driver,
      isAuthenticated: !!driver,
      isLoading,
      login,
      logout,
    }),
    [driver, isLoading, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
