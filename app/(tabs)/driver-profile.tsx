import { useTheme } from "@/context/ThemeContext";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Gauge,
  MapPin,
  Navigation,
  Phone,
  Radio,
  Route,
  Star,
  Truck,
} from "lucide-react-native";
import {
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

// Mock detailed driver data keyed by ID
const DRIVER_DETAILS: Record<
  string,
  {
    id: string;
    name: string;
    plate: string;
    avatar: string;
    status: "on_trip" | "online";
    phone: string;
    horseNumber: string;
    trailerNumber: string;
    vehicleType: string;
    rating: number;
    joinDate: string;
    journeysThisMonth: number;
    totalJourneys: number;
    hoursThisMonth: number;
    kmThisMonth: number;
    currentJourney: string | null;
    route: string;
    speed: number;
    recentJourneys: {
      id: string;
      title: string;
      from: string;
      to: string;
      date: string;
      status: "completed" | "active";
      km: string;
    }[];
  }
> = {
  "DRV-001": {
    id: "DRV-001",
    name: "Juma Mfinanga",
    plate: "HZ-2041",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop&crop=face",
    status: "on_trip",
    phone: "+255 712 345 678",
    horseNumber: "HZ-2041",
    trailerNumber: "TRL-7712",
    vehicleType: "Heavy Truck",
    rating: 4.8,
    joinDate: "Jan 2023",
    journeysThisMonth: 8,
    totalJourneys: 124,
    hoursThisMonth: 186,
    kmThisMonth: 3640,
    currentJourney: "JRNY-24031",
    route: "Dar → Dodoma",
    speed: 72,
    recentJourneys: [
      { id: "JRNY-24031", title: "Dar Express Supply Run", from: "Dar es Salaam", to: "Dodoma", date: "24 Apr 2026", status: "active", km: "455 km" },
      { id: "JRNY-24018", title: "Northern Corridor", from: "Moshi", to: "Arusha", date: "16 Apr 2026", status: "completed", km: "92 km" },
      { id: "JRNY-24009", title: "Lake Route Restock", from: "Dodoma", to: "Mwanza", date: "08 Apr 2026", status: "completed", km: "698 km" },
    ],
  },
  "DRV-002": {
    id: "DRV-002",
    name: "Neema Mushi",
    plate: "HZ-2079",
    avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&h=400&fit=crop&crop=face",
    status: "online",
    phone: "+255 713 456 789",
    horseNumber: "HZ-2079",
    trailerNumber: "TRL-7154",
    vehicleType: "Medium Truck",
    rating: 4.6,
    joinDate: "Mar 2022",
    journeysThisMonth: 5,
    totalJourneys: 98,
    hoursThisMonth: 112,
    kmThisMonth: 1820,
    currentJourney: null,
    route: "Arusha Yard",
    speed: 0,
    recentJourneys: [
      { id: "JRNY-24018", title: "Northern Corridor Dispatch", from: "Moshi", to: "Arusha", date: "16 Apr 2026", status: "completed", km: "92 km" },
      { id: "JRNY-24005", title: "Kilimanjaro Express", from: "Arusha", to: "Dar es Salaam", date: "04 Apr 2026", status: "completed", km: "628 km" },
    ],
  },
  "DRV-003": {
    id: "DRV-003",
    name: "Hassan Mzava",
    plate: "HZ-1933",
    avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&h=400&fit=crop&crop=face",
    status: "on_trip",
    phone: "+255 714 567 890",
    horseNumber: "HZ-1933",
    trailerNumber: "TRL-6988",
    vehicleType: "Heavy Truck",
    rating: 4.9,
    joinDate: "Jun 2021",
    journeysThisMonth: 10,
    totalJourneys: 210,
    hoursThisMonth: 240,
    kmThisMonth: 4980,
    currentJourney: "JRNY-24029",
    route: "Dodoma → Mwanza",
    speed: 85,
    recentJourneys: [
      { id: "JRNY-24029", title: "Lake Route Dispatch", from: "Dodoma", to: "Mwanza", date: "26 Apr 2026", status: "active", km: "698 km" },
      { id: "JRNY-24015", title: "Central Corridor", from: "Dar es Salaam", to: "Dodoma", date: "15 Apr 2026", status: "completed", km: "455 km" },
    ],
  },
  "DRV-004": {
    id: "DRV-004",
    name: "Amina Saleh",
    plate: "HZ-2103",
    avatar: "https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?w=400&h=400&fit=crop&crop=face",
    status: "on_trip",
    phone: "+255 715 678 901",
    horseNumber: "HZ-2103",
    trailerNumber: "TRL-7401",
    vehicleType: "Medium Truck",
    rating: 4.7,
    joinDate: "Sep 2022",
    journeysThisMonth: 7,
    totalJourneys: 76,
    hoursThisMonth: 155,
    kmThisMonth: 2240,
    currentJourney: "JRNY-24027",
    route: "Moshi → Arusha",
    speed: 60,
    recentJourneys: [
      { id: "JRNY-24027", title: "Moshi Arusha Run", from: "Moshi", to: "Arusha", date: "25 Apr 2026", status: "active", km: "92 km" },
      { id: "JRNY-24011", title: "Northern Supply", from: "Arusha", to: "Moshi", date: "11 Apr 2026", status: "completed", km: "92 km" },
    ],
  },
  "DRV-005": {
    id: "DRV-005",
    name: "Baraka Omari",
    plate: "HZ-1855",
    avatar: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&h=400&fit=crop&crop=face",
    status: "online",
    phone: "+255 716 789 012",
    horseNumber: "HZ-1855",
    trailerNumber: "TRL-6701",
    vehicleType: "Heavy Truck",
    rating: 4.5,
    joinDate: "Nov 2020",
    journeysThisMonth: 3,
    totalJourneys: 187,
    hoursThisMonth: 68,
    kmThisMonth: 980,
    currentJourney: null,
    route: "Dar es Salaam Depot",
    speed: 0,
    recentJourneys: [
      { id: "JRNY-24020", title: "Coastal Express", from: "Dar es Salaam", to: "Tanga", date: "20 Apr 2026", status: "completed", km: "358 km" },
    ],
  },
  "DRV-006": {
    id: "DRV-006",
    name: "Rehema Kilio",
    plate: "HZ-2211",
    avatar: "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=400&h=400&fit=crop&crop=face",
    status: "on_trip",
    phone: "+255 717 890 123",
    horseNumber: "HZ-2211",
    trailerNumber: "TRL-7899",
    vehicleType: "Heavy Truck",
    rating: 4.7,
    joinDate: "Feb 2023",
    journeysThisMonth: 6,
    totalJourneys: 52,
    hoursThisMonth: 134,
    kmThisMonth: 2148,
    currentJourney: "JRNY-24025",
    route: "Tanga → Dar",
    speed: 78,
    recentJourneys: [
      { id: "JRNY-24025", title: "Tanga Coastal Run", from: "Tanga", to: "Dar es Salaam", date: "25 Apr 2026", status: "active", km: "358 km" },
      { id: "JRNY-24012", title: "Dar Tanga Supply", from: "Dar es Salaam", to: "Tanga", date: "12 Apr 2026", status: "completed", km: "358 km" },
    ],
  },
};

export default function DriverProfileScreen() {
  const { colors, isDark } = useTheme();
  const c = colors;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string; driver?: string }>();

  const detail = DRIVER_DETAILS[params.id] ?? null;

  if (!detail) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: c.background }]} edges={["top"]}>
        <View style={styles.notFound}>
          <Text style={[styles.notFoundText, { color: c.textMuted }]}>Driver not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isOnTrip = detail.status === "on_trip";

  const stars = Array.from({ length: 5 }, (_, i) => i < Math.floor(detail.rating));

  return (
    <View style={[styles.safe, { backgroundColor: c.background }]}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      >
        {/* Hero section */}
        <View style={[styles.hero, { backgroundColor: isDark ? c.surface : "#F8FAFF" }]}>
          <View style={[styles.heroTopBar, { paddingTop: insets.top + 12 }]}>
            <TouchableOpacity
              onPress={() => router.back()}
              style={[styles.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]}
            >
              <ArrowLeft size={20} color={c.textPrimary} strokeWidth={2} />
            </TouchableOpacity>
            <Text style={[styles.heroTitle, { color: c.textPrimary }]}>Driver Profile</Text>
            <View style={{ width: 40 }} />
          </View>

          <View style={styles.heroBody}>
            <View style={styles.avatarContainer}>
              <Image source={{ uri: detail.avatar }} style={styles.heroAvatar} contentFit="cover" />
              <View
                style={[
                  styles.heroDot,
                  { backgroundColor: isOnTrip ? c.primary : "#22C55E", borderColor: isDark ? c.surface : "#F8FAFF" },
                ]}
              />
            </View>

            <Text style={[styles.heroName, { color: c.textPrimary }]}>{detail.name}</Text>
            <Text style={[styles.heroSub, { color: c.textMuted }]}>{detail.vehicleType} · {detail.plate}</Text>

            {/* Star rating */}
            <View style={styles.ratingRow}>
              {stars.map((filled, i) => (
                <Star key={i} size={14} color={filled ? "#F59E0B" : c.border} fill={filled ? "#F59E0B" : "none"} strokeWidth={1.5} />
              ))}
              <Text style={[styles.ratingText, { color: c.textSecondary }]}>{detail.rating}</Text>
            </View>

            {/* Status + live badge */}
            <View style={styles.heroStatusRow}>
              {isOnTrip ? (
                <View style={[styles.heroLiveBadge, { backgroundColor: c.primary + "18", borderColor: c.primary + "30" }]}>
                  <Radio size={11} color={c.primary} strokeWidth={2.5} />
                  <Text style={[styles.heroBadgeText, { color: c.primary }]}>On Trip · {detail.speed} km/h</Text>
                </View>
              ) : (
                <View style={[styles.heroLiveBadge, { backgroundColor: "#22C55E18", borderColor: "#22C55E30" }]}>
                  <View style={styles.onlineDot} />
                  <Text style={[styles.heroBadgeText, { color: "#22C55E" }]}>Online · Ready</Text>
                </View>
              )}
              <Text style={[styles.joinDate, { color: c.textMuted }]}>Since {detail.joinDate}</Text>
            </View>
          </View>
        </View>

        <View style={styles.body}>
          {/* Quick actions */}
          <View style={styles.actions}>
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: c.primary }]}>
              <Phone size={18} color="#FFF" strokeWidth={2} />
              <Text style={styles.actionText}>Call</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: c.surface, borderColor: c.border, borderWidth: 1 }]}>
              <Navigation size={18} color={c.primary} strokeWidth={2} />
              <Text style={[styles.actionText, { color: c.primary }]}>Track</Text>
            </TouchableOpacity>
          </View>

          {/* Stats grid */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>This Month</Text>
          </View>
          <View style={styles.statsGrid}>
            {[
              { label: "Journeys", value: String(detail.journeysThisMonth), icon: Route, color: "#F97316" },
              { label: "Hours", value: `${detail.hoursThisMonth}h`, icon: Clock, color: "#3B82F6" },
              { label: "Km Driven", value: `${detail.kmThisMonth.toLocaleString()}`, icon: Gauge, color: "#8B5CF6" },
              { label: "All Time", value: String(detail.totalJourneys), icon: CheckCircle2, color: "#22C55E" },
            ].map(({ label, value, icon: Icon, color }) => (
              <View key={label} style={[styles.statCard, { backgroundColor: c.surface, borderColor: c.border }]}>
                <View style={[styles.statIcon, { backgroundColor: color + "18" }]}>
                  <Icon size={15} color={color} strokeWidth={2} />
                </View>
                <Text style={[styles.statValue, { color: c.textPrimary }]}>{value}</Text>
                <Text style={[styles.statLabel, { color: c.textMuted }]}>{label}</Text>
              </View>
            ))}
          </View>

          {/* Vehicle details */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>Vehicle</Text>
          </View>
          <View style={[styles.detailCard, { backgroundColor: c.surface, borderColor: c.border }]}>
            {[
              { label: "Horse Number", value: detail.horseNumber, icon: Truck },
              { label: "Trailer Number", value: detail.trailerNumber, icon: Truck },
              { label: "Vehicle Type", value: detail.vehicleType, icon: Truck },
              { label: "Phone", value: detail.phone, icon: Phone },
            ].map(({ label, value, icon: Icon }, i, arr) => (
              <View
                key={label}
                style={[
                  styles.detailRow,
                  i < arr.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
                ]}
              >
                <View style={[styles.detailIcon, { backgroundColor: c.surfaceMuted }]}>
                  <Icon size={14} color={c.primary} strokeWidth={2} />
                </View>
                <View style={styles.detailInfo}>
                  <Text style={[styles.detailLabel, { color: c.textMuted }]}>{label}</Text>
                  <Text style={[styles.detailValue, { color: c.textPrimary }]}>{value}</Text>
                </View>
              </View>
            ))}
          </View>

          {/* Current journey */}
          {detail.currentJourney && (
            <>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>Active Journey</Text>
                <View style={[styles.activePill, { backgroundColor: c.primary + "18" }]}>
                  <Radio size={10} color={c.primary} strokeWidth={2.5} />
                  <Text style={[styles.activePillText, { color: c.primary }]}>LIVE</Text>
                </View>
              </View>
              <View style={[styles.detailCard, { backgroundColor: c.primary + "08", borderColor: c.primary + "30" }]}>
                <Text style={[styles.journeyId, { color: c.primary }]}>{detail.currentJourney}</Text>
                <View style={styles.journeyRouteRow}>
                  <MapPin size={13} color={c.primary} strokeWidth={2} />
                  <Text style={[styles.journeyRouteText, { color: c.textPrimary }]}>{detail.route}</Text>
                </View>
                <Text style={[styles.journeySpeed, { color: c.textMuted }]}>{detail.speed} km/h · In Transit</Text>
              </View>
            </>
          )}

          {/* Recent journeys */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>Recent Journeys</Text>
            <View style={[styles.countPill, { backgroundColor: c.surfaceMuted }]}>
              <Text style={[styles.countPillText, { color: c.textMuted }]}>{detail.recentJourneys.length}</Text>
            </View>
          </View>
          <View style={[styles.detailCard, { backgroundColor: c.surface, borderColor: c.border }]}>
            {detail.recentJourneys.map((j, i, arr) => (
              <View
                key={j.id}
                style={[
                  styles.journeyRow,
                  i < arr.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
                ]}
              >
                <View style={[styles.journeyDot, { backgroundColor: j.status === "active" ? c.primary : c.success }]} />
                <View style={styles.journeyInfo}>
                  <Text style={[styles.journeyTitle, { color: c.textPrimary }]} numberOfLines={1}>
                    {j.title}
                  </Text>
                  <Text style={[styles.journeyMeta, { color: c.textMuted }]}>
                    {j.from} → {j.to} · {j.km}
                  </Text>
                  <View style={styles.journeyBottom}>
                    <Calendar size={10} color={c.textMuted} strokeWidth={2} />
                    <Text style={[styles.journeyDate, { color: c.textMuted }]}>{j.date}</Text>
                  </View>
                </View>
                <View
                  style={[
                    styles.journeyStatus,
                    { backgroundColor: j.status === "active" ? c.primary + "18" : c.success + "18" },
                  ]}
                >
                  <Text
                    style={[
                      styles.journeyStatusText,
                      { color: j.status === "active" ? c.primary : c.success },
                    ]}
                  >
                    {j.status === "active" ? "Active" : "Done"}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  notFound: { flex: 1, alignItems: "center", justifyContent: "center" },
  notFoundText: { fontSize: 16, fontFamily: "SpaceGrotesk-Regular" },

  // Hero
  hero: { paddingBottom: 28 },
  heroTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitle: { fontSize: 17, fontFamily: "Poppins-SemiBold" },
  heroBody: { alignItems: "center", paddingHorizontal: 20 },
  avatarContainer: { position: "relative", marginBottom: 14 },
  heroAvatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 3,
    borderColor: "rgba(249,115,22,0.3)",
  },
  heroDot: {
    position: "absolute",
    bottom: 4,
    right: 4,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2.5,
  },
  heroName: { fontSize: 22, fontFamily: "Poppins-Bold", marginBottom: 4, textAlign: "center" },
  heroSub: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular", marginBottom: 10 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 3, marginBottom: 12 },
  ratingText: { fontSize: 13, fontFamily: "SpaceGrotesk-SemiBold", marginLeft: 4 },
  heroStatusRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  heroLiveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  heroBadgeText: { fontSize: 12, fontFamily: "SpaceGrotesk-SemiBold" },
  onlineDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#22C55E" },
  joinDate: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular" },

  // Body
  body: { padding: 20, gap: 0 },

  // Quick actions
  actions: { flexDirection: "row", gap: 12, marginBottom: 24 },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 16,
    paddingVertical: 14,
  },
  actionText: { color: "#FFF", fontSize: 14, fontFamily: "Poppins-SemiBold" },

  // Section header
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    marginTop: 8,
  },
  sectionTitle: { fontSize: 17, fontFamily: "Poppins-SemiBold" },
  activePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  activePillText: { fontSize: 10, fontFamily: "SpaceGrotesk-Bold", letterSpacing: 0.6 },
  countPill: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 },
  countPillText: { fontSize: 12, fontFamily: "SpaceGrotesk-SemiBold" },

  // Stats
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 20 },
  statCard: {
    width: "47.5%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  statIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  statValue: { fontSize: 18, fontFamily: "Poppins-Bold" },
  statLabel: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular" },

  // Detail card
  detailCard: { borderRadius: 18, borderWidth: 1, overflow: "hidden", marginBottom: 20 },
  detailRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  detailIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  detailInfo: { flex: 1 },
  detailLabel: { fontSize: 10, fontFamily: "SpaceGrotesk-Regular", letterSpacing: 0.5, marginBottom: 2 },
  detailValue: { fontSize: 14, fontFamily: "SpaceGrotesk-SemiBold" },

  // Active journey
  journeyId: { fontSize: 15, fontFamily: "Poppins-SemiBold", paddingHorizontal: 14, paddingTop: 14 },
  journeyRouteRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, marginTop: 4 },
  journeyRouteText: { fontSize: 13, fontFamily: "SpaceGrotesk-SemiBold" },
  journeySpeed: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", paddingHorizontal: 14, paddingBottom: 14, marginTop: 4 },

  // Recent journeys
  journeyRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  journeyDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  journeyInfo: { flex: 1 },
  journeyTitle: { fontSize: 13, fontFamily: "SpaceGrotesk-SemiBold", marginBottom: 2 },
  journeyMeta: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular", marginBottom: 4 },
  journeyBottom: { flexDirection: "row", alignItems: "center", gap: 4 },
  journeyDate: { fontSize: 10, fontFamily: "SpaceGrotesk-Regular" },
  journeyStatus: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  journeyStatusText: { fontSize: 10, fontFamily: "SpaceGrotesk-SemiBold", textTransform: "uppercase", letterSpacing: 0.4 },
});
