import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import { Image } from "expo-image";
import {
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  Gauge,
  MapPin,
  Navigation,
  Truck,
} from "lucide-react-native";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const DRIVER_MONTH_STATS = [
  { key: "completed", value: "26", icon: CheckCircle2, color: "#22C55E" },
  { key: "current", value: "1", icon: Navigation, color: "#F97316" },
  { key: "hours", value: "84h", icon: Gauge, color: "#3B82F6" },
];

const DRIVER_ALERTS = [
  {
    id: 1,
    type: "warning",
    titleKey: "dashboard.driver.alert_route_title",
    descKey: "dashboard.driver.alert_route_desc",
  },
  {
    id: 2,
    type: "info",
    titleKey: "dashboard.driver.alert_notice_title",
    descKey: "dashboard.driver.alert_notice_desc",
  },
];

export default function DriverDashboardScreen() {
  const { driver } = useAuth();
  const { t } = useI18n();
  const { colors } = useTheme();
  const c = colors;

  const initials = driver?.name
    ?.split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.background }]} edges={["top"]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <View style={styles.profileRow}>
            {driver?.avatar ? (
              <Image source={{ uri: driver.avatar }} style={styles.avatar} contentFit="cover" />
            ) : (
              <View style={[styles.avatarFallback, { backgroundColor: c.primary }]}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
            )}
            <View style={styles.profileCopy}>
              <Text style={[styles.eyebrow, { color: c.textMuted }]}>
                {t("dashboard.driver.eyebrow")}
              </Text>
              <Text style={[styles.profileName, { color: c.textPrimary }]}>
                {driver?.name ?? "Driver"}
              </Text>
              <View style={styles.plateRow}>
                <Truck size={13} color={c.primary} strokeWidth={2} />
                <Text style={[styles.plateText, { color: c.textSecondary }]}>
                  {driver?.licensePlate ?? "-"}
                </Text>
              </View>
            </View>
          </View>

          <View style={[styles.monthChip, { backgroundColor: c.surface, borderColor: c.border }]}>
            <CalendarRange size={14} color={c.primary} strokeWidth={2} />
            <Text style={[styles.monthChipText, { color: c.textPrimary }]}>
              {t("dashboard.driver.this_month")}
            </Text>
          </View>
        </View>

        <View style={styles.statGrid}>
          {DRIVER_MONTH_STATS.map(({ key, value, icon: Icon, color }) => (
            <View key={key} style={[styles.statCard, { backgroundColor: c.surface, borderColor: c.border }]}>
              <View style={[styles.statIconWrap, { backgroundColor: color + "18" }]}>
                <Icon size={16} color={color} strokeWidth={2} />
              </View>
              <Text style={[styles.statValue, { color: c.textPrimary }]}>{value}</Text>
              <Text style={[styles.statLabel, { color: c.textMuted }]}>{t(`dashboard.driver.stats.${key}`)}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.currentCard, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={styles.currentHeader}>
            <View>
              <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>
                {t("dashboard.driver.current_title")}
              </Text>
              <Text style={[styles.sectionSub, { color: c.textMuted }]}>
                {t("dashboard.driver.current_subtitle")}
              </Text>
            </View>
            <View style={[styles.liveBadge, { backgroundColor: c.primary + "18" }]}>
              <Text style={[styles.liveBadgeText, { color: c.primary }]}>
                {t("dashboard.driver.live")}
              </Text>
            </View>
          </View>

          <Text style={[styles.routeCode, { color: c.textPrimary }]}>JRNY-24031</Text>

          <View style={styles.routePoints}>
            <View style={styles.routePointRow}>
              <View style={[styles.routeDot, { backgroundColor: c.primary }]} />
              <View style={styles.routeTextWrap}>
                <Text style={[styles.routeLabel, { color: c.textMuted }]}>{t("home.from")}</Text>
                <Text style={[styles.routeValue, { color: c.textPrimary }]}>Dar es Salaam Depot</Text>
              </View>
            </View>
            <View style={styles.routeDivider} />
            <View style={styles.routePointRow}>
              <View style={[styles.routeDot, { backgroundColor: c.success }]} />
              <View style={styles.routeTextWrap}>
                <Text style={[styles.routeLabel, { color: c.textMuted }]}>{t("home.to")}</Text>
                <Text style={[styles.routeValue, { color: c.textPrimary }]}>Dodoma Distribution Hub</Text>
              </View>
            </View>
          </View>

          <View style={styles.metaRow}>
            <View style={[styles.metaCard, { backgroundColor: c.surfaceMuted }]}>
              <Text style={[styles.metaLabel, { color: c.textMuted }]}>{t("home.eta")}</Text>
              <Text style={[styles.metaValue, { color: c.textPrimary }]}>14:20</Text>
            </View>
            <View style={[styles.metaCard, { backgroundColor: c.surfaceMuted }]}>
              <Text style={[styles.metaLabel, { color: c.textMuted }]}>{t("dashboard.driver.load")}</Text>
              <Text style={[styles.metaValue, { color: c.textPrimary }]}>18 pallets</Text>
            </View>
            <View style={[styles.metaCard, { backgroundColor: c.surfaceMuted }]}>
              <Text style={[styles.metaLabel, { color: c.textMuted }]}>{t("dashboard.driver.vehicle")}</Text>
              <Text style={[styles.metaValue, { color: c.textPrimary }]}>{driver?.vehicleType ?? "Truck"}</Text>
            </View>
          </View>
        </View>

        <View style={styles.alertSection}>
          <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>
            {t("dashboard.driver.alerts_title")}
          </Text>
          {DRIVER_ALERTS.map((alert) => (
            <View key={alert.id} style={[styles.alertCard, { backgroundColor: c.surface, borderColor: c.border }]}>
              <View
                style={[
                  styles.alertIconWrap,
                  {
                    backgroundColor:
                      alert.type === "warning" ? c.warning + "18" : c.info + "18",
                  },
                ]}
              >
                {alert.type === "warning" ? (
                  <AlertTriangle size={16} color={c.warning} strokeWidth={2} />
                ) : (
                  <MapPin size={16} color={c.info} strokeWidth={2} />
                )}
              </View>
              <View style={styles.alertCopy}>
                <Text style={[styles.alertTitle, { color: c.textPrimary }]}>{t(alert.titleKey)}</Text>
                <Text style={[styles.alertDesc, { color: c.textSecondary }]}>{t(alert.descKey)}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 20, paddingBottom: 36, gap: 20 },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  profileRow: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  avatar: { width: 58, height: 58, borderRadius: 18 },
  avatarFallback: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#FFFFFF", fontSize: 18, fontFamily: "Poppins-Bold" },
  profileCopy: { flex: 1 },
  eyebrow: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", marginBottom: 2 },
  profileName: { fontSize: 20, fontFamily: "Poppins-SemiBold", marginBottom: 6 },
  plateRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  plateText: { fontSize: 12, fontFamily: "SpaceGrotesk-Medium" },
  monthChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  monthChipText: { fontSize: 12, fontFamily: "SpaceGrotesk-Medium" },
  statGrid: { flexDirection: "row", gap: 10 },
  statCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: "center",
    gap: 6,
  },
  statIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: { fontSize: 18, fontFamily: "Poppins-Bold" },
  statLabel: { fontSize: 10, textAlign: "center", fontFamily: "SpaceGrotesk-Regular" },
  currentCard: { borderWidth: 1, borderRadius: 24, padding: 18, gap: 16 },
  currentHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  sectionTitle: { fontSize: 18, fontFamily: "Poppins-SemiBold" },
  sectionSub: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", marginTop: 2 },
  liveBadge: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  liveBadgeText: { fontSize: 11, fontFamily: "SpaceGrotesk-SemiBold", letterSpacing: 0.6 },
  routeCode: { fontSize: 16, fontFamily: "Poppins-SemiBold" },
  routePoints: { gap: 12 },
  routePointRow: { flexDirection: "row", gap: 10 },
  routeDot: { width: 10, height: 10, borderRadius: 5, marginTop: 6 },
  routeTextWrap: { flex: 1 },
  routeLabel: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular", marginBottom: 3 },
  routeValue: { fontSize: 14, fontFamily: "SpaceGrotesk-Medium" },
  routeDivider: { height: 20, width: 1, backgroundColor: "rgba(148,163,184,0.35)", marginLeft: 4.5 },
  metaRow: { flexDirection: "row", gap: 8 },
  metaCard: { flex: 1, borderRadius: 16, padding: 12 },
  metaLabel: { fontSize: 10, fontFamily: "SpaceGrotesk-Regular", marginBottom: 5 },
  metaValue: { fontSize: 13, fontFamily: "SpaceGrotesk-SemiBold" },
  alertSection: { gap: 12 },
  alertCard: { borderWidth: 1, borderRadius: 18, padding: 14, flexDirection: "row", gap: 12 },
  alertIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  alertCopy: { flex: 1 },
  alertTitle: { fontSize: 14, fontFamily: "SpaceGrotesk-SemiBold", marginBottom: 3 },
  alertDesc: { fontSize: 12, lineHeight: 18, fontFamily: "SpaceGrotesk-Regular" },
});
