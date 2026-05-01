import { resolveUrl } from "@/api/config";
import {
  type Vehicle,
  type VehiclePart,
  getVehicle,
  getVehicleDriverHistory,
  getVehicleHistory,
  unassignDriverFromVehicle,
  type VehicleDriverAssignmentRecord,
  type VehicleHistoryEntry,
} from "@/api/vehicles";
import {
  getVehiclePartHistory,
  type VehiclePartHistoryEntry,
} from "@/api/vehicle-parts";
import AuthImage from "@/components/AuthImage";
import TimelineHistoryModal, { type TimelineHistoryRow } from "@/components/TimelineHistoryModal";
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
  RefreshCw,
  Tag,
  Truck,
  User,
  UserMinus,
  XCircle,
} from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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

  const { vehicleId } = useLocalSearchParams<{ vehicleId: string }>();

  const [vehicle,  setVehicle]  = useState<Vehicle | null>(null);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState<string | null>(null);
  const [unassigning, setUnassigning] = useState(false);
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
              Alert.alert("Error", res.error);
              return;
            }
            fetchVehicle();
          },
        },
      ],
    );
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

  const isHeavy  = vehicle.type === "HEAVY";
  const accent   = isHeavy ? "#F97316" : "#3B82F6";
  const driver   = vehicle.currentDriver;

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
                style={[s.unassignBtn, { borderColor: c.danger, opacity: unassigning ? 0.65 : 1 }]}
                onPress={handleUnassignDriver}
                disabled={unassigning}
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
});
