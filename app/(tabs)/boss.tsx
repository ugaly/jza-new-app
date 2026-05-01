import { resolveUrl } from "@/api/config";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import AuthImage from "@/components/AuthImage";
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
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const OWNER_STATS: {
  key: string;
  value: string;
  icon: React.ElementType;
  color: string;
  route?: string;
}[] = [
  { key: "monthJourneys", value: "128", icon: Route,         color: "#2563EB" },
  { key: "activeJourneys", value: "07", icon: Truck,         color: "#F97316" },
  { key: "driversActive", value: "14",  icon: Users,         color: "#22C55E", route: "drivers" },
  { key: "pendingIssues", value: "03",  icon: AlertTriangle, color: "#EF4444" },
];

export default function BossDashboardScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { user } = useAuth();
  const c = colors;
  const router = useRouter();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.background }]} edges={["top"]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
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
          <View style={[styles.monthChip, { backgroundColor: c.surface, borderColor: c.border }]}>
            <CalendarRange size={14} color={c.primary} strokeWidth={2} />
            <Text style={[styles.monthChipText, { color: c.textPrimary }]}>
              {t("dashboard.driver.this_month")}
            </Text>
          </View>
        </View>

        <View style={styles.grid}>
          {OWNER_STATS.map(({ key, value, icon: Icon, color, route }) => (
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
              <Text style={[styles.liveTextSmall, { color: c.primary }]}>7</Text>
            </View>
          </View>

          <View style={styles.rowBetween}>
            <Text style={[styles.metricTitle, { color: c.textSecondary }]}>{t("dashboard.owner.route_lead")}</Text>
            <Text style={[styles.metricValue, { color: c.textPrimary }]}>Dar → Dodoma</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={[styles.metricTitle, { color: c.textSecondary }]}>{t("dashboard.owner.fleet_usage")}</Text>
            <Text style={[styles.metricValue, { color: c.textPrimary }]}>14 / 18 trucks</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={[styles.metricTitle, { color: c.textSecondary }]}>{t("dashboard.owner.on_time")}</Text>
            <Text style={[styles.metricValue, { color: c.textPrimary }]}>92%</Text>
          </View>
        </View>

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
});
