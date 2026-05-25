import {
  type VehiclePart,
  type VehiclePartType,
  getVehicleParts,
} from "@/api/vehicle-parts";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusEffect, useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowLeft,
  ChevronRight,
  SlidersHorizontal,
  Layers,
  Plus,
  Truck,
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

// ─── Constants ────────────────────────────────────────────────────────────────

type FilterType = "ALL" | VehiclePartType;
type AssignmentFilter = "ALL" | "ASSIGNED" | "UNASSIGNED";

const FILTER_OPTIONS: { key: FilterType; label: string }[] = [
  { key: "ALL", label: "All parts" },
  { key: "HORSE", label: "Horses" },
  { key: "TRAILER", label: "Trailers" },
];

const ASSIGNMENT_OPTIONS: { key: AssignmentFilter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "ASSIGNED", label: "Assigned" },
  { key: "UNASSIGNED", label: "Unassigned" },
];

// ─── Part row ─────────────────────────────────────────────────────────────────

function PartRow({
  item,
  c,
  onPress,
}: {
  item: VehiclePart;
  c: ReturnType<typeof useTheme>["colors"];
  onPress: (item: VehiclePart) => void;
}) {
  const isHorse = item.partType === "HORSE";
  const accent  = isHorse ? "#F97316" : "#8B5CF6";

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => onPress(item)}
      style={[rs.row, { backgroundColor: c.surface, borderColor: c.border }]}
    >
      {/* Type icon */}
      <View style={[rs.iconBox, { backgroundColor: accent + "18" }]}>
        <Truck size={18} color={accent} strokeWidth={2} />
      </View>

      {/* Info */}
      <View style={{ flex: 1, gap: 2 }}>
        <View style={rs.titleRow}>
          <Text style={[rs.plate, { color: c.textPrimary }]}>{item.plateNumber}</Text>
          <View style={[rs.typeBadge, { backgroundColor: accent + "18", borderColor: accent + "40" }]}>
            <Text style={[rs.typeText, { color: accent }]}>{item.partType}</Text>
          </View>
          <View
            style={[
              rs.assignBadge,
              {
                backgroundColor: item.assigned ? "#22C55E18" : "#F59E0B18",
                borderColor: item.assigned ? "#22C55E40" : "#F59E0B40",
              },
            ]}
          >
            <Text style={[rs.assignText, { color: item.assigned ? "#16A34A" : "#D97706" }]}>
              {item.assigned ? "ASSIGNED" : "UNASSIGNED"}
            </Text>
          </View>
        </View>
        <Text style={[rs.model, { color: c.textSecondary }]}>{item.model}</Text>
        {item.description ? (
          <Text style={[rs.desc, { color: c.textMuted }]} numberOfLines={1}>{item.description}</Text>
        ) : null}
      </View>

      {/* Status + open */}
      <View style={rs.actions}>
        <View style={[rs.statusDot, { backgroundColor: item.active ? "#22C55E" : "#EF4444" }]} />
        <ChevronRight size={18} color={c.textMuted} strokeWidth={2.2} />
      </View>
    </TouchableOpacity>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function VehiclePartsScreen() {
  const { colors } = useTheme();
  const { user }           = useAuth();
  const router             = useRouter();
  const c                  = colors;

  const [allParts,   setAllParts]   = useState<VehiclePart[]>([]);
  const [partFilter, setPartFilter] = useState<FilterType>("ALL");
  const [assignFilter, setAssignFilter] = useState<AssignmentFilter>("ALL");
  const [assignmentModalOpen, setAssignmentModalOpen] = useState(false);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error,      setError]      = useState<string | null>(null);
  const initialLoadDone = useRef(false);

  // Server already applies filters; this is the rendered list.
  const parts = allParts;

  // Counts per type for badges
  const countAll     = allParts.length;
  const countHorse   = allParts.filter((p) => p.partType === "HORSE").length;
  const countTrailer = allParts.filter((p) => p.partType === "TRAILER").length;
  const countForType = (k: FilterType) =>
    k === "ALL" ? countAll : k === "HORSE" ? countHorse : countTrailer;
  const countAssigned = allParts.filter((p) => p.assigned).length;
  const countUnassigned = allParts.filter((p) => !p.assigned).length;
  const countForAssignment = (k: AssignmentFilter) =>
    k === "ALL" ? allParts.length : k === "ASSIGNED" ? countAssigned : countUnassigned;
  // ── Fetch ───────────────────────────────────────────────────────────────────

  const fetchParts = useCallback(async (silent = false) => {
    if (!user?.companyId) return;
    if (!silent) setLoading(true);
    setError(null);
    const res = await getVehicleParts(user.companyId, {
      partType: partFilter === "ALL" ? undefined : partFilter,
      assigned:
        assignFilter === "ALL"
          ? undefined
          : assignFilter === "ASSIGNED",
    });
    setLoading(false);
    if (!res.success) { setError(res.error); return; }
    setAllParts(res.data);
  }, [user?.companyId, partFilter, assignFilter]);

  // Reload every time the screen comes into focus
  useFocusEffect(
    useCallback(() => {
      fetchParts(!initialLoadDone.current);
      initialLoadDone.current = true;
    }, [fetchParts]),
  );

  const applyPartFilter = (f: FilterType) => setPartFilter(f);
  const applyAssignFilter = (f: AssignmentFilter) => setAssignFilter(f);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchParts(true);
    setRefreshing(false);
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: c.surface }]} edges={["top"]}>

      {/* Header */}
      <View style={[s.header, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <ArrowLeft size={20} color={c.textPrimary} strokeWidth={2} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[s.headerTitle, { color: c.textPrimary }]}>Vehicle Parts</Text>
          <Text style={[s.headerSub, { color: c.textMuted }]}>Horses & Trailers</Text>
        </View>
        {parts.length > 0 && (
          <View style={[s.countChip, { backgroundColor: c.primary + "18" }]}>
            <Text style={[s.countText, { color: c.primary }]}>{parts.length}</Text>
          </View>
        )}
      </View>

      {/* Compact tab filters */}
      <View style={[s.filterBar, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
        <View style={[s.compactFilterRow, { borderBottomColor: c.border }]}>
          <View style={s.tabRow}>
            {FILTER_OPTIONS.map(({ key, label }) => {
              const active = partFilter === key;
              const cnt = countForType(key);
              return (
                <TouchableOpacity
                  key={key}
                  onPress={() => applyPartFilter(key)}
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
            onPress={() => setAssignmentModalOpen(true)}
            style={[s.filterIconBtn, { borderColor: c.border, backgroundColor: c.background }]}
            activeOpacity={0.8}
          >
            <SlidersHorizontal size={16} color={c.primary} strokeWidth={2.2} />
          </TouchableOpacity>
        </View>
      </View>

      <Modal
        visible={assignmentModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAssignmentModalOpen(false)}
      >
        <TouchableOpacity
          style={s.assignmentModalOverlay}
          activeOpacity={1}
          onPress={() => setAssignmentModalOpen(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => {}}
            style={[s.assignmentModalCard, { backgroundColor: c.surface, borderColor: c.border }]}
          >
            <Text style={[s.assignmentTitle, { color: c.textPrimary }]}>Assignment filter</Text>
            {ASSIGNMENT_OPTIONS.map(({ key, label }) => {
              const active = assignFilter === key;
              const cnt = countForAssignment(key);
              return (
                <TouchableOpacity
                  key={key}
                  style={[
                    s.assignmentOption,
                    { borderColor: active ? c.primary : c.border, backgroundColor: active ? c.primary + "12" : c.background },
                  ]}
                  onPress={() => {
                    applyAssignFilter(key);
                    setAssignmentModalOpen(false);
                  }}
                >
                  <View style={s.assignmentOptionRow}>
                    <Text style={[s.assignmentOptionText, { color: active ? c.primary : c.textSecondary }]}>
                      {label}
                    </Text>
                    <View style={[s.assignmentOptionBadge, { backgroundColor: active ? c.primary + "20" : c.border + "66" }]}>
                      <Text style={[s.assignmentOptionBadgeText, { color: active ? c.primary : c.textMuted }]}>{cnt}</Text>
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
          <Text style={[s.hint, { color: c.textMuted }]}>Loading parts…</Text>
        </View>
      ) : error ? (
        <View style={[s.centered, { backgroundColor: c.background }]}>
          <AlertCircle size={40} color={c.danger} strokeWidth={1.5} />
          <Text style={[s.errorText, { color: c.textPrimary }]}>Failed to load</Text>
          <Text style={[s.hint, { color: c.textMuted }]}>{error}</Text>
          <TouchableOpacity onPress={() => fetchParts()} style={[s.retryBtn, { backgroundColor: c.primary }]}>
            <Text style={s.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          style={{ backgroundColor: c.background }}
          data={parts}
          keyExtractor={(p) => p.id}
          contentContainerStyle={s.listContent}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <PartRow
              item={item}
              c={c}
              onPress={() => router.push({ pathname: "/vehicle-part-detail", params: { partId: item.id } })}
            />
          )}
          ItemSeparatorComponent={() => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginLeft: 72 }} />}
          ListEmptyComponent={
            <View style={s.empty}>
              <Layers size={44} color={c.textMuted} strokeWidth={1.2} />
              <Text style={[s.emptyText, { color: c.textMuted }]}>
                No parts match the selected filters
              </Text>
            </View>
          }
        />
      )}

      {/* FAB */}
      <TouchableOpacity
        onPress={() => router.push("/add-vehicle-part")}
        style={[s.fab, { backgroundColor: c.primary }]}
        activeOpacity={0.88}
      >
        <Plus size={22} color="#FFF" strokeWidth={2.5} />
      </TouchableOpacity>

    </SafeAreaView>
  );
}

// ─── Row styles ───────────────────────────────────────────────────────────────

const rs = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
    borderBottomWidth: 0,
  },
  iconBox: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  plate:  { fontSize: 15, fontFamily: "SpaceGrotesk-SemiBold" },
  model:  { fontSize: 13, fontFamily: "SpaceGrotesk-Regular" },
  desc:   { fontSize: 11, fontFamily: "SpaceGrotesk-Regular" },
  typeBadge: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  typeText:  { fontSize: 10, fontFamily: "SpaceGrotesk-SemiBold" },
  assignBadge: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  assignText: { fontSize: 10, fontFamily: "SpaceGrotesk-SemiBold" },
  actions: { flexDirection: "row", alignItems: "center", gap: 14 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
});

// ─── Screen styles ────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 16, paddingVertical: 12, gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 16, fontFamily: "Poppins-SemiBold" },
  headerSub:   { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", marginTop: -1 },
  countChip: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  countText: { fontSize: 13, fontFamily: "SpaceGrotesk-SemiBold" },

  filterBar: { borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, paddingTop: 6, paddingBottom: 0 },
  compactFilterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabRow: {
    flexDirection: "row",
    alignItems: "stretch",
    flex: 1,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderBottomWidth: 2.5,
  },
  tabText: { fontSize: 12, fontFamily: "SpaceGrotesk-SemiBold", textAlign: "center" },
  tabContent: { flexDirection: "row", alignItems: "center", gap: 6 },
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
  assignmentModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.2)",
    alignItems: "flex-end",
    justifyContent: "flex-start",
    paddingTop: 130,
    paddingRight: 14,
  },
  assignmentModalCard: {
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
  assignmentTitle: { fontSize: 12, fontFamily: "SpaceGrotesk-SemiBold", marginBottom: 2 },
  assignmentOption: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  assignmentOptionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  assignmentOptionText: { fontSize: 13, fontFamily: "SpaceGrotesk-Medium" },
  assignmentOptionBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  assignmentOptionBadgeText: { fontSize: 11, fontFamily: "SpaceGrotesk-SemiBold" },

  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 32 },
  errorText: { fontSize: 16, fontFamily: "Poppins-SemiBold" },
  hint:      { fontSize: 13, fontFamily: "SpaceGrotesk-Regular", textAlign: "center" },
  retryBtn:  { marginTop: 6, paddingHorizontal: 24, paddingVertical: 10, borderRadius: 12 },
  retryText: { color: "#FFF", fontFamily: "SpaceGrotesk-SemiBold", fontSize: 14 },

  listContent: { paddingBottom: 100, flexGrow: 1 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 80, gap: 12 },
  emptyText: { fontSize: 14, fontFamily: "SpaceGrotesk-Regular" },

  fab: {
    position: "absolute", bottom: 28, right: 22,
    width: 54, height: 54, borderRadius: 27,
    alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
});
