import { useTheme } from "@/context/ThemeContext";
import { AlertCircle } from "lucide-react-native";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

type ApiErrorContextValue = {
  showApiError: (message: string) => void;
};

const ApiErrorContext = createContext<ApiErrorContextValue | null>(null);

export function useApiError(): ApiErrorContextValue {
  const ctx = useContext(ApiErrorContext);
  if (!ctx) {
    throw new Error("useApiError must be used within ApiErrorProvider");
  }
  return ctx;
}

export function ApiErrorProvider({ children }: { children: ReactNode }) {
  const { colors, isDark } = useTheme();
  const c = colors;
  const [payload, setPayload] = useState<string | null>(null);

  const showApiError = useCallback((message: string) => {
    const text = message.trim();
    setPayload(text.length ? text : "Request failed.");
  }, []);

  const hide = useCallback(() => setPayload(null), []);

  const value = useMemo(() => ({ showApiError }), [showApiError]);

  return (
    <ApiErrorContext.Provider value={value}>
      {children}
      <Modal visible={payload !== null} transparent animationType="fade" onRequestClose={hide}>
        <Pressable style={styles.overlay} onPress={hide}>
          <Pressable
            style={[styles.card, { backgroundColor: isDark ? c.surface : "#FFF", borderColor: c.border }]}
            onPress={() => undefined}
          >
            <View style={[styles.iconWrap, { backgroundColor: `${c.danger}18` }]}>
              <AlertCircle size={30} color={c.danger} strokeWidth={2} />
            </View>
            <Text style={[styles.title, { color: c.textPrimary }]}>Something went wrong</Text>
            <Text style={[styles.message, { color: c.textSecondary }]}>{payload}</Text>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: c.primary }]}
              onPress={hide}
              activeOpacity={0.88}
            >
              <Text style={styles.buttonText}>OK</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </ApiErrorContext.Provider>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 400,
    borderRadius: 18,
    borderWidth: 1,
    padding: 22,
    alignItems: "center",
    gap: 12,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 17,
    fontFamily: "Poppins-SemiBold",
    textAlign: "center",
  },
  message: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Regular",
    lineHeight: 21,
    textAlign: "center",
  },
  button: {
    marginTop: 4,
    alignSelf: "stretch",
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
  },
  buttonText: {
    color: "#FFF",
    fontSize: 15,
    fontFamily: "SpaceGrotesk-SemiBold",
  },
});
