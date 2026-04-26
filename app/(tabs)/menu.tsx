import { useRouter } from "expo-router";
import {
    BriefcaseBusiness,
    ChevronRight,
    CreditCard,
    FileText,
    MapPinned,
    Route,
    ShieldCheck,
} from "lucide-react-native";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";

const MENU_ITEMS = [
  {
    key: "journeys",
    icon: Route,
    accent: "#F97316",
    action: "journeys",
  },
  {
    key: "expenses",
    icon: CreditCard,
    accent: "#22C55E",
    action: "coming-soon",
  },
  {
    key: "liveLocation",
    icon: MapPinned,
    accent: "#0EA5E9",
    action: "location",
  },
  {
    key: "burden",
    icon: BriefcaseBusiness,
    accent: "#A855F7",
    action: "coming-soon",
  },
  {
    key: "documents",
    icon: FileText,
    accent: "#F59E0B",
    action: "coming-soon",
  },
  {
    key: "safety",
    icon: ShieldCheck,
    accent: "#EF4444",
    action: "coming-soon",
  },
] as const;

export default function MenuScreen() {
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const router = useRouter();
  const c = colors;

  const handlePress = (action: (typeof MENU_ITEMS)[number]["action"]) => {
    if (action === "journeys") {
      router.push("/(tabs)/journeys");
      return;
    }

    if (action === "location") {
      router.push("/(tabs)/location");
    }
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: c.background }]}
      edges={["top"]}
    >
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: c.textPrimary }]}>{t("menu.title")}</Text>
          <Text style={[styles.subtitle, { color: c.textSecondary }]}>
            {t("menu.subtitle")}
          </Text>
        </View>

        <View
          style={[
            styles.highlightCard,
            {
              backgroundColor: isDark ? c.surface : "#FFFFFF",
              borderColor: c.border,
            },
          ]}
        >
          <Text style={[styles.highlightEyebrow, { color: c.primary }]}>
            {t("menu.quick_access")}
          </Text>
          <Text style={[styles.highlightTitle, { color: c.textPrimary }]}>
            {t("menu.driver_tools")}
          </Text>
          <Text style={[styles.highlightText, { color: c.textSecondary }]}>
            {t("menu.quick_access_subtitle")}
          </Text>
        </View>

        <View style={styles.section}>
          {MENU_ITEMS.map(({ key, icon: Icon, accent, action }) => {
            const isActive = action === "location" || action === "journeys";

            return (
              <TouchableOpacity
                key={key}
                activeOpacity={0.82}
                onPress={() => handlePress(action)}
                style={[
                  styles.menuItem,
                  {
                    backgroundColor: isDark ? c.surface : "#FFFFFF",
                    borderColor: c.border,
                  },
                ]}
              >
                <View style={styles.menuLeft}>
                  <View style={[styles.iconWrap, { backgroundColor: `${accent}18` }]}>
                    <Icon size={20} color={accent} strokeWidth={2} />
                  </View>
                  <View style={styles.menuTextWrap}>
                    <Text style={[styles.menuTitle, { color: c.textPrimary }]}>
                      {t(`menu.items.${key}.title`)}
                    </Text>
                    <Text style={[styles.menuDescription, { color: c.textSecondary }]}>
                      {t(`menu.items.${key}.description`)}
                    </Text>
                  </View>
                </View>

                <View style={styles.menuRight}>
                  {!isActive ? (
                    <Text style={[styles.badge, { color: c.textMuted, borderColor: c.border }]}>
                      {t("menu.coming_soon")}
                    </Text>
                  ) : null}
                  <ChevronRight size={18} color={c.textMuted} strokeWidth={2} />
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
  },
  header: {
    marginBottom: 18,
  },
  title: {
    fontSize: 26,
    fontFamily: "Poppins-Bold",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Regular",
    lineHeight: 20,
  },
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
  highlightTitle: {
    fontSize: 18,
    fontFamily: "Poppins-SemiBold",
    marginBottom: 6,
  },
  highlightText: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Regular",
    lineHeight: 20,
  },
  section: {
    gap: 12,
  },
  menuItem: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  menuLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 14,
  },
  iconWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  menuTextWrap: {
    flex: 1,
    gap: 4,
  },
  menuTitle: {
    fontSize: 15,
    fontFamily: "Poppins-SemiBold",
  },
  menuDescription: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Regular",
    lineHeight: 18,
  },
  menuRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginLeft: 12,
  },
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