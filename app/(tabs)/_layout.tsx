import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import { Tabs } from "expo-router";
import { Home, MapPin, Menu, User } from "lucide-react-native";
import { Platform, StyleSheet, View } from "react-native";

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

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: isDark ? colors.surface : "#FFFFFF",
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: Platform.OS === "ios" ? 84 : 64,
          paddingBottom: Platform.OS === "ios" ? 24 : 8,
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
      <Tabs.Screen
        name="index"
        options={{
          title: t("tabs.home"),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} icon={Home} />
          ),
        }}
      />
      <Tabs.Screen
        name="menu"
        options={{
          title: t("tabs.menu"),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} icon={Menu} />
          ),
        }}
      />
      <Tabs.Screen
        name="home"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="boss"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="messages"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="journeys"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="journey-details"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="location"
        options={{
          title: t("tabs.location"),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} icon={MapPin} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("tabs.profile"),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} icon={User} />
          ),
        }}
      />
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
