import { resolveUrl } from "@/api/config";
import {
  type Vehicle,
  type VehiclePart,
  activateVehicle,
  assignTrailerToVehicle,
  deactivateVehicle,
  freezeVehicle,
  getCompanyVehicles,
  getVehicle,
  getVehicleDriverHistory,
  getVehicleHistory,
  swapDriversBetweenVehicles,
  swapTrailersBetweenHeavyVehicles,
  unassignDriverFromVehicle,
  unassignTrailerFromVehicle,
  type VehicleDriverAssignmentRecord,
  type VehicleHistoryEntry,
} from "@/api/vehicles";
import {
  getVehicleParts,
  getVehiclePartHistory,
  type VehiclePart as VehiclePartListing,
  type VehiclePartHistoryEntry,
} from "@/api/vehicle-parts";
import AuthImage from "@/components/AuthImage";
import TimelineHistoryModal, { type TimelineHistoryRow } from "@/components/TimelineHistoryModal";
import { useApiError } from "@/context/ApiErrorContext";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Car,
  CheckCircle2,
  Hash,
  History,
  Info,
  Layers,
  Mail,
  Phone,
  Power,
  RefreshCw,
  Tag,
  Truck,
  User,
  UserMinus,
  XCircle,
  Zap,
} from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

// ─── Info row ─────────────────────────────────────────────────────────────────

function InfoRow({
  icon: Icon,
  label,
  value,
  accent,
  c,
}: {
  icon: React.ElementType;
  label: string;
  value: string | null | undefined;
  accent?: string;
  c: ReturnType<typeof useTheme>["colors"];
}) {
  if (!value) return null;
  const color = accent ?? c.primary;
  return (
    <View style={ir.row}>
      <View style={[ir.iconBox, { backgroundColor: color + "15" }]}>
        <Icon size={14} color={color} strokeWidth={2} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[ir.label, { color: c.textMuted }]}>{label}</Text>
        <Text style={[ir.value, { color: c.textPrimary }]}>{value}</Text>
      </View>
    </View>
  );
}

const ir = StyleSheet.create({
  row:     { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  iconBox: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center", marginTop: 1 },
  label:   { fontSize: 11, fontFamily: "SpaceGrotesk-Regular", marginBottom: 1 },
  value:   { fontSize: 14, fontFamily: "SpaceGrotesk-SemiBold" },
});

function fmtHist(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ─── Section card ─────────────────────────────────────────────────────────────

function SectionCard({
  icon: Icon,
  title,
  accent,
  children,
  c,
  isDark,
}: {
  icon: React.ElementType;
  title: string;
  accent: string;
  children: React.ReactNode;
  c: ReturnType<typeof useTheme>["colors"];
  isDark: boolean;
}) {
  return (
    <View style={[sc.card, { backgroundColor: isDark ? c.surface : "#FFF", borderColor: c.border }]}>
      <View style={sc.header}>
        <View style={[sc.iconBox, { backgroundColor: accent + "18" }]}>
          <Icon size={15} color={accent} strokeWidth={2} />
        </View>
        <Text style={[sc.title, { color: c.textPrimary }]}>{title}</Text>
      </View>
      <View style={sc.body}>{children}</View>
    </View>
  );
}

const sc = StyleSheet.create({
  card:    { borderWidth: 1, borderRadius: 16, padding: 16, gap: 14 },
  header:  { flexDirection: "row", alignItems: "center", gap: 10 },
  iconBox: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  title:   { fontSize: 14, fontFamily: "Poppins-SemiBold" },
  body:    { gap: 12 },
});

// ─── Part card (horse / trailer) ──────────────────────────────────────────────

function PartCard({
  part,
  c,
  isDark,
  onHistoryPress,
}: {
  part: VehiclePart;
  c: ReturnType<typeof useTheme>["colors"];
  isDark: boolean;
  onHistoryPress?: () => void;
}) {
  const accent = part.partType === "HORSE" ? "#F97316" : "#8B5CF6";
  return (
    <View style={[pc.wrap, { backgroundColor: accent + "0C", borderColor: accent + "30" }]}>
      <View style={[pc.iconBox, { backgroundColor: accent + "18" }]}>
        <Truck size={16} color={accent} strokeWidth={2} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={pc.titleRow}>
          <Text style={[pc.plate, { color: c.textPrimary }]}>{part.plateNumber ?? "—"}</Text>
          <View style={[pc.badge, { backgroundColor: accent + "18", borderColor: accent + "40" }]}>
            <Text style={[pc.badgeText, { color: accent }]}>{part.partType}</Text>
          </View>
          <View style={[pc.badge, { backgroundColor: part.active ? "#22C55E18" : "#EF444418", borderColor: part.active ? "#22C55E40" : "#EF444440" }]}>
            <Text style={[pc.badgeText, { color: part.active ? "#22C55E" : "#EF4444" }]}>
              {part.active ? "Active" : "Inactive"}
            </Text>
          </View>
        </View>
        <Text style={[pc.model, { color: c.textSecondary }]}>{part.model}</Text>
        {part.description ? <Text style={[pc.desc, { color: c.textMuted }]} numberOfLines={1}>{part.description}</Text> : null}
        {onHistoryPress ? (
          <TouchableOpacity onPress={onHistoryPress} style={pc.histBtn} hitSlop={{ top: 6, bottom: 6 }}>
            <History size={12} color={accent} strokeWidth={2} />
            <Text style={[pc.histBtnText, { color: accent }]}>Part history</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const pc = StyleSheet.create({
  wrap:     { flexDirection: "row", alignItems: "flex-start", gap: 10, borderWidth: 1, borderRadius: 14, padding: 12 },
  iconBox:  { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  plate:    { fontSize: 14, fontFamily: "SpaceGrotesk-SemiBold" },
  model:    { fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },
  desc:     { fontSize: 11, fontFamily: "SpaceGrotesk-Regular" },
  badge:    { borderWidth: 1, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  badgeText:{ fontSize: 10, fontFamily: "SpaceGrotesk-SemiBold" },
  histBtn: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 6 },
  histBtnText: { fontSize: 12, fontFamily: "SpaceGrotesk-SemiBold" },
});

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function VehicleDetailScreen() {
  const { colors, isDark } = useTheme();
  const router             = useRouter();
  const insets             = useSafeAreaInsets();
  const c                  = colors;
  const { user }           = useAuth();
  const { showApiError }   = useApiError();

  const { vehicleId } = useLocalSearchParams<{ vehicleId: string }>();

  const [vehicle,  setVehicle]  = useState<Vehicle | null>(null);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState<string | null>(null);
  const [unassigning, setUnassigning] = useState(false);
  const [swapModalVisible, setSwapModalVisible] = useState(false);
  const [swapLoading, setSwapLoading] = useState(false);
  const [swapCandidates, setSwapCandidates] = useState<Vehicle[]>([]);
  const [swappingToId, setSwappingToId] = useState<string | null>(null);
  const [swapDriverModalVisible, setSwapDriverModalVisible] = useState(false);
  const [swapDriverLoading, setSwapDriverLoading] = useState(false);
  const [swapDriverCandidates, setSwapDriverCandidates] = useState<Vehicle[]>([]);
  const [swappingDriverToId, setSwappingDriverToId] = useState<string | null>(null);
  const [freezeVehicleBusy, setFreezeVehicleBusy] = useState(false);
  const [opVehicleBusy, setOpVehicleBusy] = useState<"activate" | "deactivate" | null>(null);
  const [assignTrailerModalVisible, setAssignTrailerModalVisible] = useState(false);
  const [assignTrailerLoading, setAssignTrailerLoading] = useState(false);
  const [trailerCandidates, setTrailerCandidates] = useState<VehiclePartListing[]>([]);
  const [assigningTrailerId, setAssigningTrailerId] = useState<string | null>(null);
  const [timeline, setTimeline] = useState<{
    visible: boolean;
    title: string;
    loading: boolean;
    error: string | null;
    rows: TimelineHistoryRow[];
  }>({ visible: false, title: "", loading: false, error: null, rows: [] });

  // ── Fetch ───────────────────────────────────────────────────────────────────

  const fetchVehicle = useCallback(async () => {
    if (!vehicleId) return;
    setLoading(true);
    setError(null);
    const res = await getVehicle(vehicleId);
    setLoading(false);
    if (!res.success) { setError(res.error); return; }
    setVehicle(res.data);
  }, [vehicleId]);

  useEffect(() => { fetchVehicle(); }, [fetchVehicle]);

  const closeTimeline = () =>
    setTimeline((t) => ({ ...t, visible: false }));

  const rowsFromVehicleHistory = (items: VehicleHistoryEntry[]): TimelineHistoryRow[] =>
    [...items]
      .sort((a, b) => new Date(b.happenedAt).getTime() - new Date(a.happenedAt).getTime())
      .map((e) => ({
        id: e.id,
        title: e.details,
        badge: e.eventType,
        dateLine: fmtHist(e.happenedAt),
      }));

  const rowsFromPartHistory = (items: VehiclePartHistoryEntry[]): TimelineHistoryRow[] =>
    [...items]
      .sort((a, b) => new Date(b.happenedAt).getTime() - new Date(a.happenedAt).getTime())
      .map((e) => ({
        id: e.id,
        title: e.details,
        badge: e.eventType,
        dateLine: fmtHist(e.happenedAt),
      }));

  const rowsFromDriverRecords = (items: VehicleDriverAssignmentRecord[]): TimelineHistoryRow[] =>
    [...items]
      .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime())
      .map((r) => ({
        id: r.id,
        title: r.driverFullName,
        subtitle: `Vehicle ${r.vehicleId}`,
        badge: r.active ? "ACTIVE" : "ENDED",
        dateLine: `${fmtHist(r.startAt)} → ${r.endAt ? fmtHist(r.endAt) : "Ongoing"}`,
      }));

  const openVehicleHistoryModal = async () => {
    if (!vehicleId) return;
    setTimeline({ visible: true, title: "Vehicle history", loading: true, error: null, rows: [] });
    const res = await getVehicleHistory(vehicleId);
    if (!res.success) {
      setTimeline((t) => ({ ...t, loading: false, error: res.error }));
      return;
    }
    setTimeline((t) => ({ ...t, loading: false, rows: rowsFromVehicleHistory(res.data) }));
  };

  const openVehicleDriverHistoryModal = async () => {
    if (!vehicleId) return;
    setTimeline({ visible: true, title: "Drivers on this vehicle", loading: true, error: null, rows: [] });
    const res = await getVehicleDriverHistory(vehicleId);
    if (!res.success) {
      setTimeline((t) => ({ ...t, loading: false, error: res.error }));
      return;
    }
    setTimeline((t) => ({ ...t, loading: false, rows: rowsFromDriverRecords(res.data) }));
  };

  const openPartHistoryModal = async (partId: string, partLabel: string) => {
    setTimeline({
      visible: true,
      title: `${partLabel} history`,
      loading: true,
      error: null,
      rows: [],
    });
    const res = await getVehiclePartHistory(partId);
    if (!res.success) {
      setTimeline((t) => ({ ...t, loading: false, error: res.error }));
      return;
    }
    setTimeline((t) => ({ ...t, loading: false, rows: rowsFromPartHistory(res.data) }));
  };

  const handleUnassignDriver = () => {
    if (!vehicleId) return;
    Alert.alert(
      "Unassign driver",
      "Remove the currently assigned driver from this vehicle?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Unassign",
          style: "destructive",
          onPress: async () => {
            setUnassigning(true);
            const res = await unassignDriverFromVehicle(vehicleId);
            setUnassigning(false);
            if (!res.success) {
              showApiError(res.error);
              return;
            }
            fetchVehicle();
          },
        },
      ],
    );
  };

  const openSwapTrailerModal = async () => {
    if (!vehicle || vehicle.type !== "HEAVY" || !vehicle.trailer || !user?.companyId) return;
    setSwapModalVisible(true);
    setSwapLoading(true);
    const res = await getCompanyVehicles(user.companyId);
    setSwapLoading(false);
    if (!res.success) {
      showApiError(res.error);
      return;
    }
    const candidates = res.data.filter(
      (v) => v.id !== vehicle.id && v.type === "HEAVY" && !!v.trailer,
    );
    setSwapCandidates(candidates);
  };

  const handleSwapTrailer = (toVehicle: Vehicle) => {
    if (!vehicle) return;
    Alert.alert(
      "Swap trailers",
      `Swap trailer from ${vehicle.code} with ${toVehicle.code}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Swap",
          onPress: async () => {
            setSwappingToId(toVehicle.id);
            const res = await swapTrailersBetweenHeavyVehicles({
              fromVehicleId: vehicle.id,
              toVehicleId: toVehicle.id,
            });
            setSwappingToId(null);
            if (!res.success) {
              showApiError(res.error);
              return;
            }
            setSwapModalVisible(false);
            await fetchVehicle();
            Alert.alert("Success", "Trailers swapped successfully.");
          },
        },
      ],
    );
  };

  const openSwapDriverModal = async () => {
    if (!vehicle || !vehicle.currentDriver || !user?.companyId) return;
    setSwapDriverModalVisible(true);
    setSwapDriverLoading(true);
    const res = await getCompanyVehicles(user.companyId);
    setSwapDriverLoading(false);
    if (!res.success) {
      showApiError(res.error);
      return;
    }
    const candidates = res.data.filter(
      (v) => v.id !== vehicle.id && !!v.currentDriver && v.active,
    );
    setSwapDriverCandidates(candidates);
  };

  const handleSwapDriver = (toVehicle: Vehicle) => {
    if (!vehicle || !vehicle.currentDriver || !toVehicle.currentDriver) return;
    Alert.alert(
      "Swap drivers",
      `Swap driver from ${vehicle.code} with ${toVehicle.code}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Swap",
          onPress: async () => {
            setSwappingDriverToId(toVehicle.id);
            const res = await swapDriversBetweenVehicles({
              fromVehicleId: vehicle.id,
              toVehicleId: toVehicle.id,
            });
            setSwappingDriverToId(null);
            if (!res.success) {
              showApiError(res.error);
              return;
            }
            setSwapDriverModalVisible(false);
            await fetchVehicle();
            Alert.alert("Success", "Drivers swapped successfully.");
          },
        },
      ],
    );
  };

  const handleActivateVehicle = async () => {
    if (!vehicle) return;
    setOpVehicleBusy("activate");
    const res = await activateVehicle(vehicle.id);
    setOpVehicleBusy(null);
    if (!res.success) {
      showApiError(res.error);
      return;
    }
    setVehicle(res.data);
    Alert.alert("Success", "Vehicle activated.");
  };

  const handleDeactivateVehicle = async () => {
    if (!vehicle) return;
    setOpVehicleBusy("deactivate");
    const res = await deactivateVehicle(vehicle.id);
    setOpVehicleBusy(null);
    if (!res.success) {
      showApiError(res.error);
      return;
    }
    setVehicle(res.data);
    Alert.alert("Success", "Vehicle deactivated.");
  };

  const handleFreezeVehicle = () => {
    if (!vehicle) return;
    Alert.alert(
      "Freeze vehicle (soft delete)",
      `Remove ${vehicle.code} from the fleet for good? It will vanish from company lists (soft delete).\n\nHeavy: unassign the trailer first if the API requires it. The horse unit is released and soft-deleted with the vehicle when applicable.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Freeze",
          style: "destructive",
          onPress: async () => {
            setFreezeVehicleBusy(true);
            const res = await freezeVehicle(vehicle.id);
            setFreezeVehicleBusy(false);
            if (!res.success) {
              showApiError(res.error);
              return;
            }
            Alert.alert("Success", "Vehicle frozen.");
            router.back();
          },
        },
      ],
    );
  };

  const handleUnassignTrailer = () => {
    if (!vehicle) return;
    Alert.alert(
      "Unassign trailer",
      `Unassign trailer from ${vehicle.code}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Unassign",
          style: "destructive",
          onPress: async () => {
            setAssignTrailerLoading(true);
            const res = await unassignTrailerFromVehicle(vehicle.id);
            setAssignTrailerLoading(false);
            if (!res.success) {
              showApiError(res.error);
              return;
            }
            await fetchVehicle();
            Alert.alert("Success", "Trailer unassigned.");
          },
        },
      ],
    );
  };

  const openAssignTrailerModal = async () => {
    if (!vehicle || vehicle.type !== "HEAVY" || !!vehicle.trailer || !user?.companyId) return;
    setAssignTrailerModalVisible(true);
    setAssignTrailerLoading(true);
    const res = await getVehicleParts(user.companyId, { partType: "TRAILER", assigned: false });
    setAssignTrailerLoading(false);
    if (!res.success) {
      showApiError(res.error);
      return;
    }
    setTrailerCandidates(res.data.filter((t) => t.active));
  };

  const handleAssignTrailer = async (trailerId: string) => {
    if (!vehicle) return;
    setAssigningTrailerId(trailerId);
    const res = await assignTrailerToVehicle(vehicle.id, trailerId);
    setAssigningTrailerId(null);
    if (!res.success) {
      showApiError(res.error);
      return;
    }
    setAssignTrailerModalVisible(false);
    await fetchVehicle();
    Alert.alert("Success", "Trailer assigned.");
  };

  // ── States ───────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <SafeAreaView style={[s.safe, { backgroundColor: c.background }]} edges={["top"]}>
        <View style={[s.headerBase, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
          <TouchableOpacity onPress={() => router.back()} style={s.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <ArrowLeft size={20} color={c.textPrimary} strokeWidth={2} />
          </TouchableOpacity>
          <Text style={[s.headerTitle, { color: c.textPrimary }]}>Vehicle</Text>
        </View>
        <View style={s.centered}>
          <ActivityIndicator color={c.primary} size="large" />
          <Text style={[s.hint, { color: c.textMuted }]}>Loading vehicle…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !vehicle) {
    return (
      <SafeAreaView style={[s.safe, { backgroundColor: c.background }]} edges={["top"]}>
        <View style={[s.headerBase, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
          <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
            <ArrowLeft size={20} color={c.textPrimary} strokeWidth={2} />
          </TouchableOpacity>
          <Text style={[s.headerTitle, { color: c.textPrimary }]}>Vehicle</Text>
        </View>
        <View style={s.centered}>
          <AlertCircle size={40} color={c.danger} strokeWidth={1.5} />
          <Text style={[s.errorTitle, { color: c.textPrimary }]}>Failed to load</Text>
          <Text style={[s.hint, { color: c.textMuted }]}>{error}</Text>
          <TouchableOpacity onPress={fetchVehicle} style={[s.retryBtn, { backgroundColor: c.primary }]}>
            <Text style={s.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const isHeavy   = vehicle.type === "HEAVY";
  const accent    = isHeavy ? "#F97316" : "#3B82F6";
  const driver    = vehicle.currentDriver;
  const isFrozen  = vehicle.deleted === true;

  const displayPlate = isHeavy
    ? [vehicle.horse?.plateNumber, vehicle.trailer?.plateNumber].filter(Boolean).join(" / ") || vehicle.model
    : vehicle.plateNumber ?? vehicle.model;

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: c.background }]} edges={["top"]}>

      {/* ── Hero ─────────────────────────────────────────────────────────────── */}
      <View style={[s.hero, { backgroundColor: accent }]}>
        {/* Back */}
        <TouchableOpacity
          onPress={() => router.back()}
          style={s.heroBack}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <ArrowLeft size={20} color="#FFF" strokeWidth={2} />
        </TouchableOpacity>

        {/* Refresh */}
        <TouchableOpacity
          onPress={fetchVehicle}
          style={s.heroRefresh}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <RefreshCw size={17} color="rgba(255,255,255,0.75)" strokeWidth={2} />
        </TouchableOpacity>

        {/* Icon */}
        <View style={[s.heroIconBox, { backgroundColor: "rgba(255,255,255,0.18)" }]}>
          {isHeavy
            ? <Truck size={36} color="#FFF" strokeWidth={1.5} />
            : <Car   size={36} color="#FFF" strokeWidth={1.5} />}
        </View>

        <Text style={s.heroCode}>{vehicle.code}</Text>
        <Text style={s.heroPlate}>{displayPlate}</Text>

        {/* Badges */}
        <View style={s.heroBadges}>
          <View style={[s.heroBadge, { backgroundColor: "rgba(255,255,255,0.22)" }]}>
            <Text style={s.heroBadgeText}>{vehicle.type}</Text>
          </View>
          <View style={[s.heroBadge, {
            backgroundColor: vehicle.active ? "rgba(34,197,94,0.28)" : "rgba(239,68,68,0.28)",
          }]}>
            {vehicle.active
              ? <CheckCircle2 size={11} color="#4ADE80" strokeWidth={2.5} />
              : <XCircle      size={11} color="#F87171" strokeWidth={2.5} />}
            <Text style={[s.heroBadgeText, { color: vehicle.active ? "#4ADE80" : "#F87171" }]}>
              {vehicle.active ? "Active" : "Inactive"}
            </Text>
          </View>
          {driver && (
            <View style={[s.heroBadge, { backgroundColor: "rgba(255,255,255,0.18)" }]}>
              <User size={10} color="rgba(255,255,255,0.85)" strokeWidth={2} />
              <Text style={s.heroBadgeText}>Assigned</Text>
            </View>
          )}
        </View>
      </View>

      {/* ── Body ─────────────────────────────────────────────────────────────── */}
      <ScrollView
        contentContainerStyle={[s.scrollContent, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >

        {/* Basic Info */}
        <SectionCard icon={Info} title="Vehicle Info" accent={accent} c={c} isDark={isDark}>
          <InfoRow icon={Hash}  label="Code"        value={vehicle.code}        accent={accent} c={c} />
          <InfoRow icon={Tag}   label="Model"       value={vehicle.model}       accent={accent} c={c} />
          {vehicle.plateNumber && (
            <InfoRow icon={Car} label="Plate Number" value={vehicle.plateNumber} accent={accent} c={c} />
          )}
          {vehicle.description && (
            <InfoRow icon={Info} label="Description" value={vehicle.description} accent={accent} c={c} />
          )}
        </SectionCard>

        {!isFrozen ? (
          <View style={s.activationBlock}>
            <View style={[s.activationRow, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFF" }]}>
              {vehicle.active ? (
                <TouchableOpacity
                  style={[s.activationBtn, opVehicleBusy && { opacity: 0.65 }]}
                  onPress={handleDeactivateVehicle}
                  disabled={!!opVehicleBusy}
                  activeOpacity={0.82}
                >
                  {opVehicleBusy === "deactivate" ? (
                    <ActivityIndicator size="small" color={c.textMuted} />
                  ) : (
                    <>
                      <Power size={17} color="#EF4444" strokeWidth={2} />
                      <Text style={[s.activationBtnText, { color: c.textPrimary }]}>Deactivate</Text>
                    </>
                  )}
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[s.activationBtn, opVehicleBusy && { opacity: 0.65 }]}
                  onPress={handleActivateVehicle}
                  disabled={!!opVehicleBusy}
                  activeOpacity={0.82}
                >
                  {opVehicleBusy === "activate" ? (
                    <ActivityIndicator size="small" color={c.primary} />
                  ) : (
                    <>
                      <Zap size={17} color={c.primary} strokeWidth={2} />
                      <Text style={[s.activationBtnText, { color: c.textPrimary }]}>Activate</Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>
            <Text style={[s.activationHint, { color: c.textMuted }]}>
              Toggle operational status for listings and assignments. Freezing removes the vehicle from the fleet.
            </Text>
          </View>
        ) : null}

        {isFrozen ? (
          <View style={[s.frozenBanner, { backgroundColor: isDark ? "#3F1D1D" : "#FEF2F2", borderColor: c.danger + "55" }]}>
            <XCircle size={18} color={c.danger} strokeWidth={2} />
            <Text style={[s.frozenBannerText, { color: c.textPrimary }]}>
              This vehicle is frozen (soft-deleted) and no longer appears in company lists.
            </Text>
          </View>
        ) : null}

        {/* Vehicle timelines */}
        <View style={s.actionRow}>
          <TouchableOpacity
            style={[s.actionBtn, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFF" }]}
            onPress={openVehicleHistoryModal}
            activeOpacity={0.82}
          >
            <History size={15} color={c.primary} strokeWidth={2} />
            <Text style={[s.actionBtnText, { color: c.textPrimary }]}>Vehicle history</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.actionBtn, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFF" }]}
            onPress={openVehicleDriverHistoryModal}
            activeOpacity={0.82}
          >
            <User size={15} color="#22C55E" strokeWidth={2} />
            <Text style={[s.actionBtnText, { color: c.textPrimary }]}>Driver history</Text>
          </TouchableOpacity>
          {!isFrozen ? (
            <TouchableOpacity
              style={[s.actionBtn, { borderColor: c.danger, backgroundColor: isDark ? c.surface : "#FFF" }, freezeVehicleBusy && { opacity: 0.6 }]}
              onPress={handleFreezeVehicle}
              activeOpacity={0.82}
              disabled={freezeVehicleBusy}
            >
              {freezeVehicleBusy ? <ActivityIndicator size="small" color={c.danger} /> : <XCircle size={15} color={c.danger} strokeWidth={2} />}
              <Text style={[s.actionBtnText, { color: c.danger }]}>Freeze vehicle</Text>
            </TouchableOpacity>
          ) : (
            <View style={[s.actionBtn, { borderColor: c.border, opacity: 0.45 }]} pointerEvents="none">
              <XCircle size={15} color={c.textMuted} strokeWidth={2} />
              <Text style={[s.actionBtnText, { color: c.textMuted }]}>Frozen</Text>
            </View>
          )}
        </View>

        {/* Composition (HEAVY only) */}
        {isHeavy && (
          <SectionCard icon={Layers} title="Composition" accent="#F97316" c={c} isDark={isDark}>
            {vehicle.horse ? (
              <PartCard
                part={vehicle.horse}
                c={c}
                isDark={isDark}
                onHistoryPress={() => openPartHistoryModal(vehicle.horse!.id, "Horse")}
              />
            ) : (
              <Text style={[s.noDataText, { color: c.textMuted }]}>No horse assigned</Text>
            )}
            {vehicle.trailer ? (
              <PartCard
                part={vehicle.trailer}
                c={c}
                isDark={isDark}
                onHistoryPress={() => openPartHistoryModal(vehicle.trailer!.id, "Trailer")}
              />
            ) : (
              <View style={[s.emptyPart, { borderColor: c.border }]}>
                <Truck size={16} color={c.textMuted} strokeWidth={1.5} />
                <Text style={[s.noDataText, { color: c.textMuted }]}>No trailer assigned</Text>
              </View>
            )}
            <TouchableOpacity
              style={[
                s.swapBtn,
                { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFF" },
                (isFrozen || !vehicle.trailer || !vehicle.active) && { opacity: 0.5 },
              ]}
              activeOpacity={0.82}
              disabled={isFrozen || !vehicle.trailer || !vehicle.active}
              onPress={openSwapTrailerModal}
            >
              <RefreshCw size={14} color="#8B5CF6" strokeWidth={2} />
              <Text style={[s.swapBtnText, { color: c.textPrimary }]}>Swap trailer with another heavy vehicle</Text>
            </TouchableOpacity>
            {vehicle.trailer ? (
              <TouchableOpacity
                style={[s.swapBtn, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFF" }, isFrozen && { opacity: 0.45 }]}
                activeOpacity={0.82}
                disabled={isFrozen}
                onPress={handleUnassignTrailer}
              >
                <UserMinus size={14} color="#8B5CF6" strokeWidth={2} />
                <Text style={[s.swapBtnText, { color: c.textPrimary }]}>Unassign trailer</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[s.swapBtn, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFF" }, isFrozen && { opacity: 0.45 }]}
                activeOpacity={0.82}
                disabled={isFrozen}
                onPress={openAssignTrailerModal}
              >
                <Truck size={14} color="#8B5CF6" strokeWidth={2} />
                <Text style={[s.swapBtnText, { color: c.textPrimary }]}>Assign trailer</Text>
              </TouchableOpacity>
            )}
          </SectionCard>
        )}

        {/* Current Assignment */}
        <SectionCard icon={User} title="Current Assignment" accent="#22C55E" c={c} isDark={isDark}>
          {driver ? (
            <>
              <View style={s.driverCard}>
              {/* Avatar */}
              <View style={s.driverAvatarWrap}>
                {driver.avatarUrl ? (
                  <AuthImage
                    source={{ uri: resolveUrl(driver.avatarUrl) }}
                    style={s.driverAvatar}
                    contentFit="cover"
                  />
                ) : (
                  <View style={[s.driverAvatar, s.driverAvatarFallback, { backgroundColor: "#22C55E22" }]}>
                    <User size={20} color="#22C55E" strokeWidth={2} />
                  </View>
                )}
                <View style={[s.driverActiveDot, { backgroundColor: "#22C55E" }]} />
              </View>

              {/* Details */}
              <View style={{ flex: 1, gap: 10 }}>
                <View>
                  <Text style={[s.driverName, { color: c.textPrimary }]}>{driver.fullName}</Text>
                  <Text style={[s.driverUsername, { color: c.textMuted }]}>@{driver.username}</Text>
                </View>
                <View style={s.driverContacts}>
                  {driver.phoneNumber && (
                    <View style={s.contactPill}>
                      <Phone size={11} color="#22C55E" strokeWidth={2} />
                      <Text style={[s.contactText, { color: c.textSecondary }]}>{driver.phoneNumber}</Text>
                    </View>
                  )}
                  {driver.email && (
                    <View style={s.contactPill}>
                      <Mail size={11} color="#22C55E" strokeWidth={2} />
                      <Text style={[s.contactText, { color: c.textSecondary }]}>{driver.email}</Text>
                    </View>
                  )}
                </View>
                <View style={[s.assignmentIdChip, { backgroundColor: "#22C55E12", borderColor: "#22C55E30" }]}>
                  <Calendar size={11} color="#22C55E" strokeWidth={2} />
                  <Text style={[s.assignmentIdText, { color: "#22C55E" }]}>Assignment ID: {driver.assignmentId.slice(0, 8)}…</Text>
                </View>
                </View>
              </View>
              <TouchableOpacity
                style={[s.unassignBtn, { borderColor: c.danger, opacity: unassigning || isFrozen ? 0.65 : 1 }]}
                onPress={handleUnassignDriver}
                disabled={unassigning || isFrozen}
                activeOpacity={0.82}
              >
                {unassigning ? (
                  <ActivityIndicator size="small" color={c.danger} />
                ) : (
                  <UserMinus size={16} color={c.danger} strokeWidth={2} />
                )}
                <Text style={[s.unassignBtnText, { color: c.danger }]}>
                  {unassigning ? "Unassigning…" : "Unassign driver"}
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <View style={s.noDriverWrap}>
              <View style={[s.noDriverIcon, { backgroundColor: c.border + "60" }]}>
                <User size={22} color={c.textMuted} strokeWidth={1.5} />
              </View>
              <Text style={[s.noDriverText, { color: c.textMuted }]}>No driver currently assigned</Text>
            </View>
          )}
          <TouchableOpacity
            style={[
              s.swapBtn,
              { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFF" },
              (isFrozen || !driver || !vehicle.active) && { opacity: 0.5 },
            ]}
            activeOpacity={0.82}
            disabled={isFrozen || !driver || !vehicle.active}
            onPress={openSwapDriverModal}
          >
            <RefreshCw size={14} color="#22C55E" strokeWidth={2} />
            <Text style={[s.swapBtnText, { color: c.textPrimary }]}>Swap driver with another assigned vehicle</Text>
          </TouchableOpacity>
        </SectionCard>

      </ScrollView>

      <TimelineHistoryModal
        visible={timeline.visible}
        title={timeline.title}
        loading={timeline.loading}
        error={timeline.error}
        rows={timeline.rows}
        onClose={closeTimeline}
      />
      <Modal visible={swapModalVisible} transparent animationType="slide" onRequestClose={() => setSwapModalVisible(false)}>
        <View style={s.modalOverlay}>
          <View style={[s.modalSheet, { backgroundColor: isDark ? c.surface : "#FFF" }]}>
            <View style={s.modalHead}>
              <Text style={[s.modalTitle, { color: c.textPrimary }]}>Swap Trailer</Text>
              <TouchableOpacity onPress={() => setSwapModalVisible(false)}>
                <Text style={[s.modalCloseText, { color: c.primary }]}>Close</Text>
              </TouchableOpacity>
            </View>
            <Text style={[s.modalHint, { color: c.textMuted }]}>
              Select a heavy vehicle that already has a trailer assigned.
            </Text>

            {swapLoading ? (
              <View style={s.modalCentered}>
                <ActivityIndicator color={c.primary} />
              </View>
            ) : swapCandidates.length === 0 ? (
              <View style={s.modalCentered}>
                <Text style={[s.noDataText, { color: c.textMuted }]}>No eligible heavy vehicles found.</Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 8 }}>
                {swapCandidates.map((v) => (
                  <TouchableOpacity
                    key={v.id}
                    style={[s.swapCandidate, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                    activeOpacity={0.84}
                    disabled={!!swappingToId}
                    onPress={() => handleSwapTrailer(v)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[s.swapCode, { color: c.textPrimary }]}>{v.code}</Text>
                      <Text style={[s.swapMeta, { color: c.textMuted }]}>
                        Horse: {v.horse?.plateNumber ?? v.horse?.model ?? "—"}
                      </Text>
                      <Text style={[s.swapMeta, { color: c.textMuted }]}>
                        Trailer: {v.trailer?.plateNumber ?? v.trailer?.model ?? "—"}
                      </Text>
                    </View>
                    {swappingToId === v.id ? (
                      <ActivityIndicator color={c.primary} />
                    ) : (
                      <RefreshCw size={16} color="#8B5CF6" strokeWidth={2} />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
      <Modal visible={swapDriverModalVisible} transparent animationType="slide" onRequestClose={() => setSwapDriverModalVisible(false)}>
        <View style={s.modalOverlay}>
          <View style={[s.modalSheet, { backgroundColor: isDark ? c.surface : "#FFF" }]}>
            <View style={s.modalHead}>
              <Text style={[s.modalTitle, { color: c.textPrimary }]}>Swap Driver</Text>
              <TouchableOpacity onPress={() => setSwapDriverModalVisible(false)}>
                <Text style={[s.modalCloseText, { color: c.primary }]}>Close</Text>
              </TouchableOpacity>
            </View>
            <Text style={[s.modalHint, { color: c.textMuted }]}>
              Select another vehicle that already has an active assigned driver.
            </Text>

            {swapDriverLoading ? (
              <View style={s.modalCentered}>
                <ActivityIndicator color={c.primary} />
              </View>
            ) : swapDriverCandidates.length === 0 ? (
              <View style={s.modalCentered}>
                <Text style={[s.noDataText, { color: c.textMuted }]}>No eligible assigned vehicles found.</Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 8 }}>
                {swapDriverCandidates.map((v) => (
                  <TouchableOpacity
                    key={v.id}
                    style={[s.swapCandidate, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                    activeOpacity={0.84}
                    disabled={!!swappingDriverToId}
                    onPress={() => handleSwapDriver(v)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[s.swapCode, { color: c.textPrimary }]}>{v.code}</Text>
                      <Text style={[s.swapMeta, { color: c.textMuted }]}>
                        Driver: {v.currentDriver?.fullName ?? "—"}
                      </Text>
                      <Text style={[s.swapMeta, { color: c.textMuted }]}>
                        @{v.currentDriver?.username ?? "—"}
                      </Text>
                    </View>
                    {swappingDriverToId === v.id ? (
                      <ActivityIndicator color={c.primary} />
                    ) : (
                      <RefreshCw size={16} color="#22C55E" strokeWidth={2} />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
      <Modal visible={assignTrailerModalVisible} transparent animationType="slide" onRequestClose={() => setAssignTrailerModalVisible(false)}>
        <View style={s.modalOverlay}>
          <View style={[s.modalSheet, { backgroundColor: isDark ? c.surface : "#FFF" }]}>
            <View style={s.modalHead}>
              <Text style={[s.modalTitle, { color: c.textPrimary }]}>Assign Trailer</Text>
              <TouchableOpacity onPress={() => setAssignTrailerModalVisible(false)}>
                <Text style={[s.modalCloseText, { color: c.primary }]}>Close</Text>
              </TouchableOpacity>
            </View>
            <Text style={[s.modalHint, { color: c.textMuted }]}>Select an unassigned active trailer.</Text>

            {assignTrailerLoading ? (
              <View style={s.modalCentered}>
                <ActivityIndicator color={c.primary} />
              </View>
            ) : trailerCandidates.length === 0 ? (
              <View style={s.modalCentered}>
                <Text style={[s.noDataText, { color: c.textMuted }]}>No trailers available.</Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 8 }}>
                {trailerCandidates.map((t) => (
                  <TouchableOpacity
                    key={t.id}
                    style={[s.swapCandidate, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                    activeOpacity={0.84}
                    disabled={!!assigningTrailerId}
                    onPress={() => handleAssignTrailer(t.id)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[s.swapCode, { color: c.textPrimary }]}>{t.plateNumber ?? "—"}</Text>
                      <Text style={[s.swapMeta, { color: c.textMuted }]}>{t.model}</Text>
                    </View>
                    {assigningTrailerId === t.id ? (
                      <ActivityIndicator color={c.primary} />
                    ) : (
                      <Truck size={16} color="#8B5CF6" strokeWidth={2} />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  safe: { flex: 1 },

  // Fallback header (loading/error)
  headerBase: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 16, paddingVertical: 12, gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn:     { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 16, fontFamily: "Poppins-SemiBold" },

  // Loading / error state
  centered:   { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 32 },
  errorTitle: { fontSize: 16, fontFamily: "Poppins-SemiBold" },
  hint:       { fontSize: 13, fontFamily: "SpaceGrotesk-Regular", textAlign: "center" },
  retryBtn:   { paddingHorizontal: 24, paddingVertical: 10, borderRadius: 12, marginTop: 4 },
  retryText:  { color: "#FFF", fontFamily: "SpaceGrotesk-SemiBold", fontSize: 14 },

  // Hero
  hero: {
    paddingTop: 14, paddingBottom: 28, paddingHorizontal: 20,
    alignItems: "center", gap: 8,
  },
  heroBack:    { position: "absolute", top: 14, left: 16 },
  heroRefresh: { position: "absolute", top: 14, right: 16 },
  heroIconBox: { width: 72, height: 72, borderRadius: 22, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  heroCode:    { fontSize: 22, fontFamily: "Poppins-Bold", color: "#FFF", textAlign: "center" },
  heroPlate:   { fontSize: 14, fontFamily: "SpaceGrotesk-Regular", color: "rgba(255,255,255,0.8)", textAlign: "center" },
  heroBadges:  { flexDirection: "row", gap: 7, flexWrap: "wrap", justifyContent: "center", marginTop: 4 },
  heroBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5,
  },
  heroBadgeText: { fontSize: 11, fontFamily: "SpaceGrotesk-SemiBold", color: "#FFF" },

  // Scroll body
  scrollContent: { padding: 16, gap: 14 },

  // Driver card
  driverCard: { flexDirection: "row", gap: 14, alignItems: "flex-start" },
  driverAvatarWrap: { position: "relative" },
  driverAvatar: { width: 56, height: 56, borderRadius: 28 },
  driverAvatarFallback: { alignItems: "center", justifyContent: "center" },
  driverActiveDot: { position: "absolute", bottom: 1, right: 1, width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: "#FFF" },
  driverName:     { fontSize: 15, fontFamily: "SpaceGrotesk-SemiBold" },
  driverUsername: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", marginTop: 1 },
  driverContacts: { gap: 5 },
  contactPill: { flexDirection: "row", alignItems: "center", gap: 5 },
  contactText: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },
  assignmentIdChip: { flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, alignSelf: "flex-start" },
  assignmentIdText: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular" },

  // No driver
  noDriverWrap: { alignItems: "center", paddingVertical: 16, gap: 10 },
  noDriverIcon: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  noDriverText: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular" },

  // Empty part slot
  emptyPart: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderStyle: "dashed", borderRadius: 14, padding: 14 },

  noDataText: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular" },

  activationBlock: { gap: 8 },
  activationRow: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  activationBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  activationBtnText: { fontSize: 14, fontFamily: "SpaceGrotesk-SemiBold" },
  activationHint: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", lineHeight: 17 },
  frozenBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  frozenBannerText: { flex: 1, fontSize: 13, fontFamily: "SpaceGrotesk-Regular", lineHeight: 19 },

  actionRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  actionBtn: {
    flex: 1,
    minWidth: "46%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  actionBtnText: { fontSize: 13, fontFamily: "SpaceGrotesk-SemiBold" },
  swapBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  swapBtnText: { fontSize: 13, fontFamily: "SpaceGrotesk-SemiBold" },

  unassignBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  unassignBtnText: { fontSize: 14, fontFamily: "SpaceGrotesk-SemiBold" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.42)", justifyContent: "flex-end" },
  modalSheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 20,
    maxHeight: "72%",
    gap: 10,
  },
  modalHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  modalTitle: { fontSize: 16, fontFamily: "Poppins-SemiBold" },
  modalCloseText: { fontSize: 13, fontFamily: "SpaceGrotesk-SemiBold" },
  modalHint: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", lineHeight: 17 },
  modalCentered: { paddingVertical: 28, alignItems: "center", justifyContent: "center" },
  swapCandidate: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  swapCode: { fontSize: 13, fontFamily: "Poppins-SemiBold" },
  swapMeta: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular", marginTop: 1 },
});
