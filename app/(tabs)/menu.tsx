import { useRouter } from "expo-router";
import {
  BarChart3,
  BriefcaseBusiness,
  ChevronRight,
  CreditCard,
  FileText,
  Map,
  MapPinned,
  Route,
  Settings,
  ShieldCheck,
  Truck,
  Users,
} from "lucide-react-native";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";

// ─── Item definitions ─────────────────────────────────────────────────────────

type Action =
  | "journeys"
  | "location"
  | "boss-location"
  | "vehicle-parts"
  | "vehicles"
  | "coming-soon";

type MenuItem = {
  key: string;
  icon: React.ElementType;
  accent: string;
  action: Action;
  labelKey: string; // t() key
};

const DRIVER_ITEMS: MenuItem[] = [
  { key: "journeys",     icon: Route,            accent: "#F97316", action: "journeys",     labelKey: "menu.items.journeys" },
  { key: "expenses",     icon: CreditCard,       accent: "#22C55E", action: "coming-soon",  labelKey: "menu.items.expenses" },
  { key: "liveLocation", icon: MapPinned,        accent: "#0EA5E9", action: "location",     labelKey: "menu.items.liveLocation" },
  { key: "burden",       icon: BriefcaseBusiness,accent: "#A855F7", action: "coming-soon",  labelKey: "menu.items.burden" },
  { key: "documents",    icon: FileText,         accent: "#F59E0B", action: "coming-soon",  labelKey: "menu.items.documents" },
  { key: "safety",       icon: ShieldCheck,      accent: "#EF4444", action: "coming-soon",  labelKey: "menu.items.safety" },
];

const BOSS_ITEMS: MenuItem[] = [
  { key: "fleetMap",      icon: Map,              accent: "#0EA5E9", action: "boss-location",  labelKey: "menu.boss_items.fleetMap" },
  { key: "allJourneys",   icon: Route,            accent: "#F97316", action: "journeys",        labelKey: "menu.boss_items.allJourneys" },
  { key: "drivers",       icon: Users,            accent: "#22C55E", action: "coming-soon",     labelKey: "menu.boss_items.drivers" },
  { key: "vehicles",      icon: Truck,            accent: "#3B82F6", action: "vehicles",        labelKey: "menu.boss_items.vehicles" },
  { key: "vehicleParts",  icon: Truck,            accent: "#F97316", action: "vehicle-parts",   labelKey: "menu.boss_items.vehicleParts" },
  { key: "reports",       icon: BarChart3,        accent: "#8B5CF6", action: "coming-soon",     labelKey: "menu.boss_items.reports" },
  { key: "finance",       icon: CreditCard,       accent: "#F59E0B", action: "coming-soon",     labelKey: "menu.boss_items.finance" },
  { key: "settings",      icon: Settings,         accent: "#64748B", action: "coming-soon",     labelKey: "menu.boss_items.settings" },
];

// ─── Component ────────────────────────────────────────────────────────────────

export default function MenuScreen() {
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const { isOwner } = useAuth();
  const router = useRouter();
  const c = colors;

  const items = isOwner ? BOSS_ITEMS : DRIVER_ITEMS;

  const handlePress = (action: Action) => {
    if (action === "journeys")      { router.push("/(tabs)/journeys");       return; }
    if (action === "location")      { router.push("/(tabs)/location");       return; }
    if (action === "boss-location") { router.push("/(tabs)/boss-location");  return; }
    if (action === "vehicle-parts") { router.push("/vehicle-parts");         return; }
    if (action === "vehicles")      { router.push("/vehicles");              return; }
    // coming-soon → do nothing (badge shown)
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.background }]} edges={["top"]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>

        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.title, { color: c.textPrimary }]}>{t("menu.title")}</Text>
          <Text style={[styles.subtitle, { color: c.textSecondary }]}>
            {isOwner ? t("menu.boss_subtitle") : t("menu.subtitle")}
          </Text>
        </View>

        {/* Highlight card */}
        <View style={[styles.highlightCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
          <Text style={[styles.highlightEyebrow, { color: c.primary }]}>
            {t("menu.quick_access")}
          </Text>
          <Text style={[styles.highlightTitle, { color: c.textPrimary }]}>
            {isOwner ? t("menu.boss_tools") : t("menu.driver_tools")}
          </Text>
          <Text style={[styles.highlightText, { color: c.textSecondary }]}>
            {t("menu.quick_access_subtitle")}
          </Text>
        </View>

        {/* Items grid */}
        <View style={styles.section}>
          {items.map(({ key, icon: Icon, accent, action, labelKey }) => {
            const isActive = action !== "coming-soon";
            return (
              <TouchableOpacity
                key={key}
                activeOpacity={isActive ? 0.82 : 0.6}
                onPress={() => handlePress(action)}
                style={[
                  styles.menuItem,
                  { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border },
                ]}
              >
                <View style={styles.menuLeft}>
                  <View style={[styles.iconWrap, { backgroundColor: `${accent}18` }]}>
                    <Icon size={20} color={accent} strokeWidth={2} />
                  </View>
                  <View style={styles.menuTextWrap}>
                    <Text style={[styles.menuTitle, { color: c.textPrimary }]}>
                      {t(`${labelKey}.title`)}
                    </Text>
                    <Text style={[styles.menuDescription, { color: c.textSecondary }]}>
                      {t(`${labelKey}.description`)}
                    </Text>
                  </View>
                </View>

                <View style={styles.menuRight}>
                  {!isActive ? (
                    <Text style={[styles.badge, { color: c.textMuted, borderColor: c.border }]}>
                      {t("menu.coming_soon")}
                    </Text>
                  ) : null}
                  <ChevronRight size={18} color={isActive ? c.textMuted : c.border} strokeWidth={2} />
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
  },
  header: { marginBottom: 18 },
  title: { fontSize: 26, fontFamily: "Poppins-Bold", marginBottom: 4 },
  subtitle: { fontSize: 14, fontFamily: "SpaceGrotesk-Regular", lineHeight: 20 },
  highlightCard: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 18,
    marginBottom: 20,
  },
  highlightEyebrow: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Medium",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  highlightTitle: { fontSize: 18, fontFamily: "Poppins-SemiBold", marginBottom: 6 },
  highlightText: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular", lineHeight: 20 },
  section: { gap: 12 },
  menuItem: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  menuLeft: { flexDirection: "row", alignItems: "center", flex: 1, gap: 14 },
  iconWrap: { width: 46, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  menuTextWrap: { flex: 1, gap: 4 },
  menuTitle: { fontSize: 15, fontFamily: "Poppins-SemiBold" },
  menuDescription: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", lineHeight: 18 },
  menuRight: { flexDirection: "row", alignItems: "center", gap: 10, marginLeft: 12 },
  badge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Medium",
    textTransform: "uppercase",
    overflow: "hidden",
  },
});
