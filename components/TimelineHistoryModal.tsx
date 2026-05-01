import { useTheme } from "@/context/ThemeContext";
import { AlertCircle, X } from "lucide-react-native";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export type TimelineHistoryRow = {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  dateLine: string;
};

type Props = {
  visible: boolean;
  title: string;
  rows: TimelineHistoryRow[];
  loading: boolean;
  error: string | null;
  emptyMessage?: string;
  onClose: () => void;
};

export default function TimelineHistoryModal({
  visible,
  title,
  rows,
  loading,
  error,
  emptyMessage = "No entries yet.",
  onClose,
}: Props) {
  const { colors, isDark } = useTheme();
  const c = colors;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.overlay}>
        <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={[s.sheet, { backgroundColor: isDark ? c.surface : "#FFF" }]}>
          <View style={[s.handle, { backgroundColor: c.border }]} />
          <View style={s.header}>
            <Text style={[s.title, { color: c.textPrimary }]}>{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <X size={20} color={c.textMuted} strokeWidth={2} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={s.center}>
              <ActivityIndicator color={c.primary} />
              <Text style={[s.hint, { color: c.textMuted }]}>Loading…</Text>
            </View>
          ) : error ? (
            <View style={s.center}>
              <AlertCircle size={28} color={c.danger} strokeWidth={1.5} />
              <Text style={[s.err, { color: c.textPrimary }]}>{error}</Text>
            </View>
          ) : rows.length === 0 ? (
            <Text style={[s.empty, { color: c.textMuted }]}>{emptyMessage}</Text>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
              <View>
                {rows.map((row, idx) => (
                  <View
                    key={`${String(row.id)}-${idx}`}
                    style={[
                      s.row,
                      { borderLeftColor: c.primary },
                      idx < rows.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border, paddingBottom: 14, marginBottom: 14 },
                    ]}
                  >
                  <View style={s.rowTop}>
                    {row.badge ? (
                      <View style={[s.badge, { backgroundColor: c.primary + "18" }]}>
                        <Text style={[s.badgeText, { color: c.primary }]} numberOfLines={1}>
                          {row.badge.replace(/_/g, " ")}
                        </Text>
                      </View>
                    ) : null}
                    <Text style={[s.dateLine, { color: c.textMuted }]}>{row.dateLine}</Text>
                  </View>
                  <Text style={[s.rowTitle, { color: c.textPrimary }]}>{row.title}</Text>
                  {row.subtitle ? (
                    <Text style={[s.rowSub, { color: c.textSecondary }]}>{row.subtitle}</Text>
                  ) : null}
                  </View>
                ))}
              </View>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.45)" },
  backdrop: { flex: 1 },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 16,
    paddingBottom: 28,
    maxHeight: "88%",
  },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: "center", marginTop: 8, marginBottom: 12 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
    gap: 12,
  },
  title: { flex: 1, fontSize: 17, fontFamily: "Poppins-SemiBold" },
  center: { alignItems: "center", justifyContent: "center", paddingVertical: 32, gap: 10 },
  hint: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular" },
  err: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular", textAlign: "center", paddingHorizontal: 12 },
  empty: { textAlign: "center", paddingVertical: 28, fontSize: 13, fontFamily: "SpaceGrotesk-Regular" },
  row: {
    paddingLeft: 12,
    marginBottom: 4,
    borderLeftWidth: 3,
  },
  rowTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 6 },
  badge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, maxWidth: "62%" },
  badgeText: { fontSize: 10, fontFamily: "SpaceGrotesk-SemiBold" },
  dateLine: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular" },
  rowTitle: { fontSize: 14, fontFamily: "SpaceGrotesk-Regular", lineHeight: 20 },
  rowSub: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", marginTop: 4, lineHeight: 17 },
});
