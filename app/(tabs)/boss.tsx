import { resolveUrl } from "@/api/config";
import {
  getJourneyDashboardSummary,
  getVehicleContributionSummary,
  type JourneyDashboardSummaryResponse,
  type VehicleContributionSummaryResponse,
} from "@/api/journeys";
import AuthImage from "@/components/AuthImage";
import { useApiError } from "@/context/ApiErrorContext";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { useRouter } from "expo-router";
import {
  AlertTriangle,
  BriefcaseBusiness,
  CalendarRange,
  Map,
  Route,
  Truck,
  Users,
} from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Modal, Platform, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

function toMonthParam(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function monthChipLabel(month: string | null, fallbackDate: Date): string {
  const base = month ?? toMonthParam(fallbackDate);
  const [year, mon] = base.split("-");
  const dt = new Date(Date.UTC(Number(year), Number(mon) - 1, 1));
  return dt.toLocaleDateString(undefined, { month: "short", year: "numeric" });
}

function formatMoneyValue(value: number | null | undefined): string {
  if (typeof value !== "number" || Number.isNaN(value)) return "—";
  return value.toLocaleString(undefined, { maximumFractionDigits: 0 });
}

export default function BossDashboardScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { showApiError } = useApiError();
  const c = colors;
  const router = useRouter();
  const [summary, setSummary] = useState<JourneyDashboardSummaryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedMonthDate, setSelectedMonthDate] = useState<Date>(new Date());
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [vehicleSummaryOpen, setVehicleSummaryOpen] = useState(false);
  const [vehicleSummary, setVehicleSummary] = useState<VehicleContributionSummaryResponse | null>(null);
  const [vehicleSummaryLoading, setVehicleSummaryLoading] = useState(false);

  const fetchSummary = async (asRefresh = false) => {
    const companyId = user?.companyId;
    if (!companyId) return;
    if (asRefresh) setRefreshing(true);
    else setLoading(true);
    const assignedDriverUserId = user.userType === "DRIVER" ? user.id : undefined;
    const res = await getJourneyDashboardSummary(companyId, {
      assignedDriverUserId,
      month: toMonthParam(selectedMonthDate),
    });
    if (asRefresh) setRefreshing(false);
    else setLoading(false);
    if (!res.success) {
      showApiError(res.error);
      return;
    }
    setSummary(res.data);
  };

  useEffect(() => {
    void fetchSummary(false);
  }, [user?.companyId, user?.userType, user?.id, showApiError, selectedMonthDate]);

  const onMonthChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === "android") {
      setShowMonthPicker(false);
    }
    if (event.type === "dismissed" || !date) return;
    setSelectedMonthDate(date);
  };

  const openVehicleContribution = async () => {
    const companyId = user?.companyId;
    if (!companyId) return;
    setVehicleSummaryOpen(true);
    setVehicleSummaryLoading(true);
    const res = await getVehicleContributionSummary(companyId, {
      year: selectedMonthDate.getUTCFullYear(),
      month: selectedMonthDate.getUTCMonth() + 1,
    });
    setVehicleSummaryLoading(false);
    if (!res.success) {
      showApiError(res.error);
      setVehicleSummary(null);
      return;
    }
    setVehicleSummary(res.data);
  };

  const ownerStats = useMemo(
    () => [
      { key: "monthJourneys", value: `${summary?.totalJourneys ?? 0}`, icon: Route, color: "#2563EB" },
      { key: "activeJourneys", value: `${summary?.activeJourneysAllTime ?? 0}`, icon: Truck, color: "#F97316" },
      { key: "driversActive", value: `${summary?.activeJourneysThisMonth ?? 0}`, icon: Users, color: "#22C55E", route: "drivers" },
      {
        key: "assignedDrivers",
        value: summary?.assignedDriversSummary ?? "—",
        icon: AlertTriangle,
        color: "#EF4444",
      },
    ],
    [summary],
  );

  const activeNow = summary?.activeJourneysAllTime ?? 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.background }]} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void fetchSummary(true)} tintColor={c.primary} />}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            {/* Company branding */}
            {user?.companyName ? (
              <View style={styles.companyRow}>
                {user.companyLogoUrl ? (
                  <AuthImage
                    source={{ uri: resolveUrl(user.companyLogoUrl) }}
                    style={styles.companyLogo}
                    contentFit="contain"
                  />
                ) : null}
                <Text style={[styles.companyName, { color: c.textMuted }]} numberOfLines={1}>
                  {user.companyName}
                </Text>
              </View>
            ) : null}
            <Text style={[styles.eyebrow, { color: c.textMuted }]}>{t("dashboard.owner.eyebrow")}</Text>
            {/* <Text style={[styles.title, { color: c.textPrimary }]}>{t("dashboard.owner.title")}</Text> */}
          </View>
          <TouchableOpacity
            activeOpacity={0.86}
            onPress={() => setShowMonthPicker(true)}
            style={[styles.monthChip, { backgroundColor: c.surface, borderColor: c.border }]}
          >
            <CalendarRange size={14} color={c.primary} strokeWidth={2} />
            <Text style={[styles.monthChipText, { color: c.textPrimary }]}>
              {monthChipLabel(summary?.month ?? null, selectedMonthDate)}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.grid}>
          {ownerStats.map(({ key, value, icon: Icon, color, route }) => (
            <TouchableOpacity
              key={key}
              activeOpacity={route ? 0.75 : 1}
              onPress={
                route
                  ? () =>
                      router.push({
                        pathname: "/drivers" as any,
                        params: { companyId: user?.companyId ?? "" },
                      })
                  : undefined
              }
              style={[
                styles.statCard,
                { backgroundColor: c.surface, borderColor: route ? color + "40" : c.border },
              ]}
            >
              <View style={[styles.iconWrap, { backgroundColor: color + "18" }]}>
                <Icon size={16} color={color} strokeWidth={2} />
              </View>
              <Text style={[styles.statValue, { color: c.textPrimary }]}>{value}</Text>
              <Text style={[styles.statLabel, { color: c.textMuted }]}>{t(`dashboard.owner.stats.${key}`)}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {loading ? <ActivityIndicator color={c.primary} /> : null}

        {/* Live Fleet Map shortcut */}
        <TouchableOpacity
          activeOpacity={0.88}
          onPress={() => router.push("/(tabs)/boss-location")}
          style={[styles.mapShortcut, { backgroundColor: c.primary }]}
        >
          <View style={styles.mapShortcutLeft}>
            <Map size={20} color="#FFFFFF" strokeWidth={2} />
            <View>
              <Text style={styles.mapShortcutTitle}>Live Fleet Map</Text>
              <Text style={styles.mapShortcutSub}>See all drivers on the map</Text>
            </View>
          </View>
          <View style={styles.liveIndicator}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>LIVE</Text>
          </View>
        </TouchableOpacity>

        <View style={[styles.panel, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={styles.panelHeader}>
            <Text style={[styles.panelTitle, { color: c.textPrimary }]}>{t("dashboard.owner.active_title")}</Text>
            <View style={[styles.liveBadge, { backgroundColor: c.primary + "18" }]}>
              <Text style={[styles.liveTextSmall, { color: c.primary }]}>{activeNow}</Text>
            </View>
          </View>

          {/* <View style={styles.rowBetween}>
            <Text style={[styles.metricTitle, { color: c.textSecondary }]}>{t("dashboard.owner.route_lead")}</Text>
            <Text style={[styles.metricValue, { color: c.textPrimary }]}>{summary?.leadActiveRouteSummary ?? "—"}</Text>
          </View> */}
          <View style={styles.rowBetween}>
            <Text style={[styles.metricTitle, { color: c.textSecondary }]}>{t("dashboard.owner.fleet_usage")}</Text>
            <Text style={[styles.metricValue, { color: c.textPrimary }]}>{summary?.vehicleUsageSummary ?? "—"}</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={[styles.metricTitle, { color: c.textSecondary }]}>{t("dashboard.owner.on_time")}</Text>
            <Text style={[styles.metricValue, { color: c.textPrimary }]}>
              {summary ? `${Math.round(summary.onTimeDeliveryPercentage)}%` : "—"}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => void openVehicleContribution()}
          style={[styles.panel, { backgroundColor: c.surface, borderColor: c.border }]}
        >
          <View style={styles.panelHeader}>
            <Text style={[styles.panelTitle, { color: c.textPrimary }]}>Revenue overview</Text>
            <BriefcaseBusiness size={16} color={c.primary} strokeWidth={2} />
          </View>

          <View style={styles.financeGrid}>
            <View style={[styles.financeCard, { backgroundColor: c.surface }]}>
              <Text style={[styles.financeLabel, { color: c.textMuted }]}>Before expense</Text>
              <Text style={[styles.financeValue, { color: c.textPrimary }]}>
                {formatMoneyValue(summary?.revenueBeforeExpense)}
              </Text>
            </View>
            <View style={[styles.financeCard, { backgroundColor: c.surface }]}>
              <Text style={[styles.financeLabel, { color: c.textMuted }]}>Total expense</Text>
              <Text style={[styles.financeValue, { color: c.danger }]}>
                {formatMoneyValue(summary?.totalExpense)}
              </Text>
            </View>
            <View style={[styles.financeCard, { backgroundColor: c.primary + "16", borderColor: c.primary + "30" }]}>
              <Text style={[styles.financeLabel, { color: c.textSecondary }]}>After expense</Text>
              <Text style={[styles.financeValue, { color: c.primary }]}>
                {formatMoneyValue(summary?.revenueAfterExpense)}
              </Text>
            </View>
          </View>
        </TouchableOpacity>

        <View style={[styles.panel, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={styles.panelHeader}>
            <Text style={[styles.panelTitle, { color: c.textPrimary }]}>{t("dashboard.owner.notice_title")}</Text>
            <BriefcaseBusiness size={16} color={c.primary} strokeWidth={2} />
          </View>

          <View style={styles.noticeRow}>
            <AlertTriangle size={15} color={c.warning} strokeWidth={2} />
            <Text style={[styles.noticeText, { color: c.textSecondary }]}>{t("dashboard.owner.notice_maintenance")}</Text>
          </View>
          <View style={styles.noticeRow}>
            <Route size={15} color={c.info} strokeWidth={2} />
            <Text style={[styles.noticeText, { color: c.textSecondary }]}>{t("dashboard.owner.notice_demand")}</Text>
          </View>
        </View>
      </ScrollView>

      {Platform.OS === "android" && showMonthPicker ? (
        <DateTimePicker
          value={selectedMonthDate}
          mode="date"
          display="default"
          onChange={onMonthChange}
        />
      ) : null}

      {Platform.OS === "ios" ? (
        <Modal visible={showMonthPicker} transparent animationType="fade" onRequestClose={() => setShowMonthPicker(false)}>
          <View style={styles.monthModalOverlay}>
            <View style={[styles.monthModalCard, { backgroundColor: c.surface, borderColor: c.border }]}>
              <DateTimePicker
                value={selectedMonthDate}
                mode="date"
                display="spinner"
                onChange={onMonthChange}
              />
              <View style={styles.monthModalActions}>
                <TouchableOpacity onPress={() => setShowMonthPicker(false)}>
                  <Text style={[styles.monthModalBtn, { color: c.textSecondary }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setShowMonthPicker(false)}>
                  <Text style={[styles.monthModalBtn, { color: c.primary }]}>Apply</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      <Modal visible={vehicleSummaryOpen} transparent animationType="fade" onRequestClose={() => setVehicleSummaryOpen(false)}>
        <View style={styles.monthModalOverlay}>
          <View style={[styles.vehicleModalCard, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={styles.panelHeader}>
              <Text style={[styles.panelTitle, { color: c.textPrimary }]}>Vehicle contribution</Text>
              <TouchableOpacity onPress={() => setVehicleSummaryOpen(false)}>
                <Text style={[styles.monthModalBtn, { color: c.primary }]}>Close</Text>
              </TouchableOpacity>
            </View>

            {vehicleSummaryLoading ? (
              <ActivityIndicator color={c.primary} style={{ paddingVertical: 20 }} />
            ) : (
              <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
                {(vehicleSummary?.vehicles ?? []).length === 0 ? (
                  <Text style={[styles.metricTitle, { color: c.textSecondary, paddingVertical: 8 }]}>No vehicle rows for this month.</Text>
                ) : (
                  (vehicleSummary?.vehicles ?? []).map((row) => (
                    <View
                      key={row.vehicleId}
                      style={[styles.vehicleRowCard, { borderColor: c.border, backgroundColor: c.surface }]}
                    >
                      <Text style={[styles.vehicleRowTitle, { color: c.textPrimary }]}>{row.vehicleCode}</Text>
                      <View style={styles.rowBetween}>
                        <Text style={[styles.metricTitle, { color: c.textSecondary }]}>Routes</Text>
                        <Text style={[styles.metricValue, { color: c.textPrimary }]}>{row.routesCount}</Text>
                      </View>
                      <View style={styles.rowBetween}>
                        <Text style={[styles.metricTitle, { color: c.textSecondary }]}>Revenue</Text>
                        <Text style={[styles.metricValue, { color: c.textPrimary }]}>{formatMoneyValue(row.revenue)}</Text>
                      </View>
                      <View style={styles.rowBetween}>
                        <Text style={[styles.metricTitle, { color: c.textSecondary }]}>Expense</Text>
                        <Text style={[styles.metricValue, { color: c.danger }]}>{formatMoneyValue(row.expense)}</Text>
                      </View>
                      <View style={styles.rowBetween}>
                        <Text style={[styles.metricTitle, { color: c.textSecondary }]}>Net revenue</Text>
                        <Text style={[styles.metricValue, { color: c.primary }]}>{formatMoneyValue(row.netRevenue)}</Text>
                      </View>
                    </View>
                  ))
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 20, paddingBottom: 36, gap: 18 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  headerLeft: { flex: 1 },
  companyRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 },
  companyLogo: { width: 18, height: 18, borderRadius: 4 },
  companyName: { fontSize: 12, fontFamily: "SpaceGrotesk-Medium" },
  eyebrow: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", marginBottom: 3 },
  title: { fontSize: 24, fontFamily: "Poppins-SemiBold" },
  monthChip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, borderWidth: 1 },
  monthChipText: { fontSize: 12, fontFamily: "SpaceGrotesk-Medium" },
  monthModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "center",
    padding: 20,
  },
  monthModalCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  monthModalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 18,
    paddingHorizontal: 8,
    paddingBottom: 4,
  },
  monthModalBtn: {
    fontSize: 15,
    fontFamily: "Poppins-SemiBold",
  },
  vehicleModalCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    maxHeight: "80%",
    gap: 10,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  statCard: { width: "48%", borderRadius: 18, borderWidth: 1, padding: 14, gap: 8 },
  iconWrap: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  statValue: { fontSize: 18, fontFamily: "Poppins-Bold" },
  statLabel: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular", lineHeight: 16 },

  // Map shortcut
  mapShortcut: {
    borderRadius: 20,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 8,
  },
  mapShortcutLeft: { flexDirection: "row", alignItems: "center", gap: 14 },
  mapShortcutTitle: { color: "#FFFFFF", fontSize: 16, fontFamily: "Poppins-SemiBold" },
  mapShortcutSub: { color: "rgba(255,255,255,0.75)", fontSize: 12, fontFamily: "SpaceGrotesk-Regular", marginTop: 2 },
  liveIndicator: { flexDirection: "row", alignItems: "center", gap: 6 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#4ADE80" },
  liveText: { color: "#FFFFFF", fontSize: 12, fontFamily: "SpaceGrotesk-Bold", letterSpacing: 0.6 },

  panel: { borderRadius: 22, borderWidth: 1, padding: 16, gap: 14 },
  panelHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  panelTitle: { fontSize: 17, fontFamily: "Poppins-SemiBold" },
  liveBadge: { minWidth: 34, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, alignItems: "center" },
  liveTextSmall: { fontSize: 12, fontFamily: "SpaceGrotesk-SemiBold" },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  metricTitle: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },
  metricValue: { fontSize: 13, fontFamily: "SpaceGrotesk-SemiBold" },
  noticeRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  noticeText: { flex: 1, fontSize: 12, lineHeight: 18, fontFamily: "SpaceGrotesk-Regular" },
  financeGrid: { gap: 10 },
  financeCard: {
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "transparent",
    gap: 4,
  },
  financeLabel: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },
  financeValue: { fontSize: 18, fontFamily: "Poppins-SemiBold" },
  vehicleRowCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 6,
    marginBottom: 10,
  },
  vehicleRowTitle: {
    fontSize: 14,
    fontFamily: "Poppins-SemiBold",
  },
});
