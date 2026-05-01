import { resolveUrl } from "@/api/config";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import AuthImage from "@/components/AuthImage";
import * as Location from "expo-location";
import { Redirect } from "expo-router";
import {
  AlertTriangle,
  CalendarRange,
  MapPin,
  Route,
  Truck
} from "lucide-react-native";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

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
  const { driver, user, isOwner } = useAuth();

  // Bosses should never see the driver dashboard — send them home
  if (isOwner) return <Redirect href="/(tabs)/boss" />;
  const { t } = useI18n();
  const { colors } = useTheme();
  const c = colors;

  const [locationLabel, setLocationLabel] = useState("Locating…");

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        if (mounted) setLocationLabel("Permission denied");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      if (!mounted) return;

      // Show raw coords immediately so the card is never empty
      const lat = loc.coords.latitude.toFixed(4);
      const lng = loc.coords.longitude.toFixed(4);
      setLocationLabel(`${lat}, ${lng}`);

      // Attempt reverse geocode — suppress errors (rate limit, network, etc.)
      try {
        const [geo] = await Location.reverseGeocodeAsync({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        });
        if (geo && mounted) {
          const label = [geo.city ?? geo.district ?? geo.region, geo.country]
            .filter(Boolean)
            .join(", ");
          if (label) setLocationLabel(label);
        }
      } catch {
        // Keep coordinate fallback already set above
      }
    })();
    return () => { mounted = false; };
  }, []);

  const now = new Date();
  const monthName = now.toLocaleString("default", { month: "long" });

  const DRIVER_STAT_CARDS = [
    {
      key: "journey",
      value: "26",
      label: "Journey",
      sublabel: monthName,
      icon: Route,
      color: "#F97316",
    },
    {
      key: "location",
      value: locationLabel,
      label: "Current Location",
      sublabel: "Live",
      icon: MapPin,
      color: "#3B82F6",
    },
  ];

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
              <AuthImage source={{ uri: driver.avatar }} style={styles.avatar} contentFit="cover" />
            ) : (
              <View style={[styles.avatarFallback, { backgroundColor: c.primary }]}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
            )}
            <View style={styles.profileCopy}>
              {/* <Text style={[styles.eyebrow, { color: c.textMuted }]}>
                {t("dashboard.driver.eyebrow")}
              </Text> */}
              <Text style={[styles.profileName, { color: c.textPrimary }]}>
                {driver?.name ?? "Driver"}
              </Text>
              <View style={styles.plateRow}>
                <Truck size={13} color={c.primary} strokeWidth={2} />
                <Text style={[styles.plateText, { color: c.textSecondary }]}>
                  {driver?.licensePlate ?? "-"}
                </Text>
              </View>

              {/* Company chip */}
              {/* {user?.companyName ? (
                <View style={[styles.companyChip, { backgroundColor: c.surface, borderColor: c.border }]}>
                  {user.companyLogoUrl ? (
                    <Image
                      source={{ uri: resolveUrl(user.companyLogoUrl) }}
                      style={styles.companyLogo}
                      contentFit="contain"
                    />
                  ) : null}
                  <Text style={[styles.companyName, { color: c.textMuted }]} numberOfLines={1}>
                    {user.companyName}
                  </Text>
                </View>
              ) : null} */}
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
          {DRIVER_STAT_CARDS.map(({ key, value, label, sublabel, icon: Icon, color }) => (
            <View key={key} style={[styles.statCard, { backgroundColor: c.surface, borderColor: c.border }]}>
              <View style={styles.statCardTop}>
                <View style={[styles.statIconWrap, { backgroundColor: color + "18" }]}>
                  <Icon size={16} color={color} strokeWidth={2} />
                </View>
                <Text style={[styles.statSublabel, { backgroundColor: color + "14", color }]}>{sublabel}</Text>
              </View>
              <Text style={[styles.statValue, { color: c.textPrimary }]} numberOfLines={1}>{value}</Text>
              <Text style={[styles.statLabel, { color: c.textMuted }]}>{label}</Text>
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
  companyChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 6,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: "flex-start",
  },
  companyLogo: { width: 14, height: 14, borderRadius: 2 },
  companyName: { fontSize: 11, fontFamily: "SpaceGrotesk-Medium" },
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
  statGrid: { flexDirection: "row", gap: 12 },
  statCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 14,
    gap: 8,
  },
  statCardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  statIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  statSublabel: {
    fontSize: 10,
    fontFamily: "SpaceGrotesk-Medium",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    overflow: "hidden",
  },
  statValue: { fontSize: 15, fontFamily: "Poppins-SemiBold" },
  statLabel: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular", color: "#94A3B8" },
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
