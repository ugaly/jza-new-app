import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import { Image } from "expo-image";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronRight,
  Clock,
  MapPin,
  Navigation,
  Package,
  Star,
  TrendingUp,
  Truck,
} from "lucide-react-native";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const ACTIVE_JOURNEYS = [
  {
    id: "ORD-123456789",
    from: "Warehouse A\n123 Industrial Park, Los Angeles, CA",
    to: "Central Logistics Hub\n101 Commerce Drive, Dallas, TX",
    status: "In Transit",
    statusColor: "#F97316",
    progress: 0.6,
    eta: "26 Jan, 2025",
    distance: "1,435 mi",
  },
  {
    id: "ORD-987654321",
    from: "Depot B, San Jose, CA",
    to: "Phoenix Distribution, Phoenix, AZ",
    status: "Packed",
    statusColor: "#3B82F6",
    progress: 0.15,
    eta: "28 Jan, 2025",
    distance: "740 mi",
  },
];

const ISSUES = [
  {
    id: 1,
    type: "warning",
    title: "Route update required",
    desc: "I-10 W has heavy congestion near Exit 44.",
    time: "10 min ago",
  },
  {
    id: 2,
    type: "info",
    title: "New delivery assigned",
    desc: "ORD-567890 has been added to your queue.",
    time: "32 min ago",
  },
];

const STAT_KEYS = [
  { key: "completed", value: "324", icon: CheckCircle2, color: "#22C55E" },
  { key: "on_route", value: "2", icon: Navigation, color: "#F97316" },
  { key: "rating", value: "4.8", icon: Star, color: "#F59E0B" },
  { key: "this_week", value: "12", icon: TrendingUp, color: "#3B82F6" },
];

export default function HomeScreen() {
  const { colors, isDark } = useTheme();
  const { driver } = useAuth();
  const { t } = useI18n();
  const c = colors;

  const STATS = STAT_KEYS.map((s) => ({ ...s, label: t(`home.${s.key}`) }));

  const initials = driver?.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase();

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: c.background }]}
      edges={["top"]}
    >
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {driver?.avatar ? (
              <Image
                source={{ uri: driver.avatar }}
                style={styles.avatar}
                contentFit="cover"
              />
            ) : (
              <View
                style={[styles.avatarFallback, { backgroundColor: c.primary }]}
              >
                <Text style={styles.avatarInitials}>{initials}</Text>
              </View>
            )}
            <View>
              <Text style={[styles.welcomeText, { color: c.textSecondary }]}>
                {t("home.welcome_back")}
              </Text>
              <Text style={[styles.driverName, { color: c.textPrimary }]}>
                {driver?.name ?? "Driver"}
              </Text>
              <View style={styles.locationRow}>
                <MapPin size={11} color={c.primary} strokeWidth={2.5} />
                <Text style={[styles.locationText, { color: c.textMuted }]}>
                  {driver?.location}
                </Text>
              </View>
            </View>
          </View>
          <TouchableOpacity
            style={[styles.notifBtn, { backgroundColor: c.surface, borderColor: c.border }]}
          >
            <Bell size={20} color={c.textSecondary} strokeWidth={1.8} />
            <View style={styles.notifDot} />
          </TouchableOpacity>
        </View>

        {/* Status banner */}
        <View
          style={[
            styles.statusBanner,
            { backgroundColor: isDark ? c.surfaceMuted : "#FFF7ED", borderColor: "#F97316" + "30" },
          ]}
        >
          <View style={styles.statusLeft}>
            <View style={[styles.onlineDot, { backgroundColor: "#22C55E" }]} />
            <Text style={[styles.statusLabel, { color: c.textPrimary }]}>
              {t("home.status")}:{" "}
              <Text style={{ color: "#22C55E", fontFamily: "SpaceGrotesk-SemiBold" }}>
                {t("home.online")}
              </Text>
            </Text>
          </View>
          <View style={styles.vehicleRow}>
            <Truck size={14} color={c.primary} strokeWidth={2} />
            <Text style={[styles.vehicleText, { color: c.textSecondary }]}>
              {driver?.licensePlate}
            </Text>
          </View>
        </View>

        {/* Stats grid */}
        <View style={styles.statsGrid}>
          {STATS.map(({ label, value, icon: Icon, color }) => (
            <View
              key={label}
              style={[
                styles.statCard,
                { backgroundColor: c.surface, borderColor: c.border },
              ]}
            >
              <View
                style={[
                  styles.statIconCircle,
                  { backgroundColor: color + "18" },
                ]}
              >
                <Icon size={16} color={color} strokeWidth={2} />
              </View>
              <Text style={[styles.statValue, { color: c.textPrimary }]}>
                {value}
              </Text>
              <Text style={[styles.statLabel, { color: c.textMuted }]}>
                {label}
              </Text>
            </View>
          ))}
        </View>

        {/* Active journeys */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>
              {t("home.active_journeys")}
            </Text>
            <TouchableOpacity style={styles.seeAll}>
              <Text style={[styles.seeAllText, { color: c.primary }]}>
                {t("home.see_all")}
              </Text>
              <ChevronRight size={14} color={c.primary} strokeWidth={2.5} />
            </TouchableOpacity>
          </View>

          {ACTIVE_JOURNEYS.map((journey) => (
            <TouchableOpacity
              key={journey.id}
              activeOpacity={0.88}
              style={[
                styles.journeyCard,
                { backgroundColor: c.surface, borderColor: c.border },
              ]}
            >
              <View style={styles.journeyTop}>
                <Text style={[styles.journeyId, { color: c.textPrimary }]}>
                  {journey.id}
                </Text>
                <View
                  style={[
                    styles.statusPill,
                    { backgroundColor: journey.statusColor + "20" },
                  ]}
                >
                  <Text
                    style={[styles.statusPillText, { color: journey.statusColor }]}
                  >
                    {journey.status}
                  </Text>
                </View>
              </View>

              <View style={styles.routeRow}>
                <View style={styles.routeCol}>
                  <Text style={[styles.routeLabel, { color: c.textMuted }]}>
                    From
                  </Text>
                  <Text
                    style={[styles.routeValue, { color: c.textPrimary }]}
                    numberOfLines={2}
                  >
                    {journey.from}
                  </Text>
                </View>
                <View style={styles.routeArrow}>
                  <Navigation
                    size={16}
                    color={c.primary}
                    strokeWidth={2}
                  />
                </View>
                <View style={styles.routeCol}>
                  <Text style={[styles.routeLabel, { color: c.textMuted }]}>
                    To
                  </Text>
                  <Text
                    style={[styles.routeValue, { color: c.textPrimary }]}
                    numberOfLines={2}
                  >
                    {journey.to}
                  </Text>
                </View>
              </View>

              {/* Progress bar */}
              <View
                style={[
                  styles.progressTrack,
                  { backgroundColor: c.surfaceMuted },
                ]}
              >
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${journey.progress * 100}%`,
                      backgroundColor: journey.statusColor,
                    },
                  ]}
                />
              </View>

              <View style={styles.journeyMeta}>
                <View style={styles.metaItem}>
                  <Clock size={12} color={c.textMuted} strokeWidth={2} />
                  <Text style={[styles.metaText, { color: c.textMuted }]}>
                    ETA: {journey.eta}
                  </Text>
                </View>
                <View style={styles.metaItem}>
                  <MapPin size={12} color={c.textMuted} strokeWidth={2} />
                  <Text style={[styles.metaText, { color: c.textMuted }]}>
                    {journey.distance}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Issues / Alerts */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>
              {t("home.alerts_issues")}
            </Text>
            <View
              style={[
                styles.alertBadge,
                { backgroundColor: c.danger + "20" },
              ]}
            >
              <Text style={[styles.alertBadgeText, { color: c.danger }]}>
                {ISSUES.length}
              </Text>
            </View>
          </View>

          {ISSUES.map((issue) => (
            <View
              key={issue.id}
              style={[
                styles.issueCard,
                { backgroundColor: c.surface, borderColor: c.border },
              ]}
            >
              <View
                style={[
                  styles.issueIcon,
                  {
                    backgroundColor:
                      issue.type === "warning"
                        ? c.warning + "20"
                        : c.info + "20",
                  },
                ]}
              >
                {issue.type === "warning" ? (
                  <AlertTriangle
                    size={16}
                    color={c.warning}
                    strokeWidth={2}
                  />
                ) : (
                  <Package size={16} color={c.info} strokeWidth={2} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.issueTitle, { color: c.textPrimary }]}
                >
                  {issue.title}
                </Text>
                <Text
                  style={[styles.issueDesc, { color: c.textSecondary }]}
                >
                  {issue.desc}
                </Text>
              </View>
              <Text style={[styles.issueTime, { color: c.textMuted }]}>
                {issue.time}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 16,
  },
  avatarFallback: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitials: {
    color: "#FFFFFF",
    fontSize: 18,
    fontFamily: "Poppins-Bold",
  },
  welcomeText: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Regular",
    marginBottom: 1,
  },
  driverName: {
    fontSize: 18,
    fontFamily: "Poppins-SemiBold",
    marginBottom: 2,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  locationText: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Regular",
  },
  notifBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    position: "relative",
  },
  notifDot: {
    position: "absolute",
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#EF4444",
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  statusBanner: {
    marginHorizontal: 20,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  statusLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusLabel: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Regular",
  },
  vehicleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  vehicleText: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Medium",
  },
  statsGrid: {
    flexDirection: "row",
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    alignItems: "center",
    gap: 6,
  },
  statIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: {
    fontSize: 17,
    fontFamily: "Poppins-Bold",
  },
  statLabel: {
    fontSize: 10,
    fontFamily: "SpaceGrotesk-Regular",
    textAlign: "center",
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: "Poppins-SemiBold",
  },
  seeAll: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  seeAllText: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Medium",
  },
  alertBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  alertBadgeText: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Bold",
  },
  journeyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  journeyTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  journeyId: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk-SemiBold",
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusPillText: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-SemiBold",
  },
  routeRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginBottom: 14,
  },
  routeCol: {
    flex: 1,
  },
  routeLabel: {
    fontSize: 10,
    fontFamily: "SpaceGrotesk-Regular",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 3,
  },
  routeValue: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Medium",
    lineHeight: 17,
  },
  routeArrow: {
    marginTop: 14,
    padding: 6,
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    marginBottom: 12,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
  },
  journeyMeta: {
    flexDirection: "row",
    gap: 16,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Regular",
  },
  issueCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 10,
  },
  issueIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  issueTitle: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-SemiBold",
    marginBottom: 3,
  },
  issueDesc: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Regular",
    lineHeight: 17,
  },
  issueTime: {
    fontSize: 10,
    fontFamily: "SpaceGrotesk-Regular",
    marginTop: 2,
    flexShrink: 0,
  },
});
