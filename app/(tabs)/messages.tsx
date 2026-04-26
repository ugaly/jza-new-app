import { Image } from "expo-image";
import {
  FileText,
  HelpCircle,
  MessageCircle,
  Phone,
  Search,
  Send,
  Settings,
  UserCheck,
} from "lucide-react-native";
import { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";

const CONVERSATIONS = [
  {
    id: 1,
    name: "Dispatch Center",
    avatar: null,
    initials: "DC",
    avatarColor: "#3B82F6",
    lastMessage: "Route update sent. Check I-10 W detour.",
    time: "10m",
    unread: 2,
    online: true,
  },
  {
    id: 2,
    name: "Sarah Mitchell",
    avatar: "https://randomuser.me/api/portraits/women/44.jpg",
    initials: "SM",
    avatarColor: "#8B5CF6",
    lastMessage: "Package confirmed at pickup.",
    time: "45m",
    unread: 0,
    online: true,
  },
  {
    id: 3,
    name: "Fleet Manager",
    avatar: null,
    initials: "FM",
    avatarColor: "#22C55E",
    lastMessage: "Vehicle service reminder: due in 3 days.",
    time: "2h",
    unread: 1,
    online: false,
  },
  {
    id: 4,
    name: "James Porter",
    avatar: "https://randomuser.me/api/portraits/men/55.jpg",
    initials: "JP",
    avatarColor: "#F97316",
    lastMessage: "Can you confirm ETA for ORD-567890?",
    time: "Yesterday",
    unread: 0,
    online: false,
  },
  {
    id: 5,
    name: "Support Team",
    avatar: null,
    initials: "ST",
    avatarColor: "#EF4444",
    lastMessage: "Your ticket #4521 has been resolved.",
    time: "2d",
    unread: 0,
    online: true,
  },
];


export default function MessagesScreen() {
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const c = colors;

  const QUICK_ACTIONS = [
    { id: 1, label: t("messages.report_issue"), icon: HelpCircle, color: "#EF4444" },
    { id: 2, label: t("messages.call_dispatch"), icon: Phone, color: "#22C55E" },
    { id: 3, label: t("messages.documents"), icon: FileText, color: "#3B82F6" },
    { id: 4, label: t("messages.assign_trip"), icon: UserCheck, color: "#F97316" },
  ];

  const filtered = CONVERSATIONS.filter((conv) =>
    conv.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: c.background }]}
      edges={["top"]}
    >
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.title, { color: c.textPrimary }]}>{t("messages.title")}</Text>
        <TouchableOpacity
          style={[
            styles.headerBtn,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          <Settings size={18} color={c.textSecondary} strokeWidth={1.8} />
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={styles.searchWrapper}>
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: isDark ? c.surface : "#FFFFFF",
              borderColor: searchFocused ? c.primary : c.border,
            },
          ]}
        >
          <Search
            size={17}
            color={searchFocused ? c.primary : c.textMuted}
            strokeWidth={2}
          />
          <TextInput
            style={[styles.searchInput, { color: c.textPrimary }]}
            placeholder={t("messages.search_placeholder")}
            placeholderTextColor={c.textMuted}
            value={search}
            onChangeText={setSearch}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Text style={[{ color: c.textMuted, fontSize: 18 }]}>×</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        {/* Quick actions */}
        <View style={styles.quickSection}>
          <Text
            style={[styles.sectionTitle, { color: c.textSecondary }]}
          >
            {t("messages.quick_actions")}
          </Text>
          <View style={styles.quickGrid}>
            {QUICK_ACTIONS.map(({ id, label, icon: Icon, color }) => (
              <TouchableOpacity
                key={id}
                activeOpacity={0.82}
                style={[
                  styles.quickCard,
                  { backgroundColor: c.surface, borderColor: c.border },
                ]}
              >
                <View
                  style={[
                    styles.quickIcon,
                    { backgroundColor: color + "18" },
                  ]}
                >
                  <Icon size={20} color={color} strokeWidth={2} />
                </View>
                <Text
                  style={[styles.quickLabel, { color: c.textSecondary }]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Conversations */}
        <View style={styles.convoSection}>
          <Text
            style={[styles.sectionTitle, { color: c.textSecondary }]}
          >
            {t("messages.recent_chats")}
          </Text>

          {filtered.map((conv) => (
            <TouchableOpacity
              key={conv.id}
              activeOpacity={0.85}
              style={[
                styles.convoRow,
                { borderBottomColor: c.border },
              ]}
            >
              <View style={styles.convoAvatarWrap}>
                {conv.avatar ? (
                  <Image
                    source={{ uri: conv.avatar }}
                    style={styles.convoAvatar}
                    contentFit="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.convoAvatarFallback,
                      { backgroundColor: conv.avatarColor },
                    ]}
                  >
                    <Text style={styles.convoInitials}>
                      {conv.initials}
                    </Text>
                  </View>
                )}
                {conv.online && (
                  <View
                    style={[
                      styles.onlineDot,
                      {
                        backgroundColor: c.success,
                        borderColor: c.background,
                      },
                    ]}
                  />
                )}
              </View>

              <View style={styles.convoBody}>
                <View style={styles.convoTopRow}>
                  <Text
                    style={[styles.convoName, { color: c.textPrimary }]}
                  >
                    {conv.name}
                  </Text>
                  <Text
                    style={[styles.convoTime, { color: c.textMuted }]}
                  >
                    {conv.time}
                  </Text>
                </View>
                <View style={styles.convoBottomRow}>
                  <Text
                    style={[
                      styles.convoMsg,
                      {
                        color: conv.unread > 0
                          ? c.textPrimary
                          : c.textSecondary,
                        fontFamily: conv.unread > 0
                          ? "SpaceGrotesk-Medium"
                          : "SpaceGrotesk-Regular",
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {conv.lastMessage}
                  </Text>
                  {conv.unread > 0 && (
                    <View
                      style={[
                        styles.unreadBadge,
                        { backgroundColor: c.primary },
                      ]}
                    >
                      <Text style={styles.unreadText}>{conv.unread}</Text>
                    </View>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          ))}

          {filtered.length === 0 && (
            <View style={styles.emptyState}>
              <MessageCircle size={36} color={c.textMuted} strokeWidth={1.5} />
              <Text style={[styles.emptyText, { color: c.textMuted }]}>
                {t("messages.no_conversations")}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Compose FAB */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: c.primary }]}
        activeOpacity={0.88}
      >
        <Send size={20} color="#FFFFFF" strokeWidth={2.5} />
      </TouchableOpacity>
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
    paddingTop: 16,
    paddingBottom: 8,
  },
  title: {
    fontSize: 24,
    fontFamily: "Poppins-SemiBold",
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  searchWrapper: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Regular",
  },
  quickSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-SemiBold",
    letterSpacing: 1,
    marginBottom: 12,
  },
  quickGrid: {
    flexDirection: "row",
    gap: 10,
  },
  quickCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    alignItems: "center",
    gap: 8,
  },
  quickIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  quickLabel: {
    fontSize: 10,
    fontFamily: "SpaceGrotesk-Medium",
    textAlign: "center",
  },
  convoSection: {
    paddingHorizontal: 20,
  },
  convoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  convoAvatarWrap: {
    position: "relative",
  },
  convoAvatar: {
    width: 50,
    height: 50,
    borderRadius: 16,
  },
  convoAvatarFallback: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  convoInitials: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "Poppins-Bold",
  },
  onlineDot: {
    position: "absolute",
    bottom: 1,
    right: 1,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  convoBody: {
    flex: 1,
  },
  convoTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  convoName: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk-SemiBold",
  },
  convoTime: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Regular",
  },
  convoBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  convoMsg: {
    fontSize: 13,
    flex: 1,
    marginRight: 8,
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  unreadText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Bold",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 40,
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Regular",
  },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 20,
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 14,
    elevation: 10,
  },
});
