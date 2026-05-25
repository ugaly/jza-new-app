import { resolveUrl } from "@/api/config";
import {
  type Vehicle,
  type VehicleAssignedFilter,
  type VehicleStatusFilter,
  getCompanyVehicles,
} from "@/api/vehicles";
import AuthImage from "@/components/AuthImage";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusEffect, useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowLeft,
  Car,
  ChevronRight,
  Package,
  Plus,
  SlidersHorizontal,
  Truck,
  User,
} from "lucide-react-native";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// ─── Sub-types for chips ──────────────────────────────────────────────────────

type StatusChip   = VehicleStatusFilter;
type AssignedChip = VehicleAssignedFilter;

const STATUS_CHIPS: { key: StatusChip; label: string }[] = [
  { key: "all",      label: "All"      },
  { key: "active",   label: "Active"   },
  { key: "inactive", label: "Inactive" },
];

const ASSIGNED_CHIPS: { key: AssignedChip; label: string }[] = [
  { key: "all",        label: "All"        },
  { key: "assigned",   label: "Assigned"   },
  { key: "unassigned", label: "Unassigned" },
];

// ─── Vehicle row ──────────────────────────────────────────────────────────────

function VehicleRow({
  item,
  c,
  isLast,
  onPress,
}: {
  item: Vehicle;
  c: ReturnType<typeof useTheme>["colors"];
  isLast: boolean;
  onPress: () => void;
}) {
  const isHeavy  = item.type === "HEAVY";
  const accent   = isHeavy ? "#F97316" : "#3B82F6";
  const hasDriver = !!item.currentDriver;

  const label = isHeavy
    ? [item.horse?.plateNumber, item.trailer?.plateNumber].filter(Boolean).join(" / ") || item.model
    : item.plateNumber ?? item.model;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={[vr.row, { backgroundColor: c.surface }, !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }]}
    >
      {/* Icon */}
      <View style={[vr.iconBox, { backgroundColor: accent + "18" }]}>
        {isHeavy ? <Truck size={18} color={accent} strokeWidth={2} /> : <Car size={18} color={accent} strokeWidth={2} />}
      </View>

      {/* Info */}
      <View style={{ flex: 1, gap: 3 }}>
        <View style={vr.titleRow}>
          <Text style={[vr.code, { color: c.textPrimary }]}>{item.code}</Text>
          <View style={[vr.typeBadge, { backgroundColor: accent + "18", borderColor: accent + "40" }]}>
            <Text style={[vr.typeText, { color: accent }]}>{item.type}</Text>
          </View>
          {!item.active && (
            <View style={[vr.typeBadge, { backgroundColor: c.danger + "18", borderColor: c.danger + "40" }]}>
              <Text style={[vr.typeText, { color: c.danger }]}>Inactive</Text>
            </View>
          )}
        </View>

        <Text style={[vr.plate, { color: c.textSecondary }]} numberOfLines={1}>{label}</Text>

        {item.description ? (
          <Text style={[vr.desc, { color: c.textMuted }]} numberOfLines={1}>{item.description}</Text>
        ) : null}

        {/* Driver pill */}
        {hasDriver ? (
          <View style={vr.driverRow}>
            {item.currentDriver!.avatarUrl ? (
              <AuthImage
                source={{ uri: resolveUrl(item.currentDriver!.avatarUrl) }}
                style={vr.driverAvatar}
                contentFit="cover"
              />
            ) : (
              <View style={[vr.driverAvatar, vr.driverAvatarFallback, { backgroundColor: c.primary + "22" }]}>
                <User size={8} color={c.primary} strokeWidth={2} />
              </View>
            )}
            <Text style={[vr.driverName, { color: c.primary }]} numberOfLines={1}>
              {item.currentDriver!.fullName}
            </Text>
          </View>
        ) : (
          <Text style={[vr.unassigned, { color: c.textMuted }]}>No driver assigned</Text>
        )}
      </View>

      {/* Right side: status dot + chevron */}
      <View style={vr.rightCol}>
        <View style={[vr.activeDot, { backgroundColor: item.active ? "#22C55E" : "#EF4444" }]} />
        <ChevronRight size={15} color={c.border} strokeWidth={2} />
      </View>
    </TouchableOpacity>
  );
}

const vr = StyleSheet.create({
  row: {
    flexDirection: "row", alignItems: "flex-start",
    paddingHorizontal: 16, paddingVertical: 14, gap: 12,
  },
  iconBox: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", marginTop: 2 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  code:     { fontSize: 15, fontFamily: "SpaceGrotesk-SemiBold" },
  plate:    { fontSize: 13, fontFamily: "SpaceGrotesk-Regular" },
  desc:     { fontSize: 11, fontFamily: "SpaceGrotesk-Regular" },
  typeBadge: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  typeText:  { fontSize: 10, fontFamily: "SpaceGrotesk-SemiBold" },
  driverRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  driverAvatar: { width: 16, height: 16, borderRadius: 8 },
  driverAvatarFallback: { alignItems: "center", justifyContent: "center" },
  driverName: { fontSize: 12, fontFamily: "SpaceGrotesk-Medium" },
  unassigned: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular", marginTop: 2 },
  activeDot:  { width: 8, height: 8, borderRadius: 4 },
  rightCol:   { alignItems: "center", justifyContent: "space-between", gap: 6, paddingTop: 4 },
});

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function VehiclesScreen() {
  const { colors, isDark } = useTheme();
  const { user }           = useAuth();
  const router             = useRouter();
  const c                  = colors;

  const [allVehicles, setAllVehicles] = useState<Vehicle[]>([]);
  const [statusFilter,   setStatusFilter]   = useState<StatusChip>("all");
  const [assignedFilter, setAssignedFilter] = useState<AssignedChip>("all");
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error,      setError]      = useState<string | null>(null);
  const initialLoadDone = useRef(false);

  // ── Derived ─────────────────────────────────────────────────────────────────

  const vehicles = allVehicles.filter((v) => {
    const statusOk =
      statusFilter === "all"     ? true :
      statusFilter === "active"  ? v.active :
                                   !v.active;
    const assignedOk =
      assignedFilter === "all"        ? true :
      assignedFilter === "assigned"   ? !!v.currentDriver :
                                        !v.currentDriver;
    return statusOk && assignedOk;
  });

  // ── Counts for chips ─────────────────────────────────────────────────────────

  const normalCount  = allVehicles.filter((v) => v.type === "NORMAL").length;
  const heavyCount   = allVehicles.filter((v) => v.type === "HEAVY").length;
  const activeCount  = allVehicles.filter((v) => v.active).length;
  const assignedCount = allVehicles.filter((v) => !!v.currentDriver).length;

  // ── Fetch ───────────────────────────────────────────────────────────────────

  const fetchVehicles = useCallback(async (silent = false) => {
    if (!user?.companyId) return;
    if (!silent) setLoading(true);
    setError(null);
    const res = await getCompanyVehicles(user.companyId);
    setLoading(false);
    if (!res.success) { setError(res.error); return; }
    setAllVehicles(res.data);
  }, [user?.companyId]);

  useFocusEffect(
    useCallback(() => {
      fetchVehicles(!initialLoadDone.current);
      initialLoadDone.current = true;
    }, [fetchVehicles]),
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchVehicles(true);
    setRefreshing(false);
  };

  const hasFilters = statusFilter !== "all" || assignedFilter !== "all";
  const resetFilters = () => { setStatusFilter("all"); setAssignedFilter("all"); };
  const countForAssigned = (key: AssignedChip) =>
    key === "all" ? allVehicles.length : key === "assigned" ? assignedCount : allVehicles.length - assignedCount;
  const countForStatus = (key: StatusChip) =>
    key === "all" ? allVehicles.length : key === "active" ? activeCount : allVehicles.length - activeCount;

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: c.surface }]} edges={["top"]}>

      {/* Header */}
      <View style={[s.header, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <ArrowLeft size={20} color={c.textPrimary} strokeWidth={2} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[s.headerTitle, { color: c.textPrimary }]}>Vehicles</Text>
          <Text style={[s.headerSub, { color: c.textMuted }]}>Fleet management</Text>
        </View>
        {/* Summary badges */}
        {allVehicles.length > 0 && !loading && (
          <View style={s.headerBadges}>
            <View style={[s.hBadge, { backgroundColor: "#3B82F618" }]}>
              <Car size={10} color="#3B82F6" strokeWidth={2} />
              <Text style={[s.hBadgeText, { color: "#3B82F6" }]}>{normalCount}</Text>
            </View>
            <View style={[s.hBadge, { backgroundColor: "#F9731618" }]}>
              <Truck size={10} color="#F97316" strokeWidth={2} />
              <Text style={[s.hBadgeText, { color: "#F97316" }]}>{heavyCount}</Text>
            </View>
          </View>
        )}
      </View>

      {/* Filter bar */}
      <View style={[s.filterBar, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
        <View style={[s.compactFilterRow, { borderBottomColor: c.border }]}>
          <View style={s.tabRow}>
            {ASSIGNED_CHIPS.map(({ key, label }) => {
              const active = assignedFilter === key;
              const cnt = countForAssigned(key);
              return (
                <TouchableOpacity
                  key={key}
                  onPress={() => setAssignedFilter(key)}
                  activeOpacity={0.75}
                  style={[s.tabItem, { borderBottomColor: active ? c.primary : "transparent" }]}
                >
                  <View style={s.tabContent}>
                    <Text style={[s.tabText, { color: active ? c.primary : c.textSecondary }]}>{label}</Text>
                    <View style={[s.tabBadge, { backgroundColor: active ? c.primary + "20" : c.border + "55" }]}>
                      <Text style={[s.tabBadgeText, { color: active ? c.primary : c.textMuted }]}>{cnt}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
          <TouchableOpacity
            onPress={() => setStatusModalOpen(true)}
            style={[s.filterIconBtn, { borderColor: c.border, backgroundColor: c.background }]}
            activeOpacity={0.8}
          >
            <SlidersHorizontal size={16} color={c.primary} strokeWidth={2.2} />
          </TouchableOpacity>
        </View>
        {hasFilters && (
          <View style={s.filterHintRow}>
            <Text style={[s.filterHintText, { color: c.textMuted }]}>
              Status: {statusFilter === "all" ? "All" : statusFilter === "active" ? "Active" : "Inactive"}
            </Text>
            <TouchableOpacity onPress={resetFilters} activeOpacity={0.75}>
              <Text style={[s.clearText, { color: c.danger }]}>Clear</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <Modal
        visible={statusModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setStatusModalOpen(false)}
      >
        <TouchableOpacity
          style={s.statusModalOverlay}
          activeOpacity={1}
          onPress={() => setStatusModalOpen(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => {}}
            style={[s.statusModalCard, { backgroundColor: c.surface, borderColor: c.border }]}
          >
            <Text style={[s.statusTitle, { color: c.textPrimary }]}>Status filter</Text>
            {STATUS_CHIPS.map(({ key, label }) => {
              const active = statusFilter === key;
              const cnt = countForStatus(key);
              return (
                <TouchableOpacity
                  key={key}
                  style={[
                    s.statusOption,
                    { borderColor: active ? c.primary : c.border, backgroundColor: active ? c.primary + "12" : c.background },
                  ]}
                  onPress={() => {
                    setStatusFilter(key);
                    setStatusModalOpen(false);
                  }}
                >
                  <View style={s.statusOptionRow}>
                    <Text style={[s.statusOptionText, { color: active ? c.primary : c.textSecondary }]}>{label}</Text>
                    <View style={[s.statusOptionBadge, { backgroundColor: active ? c.primary + "20" : c.border + "66" }]}>
                      <Text style={[s.statusOptionBadgeText, { color: active ? c.primary : c.textMuted }]}>{cnt}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Body */}
      {loading ? (
        <View style={[s.centered, { backgroundColor: c.background }]}>
          <ActivityIndicator color={c.primary} size="large" />
          <Text style={[s.hint, { color: c.textMuted }]}>Loading vehicles…</Text>
        </View>
      ) : error ? (
        <View style={[s.centered, { backgroundColor: c.background }]}>
          <AlertCircle size={40} color={c.danger} strokeWidth={1.5} />
          <Text style={[s.errorText, { color: c.textPrimary }]}>Failed to load</Text>
          <Text style={[s.hint, { color: c.textMuted }]}>{error}</Text>
          <TouchableOpacity onPress={() => fetchVehicles()} style={[s.retryBtn, { backgroundColor: c.primary }]}>
            <Text style={s.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          style={{ backgroundColor: c.background }}
          data={vehicles}
          keyExtractor={(v) => v.id}
          contentContainerStyle={s.listContent}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          showsVerticalScrollIndicator={false}
          renderItem={({ item, index }) => (
            <VehicleRow
              item={item}
              c={c}
              isLast={index === vehicles.length - 1}
              onPress={() => router.push({ pathname: "/vehicle-detail", params: { vehicleId: item.id } })}
            />
          )}
          ListEmptyComponent={
            <View style={s.empty}>
              <Package size={44} color={c.textMuted} strokeWidth={1.2} />
              <Text style={[s.emptyText, { color: c.textMuted }]}>
                {hasFilters ? "No vehicles match your filters" : "No vehicles yet"}
              </Text>
              {hasFilters && (
                <TouchableOpacity onPress={resetFilters} style={[s.clearFiltersBtn, { borderColor: c.border }]}>
                  <Text style={[s.clearFiltersText, { color: c.textSecondary }]}>Clear filters</Text>
                </TouchableOpacity>
              )}
            </View>
          }
        />
      )}

      {/* FAB */}
      <TouchableOpacity
        onPress={() => router.push("/add-vehicle")}
        style={[s.fab, { backgroundColor: c.primary }]}
        activeOpacity={0.88}
      >
        <Plus size={22} color="#FFF" strokeWidth={2.5} />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 16, paddingVertical: 12, gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn:     { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 16, fontFamily: "Poppins-SemiBold" },
  headerSub:   { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", marginTop: -1 },
  headerBadges: { flexDirection: "row", gap: 5 },
  hBadge: { flexDirection: "row", alignItems: "center", gap: 3, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  hBadgeText: { fontSize: 12, fontFamily: "SpaceGrotesk-SemiBold" },

  filterBar: { borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, paddingTop: 6, paddingBottom: 0 },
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
  statusModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.2)",
    alignItems: "flex-end",
    justifyContent: "flex-start",
    paddingTop: 130,
    paddingRight: 14,
  },
  statusModalCard: {
    width: 190,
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
  statusTitle: { fontSize: 12, fontFamily: "SpaceGrotesk-SemiBold", marginBottom: 2 },
  statusOption: { borderWidth: 1, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10 },
  statusOptionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  statusOptionText: { fontSize: 13, fontFamily: "SpaceGrotesk-Medium" },
  statusOptionBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  statusOptionBadgeText: { fontSize: 11, fontFamily: "SpaceGrotesk-SemiBold" },

  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 32 },
  errorText: { fontSize: 16, fontFamily: "Poppins-SemiBold" },
  hint:      { fontSize: 13, fontFamily: "SpaceGrotesk-Regular", textAlign: "center" },
  retryBtn:  { marginTop: 6, paddingHorizontal: 24, paddingVertical: 10, borderRadius: 12 },
  retryText: { color: "#FFF", fontFamily: "SpaceGrotesk-SemiBold", fontSize: 14 },

  listContent: { paddingBottom: 100, flexGrow: 1 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 80, gap: 12 },
  emptyText: { fontSize: 14, fontFamily: "SpaceGrotesk-Regular" },
  clearFiltersBtn: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8 },
  clearFiltersText: { fontSize: 13, fontFamily: "SpaceGrotesk-Medium" },

  fab: {
    position: "absolute", bottom: 28, right: 22,
    width: 54, height: 54, borderRadius: 27,
    alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
});
