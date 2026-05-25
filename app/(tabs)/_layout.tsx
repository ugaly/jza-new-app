import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import { Redirect, Tabs } from "expo-router";
import { LayoutDashboard, Home, Map, MapPin, Menu, User } from "lucide-react-native";
import { Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type TabIconProps = {
  color: string;
  focused: boolean;
  icon: React.ElementType;
};

function TabIcon({ color, focused, icon: Icon }: TabIconProps) {
  return (
    <View
      style={[
        styles.iconWrapper,
        focused && { backgroundColor: "rgba(249,115,22,0.14)" },
      ]}
    >
      <Icon
        size={22}
        color={focused ? "#F97316" : color}
        strokeWidth={focused ? 2.5 : 1.8}
      />
    </View>
  );
}

export default function TabsLayout() {
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const { isOwner, isAuthenticated, isInitializing } = useAuth();
  const insets = useSafeAreaInsets();

  if (!isInitializing && !isAuthenticated) {
    return <Redirect href="/login" />;
  }

  const bottomInset = insets.bottom;
  const TAB_BASE_HEIGHT = Platform.OS === "ios" ? 60 : 56;
  const tabBarHeight = TAB_BASE_HEIGHT + bottomInset;

  // null  → hidden from tab bar
  // undefined → visible (default)
  const driverOnly = isOwner ? null : undefined;
  const bossOnly   = isOwner ? undefined : null;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: isDark ? colors.surface : "#FFFFFF",
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: tabBarHeight,
          paddingBottom: bottomInset + (Platform.OS === "ios" ? 4 : 6),
          paddingTop: 8,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: isDark ? 0.3 : 0.06,
          shadowRadius: 12,
          elevation: 12,
        },
        tabBarActiveTintColor: "#F97316",
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: {
          fontSize: 11,
          fontFamily: "SpaceGrotesk-Medium",
          marginTop: 2,
        },
        tabBarHideOnKeyboard: true,
      }}
    >
      {/* ── DRIVER: Home ─────────────────────────────────────────────────── */}
      <Tabs.Screen
        name="index"
        options={{
          href: driverOnly,
          title: t("tabs.home"),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} icon={Home} />
          ),
        }}
      />

      {/* ── BOSS: Dashboard ──────────────────────────────────────────────── */}
      <Tabs.Screen
        name="boss"
        options={{
          href: bossOnly,
          title: t("tabs.dashboard"),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} icon={LayoutDashboard} />
          ),
        }}
      />

      {/* ── SHARED: Menu ─────────────────────────────────────────────────── */}
      <Tabs.Screen
        name="menu"
        options={{
          title: t("tabs.menu"),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} icon={Menu} />
          ),
        }}
      />

      {/* ── DRIVER: Location ─────────────────────────────────────────────── */}
      <Tabs.Screen
        name="location"
        options={{
          href: driverOnly,
          title: t("tabs.location"),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} icon={MapPin} />
          ),
        }}
      />

      {/* ── BOSS: Fleet Map ──────────────────────────────────────────────── */}
      <Tabs.Screen
        name="boss-location"
        options={{
          href: bossOnly,
          title: t("tabs.fleet_map"),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} icon={Map} />
          ),
        }}
      />

      {/* ── SHARED: Profile ──────────────────────────────────────────────── */}
      <Tabs.Screen
        name="profile"
        options={{
          title: t("tabs.profile"),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} icon={User} />
          ),
        }}
      />

      {/* ── Hidden routes (accessible programmatically, not in tab bar) ─── */}
      <Tabs.Screen name="home"           options={{ href: null }} />
      <Tabs.Screen name="messages"       options={{ href: null }} />
      <Tabs.Screen name="journeys"       options={{ href: null }} />
      <Tabs.Screen name="journey-details" options={{ href: null }} />
      <Tabs.Screen name="driver-profile" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrapper: {
    width: 40,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
});
