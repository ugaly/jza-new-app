import {
  type VehiclePart,
  type VehiclePartType,
  activateVehiclePart,
  deactivateVehiclePart,
  deleteVehiclePart,
  getVehicleParts,
  getVehiclePartHistory,
  type VehiclePartHistoryEntry,
} from "@/api/vehicle-parts";
import TimelineHistoryModal, { type TimelineHistoryRow } from "@/components/TimelineHistoryModal";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusEffect, useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowLeft,
  History,
  Layers,
  Plus,
  PowerOff,
  Trash2,
  Truck,
  Zap,
} from "lucide-react-native";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// ─── Constants ────────────────────────────────────────────────────────────────

type FilterType = "ALL" | VehiclePartType;

const FILTER_OPTIONS: { key: FilterType; label: string; color: string }[] = [
  { key: "ALL",     label: "All",      color: "#6366F1" },
  { key: "HORSE",   label: "Horses",   color: "#F97316" },
  { key: "TRAILER", label: "Trailers", color: "#8B5CF6" },
];

function mapPartHistoryToRows(items: VehiclePartHistoryEntry[]): TimelineHistoryRow[] {
  return [...items]
    .sort((a, b) => new Date(b.happenedAt).getTime() - new Date(a.happenedAt).getTime())
    .map((e) => ({
      id: e.id,
      title: e.details,
      badge: e.eventType,
      dateLine: new Date(e.happenedAt).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    }));
}

// ─── Part row ─────────────────────────────────────────────────────────────────

function PartRow({
  item,
  c,
  isDark,
  onToggle,
  onDelete,
  onHistory,
}: {
  item: VehiclePart;
  c: ReturnType<typeof useTheme>["colors"];
  isDark: boolean;
  onToggle: (item: VehiclePart) => void;
  onDelete: (item: VehiclePart) => void;
  onHistory: () => void;
}) {
  const isHorse = item.partType === "HORSE";
  const accent  = isHorse ? "#F97316" : "#8B5CF6";

  return (
    <View style={[rs.row, { backgroundColor: c.surface, borderColor: c.border }]}>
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
        </View>
        <Text style={[rs.model, { color: c.textSecondary }]}>{item.model}</Text>
        {item.description ? (
          <Text style={[rs.desc, { color: c.textMuted }]} numberOfLines={1}>{item.description}</Text>
        ) : null}
      </View>

      {/* Status + actions */}
      <View style={rs.actions}>
        <View style={[rs.statusDot, { backgroundColor: item.active ? "#22C55E" : "#EF4444" }]} />
        <TouchableOpacity onPress={onHistory} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
          <History size={16} color={c.primary} strokeWidth={2} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => onToggle(item)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
          {item.active
            ? <PowerOff size={16} color={c.textMuted} strokeWidth={2} />
            : <Zap       size={16} color="#22C55E"     strokeWidth={2} />}
        </TouchableOpacity>
        <TouchableOpacity onPress={() => onDelete(item)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
          <Trash2 size={16} color={c.danger} strokeWidth={2} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function VehiclePartsScreen() {
  const { colors, isDark } = useTheme();
  const { user }           = useAuth();
  const router             = useRouter();
  const c                  = colors;

  const [allParts,   setAllParts]   = useState<VehiclePart[]>([]);
  const [filter,     setFilter]     = useState<FilterType>("ALL");
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error,      setError]      = useState<string | null>(null);
  const initialLoadDone = useRef(false);

  const [timeline, setTimeline] = useState<{
    visible: boolean;
    title: string;
    loading: boolean;
    error: string | null;
    rows: TimelineHistoryRow[];
  }>({ visible: false, title: "", loading: false, error: null, rows: [] });

  const closeTimeline = () =>
    setTimeline((t) => ({ ...t, visible: false }));

  const openPartHistoryModal = async (item: VehiclePart) => {
    setTimeline({
      visible: true,
      title: `${item.partType === "HORSE" ? "Horse" : "Trailer"} · ${item.plateNumber}`,
      loading: true,
      error: null,
      rows: [],
    });
    const res = await getVehiclePartHistory(item.id);
    if (!res.success) {
      setTimeline((t) => ({ ...t, loading: false, error: res.error }));
      return;
    }
    setTimeline((t) => ({ ...t, loading: false, rows: mapPartHistoryToRows(res.data) }));
  };

  // Derived filtered list
  const parts = filter === "ALL" ? allParts : allParts.filter((p) => p.partType === filter);

  // Counts per type for badges
  const countAll     = allParts.length;
  const countHorse   = allParts.filter((p) => p.partType === "HORSE").length;
  const countTrailer = allParts.filter((p) => p.partType === "TRAILER").length;
  const countFor = (k: FilterType) =>
    k === "ALL" ? countAll : k === "HORSE" ? countHorse : countTrailer;

  // ── Fetch ───────────────────────────────────────────────────────────────────

  const fetchParts = useCallback(async (silent = false) => {
    if (!user?.companyId) return;
    if (!silent) setLoading(true);
    setError(null);
    const res = await getVehicleParts(user.companyId);
    setLoading(false);
    if (!res.success) { setError(res.error); return; }
    setAllParts(res.data);
  }, [user?.companyId]);

  // Reload every time the screen comes into focus
  useFocusEffect(
    useCallback(() => {
      fetchParts(!initialLoadDone.current);
      initialLoadDone.current = true;
    }, [fetchParts]),
  );

  const applyFilter = (f: FilterType) => setFilter(f);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchParts(true);
    setRefreshing(false);
  };

  // ── Actions ─────────────────────────────────────────────────────────────────

  const handleToggle = (item: VehiclePart) => {
    const action = item.active ? "deactivate" : "activate";
    const label  = item.active ? "Deactivate" : "Activate";
    const note   = !item.active ? "" :
      item.partType === "TRAILER"
        ? "\n\nIf assigned to a vehicle, it will be automatically unassigned."
        : "\n\nNote: A horse that is assigned to a vehicle cannot be deactivated — unassign it first.";

    Alert.alert(`${label} Part`, `${label} ${item.plateNumber}?${note}`, [
      { text: "Cancel", style: "cancel" },
      {
        text: label,
        style: item.active ? "destructive" : "default",
        onPress: async () => {
          const res = item.active
            ? await deactivateVehiclePart(item.id)
            : await activateVehiclePart(item.id);
          if (!res.success) { Alert.alert("Error", res.error); return; }
          setAllParts((prev) =>
            prev.map((p) => p.id === item.id ? { ...p, active: !item.active } : p),
          );
        },
      },
    ]);
  };

  const handleDelete = (item: VehiclePart) => {
    const note = item.partType === "TRAILER"
      ? "If assigned to a vehicle, it will be automatically unassigned first."
      : "A horse that is currently assigned to a vehicle cannot be deleted — unassign it first.";

    Alert.alert("Delete Part", `Delete ${item.plateNumber}?\n\n${note}\n\nThis cannot be undone.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          const res = await deleteVehiclePart(item.id);
          if (!res.success) { Alert.alert("Error", res.error); return; }
          setAllParts((prev) => prev.filter((p) => p.id !== item.id));
        },
      },
    ]);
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

      {/* Filter chips */}
      <View style={[s.filterBar, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterScroll}>
          {FILTER_OPTIONS.map(({ key, label, color }) => {
            const active = filter === key;
            const cnt    = countFor(key);
            return (
              <TouchableOpacity
                key={key}
                onPress={() => applyFilter(key)}
                activeOpacity={0.75}
                style={[s.chip, active ? { backgroundColor: color, borderColor: color } : { borderColor: c.border }]}
              >
                {key !== "ALL" && <Truck size={11} color={active ? "#FFF" : color} strokeWidth={2} />}
                <Text style={[s.chipText, { color: active ? "#FFF" : c.textSecondary }]}>{label}</Text>
                {cnt > 0 && (
                  <View style={[s.chipBadge, { backgroundColor: active ? "rgba(255,255,255,0.3)" : color + "22" }]}>
                    <Text style={[s.chipBadgeText, { color: active ? "#FFF" : color }]}>{cnt}</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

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
              isDark={isDark}
              onToggle={handleToggle}
              onDelete={handleDelete}
              onHistory={() => openPartHistoryModal(item)}
            />
          )}
          ItemSeparatorComponent={() => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginLeft: 72 }} />}
          ListEmptyComponent={
            <View style={s.empty}>
              <Layers size={44} color={c.textMuted} strokeWidth={1.2} />
              <Text style={[s.emptyText, { color: c.textMuted }]}>
                {filter === "ALL" ? "No vehicle parts yet" : `No ${filter.toLowerCase()}s found`}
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

      <TimelineHistoryModal
        visible={timeline.visible}
        title={timeline.title}
        loading={timeline.loading}
        error={timeline.error}
        rows={timeline.rows}
        onClose={closeTimeline}
      />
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

  filterBar: { borderBottomWidth: StyleSheet.hairlineWidth },
  filterScroll: { paddingHorizontal: 14, paddingVertical: 9, gap: 7, flexDirection: "row", alignItems: "center" },
  chip: {
    flexDirection: "row", alignItems: "center", gap: 5,
    borderWidth: 1, borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 5,
    backgroundColor: "transparent",
  },
  chipText: { fontSize: 12, fontFamily: "SpaceGrotesk-Medium" },
  chipBadge: { borderRadius: 10, paddingHorizontal: 6, paddingVertical: 1 },
  chipBadgeText: { fontSize: 11, fontFamily: "SpaceGrotesk-SemiBold" },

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
