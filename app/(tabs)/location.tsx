import {
  ChevronRight,
  Clock,
  Crosshair,
  Layers,
  MapPin,
  Navigation,
  Phone,
  Radio,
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
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";

const ROUTE_STEPS = [
  {
    id: 1,
    label: "Warehouse A, Los Angeles, CA",
    time: "12 Jan, 08:00 AM",
    done: true,
  },
  {
    id: 2,
    label: "Checkpoint — Barstow, CA",
    time: "12 Jan, 11:30 AM",
    done: true,
  },
  {
    id: 3,
    label: "In Transit — Arizona State Line",
    time: "12 Jan, 03:15 PM",
    done: true,
  },
  {
    id: 4,
    label: "Current — Near Tucson, AZ",
    time: "Now",
    done: false,
    active: true,
  },
  {
    id: 5,
    label: "Central Logistics Hub, Dallas, TX",
    time: "Est. 26 Jan",
    done: false,
  },
];

export default function LocationScreen() {
  const { colors, isDark } = useTheme();
  const { driver } = useAuth();
  const c = colors;

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: c.background }]}
      edges={["top"]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.pageTitle, { color: c.textPrimary }]}>
              Live Tracking
            </Text>
            <Text style={[styles.pageSubtitle, { color: c.textSecondary }]}>
              ORD-123456789 · In Transit
            </Text>
          </View>
          <View
            style={[
              styles.liveChip,
              { backgroundColor: c.success + "20", borderColor: c.success + "40" },
            ]}
          >
            <Radio size={12} color={c.success} strokeWidth={2.5} />
            <Text style={[styles.liveText, { color: c.success }]}>LIVE</Text>
          </View>
        </View>

        {/* Map placeholder */}
        <View
          style={[
            styles.mapContainer,
            { backgroundColor: isDark ? c.surfaceMuted : "#E8EBF5" },
          ]}
        >
          {/* Stylized map grid */}
          <View style={styles.mapGrid}>
            {Array.from({ length: 8 }).map((_, i) => (
              <View
                key={i}
                style={[
                  styles.mapGridLine,
                  { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.05)" },
                ]}
              />
            ))}
          </View>
          <View style={styles.mapGridH}>
            {Array.from({ length: 6 }).map((_, i) => (
              <View
                key={i}
                style={[
                  styles.mapGridLineH,
                  { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.05)" },
                ]}
              />
            ))}
          </View>

          {/* Route line */}
          <View style={styles.routeLine} />

          {/* Truck marker */}
          <View style={styles.truckMarker}>
            <View style={[styles.truckPulse, { borderColor: c.primary }]} />
            <View style={[styles.truckDot, { backgroundColor: c.primary }]}>
              <Truck size={14} color="#FFFFFF" strokeWidth={2} />
            </View>
          </View>

          {/* Destination */}
          <View style={[styles.destMarker, { backgroundColor: c.danger }]}>
            <MapPin size={14} color="#FFFFFF" strokeWidth={2.5} />
          </View>

          {/* Map controls */}
          <View
            style={[
              styles.mapControls,
              { backgroundColor: isDark ? c.surface : "#FFFFFF" },
            ]}
          >
            <TouchableOpacity style={styles.mapBtn}>
              <Crosshair size={18} color={c.textSecondary} strokeWidth={1.8} />
            </TouchableOpacity>
            <View style={[styles.mapBtnDivider, { backgroundColor: c.border }]} />
            <TouchableOpacity style={styles.mapBtn}>
              <Layers size={18} color={c.textSecondary} strokeWidth={1.8} />
            </TouchableOpacity>
          </View>

          {/* Status chip on map */}
          <View style={[styles.mapStatusChip, { backgroundColor: c.primary }]}>
            <Text style={styles.mapStatusText}>In Transit</Text>
          </View>
        </View>

        {/* Order detail card */}
        <View
          style={[
            styles.detailCard,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          <Text style={[styles.orderId, { color: c.textPrimary }]}>
            ORD-123456789
          </Text>

          <View style={styles.routeSummary}>
            <View style={styles.routePoint}>
              <Text style={[styles.routePointLabel, { color: c.textMuted }]}>
                From
              </Text>
              <Text style={[styles.routePointValue, { color: c.textPrimary }]}>
                Warehouse A
              </Text>
              <Text style={[styles.routePointSub, { color: c.textSecondary }]}>
                123 Industrial Park, Los Angeles, CA 90001
              </Text>
            </View>

            <View
              style={[styles.routeDivider, { backgroundColor: c.border }]}
            />

            <View style={styles.routePoint}>
              <Text style={[styles.routePointLabel, { color: c.textMuted }]}>
                To
              </Text>
              <Text style={[styles.routePointValue, { color: c.textPrimary }]}>
                Central Logistics Hub
              </Text>
              <Text style={[styles.routePointSub, { color: c.textSecondary }]}>
                101 Commerce Drive, Dallas, TX 75201
              </Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Clock size={13} color={c.textMuted} strokeWidth={2} />
              <View>
                <Text style={[styles.metaLabel, { color: c.textMuted }]}>
                  Placed by
                </Text>
                <Text style={[styles.metaValue, { color: c.textPrimary }]}>
                  12 Jan, 2025
                </Text>
              </View>
            </View>
            <View style={[styles.metaDivider, { backgroundColor: c.border }]} />
            <View style={styles.metaItem}>
              <Navigation size={13} color={c.textMuted} strokeWidth={2} />
              <View>
                <Text style={[styles.metaLabel, { color: c.textMuted }]}>
                  Estimated
                </Text>
                <Text style={[styles.metaValue, { color: c.textPrimary }]}>
                  26 Jan, 2025
                </Text>
              </View>
            </View>
          </View>

          {/* Delivery partner */}
          <View
            style={[
              styles.partnerRow,
              { backgroundColor: isDark ? c.surfaceMuted : "#F4F6FA", borderColor: c.border },
            ]}
          >
            <View
              style={[
                styles.partnerAvatar,
                { backgroundColor: c.primary },
              ]}
            >
              <Text style={styles.partnerInitial}>MJ</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.partnerLabel, { color: c.textMuted }]}>
                Delivery Partner
              </Text>
              <Text style={[styles.partnerName, { color: c.textPrimary }]}>
                {driver?.name ?? "Michael Johnson"}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.callBtn, { backgroundColor: c.primary }]}
            >
              <Phone size={15} color="#FFFFFF" strokeWidth={2} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Route timeline */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>
            Journey Timeline
          </Text>

          {ROUTE_STEPS.map((step, idx) => (
            <View key={step.id} style={styles.timelineItem}>
              <View style={styles.timelineLeft}>
                <View
                  style={[
                    styles.timelineDot,
                    step.active
                      ? { backgroundColor: c.primary, borderColor: c.primary }
                      : step.done
                        ? { backgroundColor: c.success, borderColor: c.success }
                        : { backgroundColor: "transparent", borderColor: c.border },
                  ]}
                >
                  {step.active && (
                    <View style={styles.timelineDotInner} />
                  )}
                </View>
                {idx < ROUTE_STEPS.length - 1 && (
                  <View
                    style={[
                      styles.timelineLine,
                      {
                        backgroundColor: step.done
                          ? c.success
                          : c.border,
                      },
                    ]}
                  />
                )}
              </View>
              <View style={styles.timelineContent}>
                <Text
                  style={[
                    styles.timelineLabel,
                    {
                      color: step.active
                        ? c.primary
                        : step.done
                          ? c.textPrimary
                          : c.textMuted,
                      fontFamily: step.active
                        ? "SpaceGrotesk-SemiBold"
                        : "SpaceGrotesk-Regular",
                    },
                  ]}
                >
                  {step.label}
                </Text>
                <Text style={[styles.timelineTime, { color: c.textMuted }]}>
                  {step.time}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* Live Tracking CTA */}
        <View style={styles.ctaSection}>
          <TouchableOpacity
            style={[styles.ctaButton, { backgroundColor: c.primary }]}
            activeOpacity={0.88}
          >
            <Navigation size={18} color="#FFFFFF" strokeWidth={2.5} />
            <Text style={styles.ctaText}>Open Navigation</Text>
            <ChevronRight size={18} color="#FFFFFF" strokeWidth={2.5} />
          </TouchableOpacity>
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
    paddingTop: 16,
    paddingBottom: 16,
  },
  pageTitle: {
    fontSize: 22,
    fontFamily: "Poppins-SemiBold",
    marginBottom: 2,
  },
  pageSubtitle: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Regular",
  },
  liveChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  liveText: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Bold",
    letterSpacing: 0.8,
  },
  mapContainer: {
    marginHorizontal: 20,
    borderRadius: 20,
    height: 220,
    marginBottom: 16,
    overflow: "hidden",
    position: "relative",
  },
  mapGrid: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: "row",
    justifyContent: "space-around",
  },
  mapGridLine: {
    width: 1,
    flex: 1,
    height: "100%",
    marginHorizontal: 20,
  },
  mapGridH: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: "column",
    justifyContent: "space-around",
  },
  mapGridLineH: {
    height: 1,
    width: "100%",
    marginVertical: 16,
  },
  routeLine: {
    position: "absolute",
    left: "20%",
    right: "25%",
    top: "45%",
    height: 3,
    backgroundColor: "#F97316",
    borderRadius: 2,
    opacity: 0.7,
  },
  truckMarker: {
    position: "absolute",
    left: "52%",
    top: "38%",
    alignItems: "center",
    justifyContent: "center",
  },
  truckPulse: {
    position: "absolute",
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    opacity: 0.3,
  },
  truckDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 6,
  },
  destMarker: {
    position: "absolute",
    right: "22%",
    top: "35%",
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  mapControls: {
    position: "absolute",
    right: 12,
    bottom: 12,
    borderRadius: 12,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  mapBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  mapBtnDivider: {
    height: 1,
    marginHorizontal: 8,
  },
  mapStatusChip: {
    position: "absolute",
    top: 12,
    left: 12,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  mapStatusText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontFamily: "SpaceGrotesk-SemiBold",
  },
  detailCard: {
    marginHorizontal: 20,
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    marginBottom: 20,
  },
  orderId: {
    fontSize: 18,
    fontFamily: "Poppins-SemiBold",
    marginBottom: 16,
  },
  routeSummary: {
    marginBottom: 16,
  },
  routePoint: {
    marginBottom: 4,
  },
  routePointLabel: {
    fontSize: 10,
    fontFamily: "SpaceGrotesk-Regular",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  routePointValue: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk-SemiBold",
    marginBottom: 1,
  },
  routePointSub: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Regular",
    marginBottom: 12,
  },
  routeDivider: {
    height: 1,
    marginBottom: 12,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    gap: 16,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    flex: 1,
  },
  metaLabel: {
    fontSize: 10,
    fontFamily: "SpaceGrotesk-Regular",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  metaValue: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Medium",
  },
  metaDivider: {
    width: 1,
    height: 32,
  },
  partnerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  partnerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  partnerInitial: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: "Poppins-Bold",
  },
  partnerLabel: {
    fontSize: 10,
    fontFamily: "SpaceGrotesk-Regular",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  partnerName: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk-SemiBold",
  },
  callBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: "Poppins-SemiBold",
    marginBottom: 16,
  },
  timelineItem: {
    flexDirection: "row",
    gap: 12,
    minHeight: 60,
  },
  timelineLeft: {
    alignItems: "center",
    width: 20,
  },
  timelineDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  timelineDotInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#FFFFFF",
  },
  timelineLine: {
    width: 2,
    flex: 1,
    marginTop: 4,
    marginBottom: 4,
    borderRadius: 1,
  },
  timelineContent: {
    flex: 1,
    paddingBottom: 16,
  },
  timelineLabel: {
    fontSize: 13,
    marginBottom: 2,
  },
  timelineTime: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Regular",
  },
  ctaSection: {
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  ctaButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 16,
    paddingVertical: 16,
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 8,
  },
  ctaText: {
    flex: 1,
    textAlign: "center",
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: "Poppins-SemiBold",
  },
});
