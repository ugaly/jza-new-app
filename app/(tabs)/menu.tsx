import { useRouter } from "expo-router";
import {
  BarChart3,
  BriefcaseBusiness,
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
  | "drivers"
  | "liabilities"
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
  { key: "burden",       icon: BriefcaseBusiness,accent: "#A855F7", action: "liabilities",  labelKey: "menu.items.burden" },
  { key: "documents",    icon: FileText,         accent: "#F59E0B", action: "coming-soon",  labelKey: "menu.items.documents" },
  { key: "safety",       icon: ShieldCheck,      accent: "#EF4444", action: "coming-soon",  labelKey: "menu.items.safety" },
];

const BOSS_ITEMS: MenuItem[] = [
  { key: "fleetMap",      icon: Map,              accent: "#0EA5E9", action: "boss-location",  labelKey: "menu.boss_items.fleetMap" },
  { key: "allJourneys",   icon: Route,            accent: "#F97316", action: "journeys",        labelKey: "menu.boss_items.allJourneys" },
  { key: "drivers",       icon: Users,            accent: "#22C55E", action: "drivers",          labelKey: "menu.boss_items.drivers" },
  { key: "vehicles",      icon: Truck,            accent: "#3B82F6", action: "vehicles",        labelKey: "menu.boss_items.vehicles" },
  { key: "vehicleParts",  icon: Truck,            accent: "#F97316", action: "vehicle-parts",   labelKey: "menu.boss_items.vehicleParts" },
  { key: "reports",       icon: BarChart3,        accent: "#8B5CF6", action: "coming-soon",     labelKey: "menu.boss_items.reports" },
  { key: "finance",       icon: CreditCard,       accent: "#F59E0B", action: "liabilities",     labelKey: "menu.boss_items.finance" },
  { key: "settings",      icon: Settings,         accent: "#64748B", action: "coming-soon",     labelKey: "menu.boss_items.settings" },
];

// ─── Component ────────────────────────────────────────────────────────────────

export default function MenuScreen() {
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const { isOwner, user } = useAuth();
  const router = useRouter();
  const c = colors;

  const items = isOwner ? BOSS_ITEMS : DRIVER_ITEMS;

  const handlePress = (action: Action) => {
    if (action === "journeys")      { router.push("/journeys-screen");        return; }
    if (action === "drivers")       {
      router.push({
        pathname: "/drivers",
        params: { companyId: user?.companyId ?? "" },
      });
      return;
    }
    if (action === "location")      { router.push("/(tabs)/location");       return; }
    if (action === "boss-location") { router.push("/(tabs)/boss-location");  return; }
    if (action === "vehicle-parts") { router.push("/vehicle-parts");         return; }
    if (action === "vehicles")      { router.push("/vehicles");              return; }
    if (action === "liabilities")   { router.push("/liabilities");           return; }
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
        <View style={styles.grid}>
          {items.map(({ key, icon: Icon, accent, action, labelKey }) => {
            return (
              <TouchableOpacity
                key={key}
                activeOpacity={0.82}
                onPress={() => handlePress(action)}
                style={[
                  styles.menuCard,
                  { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border },
                ]}
              >
                <View style={[styles.iconWrap, { backgroundColor: `${accent}18` }]}>
                  <Icon size={22} color={accent} strokeWidth={2} />
                </View>
                <Text style={[styles.menuTitle, { color: c.textPrimary }]} numberOfLines={2}>
                  {t(`${labelKey}.title`)}
                </Text>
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
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  menuCard: {
    width: "48%",
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 118,
    gap: 10,
  },
  iconWrap: { width: 50, height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  menuTitle: { fontSize: 14, fontFamily: "Poppins-SemiBold", textAlign: "center" },
});
