import {
  getCompanyJourneys,
  journeyResponseToListVm,
  type JourneyListFilterApi,
  type JourneyListVm,
} from "@/api/journeys";
import { buildJourneysExcelHtml, downloadJourneysExcelWeb } from "@/lib/exportJourneysExcelWeb";
import { getCompanyVehicles } from "@/api/vehicles";
import { useApiError } from "@/context/ApiErrorContext";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusEffect, useRouter } from "expo-router";
import {
  ArrowLeft,
  ArrowRightLeft,
  CalendarRange,
  CircleDollarSign,
  Download,
  Droplets,
  Map,
  MapPin,
  Plus,
  Trash2,
  Truck,
  UserRound,
} from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  FlatList,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

const FILTERS = ["currentMonth", "active", "completed"] as const;

type JourneyFilter = (typeof FILTERS)[number];

const SCREEN_WIDTH = Dimensions.get("window").width;
const LIST_H_PAD = 20;
const journeysTabWidth = (SCREEN_WIDTH - LIST_H_PAD * 2) / FILTERS.length;

function formatDate(date: Date) {
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${String(date.getDate()).padStart(2, "0")} ${monthNames[date.getMonth()]} ${date.getFullYear()}`;
}

function fromIsoDate(value: string) {
  return new Date(`${value}T00:00:00`);
}

function mapListFilter(f: JourneyFilter): JourneyListFilterApi {
  if (f === "currentMonth") return "CURRENT_MONTH";
  if (f === "active") return "ACTIVE";
  return "COMPLETED";
}

export default function JourneysScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const c = colors;
  const { user } = useAuth();
  const { showApiError } = useApiError();

  const insets = useSafeAreaInsets();
  const fabBottom = insets.bottom + 16;

  const [activeFilter, setActiveFilter] = useState<JourneyFilter>("currentMonth");
  const [journeys, setJourneys] = useState<JourneyListVm[]>([]);
  /** vehicleId → trailer plate (from fleet vehicles API) */
  const [trailerByVehicleId, setTrailerByVehicleId] = useState<Record<string, string>>({});
  const [page, setPage] = useState(0);
  const [lastPage, setLastPage] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const filterIndicatorX = useRef(new Animated.Value(0)).current;
  const loadingRef = useRef(false);

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportIncludedIds, setExportIncludedIds] = useState<Set<string>>(new Set());

  const openExportModal = useCallback(() => {
    if (journeys.length === 0) return;
    setExportIncludedIds(new Set(journeys.map((j) => j.id)));
    setExportModalOpen(true);
  }, [journeys]);

  const removeJourneyFromExport = useCallback((id: string) => {
    setExportIncludedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const includeAllInExport = useCallback(() => {
    setExportIncludedIds(new Set(journeys.map((j) => j.id)));
  }, [journeys]);

  const downloadExportExcel = useCallback(() => {
    const picked = journeys.filter((j) => exportIncludedIds.has(j.id));
    if (picked.length === 0) {
      Alert.alert("", t("journeys.export_none_selected"));
      return;
    }
    const html = buildJourneysExcelHtml(picked, trailerByVehicleId, t);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadJourneysExcelWeb(html, `journeys-${activeFilter}-${stamp}.xls`);
    setExportModalOpen(false);
  }, [journeys, exportIncludedIds, trailerByVehicleId, t, activeFilter]);

  useEffect(() => {
    const idx = FILTERS.indexOf(activeFilter);
    Animated.spring(filterIndicatorX, {
      toValue: idx * journeysTabWidth,
      useNativeDriver: true,
      tension: 120,
      friction: 10,
    }).start();
  }, [activeFilter, filterIndicatorX]);

  const fetchPage = useCallback(
    async (pageNum: number, append: boolean) => {
      const companyId = user?.companyId;
      if (!companyId) {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
        return;
      }
      if (loadingRef.current && append) return;
      loadingRef.current = true;
      if (!append) setLoading(true);
      if (append) setLoadingMore(true);

      const [res, vehRes] = await Promise.all([
        getCompanyJourneys(companyId, {
          listFilter: mapListFilter(activeFilter),
          assignedDriverUserId: user?.userType === "DRIVER" ? user.id : undefined,
          page: pageNum,
          size: 20,
        }),
        getCompanyVehicles(companyId, "all"),
      ]);

      loadingRef.current = false;
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);

      if (!res.success) {
        showApiError(res.error);
        return;
      }

      if (vehRes.success) {
        const map: Record<string, string> = {};
        for (const v of vehRes.data) {
          map[v.id] = v.trailer?.plateNumber?.trim() || "—";
        }
        setTrailerByVehicleId(map);
      }

      const vms = res.data.content.map(journeyResponseToListVm);
      setLastPage(res.data.last);
      setPage(res.data.number);
      if (append) setJourneys((prev) => [...prev, ...vms]);
      else setJourneys(vms);
    },
    [user?.companyId, activeFilter, showApiError],
  );

  useEffect(() => {
    if (!user?.companyId) return;
    fetchPage(0, false);
  }, [user?.companyId, activeFilter, fetchPage]);

  useFocusEffect(
    useCallback(() => {
      if (user?.companyId) fetchPage(0, false);
    }, [user?.companyId, fetchPage]),
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchPage(0, false);
  }, [fetchPage]);

  const loadMore = useCallback(() => {
    if (lastPage || loadingMore || loading) return;
    fetchPage(page + 1, true);
  }, [lastPage, loadingMore, loading, page, fetchPage]);

  const renderCard = useCallback(
    ({ item: journey }: { item: JourneyListVm }) => {
      const isActive = journey.status === "active";
      const cardBackground = isActive ? (isDark ? "rgba(249,115,22,0.16)" : "#FFF4EC") : isDark ? c.surface : "#FFFFFF";

      return (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() =>
            router.push({
              pathname: "/journey-details-screen",
              params: { journeyId: journey.id },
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
              <Text style={[styles.cardId, { color: c.textMuted }]} numberOfLines={1}>
                {journey.id}
              </Text>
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
                <Text style={[styles.priceLabel, { color: c.textMuted }]}>
                  {journey.tripType === "return" ? t("journeys.return_price") : t("journeys.price")}
                </Text>
              </View>
              <Text style={[styles.priceValue, { color: c.textPrimary }]}>{journey.price}</Text>
            </View>

            <View style={[styles.priceCard, { backgroundColor: c.surfaceMuted }]}>
              <View style={styles.priceHead}>
                <ArrowRightLeft
                  size={15}
                  color={journey.tripType === "return" ? c.success : journey.returnTripFare ? c.success : c.textMuted}
                  strokeWidth={2}
                />
                <Text style={[styles.priceLabel, { color: c.textMuted }]}>
                  {journey.tripType === "return" ? t("journeys.trip_type") : t("journeys.return_price")}
                </Text>
              </View>
              <Text style={[styles.priceValue, { color: c.textPrimary }]}>
                {journey.tripType === "return"
                  ? t("journeys.return_trip_badge")
                  : journey.returnTripFare ?? "—"}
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
              <Text style={[styles.detailValue, { color: c.textPrimary }]}>
                {formatDate(fromIsoDate(journey.startDate))}
              </Text>
            </View>
            <View style={[styles.detailCard, { backgroundColor: c.surfaceMuted }]}>
              <Truck size={14} color={c.primary} strokeWidth={2} />
              <Text style={[styles.detailKey, { color: c.textMuted }]}>{t("journeys.horse_number")}</Text>
              <Text style={[styles.detailValue, { color: c.textPrimary }]}>{journey.horseNumber}</Text>
            </View>
            <View style={[styles.detailCard, { backgroundColor: c.surfaceMuted }]}>
              <ArrowRightLeft size={14} color={c.primary} strokeWidth={2} />
              <Text style={[styles.detailKey, { color: c.textMuted }]}>{t("journeys.trailer_number")}</Text>
              <Text style={[styles.detailValue, { color: c.textPrimary }]} numberOfLines={2}>
                {trailerByVehicleId[journey.vehicleId] ?? journey.trailerNumber}
              </Text>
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
            <Text style={[styles.noteText, { color: c.textSecondary }]}>{journey.note || "—"}</Text>
          </View>
        </TouchableOpacity>
      );
    },
    [c, isDark, router, t, trailerByVehicleId],
  );

  const exportableJourneys = journeys.filter((j) => exportIncludedIds.has(j.id));

  const listEmpty =
    !loading && journeys.length === 0 ? (
      <View style={{ paddingVertical: 48, alignItems: "center" }}>
        <Text style={[styles.emptyTitle, { color: c.textMuted }]}>No journeys for this filter.</Text>
      </View>
    ) : null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.surface }]} edges={["top"]}>
      <View style={[styles.topSection, { backgroundColor: c.surface }]}>
        <View style={[styles.headerRow, { borderBottomColor: c.border }]}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <ArrowLeft size={20} color={c.textPrimary} strokeWidth={2.2} />
          </TouchableOpacity>
          <View style={styles.header}>
            <Text style={[styles.title, { color: c.textPrimary }]}>{t("journeys.title")}</Text>
            <Text style={[styles.subtitle, { color: c.textMuted }]}>{t("journeys.filters.currentMonth")}</Text>
          </View>
          {Platform.OS === "web" && journeys.length > 0 ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t("journeys.export_excel")}
              activeOpacity={0.85}
              onPress={openExportModal}
              style={[styles.exportExcelBtn, { borderColor: c.primary, backgroundColor: c.surface }]}
            >
              <Download size={16} color={c.primary} strokeWidth={2.2} />
              <Text style={[styles.exportExcelBtnText, { color: c.primary }]}>{t("journeys.export_excel")}</Text>
            </TouchableOpacity>
          ) : (
            <View style={[styles.countChip, { backgroundColor: c.primary + "18" }]}>
              <Text style={[styles.countText, { color: c.primary }]}>{journeys.length}</Text>
            </View>
          )}
        </View>

        <View style={[styles.filterTabBar, { borderBottomColor: c.border }]}>
          <View style={styles.filterTabRow}>
            {FILTERS.map((filterKey) => {
              const selected = filterKey === activeFilter;
              return (
                <TouchableOpacity
                  key={filterKey}
                  activeOpacity={0.7}
                  onPress={() => setActiveFilter(filterKey)}
                  style={styles.filterTabItem}
                >
                  <Text
                    style={[styles.filterTabLabel, { color: selected ? c.primary : c.textMuted }]}
                    numberOfLines={1}
                  >
                    {t(`journeys.filters.${filterKey}`)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Animated.View
            style={[
              styles.filterTabIndicator,
              {
                backgroundColor: c.primary,
                width: journeysTabWidth - 32,
                transform: [{ translateX: filterIndicatorX }],
              },
            ]}
          />
        </View>
      </View>

      {loading && journeys.length === 0 ? (
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center", paddingTop: 40 }}>
          <ActivityIndicator size="large" color={c.primary} />
          <Text style={{ marginTop: 12, color: c.textMuted, fontFamily: "SpaceGrotesk-Regular" }}>
            Loading journeys…
          </Text>
        </View>
      ) : (
        <FlatList
          data={journeys}
          keyExtractor={(j) => j.id}
          renderItem={renderCard}
          ListEmptyComponent={listEmpty}
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator style={{ marginVertical: 16 }} color={c.primary} />
            ) : (
              <View style={{ height: 24 }} />
            )
          }
          contentContainerStyle={[styles.listContent, { paddingBottom: Math.max(36, fabBottom + 72), gap: 16 }]}
          showsVerticalScrollIndicator={false}
          onEndReached={loadMore}
          onEndReachedThreshold={0.35}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
        />
      )}

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={t("journeys.add.button")}
        activeOpacity={0.9}
        onPress={() => router.push("/add-journey")}
        style={[
          styles.fab,
          {
            backgroundColor: c.primary,
            bottom: fabBottom,
          },
        ]}
      >
        <Plus size={26} color="#FFFFFF" strokeWidth={2.4} />
      </TouchableOpacity>

      {Platform.OS === "web" ? (
        <Modal visible={exportModalOpen} transparent animationType="fade" onRequestClose={() => setExportModalOpen(false)}>
          <Pressable style={styles.exportOverlay} onPress={() => setExportModalOpen(false)}>
            <Pressable
              style={[styles.exportModalCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}
              onPress={() => undefined}
            >
              <Text style={[styles.exportModalTitle, { color: c.textPrimary }]}>{t("journeys.export_excel")}</Text>
              <Text style={[styles.exportModalHint, { color: c.textSecondary }]}>{t("journeys.export_excel_hint")}</Text>

              <ScrollView style={styles.exportModalList} showsVerticalScrollIndicator>
                {exportableJourneys.length === 0 ? (
                  <Text style={[styles.exportModalEmpty, { color: c.textMuted }]}>{t("journeys.export_list_empty")}</Text>
                ) : (
                  exportableJourneys.map((j) => (
                    <View
                      key={j.id}
                      style={[styles.exportModalRow, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                    >
                      <View style={styles.exportModalRowCopy}>
                        <Text style={[styles.exportModalRowTitle, { color: c.textPrimary }]} numberOfLines={2}>
                          {j.title}
                        </Text>
                        <Text style={[styles.exportModalRowId, { color: c.textMuted }]} numberOfLines={1}>
                          {j.id}
                        </Text>
                      </View>
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={t("journeys.export_remove_row")}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        onPress={() => removeJourneyFromExport(j.id)}
                      >
                        <Trash2 size={20} color={c.danger} strokeWidth={2} />
                      </TouchableOpacity>
                    </View>
                  ))
                )}
              </ScrollView>

              <TouchableOpacity
                style={[styles.exportSecondaryBtn, { borderColor: c.border }]}
                onPress={includeAllInExport}
                activeOpacity={0.85}
              >
                <Text style={[styles.exportSecondaryBtnText, { color: c.primary }]}>{t("journeys.export_include_all")}</Text>
              </TouchableOpacity>

              <View style={styles.exportModalActions}>
                <TouchableOpacity
                  style={[styles.exportGhostBtn, { borderColor: c.border }]}
                  onPress={() => setExportModalOpen(false)}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.exportGhostBtnText, { color: c.textSecondary }]}>{t("journeys.export_close")}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.exportPrimaryBtn,
                    { backgroundColor: c.primary },
                    exportableJourneys.length === 0 ? { opacity: 0.45 } : null,
                  ]}
                  onPress={downloadExportExcel}
                  disabled={exportableJourneys.length === 0}
                  activeOpacity={0.88}
                >
                  <Text style={styles.exportPrimaryBtnText}>{t("journeys.export_download")}</Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  topSection: {
    paddingTop: 0,
  },
  content: {
    padding: 20,
    gap: 18,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  subtitle: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", marginTop: -1 },
  header: {
    flex: 1,
    justifyContent: "center",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  exportExcelBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1.5,
    flexShrink: 0,
  },
  exportExcelBtnText: {
    fontSize: 13,
    fontFamily: "Poppins-SemiBold",
  },
  title: {
    fontSize: 18,
    fontFamily: "Poppins-SemiBold",
  },
  countChip: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  countText: { fontSize: 13, fontFamily: "SpaceGrotesk-SemiBold" },
  emptyTitle: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Regular",
  },
  filterTabBar: {
    position: "relative",
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 0,
  },
  filterTabRow: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  filterTabItem: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  filterTabLabel: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-SemiBold",
    textAlign: "center",
  },
  filterTabIndicator: {
    position: "absolute",
    left: 16,
    bottom: 0,
    height: 2.5,
    borderRadius: 2,
  },
  fab: {
    position: "absolute",
    right: 20,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
  },
  exportOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.5)",
    justifyContent: "center",
    padding: 20,
  },
  exportModalCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
    maxWidth: 520,
    width: "100%",
    alignSelf: "center",
    gap: 12,
    maxHeight: "90%",
  },
  exportModalTitle: {
    fontSize: 19,
    fontFamily: "Poppins-SemiBold",
  },
  exportModalHint: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: "SpaceGrotesk-Regular",
  },
  exportModalList: {
    maxHeight: 340,
  },
  exportModalEmpty: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Regular",
    paddingVertical: 16,
  },
  exportModalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  exportModalRowCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  exportModalRowTitle: {
    fontSize: 15,
    fontFamily: "Poppins-SemiBold",
  },
  exportModalRowId: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Regular",
  },
  exportSecondaryBtn: {
    alignSelf: "flex-start",
    paddingVertical: 10,
    paddingHorizontal: 4,
    marginTop: 4,
  },
  exportSecondaryBtnText: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk-SemiBold",
    textDecorationLine: "underline",
  },
  exportModalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    marginTop: 8,
    flexWrap: "wrap",
  },
  exportGhostBtn: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 14,
    borderWidth: 1,
  },
  exportGhostBtnText: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk-SemiBold",
  },
  exportPrimaryBtn: {
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 14,
  },
  exportPrimaryBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: "Poppins-SemiBold",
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
