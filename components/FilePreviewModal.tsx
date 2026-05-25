import { TOKEN_KEY } from "@/api/config";
import { X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import * as SecureStore from "expo-secure-store";
import { WebView } from "react-native-webview";

interface Props {
  visible: boolean;
  url: string | null;
  title?: string;
  onClose: () => void;
}

export default function FilePreviewModal({ visible, url, title = "Document Viewer", onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!visible) return;
    SecureStore.getItemAsync(TOKEN_KEY).then((t) => setToken(t ?? null));
  }, [visible]);

  if (!url) return null;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[s.safe, { paddingTop: insets.top + 10 }]} edges={["bottom"]}>
        <View style={s.header}>
          <Text style={s.title} numberOfLines={1}>{title}</Text>
          <TouchableOpacity onPress={onClose} style={s.closeBtn}>
            <X size={18} color="#334155" strokeWidth={2.2} />
          </TouchableOpacity>
        </View>

        <View style={s.webWrap}>
          {loading && (
            <View style={s.loadingOverlay}>
              <ActivityIndicator color="#2563EB" />
              <Text style={s.loadingText}>Loading document...</Text>
            </View>
          )}
          <WebView
            source={{
              uri: url,
              headers: token ? { Authorization: `Bearer ${token}` } : {},
            }}
            onLoadStart={() => setLoading(true)}
            onLoadEnd={() => setLoading(false)}
            style={s.web}
            originWhitelist={["*"]}
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            startInLoadingState={false}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F8FAFC" },
  header: {
    height: 56,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#CBD5E1",
    backgroundColor: "#FFFFFF",
  },
  title: { flex: 1, fontSize: 15, fontFamily: "Poppins-SemiBold", color: "#0F172A" },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EEF2FF",
    marginLeft: 10,
  },
  webWrap: { flex: 1 },
  web: { flex: 1, backgroundColor: "#FFFFFF" },
  loadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 2,
    backgroundColor: "rgba(248,250,252,0.92)",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  loadingText: { fontSize: 12, color: "#475569", fontFamily: "SpaceGrotesk-Regular" },
});
