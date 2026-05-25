import { getCompanyLiabilities, getDriverLiabilities, type LiabilityResponse, type LiabilityStatus } from "@/api/liabilities";
import { useApiError } from "@/context/ApiErrorContext";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusEffect, useRouter } from "expo-router";
import { ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, Plus } from "lucide-react-native";
import { useCallback, useState } from "react";

function money(v: number) {
  return v.toLocaleString(undefined, { maximumFractionDigits: 0 });
}

export default function LiabilitiesScreen() {
  const { colors, isDark } = useTheme();
  const { user, isOwner } = useAuth();
  const { showApiError } = useApiError();
  const router = useRouter();
  const c = colors;

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<LiabilityResponse[]>([]);

  const load = useCallback(async () => {
    if (!user?.companyId) return;
    setLoading(true);
    const res = isOwner
      ? await getCompanyLiabilities(user.companyId)
      : await getDriverLiabilities(user.id);
    setLoading(false);
    if (!res.success) {
      showApiError(res.error);
      return;
    }
    setRows(res.data);
  }, [isOwner, showApiError, user?.companyId, user?.id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const statusColor = (s: LiabilityStatus) =>
    s === "COMPLETED" ? "#22C55E" : s === "CANCELLED" ? "#EF4444" : c.primary;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.surface }]} edges={["top"]}>
      <View style={[styles.header, { borderBottomColor: c.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={c.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: c.textPrimary }]}>Madeni (Liability)</Text>
          <Text style={[styles.headerSub, { color: c.textMuted }]}>
            {isOwner ? "Manage driver liabilities" : "Your liabilities and installments"}
          </Text>
        </View>
        {isOwner ? (
          <TouchableOpacity onPress={() => router.push("/add-liability")} style={[styles.addBtn, { backgroundColor: c.primary }]}>
            <Plus size={18} color="#FFF" />
          </TouchableOpacity>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={c.primary} />
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(i) => i.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.card, { backgroundColor: isDark ? c.surface : "#FFF", borderColor: c.border }]}
              onPress={() =>
                router.push({
                  pathname: "/liability-detail",
                  params: { liabilityId: item.id },
                })
              }
            >
              <View style={styles.cardTop}>
                <Text style={[styles.cardTitle, { color: c.textPrimary }]}>{item.name}</Text>
                <View style={[styles.statusChip, { backgroundColor: statusColor(item.status) + "22" }]}>
                  <Text style={[styles.statusText, { color: statusColor(item.status) }]}>{item.status}</Text>
                </View>
              </View>
              <Text style={[styles.cardSub, { color: c.textSecondary }]}>
                {isOwner ? item.driverName : "Liability"}
              </Text>
              <View style={styles.row}>
                <Text style={[styles.k, { color: c.textMuted }]}>Amount</Text>
                <Text style={[styles.v, { color: c.textPrimary }]}>{money(item.amount)}</Text>
              </View>
              <View style={styles.row}>
                <Text style={[styles.k, { color: c.textMuted }]}>Paid</Text>
                <Text style={[styles.v, { color: "#22C55E" }]}>{money(item.paidAmount)}</Text>
              </View>
              <View style={styles.row}>
                <Text style={[styles.k, { color: c.textMuted }]}>Remaining</Text>
                <Text style={[styles.v, { color: c.textPrimary }]}>{money(item.remainingAmount)}</Text>
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={<Text style={[styles.empty, { color: c.textMuted }]}>No liabilities.</Text>}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontFamily: "Poppins-SemiBold" },
  headerSub: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },
  addBtn: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  list: { padding: 16, gap: 10 },
  card: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 5 },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  cardTitle: { fontSize: 15, fontFamily: "Poppins-SemiBold", flex: 1 },
  cardSub: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },
  statusChip: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  statusText: { fontSize: 10, fontFamily: "SpaceGrotesk-SemiBold" },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  k: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },
  v: { fontSize: 13, fontFamily: "SpaceGrotesk-SemiBold" },
  empty: { textAlign: "center", marginTop: 30, fontFamily: "SpaceGrotesk-Regular" },
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
});
