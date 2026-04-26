import { Image } from "expo-image";
import { useRouter } from "expo-router";
import {
  Bell,
  ChevronRight,
  Edit3,
  Globe,
  HelpCircle,
  Info,
  LogOut,
  Moon,
  Package,
  Shield,
  Star,
  Sun,
  Truck,
  User,
} from "lucide-react-native";
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";

type MenuItem = {
  id: string;
  label: string;
  icon: React.ElementType;
  color: string;
  value?: string;
  isToggle?: boolean;
  toggleValue?: boolean;
  onToggle?: (v: boolean) => void;
  danger?: boolean;
};

export default function ProfileScreen() {
  const { colors, isDark, toggleTheme } = useTheme();
  const { driver, logout } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const c = colors;

  const menuSections: { title: string; items: MenuItem[] }[] = [
    {
      title: t("profile.account"),
      items: [
        {
          id: "edit",
          label: t("profile.edit_profile"),
          icon: Edit3,
          color: c.primary,
        },
        {
          id: "vehicle",
          label: t("profile.my_vehicle"),
          icon: Truck,
          color: "#3B82F6",
          value: driver?.vehicleType,
        },
        {
          id: "license",
          label: t("profile.license_docs"),
          icon: Shield,
          color: "#22C55E",
        },
      ],
    },
    {
      title: t("profile.preferences"),
      items: [
        {
          id: "theme",
          label: isDark ? t("profile.dark_mode") : t("profile.light_mode"),
          icon: isDark ? Moon : Sun,
          color: isDark ? "#8B5CF6" : "#F59E0B",
          isToggle: true,
          toggleValue: isDark,
          onToggle: () => toggleTheme(),
        },
        {
          id: "language",
          label: t("profile.language"),
          icon: Globe,
          color: "#F97316",
        },
        {
          id: "notifications",
          label: t("profile.notifications"),
          icon: Bell,
          color: "#3B82F6",
        },
        {
          id: "privacy",
          label: t("profile.privacy"),
          icon: User,
          color: "#64748B",
        },
      ],
    },
    {
      title: t("profile.support"),
      items: [
        {
          id: "help",
          label: t("profile.help_support"),
          icon: HelpCircle,
          color: "#3B82F6",
        },
        {
          id: "about",
          label: t("profile.about"),
          icon: Info,
          color: "#64748B",
          value: "v1.0.0",
        },
      ],
    },
    {
      title: t("profile.session"),
      items: [
        {
          id: "logout",
          label: t("profile.sign_out"),
          icon: LogOut,
          color: c.danger,
          danger: true,
        },
      ],
    },
  ];

  const handleMenuTap = (id: string) => {
    if (id === "logout") {
      logout();
      router.replace("/");
    } else if (id === "language") {
      router.push("/language");
    }
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: c.background }]}
      edges={["top"]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.pageTitle, { color: c.textPrimary }]}>
            {t("profile.title")}
          </Text>
        </View>

        {/* Driver card */}
        <View
          style={[
            styles.driverCard,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          {/* Background accent */}
          <View
            style={[
              styles.cardAccent,
              { backgroundColor: c.primary + "18" },
            ]}
          />

          <View style={styles.driverInfo}>
            {driver?.avatar ? (
              <Image
                source={{ uri: driver.avatar }}
                style={styles.driverAvatar}
                contentFit="cover"
              />
            ) : (
              <View
                style={[
                  styles.avatarFallback,
                  { backgroundColor: c.primary },
                ]}
              >
                <Text style={styles.avatarInitials}>
                  {driver?.name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .toUpperCase()}
                </Text>
              </View>
            )}

            <View style={styles.driverDetails}>
              <Text style={[styles.driverName, { color: c.textPrimary }]}>
                {driver?.name}
              </Text>
              <Text style={[styles.driverUsername, { color: c.textSecondary }]}>
                @{driver?.username}
              </Text>
              <View style={styles.badgeRow}>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: c.success + "20" },
                  ]}
                >
                  <View
                    style={[styles.dot, { backgroundColor: c.success }]}
                  />
                  <Text style={[styles.badgeText, { color: c.success }]}>
                    Online
                  </Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={[
                styles.editBtn,
                { backgroundColor: c.primary + "18", borderColor: c.primary + "30" },
              ]}
            >
              <Edit3 size={15} color={c.primary} strokeWidth={2} />
            </TouchableOpacity>
          </View>

          {/* Stats row */}
          <View
            style={[
              styles.statsRow,
              { borderTopColor: c.border },
            ]}
          >
            <View style={styles.statItem}>
              <View style={styles.statIconRow}>
                <Package size={13} color={c.primary} strokeWidth={2} />
                <Text style={[styles.statValue, { color: c.textPrimary }]}>
                  {driver?.totalDeliveries}
                </Text>
              </View>
              <Text style={[styles.statLabel, { color: c.textMuted }]}>
                  {t("profile.deliveries")}
                </Text>
            </View>

            <View
              style={[styles.statDivider, { backgroundColor: c.border }]}
            />

            <View style={styles.statItem}>
              <View style={styles.statIconRow}>
                <Star size={13} color="#F59E0B" strokeWidth={2} />
                <Text style={[styles.statValue, { color: c.textPrimary }]}>
                  {driver?.rating}
                </Text>
              </View>
              <Text style={[styles.statLabel, { color: c.textMuted }]}>
                Rating
              </Text>
            </View>

            <View
              style={[styles.statDivider, { backgroundColor: c.border }]}
            />

            <View style={styles.statItem}>
              <View style={styles.statIconRow}>
                <Truck size={13} color="#3B82F6" strokeWidth={2} />
                <Text
                  style={[styles.statValue, { color: c.textPrimary }]}
                  numberOfLines={1}
                >
                  {driver?.vehicleType}
                </Text>
              </View>
              <Text style={[styles.statLabel, { color: c.textMuted }]}>
                  {t("profile.vehicle")}
                </Text>
            </View>
          </View>
        </View>

        {/* Menu sections */}
        {menuSections.map((section) => (
          <View key={section.title} style={styles.menuSection}>
            <Text
              style={[styles.menuSectionTitle, { color: c.textMuted }]}
            >
              {section.title.toUpperCase()}
            </Text>

            <View
              style={[
                styles.menuCard,
                { backgroundColor: c.surface, borderColor: c.border },
              ]}
            >
              {section.items.map((item, idx) => (
                <View key={item.id}>
                  <TouchableOpacity
                    activeOpacity={item.isToggle ? 1 : 0.82}
                    style={styles.menuRow}
                    onPress={() =>
                      !item.isToggle && handleMenuTap(item.id)
                    }
                  >
                    <View
                      style={[
                        styles.menuIcon,
                        { backgroundColor: item.color + "18" },
                      ]}
                    >
                      <item.icon
                        size={17}
                        color={item.color}
                        strokeWidth={2}
                      />
                    </View>

                    <Text
                      style={[
                        styles.menuLabel,
                        {
                          color: item.danger ? c.danger : c.textPrimary,
                          flex: 1,
                        },
                      ]}
                    >
                      {item.label}
                    </Text>

                    {item.isToggle ? (
                      <Switch
                        value={item.toggleValue}
                        onValueChange={item.onToggle}
                        trackColor={{ false: c.border, true: c.primary + "80" }}
                        thumbColor={item.toggleValue ? c.primary : c.textMuted}
                        ios_backgroundColor={c.border}
                      />
                    ) : item.value ? (
                      <Text
                        style={[styles.menuValue, { color: c.textMuted }]}
                      >
                        {item.value}
                      </Text>
                    ) : (
                      !item.danger && (
                        <ChevronRight
                          size={16}
                          color={c.textMuted}
                          strokeWidth={2}
                        />
                      )
                    )}
                  </TouchableOpacity>

                  {idx < section.items.length - 1 && (
                    <View
                      style={[
                        styles.menuDivider,
                        { backgroundColor: c.borderMuted },
                      ]}
                    />
                  )}
                </View>
              ))}
            </View>
          </View>
        ))}

        <Text style={[styles.version, { color: c.textMuted }]}>
          {t("profile.version")}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
  },
  pageTitle: {
    fontSize: 24,
    fontFamily: "Poppins-SemiBold",
  },
  driverCard: {
    marginHorizontal: 20,
    borderRadius: 22,
    borderWidth: 1,
    marginBottom: 24,
    overflow: "hidden",
  },
  cardAccent: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 80,
  },
  driverInfo: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 18,
    gap: 14,
  },
  driverAvatar: {
    width: 64,
    height: 64,
    borderRadius: 20,
  },
  avatarFallback: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitials: {
    color: "#FFFFFF",
    fontSize: 22,
    fontFamily: "Poppins-Bold",
  },
  driverDetails: {
    flex: 1,
    paddingTop: 2,
  },
  driverName: {
    fontSize: 18,
    fontFamily: "Poppins-SemiBold",
    marginBottom: 2,
  },
  driverUsername: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Regular",
    marginBottom: 8,
  },
  badgeRow: {
    flexDirection: "row",
    gap: 6,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-SemiBold",
  },
  editBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  statsRow: {
    flexDirection: "row",
    borderTopWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  statItem: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  statIconRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  statValue: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk-SemiBold",
  },
  statLabel: {
    fontSize: 10,
    fontFamily: "SpaceGrotesk-Regular",
  },
  statDivider: {
    width: 1,
    height: 32,
  },
  menuSection: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  menuSectionTitle: {
    fontSize: 10,
    fontFamily: "SpaceGrotesk-SemiBold",
    letterSpacing: 1,
    marginBottom: 8,
    marginLeft: 4,
  },
  menuCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Medium",
  },
  menuValue: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Regular",
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 64,
    marginRight: 16,
  },
  version: {
    textAlign: "center",
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Regular",
    paddingBottom: 8,
  },
});
