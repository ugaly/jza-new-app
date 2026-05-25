import { resolveUrl } from "@/api/config";
import {
  type DriverAssignedFilter,
  type DriverStatusFilter,
  getCompanyDrivers,
} from "@/api/drivers";
import AuthImage from "@/components/AuthImage";
import ImagePreviewModal from "@/components/ImagePreviewModal";
import { useTheme } from "@/context/ThemeContext";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  MapPin,
  Plus,
  Route,
  Search,
  Shield,
  SlidersHorizontal,
  Truck,
  Users,
  X,
} from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { ApiUser } from "@/api/auth";

const PAGE_SIZE = 15;

/** UI filter for GET …/drivers?activeJourney= */
type DriverJourneyActivityFilter = "any" | "on_journey" | "free";

function activeJourneyQueryParam(
  f: DriverJourneyActivityFilter,
): boolean | undefined {
  if (f === "any") return undefined;
  if (f === "on_journey") return true;
  return false;
}

function isDeletedDriver(user: ApiUser): boolean {
  const raw = user as unknown as {
    deleted?: boolean;
    isDeleted?: boolean;
    deletedAt?: string | null;
    status?: string;
  };
  if (raw.deleted === true || raw.isDeleted === true) return true;
  if (typeof raw.deletedAt === "string" && raw.deletedAt.length > 0) return true;
  if (typeof raw.status === "string" && raw.status.toLowerCase() === "deleted") return true;
  return false;
}

// ─── Driver row ───────────────────────────────────────────────────────────────

function DriverRow({
  item,
  c,
  isDark,
  isLast,
  onPress,
  onAvatarPress,
}: {
  item: ApiUser;
  c: ReturnType<typeof useTheme>["colors"];
  isDark: boolean;
  isLast: boolean;
  onPress: () => void;
  onAvatarPress: () => void;
}) {
  const asgn     = item.currentDriverAssignment;
  const horse    = asgn?.vehicle?.horse;
  const trailer  = asgn?.vehicle?.trailer;
  const assigned = !!asgn;

  const initials = item.fullName
    .split(" ")
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={onPress}
      style={[
        rowStyles.row,
        { backgroundColor: c.surface },
        !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
      ]}
    >
      {/* Avatar */}
      <TouchableOpacity
        activeOpacity={item.avatarUrl ? 0.8 : 1}
        onPress={item.avatarUrl ? onAvatarPress : undefined}
        style={rowStyles.avatarWrap}
      >
        {item.avatarUrl ? (
          <AuthImage
            source={{ uri: resolveUrl(item.avatarUrl) }}
            style={rowStyles.avatar}
            contentFit="cover"
          />
        ) : (
          <View style={[rowStyles.avatarFallback, { backgroundColor: c.primary }]}>
            <Text style={rowStyles.initials}>{initials}</Text>
          </View>
        )}
        {/* Assignment indicator */}
        <View
          style={[
            rowStyles.onlineDot,
            { backgroundColor: assigned ? "#3B82F6" : "#94A3B8", borderColor: isDark ? "#1A1C2E" : "#FFFFFF" },
          ]}
        />
      </TouchableOpacity>

      {/* Info */}
      <View style={rowStyles.info}>
        <View style={rowStyles.nameLine}>
          <Text style={[rowStyles.name, { color: c.textPrimary }]} numberOfLines={1}>
            {item.fullName}
          </Text>
          <View
            style={[
              rowStyles.badge,
              { backgroundColor: assigned ? "#3B82F618" : "#94A3B818" },
            ]}
          >
            {assigned ? (
              <Truck size={10} color="#3B82F6" strokeWidth={2.5} />
            ) : (
              <CheckCircle2 size={10} color="#94A3B8" strokeWidth={2.5} />
            )}
            <Text
              style={[
                rowStyles.badgeText,
                { color: assigned ? "#3B82F6" : "#94A3B8" },
              ]}
            >
              {assigned ? "Assigned" : "Unassigned"}
            </Text>
          </View>
        </View>

        <Text style={[rowStyles.phone, { color: c.textSecondary }]}>
          +{item.phoneNumber}
        </Text>

        {/* License */}
        {item.driverDetails?.licenseNumber ? (
          <View style={rowStyles.detailLine}>
            <Shield size={11} color={c.textMuted} strokeWidth={2} />
            <Text style={[rowStyles.detailText, { color: c.textMuted }]}>
              {item.driverDetails.licenseNumber}
            </Text>
          </View>
        ) : null}

        {/* Active journey (Draft / Scheduled / In progress) */}
        {item.onActiveJourney && item.activeJourney ? (
          <View style={rowStyles.detailLine}>
            <Route size={11} color="#F97316" strokeWidth={2} />
            <Text style={[rowStyles.detailText, { color: "#EA580C" }]} numberOfLines={2}>
              {item.activeJourney.name} · {item.activeJourney.fromLocation} →{" "}
              {item.activeJourney.toLocation}
            </Text>
          </View>
        ) : null}

        {/* Assignment vehicle */}
        {asgn ? (
          <View style={rowStyles.detailLine}>
            <Truck size={11} color={c.textMuted} strokeWidth={2} />
            <Text style={[rowStyles.detailText, { color: c.textMuted }]} numberOfLines={1}>
              {horse?.plateNumber ?? asgn.vehicle.code}
              {horse ? ` · ${horse.model}` : ""}
              {trailer ? `  |  ${trailer.plateNumber ?? ""} · ${trailer.model}` : ""}
            </Text>
          </View>
        ) : (
          <View style={rowStyles.detailLine}>
            <MapPin size={11} color={c.textMuted} strokeWidth={2} />
            <Text style={[rowStyles.detailText, { color: c.textMuted }]}>No active assignment</Text>
          </View>
        )}
      </View>

      <ChevronRight size={16} color={c.border} strokeWidth={2} style={{ marginTop: 2 }} />
    </TouchableOpacity>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function DriversScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const c = colors;

  const { companyId } = useLocalSearchParams<{ companyId: string }>();

  // ── Filter state ─────────────────────────────────────────────────────────────
  const [statusFilter,   setStatusFilter]   = useState<DriverStatusFilter  >("all");
  const [assignedFilter, setAssignedFilter] = useState<DriverAssignedFilter>("all");
  const [journeyActivityFilter, setJourneyActivityFilter] =
    useState<DriverJourneyActivityFilter>("any");
  const [advancedFilterOpen, setAdvancedFilterOpen] = useState(false);
  const [searchText,     setSearchText]     = useState("");
  const [activeSearch,   setActiveSearch]   = useState("");

  // ── Pagination / list state ───────────────────────────────────────────────────
  const [drivers,     setDrivers]     = useState<ApiUser[]>([]);
  const [totalCount,  setTotalCount]  = useState(0);
  const [page,        setPage]        = useState(0);
  const [totalPages,  setTotalPages]  = useState(1);
  const [loading,     setLoading]     = useState(false);
  const [refreshing,  setRefreshing]  = useState(false);
  const [error,       setError]       = useState<string | null>(null);
  const [previewUri,  setPreviewUri]  = useState<string | null>(null);

  const loadingMore   = useRef(false);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Core fetch ────────────────────────────────────────────────────────────────
  const fetchPage = useCallback(
    async (
      pageNum: number,
      query: string,
      status: DriverStatusFilter,
      assigned: DriverAssignedFilter,
      journeyActivity: DriverJourneyActivityFilter,
      replace = false,
    ) => {
      if (!companyId) return;
      if (pageNum === 0) setLoading(true);
      setError(null);

      const result = await getCompanyDrivers(companyId, pageNum, PAGE_SIZE, {
        search: query,
        status,
        assigned,
        activeJourney: activeJourneyQueryParam(journeyActivity),
      });

      if (!result.success) {
        setError(result.error);
        setLoading(false);
        return;
      }

      const { items: rawItems, totalCount: total, totalPages: pages } = result.data;
      // "All status" should not include deleted users.
      // Keep explicit deleted filter behavior unchanged.
      const items =
        status === "deleted"
          ? rawItems
          : rawItems.filter((u) => !isDeletedDriver(u));
      setTotalCount(total);
      setTotalPages(pages);
      setDrivers((prev) => (replace || pageNum === 0 ? items : [...prev, ...items]));
      setPage(pageNum);
      setLoading(false);
      loadingMore.current = false;
    },
    [companyId],
  );

  // Initial load
  useEffect(() => {
    fetchPage(0, "", "all", "all", "any");
  }, [fetchPage]);

  // ── Search (debounced) ────────────────────────────────────────────────────────
  const handleSearchChange = (text: string) => {
    setSearchText(text);
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      setActiveSearch(text);
      fetchPage(0, text, statusFilter, assignedFilter, journeyActivityFilter);
    }, 400);
  };

  const clearSearch = () => {
    setSearchText("");
    setActiveSearch("");
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    fetchPage(0, "", statusFilter, assignedFilter, journeyActivityFilter);
  };

  // ── Filter chip handlers ──────────────────────────────────────────────────────
  const applyStatus = (s: DriverStatusFilter) => {
    setStatusFilter(s);
    fetchPage(0, activeSearch, s, assignedFilter, journeyActivityFilter);
  };

  const applyAssigned = (a: DriverAssignedFilter) => {
    setAssignedFilter(a);
    fetchPage(0, activeSearch, statusFilter, a, journeyActivityFilter);
  };

  const applyJourneyActivity = (j: DriverJourneyActivityFilter) => {
    setJourneyActivityFilter(j);
    fetchPage(0, activeSearch, statusFilter, assignedFilter, j);
  };

  const hasActiveFilters =
    statusFilter !== "all" ||
    assignedFilter !== "all" ||
    journeyActivityFilter !== "any";
  const assignedCount = drivers.filter((d) => !!d.currentDriverAssignment).length;
  const unassignedCount = Math.max(0, drivers.length - assignedCount);
  const countForAssigned = (a: DriverAssignedFilter) =>
    a === "all" ? drivers.length : a === "assigned" ? assignedCount : unassignedCount;

  const resetFilters = () => {
    setStatusFilter("all");
    setAssignedFilter("all");
    setJourneyActivityFilter("any");
    fetchPage(0, activeSearch, "all", "all", "any");
  };

  // ── Pull-to-refresh / load-more ───────────────────────────────────────────────
  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchPage(0, activeSearch, statusFilter, assignedFilter, journeyActivityFilter, true);
    setRefreshing(false);
  };

  const handleLoadMore = () => {
    if (loadingMore.current || page + 1 >= totalPages) return;
    loadingMore.current = true;
    fetchPage(page + 1, activeSearch, statusFilter, assignedFilter, journeyActivityFilter);
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.surface }]} edges={["top"]}>
      {/* Single-row header: back | search | count */}
      <View style={[styles.header, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.backBtn}
        >
          <ArrowLeft size={20} color={c.textPrimary} strokeWidth={2} />
        </TouchableOpacity>

        {/* Search input */}
        <View style={[styles.searchWrap, { backgroundColor: isDark ? c.surfaceMuted : c.background, borderColor: c.border }]}>
          <Search size={14} color={c.textMuted} strokeWidth={2} />
          <TextInput
            style={[styles.searchInput, { color: c.textPrimary }]}
            placeholder="Name, license, plate…"
            placeholderTextColor={c.textMuted}
            value={searchText}
            onChangeText={handleSearchChange}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="never"
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={clearSearch} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
              <X size={13} color={c.textMuted} strokeWidth={2.5} />
            </TouchableOpacity>
          )}
        </View>

        {/* Count badge */}
        {totalCount > 0 && (
          <View style={[styles.countChip, { backgroundColor: c.primary + "18" }]}>
            <Text style={[styles.countText, { color: c.primary }]}>{totalCount}</Text>
          </View>
        )}
      </View>

      {/* ── Filter tabs ───────────────────────────────────────────────────── */}
      <View style={[styles.filterBar, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
        <View style={[styles.compactFilterRow, { borderBottomColor: c.border }]}>
          <View style={styles.tabRow}>
            {(["all", "assigned", "unassigned"] as DriverAssignedFilter[]).map((a) => {
              const active = assignedFilter === a;
              const label = a === "all" ? "All" : a === "assigned" ? "Assigned" : "Unassigned";
              return (
                <TouchableOpacity
                  key={a}
                  onPress={() => applyAssigned(a)}
                  activeOpacity={0.75}
                  style={[styles.tabItem, { borderBottomColor: active ? c.primary : "transparent" }]}
                >
                  <View style={styles.tabContent}>
                    <Text style={[styles.tabText, { color: active ? c.primary : c.textSecondary }]}>{label}</Text>
                    <View style={[styles.tabBadge, { backgroundColor: active ? c.primary + "20" : c.border + "55" }]}>
                      <Text style={[styles.tabBadgeText, { color: active ? c.primary : c.textMuted }]}>
                        {countForAssigned(a)}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
          <TouchableOpacity
            onPress={() => setAdvancedFilterOpen(true)}
            style={[styles.filterIconBtn, { borderColor: c.border, backgroundColor: c.background }]}
            activeOpacity={0.8}
          >
            <SlidersHorizontal size={16} color={c.primary} strokeWidth={2.2} />
          </TouchableOpacity>
        </View>
        {hasActiveFilters && (
          <View style={styles.filterHintRow}>
            <Text style={[styles.filterHintText, { color: c.textMuted }]}>
              Status: {statusFilter} · Trip: {journeyActivityFilter}
            </Text>
            <TouchableOpacity onPress={resetFilters} activeOpacity={0.75}>
              <Text style={[styles.clearText, { color: c.danger }]}>Clear</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
      <Modal
        visible={advancedFilterOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAdvancedFilterOpen(false)}
      >
        <TouchableOpacity style={styles.advancedModalOverlay} activeOpacity={1} onPress={() => setAdvancedFilterOpen(false)}>
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => {}}
            style={[styles.advancedModalCard, { backgroundColor: c.surface, borderColor: c.border }]}
          >
            <Text style={[styles.advancedTitle, { color: c.textPrimary }]}>Status</Text>
            {(["all", "active", "inactive", "deleted"] as DriverStatusFilter[]).map((s) => {
              const active = statusFilter === s;
              const label = s === "all" ? "All status" : s.charAt(0).toUpperCase() + s.slice(1);
              return (
                <TouchableOpacity
                  key={s}
                  style={[styles.advancedOption, { borderColor: active ? c.primary : c.border, backgroundColor: active ? c.primary + "12" : c.background }]}
                  onPress={() => applyStatus(s)}
                >
                  <Text style={[styles.advancedOptionText, { color: active ? c.primary : c.textSecondary }]}>{label}</Text>
                </TouchableOpacity>
              );
            })}
            <Text style={[styles.advancedTitle, { color: c.textPrimary, marginTop: 6 }]}>Trip</Text>
            {[
              { key: "any" as const, label: "Any" },
              { key: "on_journey" as const, label: "On trip" },
              { key: "free" as const, label: "No active trip" },
            ].map(({ key, label }) => {
              const active = journeyActivityFilter === key;
              return (
                <TouchableOpacity
                  key={key}
                  style={[styles.advancedOption, { borderColor: active ? c.primary : c.border, backgroundColor: active ? c.primary + "12" : c.background }]}
                  onPress={() => applyJourneyActivity(key)}
                >
                  <Text style={[styles.advancedOptionText, { color: active ? c.primary : c.textSecondary }]}>{label}</Text>
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity onPress={() => setAdvancedFilterOpen(false)} style={[styles.advancedCloseBtn, { borderColor: c.border }]}>
              <Text style={[styles.advancedCloseText, { color: c.textSecondary }]}>Close</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* List */}
      {loading ? (
        <View style={[styles.centered, { backgroundColor: c.background }]}>
          <ActivityIndicator color={c.primary} size="large" />
          <Text style={[styles.loadingText, { color: c.textMuted }]}>Loading drivers…</Text>
        </View>
      ) : error ? (
        <View style={[styles.centered, { backgroundColor: c.background }]}>
          <AlertCircle size={40} color={c.danger} strokeWidth={1.5} />
          <Text style={[styles.errorText, { color: c.textPrimary }]}>Failed to load</Text>
          <Text style={[styles.errorSub, { color: c.textMuted }]}>{error}</Text>
          <TouchableOpacity
            onPress={() =>
              fetchPage(0, activeSearch, statusFilter, assignedFilter, journeyActivityFilter)
            }
            style={[styles.retryBtn, { backgroundColor: c.primary }]}
          >
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          style={[styles.list, { backgroundColor: c.background }]}
          data={drivers}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <DriverRow
              item={item}
              c={c}
              isDark={isDark}
              isLast={index === drivers.length - 1}
              onPress={() =>
                router.push({ pathname: "/driver-detail", params: { userId: item.id } })
              }
              onAvatarPress={() => {
                const uri = resolveUrl(item.avatarUrl);
                if (uri) setPreviewUri(uri);
              }}
            />
          )}
          contentContainerStyle={styles.listContent}
          onRefresh={handleRefresh}
          refreshing={refreshing}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.3}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.empty}>
              {activeSearch || hasActiveFilters ? (
                <>
                  <Search size={40} color={c.textMuted} strokeWidth={1.2} />
                  <Text style={[styles.emptyText, { color: c.textPrimary }]}>No results</Text>
                  <Text style={[styles.emptySub, { color: c.textMuted }]}>
                    {activeSearch
                      ? `No drivers match "${activeSearch}"`
                      : "No drivers match the selected filters"}
                  </Text>
                  {hasActiveFilters && (
                    <TouchableOpacity onPress={resetFilters} style={[styles.retryBtn, { backgroundColor: c.primary }]}>
                      <Text style={styles.retryText}>Clear filters</Text>
                    </TouchableOpacity>
                  )}
                </>
              ) : (
                <>
                  <Users size={44} color={c.textMuted} strokeWidth={1.2} />
                  <Text style={[styles.emptyText, { color: c.textMuted }]}>No drivers found</Text>
                </>
              )}
            </View>
          }
          ListFooterComponent={
            page + 1 < totalPages ? (
              <View style={styles.footer}>
                <ActivityIndicator color={c.primary} size="small" />
              </View>
            ) : null
          }
        />
      )}
      {/* Add Driver FAB */}
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() => router.push("/add-driver")}
        style={[styles.fab, { backgroundColor: c.primary }]}
      >
        <Plus size={22} color="#FFF" strokeWidth={2.5} />
      </TouchableOpacity>

      {/* Avatar preview modal */}
      <ImagePreviewModal
        visible={!!previewUri}
        images={previewUri ? [previewUri] : []}
        initialIndex={0}
        onClose={() => setPreviewUri(null)}
      />
    </SafeAreaView>
  );
}

// ─── Row styles ───────────────────────────────────────────────────────────────

const rowStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 12,
  },
  avatarWrap: { position: "relative" },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  avatarFallback: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  initials: { color: "#FFF", fontSize: 16, fontFamily: "Poppins-SemiBold" },
  onlineDot: {
    position: "absolute",
    bottom: 1,
    right: 1,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
  },
  info: { flex: 1, gap: 3 },
  nameLine: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  name: { fontSize: 15, fontFamily: "Poppins-SemiBold", flexShrink: 1 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 20,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  badgeText: { fontSize: 10, fontFamily: "SpaceGrotesk-SemiBold" },
  phone: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },
  detailLine: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 1 },
  detailText: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular", flex: 1 },
});

// ─── Screen styles ────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1 },
  filterBar: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 0,
  },
  compactFilterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabRow: { flexDirection: "row", alignItems: "stretch", flex: 1 },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderBottomWidth: 2.5,
  },
  tabContent: { flexDirection: "row", alignItems: "center", gap: 6 },
  tabText: { fontSize: 12, fontFamily: "SpaceGrotesk-SemiBold", textAlign: "center" },
  tabBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  tabBadgeText: { fontSize: 11, fontFamily: "SpaceGrotesk-SemiBold" },
  filterIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  filterHintRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 7,
  },
  filterHintText: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },
  clearText: { fontSize: 12, fontFamily: "SpaceGrotesk-SemiBold" },
  advancedModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.2)",
    alignItems: "flex-end",
    justifyContent: "flex-start",
    paddingTop: 130,
    paddingRight: 14,
  },
  advancedModalCard: {
    width: 210,
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    gap: 7,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  advancedTitle: { fontSize: 12, fontFamily: "SpaceGrotesk-SemiBold", marginBottom: 2 },
  advancedOption: { borderWidth: 1, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10 },
  advancedOptionText: { fontSize: 13, fontFamily: "SpaceGrotesk-Medium" },
  advancedCloseBtn: {
    marginTop: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  advancedCloseText: { fontSize: 13, fontFamily: "SpaceGrotesk-Medium" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  searchWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Regular",
    padding: 0,
    margin: 0,
  },
  countChip: {
    minWidth: 30,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  countText: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Bold",
  },
  list: { flex: 1 },
  listContent: { flexGrow: 1 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 32 },
  loadingText: { fontSize: 14, fontFamily: "SpaceGrotesk-Regular" },
  errorText: { fontSize: 16, fontFamily: "Poppins-SemiBold" },
  errorSub: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular", textAlign: "center" },
  retryBtn: { paddingHorizontal: 24, paddingVertical: 11, borderRadius: 12, marginTop: 4 },
  retryText: { color: "#FFF", fontSize: 14, fontFamily: "SpaceGrotesk-SemiBold" },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15, fontFamily: "Poppins-SemiBold" },
  emptySub: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular", textAlign: "center", paddingHorizontal: 24 },
  footer: { paddingVertical: 20, alignItems: "center" },
  fab: {
    position: "absolute",
    bottom: 28,
    right: 20,
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.38,
    shadowRadius: 12,
    elevation: 10,
  },
});
