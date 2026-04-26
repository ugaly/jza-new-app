import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
    ArrowRightLeft,
    CalendarRange,
    CircleDollarSign,
    Droplets,
    Map,
    MapPin,
    Plus,
    Truck,
    UserRound,
} from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const FILTERS = ["currentMonth", "active", "completed"] as const;

type JourneyFilter = (typeof FILTERS)[number];
type JourneyStatus = "active" | "completed";
type JourneyTripType = "go" | "return";

type Journey = {
  id: string;
  title: string;
  from: string;
  to: string;
  status: JourneyStatus;
  tripType: JourneyTripType;
  startDate: string;
  driverName: string;
  horseNumber: string;
  trailerNumber: string;
  load: string;
  estimatedKm: string;
  estimatedLitres: string;
  price: string;
  returnPrice?: string;
  note: string;
};

const INITIAL_JOURNEYS: Journey[] = [
  {
    id: "JRNY-24031",
    title: "Dar Express Supply Run",
    from: "Dar es Salaam Depot",
    to: "Dodoma Distribution Hub",
    status: "active",
    tripType: "go",
    startDate: "2026-04-24",
    driverName: "Juma Mfinanga",
    horseNumber: "HZ-2041",
    trailerNumber: "TRL-7712",
    load: "18 pallets",
    estimatedKm: "455 km",
    estimatedLitres: "240 L",
    price: "$1,450",
    note: "Priority retail stock with same-day unload window.",
  },
  {
    id: "JRNY-24018",
    title: "Northern Corridor Dispatch",
    from: "Moshi Cargo Point",
    to: "Arusha Main Yard",
    status: "completed",
    tripType: "go",
    startDate: "2026-04-16",
    driverName: "Neema Mushi",
    horseNumber: "HZ-2079",
    trailerNumber: "TRL-7154",
    load: "12 pallets",
    estimatedKm: "92 km",
    estimatedLitres: "110 L",
    price: "$920",
    note: "Delivered industrial parts before noon receiving slot.",
  },
  {
    id: "JRNY-24011",
    title: "Lake Route Restock",
    from: "Dodoma Warehouse",
    to: "Mwanza City Store",
    status: "completed",
    tripType: "return",
    startDate: "2026-04-08",
    driverName: "Hassan Mzava",
    horseNumber: "HZ-1933",
    trailerNumber: "TRL-6988",
    load: "20 pallets",
    estimatedKm: "698 km",
    estimatedLitres: "320 L",
    price: "$1,780",
    returnPrice: "$1,180",
    note: "Return leg included empty crate collection for central yard.",
  },
];

function formatDate(date: Date) {
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${String(date.getDate()).padStart(2, "0")} ${monthNames[date.getMonth()]} ${date.getFullYear()}`;
}

function toIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function fromIsoDate(value: string) {
  return new Date(`${value}T00:00:00`);
}

export default function JourneysScreen() {
  const router = useRouter();
  const { createdJourney } = useLocalSearchParams<{ createdJourney?: string }>();
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const c = colors;

  const [activeFilter, setActiveFilter] = useState<JourneyFilter>("currentMonth");
  const [journeys, setJourneys] = useState<Journey[]>(INITIAL_JOURNEYS);
  const [lastCreatedJourneyId, setLastCreatedJourneyId] = useState<string | null>(null);

  const filteredJourneys = useMemo(() => {
    const now = new Date();

    return journeys.filter((journey) => {
      if (activeFilter === "active") return journey.status === "active";
      if (activeFilter === "completed") return journey.status === "completed";

      const startDate = fromIsoDate(journey.startDate);
      return startDate.getMonth() === now.getMonth() && startDate.getFullYear() === now.getFullYear();
    });
  }, [activeFilter, journeys]);

  useEffect(() => {
    if (typeof createdJourney !== "string") {
      return;
    }

    try {
      const parsedJourney = JSON.parse(createdJourney) as Journey;

      if (!parsedJourney?.id || parsedJourney.id === lastCreatedJourneyId) {
        return;
      }

      setJourneys((currentJourneys) => {
        if (currentJourneys.some((journey) => journey.id === parsedJourney.id)) {
          return currentJourneys;
        }

        return [parsedJourney, ...currentJourneys];
      });
      setActiveFilter("currentMonth");
      setLastCreatedJourneyId(parsedJourney.id);
    } catch {
      // Ignore malformed route payloads.
    }
  }, [createdJourney, lastCreatedJourneyId]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.background }]} edges={["top"]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.headerWrap}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: c.textPrimary }]}>{t("journeys.title")}</Text>
            <Text style={[styles.subtitle, { color: c.textSecondary }]}>{t("journeys.subtitle")}</Text>
          </View>

          <TouchableOpacity activeOpacity={0.9} onPress={() => router.push("/add-journey")} style={[styles.addButton, { backgroundColor: c.primary }]}> 
            <Plus size={18} color="#FFFFFF" strokeWidth={2.4} />
            <Text style={styles.addButtonText}>{t("journeys.add.button")}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.filterRow}>
          {FILTERS.map((filterKey) => {
            const selected = filterKey === activeFilter;

            return (
              <TouchableOpacity
                key={filterKey}
                activeOpacity={0.9}
                onPress={() => setActiveFilter(filterKey)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: selected ? c.primary : isDark ? c.surface : "#FFFFFF",
                    borderColor: selected ? c.primary : c.border,
                  },
                ]}
              >
                <Text style={[styles.filterText, { color: selected ? "#FFFFFF" : c.textSecondary }]}>
                  {t(`journeys.filters.${filterKey}`)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.list}>
          {filteredJourneys.map((journey) => {
            const isActive = journey.status === "active";
            const cardBackground = isActive ? (isDark ? "rgba(249,115,22,0.16)" : "#FFF4EC") : isDark ? c.surface : "#FFFFFF";

            return (
              <TouchableOpacity
                key={journey.id}
                activeOpacity={0.9}
                onPress={() =>
                  router.push({
                    pathname: "/(tabs)/journey-details",
                    params: { journey: JSON.stringify(journey) },
                  })
                }
                style={[
                  styles.card,
                  {
                    backgroundColor: cardBackground,
                    borderColor: isActive ? c.primary : c.border,
                  },
                ]}
              >
                <View style={styles.cardTopRow}>
                  <View style={styles.cardTopCopy}>
                    <Text style={[styles.cardTitle, { color: c.textPrimary }]}>{journey.title}</Text>
                    <Text style={[styles.cardId, { color: c.textMuted }]}>{journey.id}</Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: isActive ? c.primary : c.surfaceMuted }]}> 
                    <Text style={[styles.statusText, { color: isActive ? "#FFFFFF" : c.textSecondary }]}>
                      {t(`journeys.status.${journey.status}`)}
                    </Text>
                  </View>
                </View>

                <View style={styles.routeBox}>
                  <View style={styles.routeRow}>
                    <MapPin size={16} color={c.primary} strokeWidth={2} />
                    <View style={styles.routeCopy}>
                      <Text style={[styles.routeLabel, { color: c.textMuted }]}>{t("journeys.from")}</Text>
                      <Text style={[styles.routeValue, { color: c.textPrimary }]}>{journey.from}</Text>
                    </View>
                  </View>
                  <View style={[styles.routeDivider, { backgroundColor: c.border }]} />
                  <View style={styles.routeRow}>
                    <Truck size={16} color={c.success} strokeWidth={2} />
                    <View style={styles.routeCopy}>
                      <Text style={[styles.routeLabel, { color: c.textMuted }]}>{t("journeys.to")}</Text>
                      <Text style={[styles.routeValue, { color: c.textPrimary }]}>{journey.to}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.priceRow}>
                  <View style={[styles.priceCard, { backgroundColor: c.surfaceMuted }]}> 
                    <View style={styles.priceHead}>
                      <CircleDollarSign size={15} color={c.primary} strokeWidth={2} />
                      <Text style={[styles.priceLabel, { color: c.textMuted }]}>{t("journeys.price")}</Text>
                    </View>
                    <Text style={[styles.priceValue, { color: c.textPrimary }]}>{journey.price}</Text>
                  </View>

                  <View style={[styles.priceCard, { backgroundColor: c.surfaceMuted }]}> 
                    <View style={styles.priceHead}>
                      <ArrowRightLeft size={15} color={journey.tripType === "return" ? c.success : c.textMuted} strokeWidth={2} />
                      <Text style={[styles.priceLabel, { color: c.textMuted }]}> 
                        {journey.tripType === "return" ? t("journeys.return_price") : t("journeys.trip_type")}
                      </Text>
                    </View>
                    <Text style={[styles.priceValue, { color: c.textPrimary }]}> 
                      {journey.tripType === "return" ? journey.returnPrice : t("journeys.trip_types.go")}
                    </Text>
                  </View>
                </View>

                <View style={styles.detailGrid}>
                  <View style={[styles.detailCard, { backgroundColor: c.surfaceMuted }]}> 
                    <UserRound size={14} color={c.primary} strokeWidth={2} />
                    <Text style={[styles.detailKey, { color: c.textMuted }]}>{t("journeys.driver")}</Text>
                    <Text style={[styles.detailValue, { color: c.textPrimary }]}>{journey.driverName}</Text>
                  </View>
                  <View style={[styles.detailCard, { backgroundColor: c.surfaceMuted }]}> 
                    <CalendarRange size={14} color={c.primary} strokeWidth={2} />
                    <Text style={[styles.detailKey, { color: c.textMuted }]}>{t("journeys.date")}</Text>
                    <Text style={[styles.detailValue, { color: c.textPrimary }]}>{formatDate(fromIsoDate(journey.startDate))}</Text>
                  </View>
                  <View style={[styles.detailCard, { backgroundColor: c.surfaceMuted }]}> 
                    <Truck size={14} color={c.primary} strokeWidth={2} />
                    <Text style={[styles.detailKey, { color: c.textMuted }]}>{t("journeys.horse_number")}</Text>
                    <Text style={[styles.detailValue, { color: c.textPrimary }]}>{journey.horseNumber}</Text>
                  </View>
                  <View style={[styles.detailCard, { backgroundColor: c.surfaceMuted }]}> 
                    <ArrowRightLeft size={14} color={c.primary} strokeWidth={2} />
                    <Text style={[styles.detailKey, { color: c.textMuted }]}>{t("journeys.trailer_number")}</Text>
                    <Text style={[styles.detailValue, { color: c.textPrimary }]}>{journey.trailerNumber}</Text>
                  </View>
                  <View style={[styles.detailCard, { backgroundColor: c.surfaceMuted }]}> 
                    <Map size={14} color={c.primary} strokeWidth={2} />
                    <Text style={[styles.detailKey, { color: c.textMuted }]}>{t("journeys.estimated_km")}</Text>
                    <Text style={[styles.detailValue, { color: c.textPrimary }]}>{journey.estimatedKm}</Text>
                  </View>
                  <View style={[styles.detailCard, { backgroundColor: c.surfaceMuted }]}> 
                    <ArrowRightLeft size={14} color={c.primary} strokeWidth={2} />
                    <Text style={[styles.detailKey, { color: c.textMuted }]}>{t("journeys.load")}</Text>
                    <Text style={[styles.detailValue, { color: c.textPrimary }]}>{journey.load}</Text>
                  </View>
                  <View style={[styles.detailCard, { backgroundColor: c.surfaceMuted }]}> 
                    <Droplets size={14} color={c.primary} strokeWidth={2} />
                    <Text style={[styles.detailKey, { color: c.textMuted }]}>{t("journeys.estimated_litres")}</Text>
                    <Text style={[styles.detailValue, { color: c.textPrimary }]}>{journey.estimatedLitres}</Text>
                  </View>
                </View>

                <View style={[styles.noteBox, { borderColor: c.border }]}> 
                  <Text style={[styles.noteLabel, { color: c.textMuted }]}>{t("journeys.notes")}</Text>
                  <Text style={[styles.noteText, { color: c.textSecondary }]}>{journey.note}</Text>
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
    padding: 20,
    paddingBottom: 32,
    gap: 18,
  },
  headerWrap: {
    gap: 14,
  },
  header: {
    gap: 4,
  },
  title: {
    fontSize: 26,
    fontFamily: "Poppins-Bold",
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: "SpaceGrotesk-Regular",
  },
  addButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  addButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontFamily: "Poppins-SemiBold",
  },
  filterRow: {
    flexDirection: "row",
    gap: 10,
    flexWrap: "wrap",
  },
  filterChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  filterText: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Medium",
  },
  list: {
    gap: 16,
  },
  card: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
    gap: 16,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  cardTopCopy: {
    flex: 1,
    gap: 4,
  },
  cardTitle: {
    fontSize: 18,
    fontFamily: "Poppins-SemiBold",
  },
  cardId: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Regular",
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  statusText: {
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.7,
    fontFamily: "SpaceGrotesk-Medium",
  },
  routeBox: {
    gap: 12,
  },
  routeRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  routeCopy: {
    flex: 1,
  },
  routeLabel: {
    fontSize: 11,
    marginBottom: 4,
    fontFamily: "SpaceGrotesk-Regular",
  },
  routeValue: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Medium",
    lineHeight: 20,
  },
  routeDivider: {
    marginLeft: 7,
    width: 1,
    height: 18,
  },
  priceRow: {
    flexDirection: "row",
    gap: 10,
  },
  priceCard: {
    flex: 1,
    borderRadius: 18,
    padding: 14,
    gap: 8,
  },
  priceHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  priceLabel: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Regular",
  },
  priceValue: {
    fontSize: 16,
    fontFamily: "Poppins-SemiBold",
  },
  detailGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  detailCard: {
    width: "48%",
    borderRadius: 16,
    padding: 12,
    gap: 5,
  },
  detailKey: {
    fontSize: 10,
    fontFamily: "SpaceGrotesk-Regular",
  },
  detailValue: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-SemiBold",
  },
  noteBox: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 6,
  },
  noteLabel: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Medium",
    textTransform: "uppercase",
    letterSpacing: 0.7,
  },
  noteText: {
    fontSize: 13,
    lineHeight: 20,
    fontFamily: "SpaceGrotesk-Regular",
  },
});