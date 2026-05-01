import * as ImagePicker from "expo-image-picker";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

// ─── Types ────────────────────────────────────────────────────────────────────

type PermissionStatus = "undetermined" | "granted" | "denied";

interface PermissionState {
  camera: PermissionStatus;
  mediaLibrary: PermissionStatus;
}

interface PermissionContextValue {
  permissions: PermissionState;
  /** Request camera access (for ImagePicker.launchCameraAsync) */
  requestCamera: () => Promise<boolean>;
  /** Request photo-library access (for ImagePicker.launchImageLibraryAsync) */
  requestMediaLibrary: () => Promise<boolean>;
  requestAll: () => Promise<void>;
  isCameraGranted: boolean;
  isMediaLibraryGranted: boolean;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const PermissionContext = createContext<PermissionContextValue | null>(null);

export function usePermissions(): PermissionContextValue {
  const ctx = useContext(PermissionContext);
  if (!ctx) throw new Error("usePermissions must be used inside PermissionProvider");
  return ctx;
}

// ─── Provider ─────────────────────────────────────────────────────────────────

export function PermissionProvider({ children }: { children: React.ReactNode }) {
  const [cameraStatus, setCameraStatus]   = useState<PermissionStatus>("undetermined");
  const [mediaStatus, setMediaStatus]     = useState<PermissionStatus>("undetermined");
  const [checking, setChecking]           = useState(true);

  // ── On mount: check status, then request any that are not yet granted ─────────

  useEffect(() => {
    (async () => {
      try {
        if (Platform.OS === "web") {
          setCameraStatus("granted");
          setMediaStatus("granted");
          return;
        }

        // 1. Check current statuses without prompting
        const [cam, media] = await Promise.all([
          ImagePicker.getCameraPermissionsAsync(),
          ImagePicker.getMediaLibraryPermissionsAsync(),
        ]);

        const camStatus: PermissionStatus  = cam.granted  ? "granted" : cam.status  === "denied" ? "denied" : "undetermined";
        const medStatus: PermissionStatus  = media.granted ? "granted" : media.status === "denied" ? "denied" : "undetermined";

        setCameraStatus(camStatus);
        setMediaStatus(medStatus);

        // 2. Request permissions that haven't been granted yet (one at a time to
        //    avoid dialog overlap on Android)
        if (camStatus !== "granted") {
          const res = await ImagePicker.requestCameraPermissionsAsync();
          setCameraStatus(res.granted ? "granted" : "denied");
        }

        if (medStatus !== "granted") {
          const res = await ImagePicker.requestMediaLibraryPermissionsAsync();
          setMediaStatus(res.granted ? "granted" : "denied");
        }
      } finally {
        setChecking(false);
      }
    })();
  }, []);

  // ── Individual request helpers ───────────────────────────────────────────────

  /**
   * Uses ImagePicker.requestCameraPermissionsAsync so that
   * ImagePicker.launchCameraAsync works correctly on both iOS and Android.
   */
  const requestCamera = useCallback(async (): Promise<boolean> => {
    if (cameraStatus === "granted") return true;
    const res = await ImagePicker.requestCameraPermissionsAsync();
    const next: PermissionStatus = res.granted ? "granted" : "denied";
    setCameraStatus(next);
    return res.granted;
  }, [cameraStatus]);

  const requestMediaLibrary = useCallback(async (): Promise<boolean> => {
    if (mediaStatus === "granted") return true;
    const res = await ImagePicker.requestMediaLibraryPermissionsAsync();
    const next: PermissionStatus = res.granted ? "granted" : "denied";
    setMediaStatus(next);
    return res.granted;
  }, [mediaStatus]);

  // ── Request all at once ──────────────────────────────────────────────────────

  const requestAll = useCallback(async () => {
    await requestCamera();
    await requestMediaLibrary();
  }, [requestCamera, requestMediaLibrary]);

  const permissions: PermissionState = { camera: cameraStatus, mediaLibrary: mediaStatus };

  // ── Render ───────────────────────────────────────────────────────────────────

  if (checking) {
    return (
      <View style={s.center}>
        <ActivityIndicator color="#F97316" size="large" />
      </View>
    );
  }

  return (
    <PermissionContext.Provider
      value={{
        permissions,
        requestCamera,
        requestMediaLibrary,
        requestAll,
        isCameraGranted: cameraStatus === "granted",
        isMediaLibraryGranted: mediaStatus === "granted",
      }}
    >
      {children}
    </PermissionContext.Provider>
  );
}

// ─── Utility: show a permission-denied banner (optional reusable component) ───

export function PermissionDeniedBanner({
  label,
  onRequest,
}: {
  label: string;
  onRequest: () => void;
}) {
  return (
    <View style={s.banner}>
      <Text style={s.bannerText}>
        {label} permission is required. Please grant it to continue.
      </Text>
      <TouchableOpacity onPress={onRequest} style={s.bannerBtn} activeOpacity={0.8}>
        <Text style={s.bannerBtnText}>Allow</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0B1120" },
  banner: {
    backgroundColor: "#1E293B",
    borderRadius: 14,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    margin: 16,
  },
  bannerText: { flex: 1, fontSize: 13, color: "#CBD5E1", fontFamily: "SpaceGrotesk-Regular", lineHeight: 18 },
  bannerBtn: { backgroundColor: "#F97316", borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  bannerBtnText: { color: "#FFF", fontSize: 13, fontFamily: "SpaceGrotesk-SemiBold" },
});
