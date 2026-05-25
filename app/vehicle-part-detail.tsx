import {
  activateVehiclePart,
  deactivateVehiclePart,
  deleteVehiclePart,
  getVehiclePartHistory,
  getVehicleParts,
  type VehiclePart,
  type VehiclePartHistoryEntry,
} from "@/api/vehicle-parts";
import { resolveUrl } from "@/api/config";
import { getVehicle, type Vehicle } from "@/api/vehicles";
import AuthImage from "@/components/AuthImage";
import FilePreviewModal from "@/components/FilePreviewModal";
import ImagePreviewModal from "@/components/ImagePreviewModal";
import TimelineHistoryModal, { type TimelineHistoryRow } from "@/components/TimelineHistoryModal";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  History,
  PowerOff,
  Trash2,
  Truck,
  User,
  Zap,
} from "lucide-react-native";
import { useCallback, useState } from "react";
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

function isImage(url: string) {
  return /\.(jpe?g|png|gif|webp)$/i.test(url);
}

export default function VehiclePartDetailScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { partId } = useLocalSearchParams<{ partId?: string }>();
  const c = colors;

  const [part, setPart] = useState<VehiclePart | null>(null);
  const [assignedVehicle, setAssignedVehicle] = useState<Vehicle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [timeline, setTimeline] = useState<{
    visible: boolean;
    title: string;
    loading: boolean;
    error: string | null;
    rows: TimelineHistoryRow[];
  }>({ visible: false, title: "", loading: false, error: null, rows: [] });
  const [preview, setPreview] = useState<{ images: string[]; index: number } | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!user?.companyId || !partId) {
      setLoading(false);
      setError("Missing part identifier.");
      return;
    }
    setLoading(true);
    setError(null);
    const res = await getVehicleParts(user.companyId);
    if (!res.success) {
      setLoading(false);
      setError(res.error);
      return;
    }
    const current = res.data.find((p) => p.id === partId) ?? null;
    if (!current) {
      setLoading(false);
      setError("Vehicle part not found.");
      return;
    }
    setPart(current);

    if (current.assignment?.vehicle?.id) {
      const vehicleRes = await getVehicle(current.assignment.vehicle.id);
      if (vehicleRes.success) setAssignedVehicle(vehicleRes.data);
      else setAssignedVehicle(null);
    } else {
      setAssignedVehicle(null);
    }
    setLoading(false);
  }, [partId, user?.companyId]);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData]),
  );

  const openHistory = async () => {
    if (!part) return;
    setTimeline({
      visible: true,
      title: `${part.partType === "HORSE" ? "Horse" : "Trailer"} · ${part.plateNumber}`,
      loading: true,
      error: null,
      rows: [],
    });
    const res = await getVehiclePartHistory(part.id);
    if (!res.success) {
      setTimeline((t) => ({ ...t, loading: false, error: res.error }));
      return;
    }
    setTimeline((t) => ({ ...t, loading: false, rows: mapPartHistoryToRows(res.data) }));
  };

  const handleToggle = () => {
    if (!part) return;
    const label = part.active ? "Deactivate" : "Activate";
    const note = part.active
      ? part.partType === "TRAILER"
        ? "\n\nIf assigned to a vehicle, it will be automatically unassigned."
        : "\n\nA horse assigned to a vehicle cannot be deactivated until unassigned."
      : "";
    Alert.alert(`${label} Part`, `${label} ${part.plateNumber}?${note}`, [
      { text: "Cancel", style: "cancel" },
      {
        text: label,
        style: part.active ? "destructive" : "default",
        onPress: async () => {
          setWorking(true);
          const res = part.active
            ? await deactivateVehiclePart(part.id)
            : await activateVehiclePart(part.id);
          setWorking(false);
          if (!res.success) {
            Alert.alert("Error", res.error);
            return;
          }
          setPart((prev) => (prev ? { ...prev, active: !prev.active } : prev));
        },
      },
    ]);
  };

  const handleDelete = () => {
    if (!part) return;
    Alert.alert(
      "Delete Part",
      `Delete ${part.plateNumber}?\n\nThis cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setWorking(true);
            const res = await deleteVehiclePart(part.id);
            setWorking(false);
            if (!res.success) {
              Alert.alert("Error", res.error);
              return;
            }
            router.back();
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={[s.safe, { backgroundColor: c.background }]}>
        <View style={s.centered}>
          <ActivityIndicator color={c.primary} size="large" />
          <Text style={[s.hint, { color: c.textMuted }]}>Loading details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !part) {
    return (
      <SafeAreaView style={[s.safe, { backgroundColor: c.background }]} edges={["top"]}>
        <View style={[s.header, { borderBottomColor: c.border, backgroundColor: c.surface }]}>
          <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
            <ArrowLeft size={20} color={c.textPrimary} strokeWidth={2} />
          </TouchableOpacity>
          <Text style={[s.headerTitle, { color: c.textPrimary }]}>Part Details</Text>
        </View>
        <View style={s.centered}>
          <AlertCircle size={38} color={c.danger} />
          <Text style={[s.hint, { color: c.textMuted }]}>{error ?? "Part not found."}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const accent = part.partType === "HORSE" ? "#F97316" : "#8B5CF6";

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: c.background }]} edges={["top"]}>
      <View style={[s.header, { borderBottomColor: c.border, backgroundColor: c.surface }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <ArrowLeft size={20} color={c.textPrimary} strokeWidth={2} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[s.headerTitle, { color: c.textPrimary }]}>Part Details</Text>
          <Text style={[s.headerSub, { color: c.textMuted }]}>{part.partType}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <View style={[s.heroCard, { borderColor: c.border, backgroundColor: c.surface }]}>
          <View style={[s.heroIcon, { backgroundColor: accent + "18" }]}>
            <Truck size={20} color={accent} strokeWidth={2.2} />
          </View>
          <Text style={[s.heroPlate, { color: c.textPrimary }]}>{part.plateNumber}</Text>
          <Text style={[s.heroModel, { color: c.textSecondary }]}>{part.model}</Text>
          <View style={s.chips}>
            <View style={[s.chip, { borderColor: accent + "40", backgroundColor: accent + "18" }]}>
              <Text style={[s.chipText, { color: accent }]}>{part.partType}</Text>
            </View>
            <View style={[s.chip, { borderColor: part.assigned ? "#22C55E40" : "#F59E0B40", backgroundColor: part.assigned ? "#22C55E18" : "#F59E0B18" }]}>
              <Text style={[s.chipText, { color: part.assigned ? "#16A34A" : "#D97706" }]}>{part.assigned ? "ASSIGNED" : "UNASSIGNED"}</Text>
            </View>
            <View style={[s.chip, { borderColor: part.active ? "#22C55E40" : "#EF444440", backgroundColor: part.active ? "#22C55E18" : "#EF444418" }]}>
              <Text style={[s.chipText, { color: part.active ? "#16A34A" : "#DC2626" }]}>{part.active ? "ACTIVE" : "INACTIVE"}</Text>
            </View>
          </View>
        </View>

        {!!part.description && (
          <View style={[s.card, { borderColor: c.border, backgroundColor: c.surface }]}>
            <Text style={[s.cardTitle, { color: c.textPrimary }]}>Description</Text>
            <Text style={[s.bodyText, { color: c.textSecondary }]}>{part.description}</Text>
          </View>
        )}

        {part.assignment ? (
          <View style={[s.card, { borderColor: c.border, backgroundColor: c.surface }]}>
            <Text style={[s.cardTitle, { color: c.textPrimary }]}>Assignment</Text>
            <View style={[s.innerCard, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
              <Text style={[s.metaLabel, { color: c.textMuted }]}>Vehicle</Text>
              <Text style={[s.metaValue, { color: c.textPrimary }]}>{part.assignment.vehicle.code}</Text>
              <Text style={[s.metaSub, { color: c.textMuted }]}>{part.assignment.vehicle.model}</Text>
            </View>

            {part.assignment.driver ? (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => router.push({ pathname: "/driver-detail", params: { userId: part.assignment!.driver!.userId } })}
                style={[s.innerCard, { borderColor: c.primary + "50", backgroundColor: c.primary + "10" }]}
              >
                <View style={s.driverRow}>
                  <User size={16} color={c.primary} strokeWidth={2} />
                  <Text style={[s.metaValue, { color: c.textPrimary }]}>{part.assignment.driver.fullName}</Text>
                </View>
                <Text style={[s.metaSub, { color: c.textMuted }]}>@{part.assignment.driver.username}</Text>
                <Text style={[s.metaSub, { color: c.textMuted }]}>{part.assignment.driver.phoneNumber} · {part.assignment.driver.email}</Text>
                <Text style={[s.openHint, { color: c.primary }]}>Tap to open driver details</Text>
              </TouchableOpacity>
            ) : null}

            {assignedVehicle && (
              <View style={[s.innerCard, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
                <Text style={[s.metaLabel, { color: c.textMuted, marginBottom: 6 }]}>Vehicle Composition</Text>
                <View style={s.composeRow}>
                  <View style={[s.composeCard, { borderColor: c.border, backgroundColor: c.surface }]}>
                    <Text style={[s.metaLabel, { color: c.textMuted }]}>Horse</Text>
                    <Text style={[s.metaValue, { color: c.textPrimary }]}>
                      {assignedVehicle.horse ? assignedVehicle.horse.plateNumber ?? assignedVehicle.horse.model : "None"}
                    </Text>
                  </View>
                  <View style={[s.composeCard, { borderColor: c.border, backgroundColor: c.surface }]}>
                    <Text style={[s.metaLabel, { color: c.textMuted }]}>Trailer</Text>
                    <Text style={[s.metaValue, { color: c.textPrimary }]}>
                      {assignedVehicle.trailer ? assignedVehicle.trailer.plateNumber ?? assignedVehicle.trailer.model : "None"}
                    </Text>
                  </View>
                </View>
              </View>
            )}
          </View>
        ) : null}

        <View style={[s.card, { borderColor: c.border, backgroundColor: c.surface }]}>
          <Text style={[s.cardTitle, { color: c.textPrimary }]}>Documents</Text>
          {part.documents.length === 0 ? (
            <Text style={[s.bodyText, { color: c.textMuted }]}>No documents attached.</Text>
          ) : (
            part.documents.map((doc) => {
              const images = doc.fileUrls
                .filter(isImage)
                .map((u) => resolveUrl(u))
                .filter(Boolean) as string[];
              const others = doc.fileUrls.filter((u) => !isImage(u));
              return (
                <View key={doc.id} style={[s.innerCard, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
                  <Text style={[s.metaValue, { color: c.textPrimary }]}>{doc.name}</Text>
                  <Text style={[s.metaSub, { color: c.textMuted }]}>
                    {doc.fileUrls.length} file{doc.fileUrls.length === 1 ? "" : "s"}
                  </Text>

                  {images.length > 0 && (
                    <View style={s.thumbRow}>
                      {images.map((uri, i) => (
                        <TouchableOpacity
                          key={`${doc.id}-img-${i}`}
                          onPress={() => setPreview({ images, index: i })}
                          activeOpacity={0.82}
                          style={s.thumbWrap}
                        >
                          <AuthImage source={{ uri }} style={s.thumb} contentFit="cover" />
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}

                  {others.map((u, i) => {
                    const resolved = resolveUrl(u) ?? u;
                    return (
                      <TouchableOpacity
                        key={`${doc.id}-file-${i}`}
                        onPress={() => setFilePreviewUrl(resolved)}
                        style={[s.fileRow, { borderTopColor: c.border }]}
                      >
                        <Text style={[s.fileName, { color: "#3B82F6" }]} numberOfLines={1}>
                          {u.split("/").pop() ?? "document"}
                        </Text>
                        <ExternalLink size={12} color={c.textMuted} strokeWidth={2} />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      <View style={[s.actions, { borderTopColor: c.border, backgroundColor: c.surface, paddingBottom: Math.max(12, insets.bottom) }]}>
        <TouchableOpacity style={[s.actionBtn, { borderColor: c.border, backgroundColor: c.background }]} onPress={openHistory} disabled={working}>
          <History size={16} color={c.primary} />
          <Text style={[s.actionText, { color: c.textPrimary }]}>History</Text>
        </TouchableOpacity>
        {part.partType === "TRAILER" && (
          <TouchableOpacity style={[s.actionBtn, { borderColor: c.border, backgroundColor: c.background }]} onPress={handleToggle} disabled={working}>
            {part.active ? <PowerOff size={16} color={c.textMuted} /> : <Zap size={16} color="#22C55E" />}
            <Text style={[s.actionText, { color: c.textPrimary }]}>{part.active ? "Deactivate" : "Activate"}</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={[s.actionBtn, { borderColor: "#EF444460", backgroundColor: "#EF444414" }]} onPress={handleDelete} disabled={working}>
          <Trash2 size={16} color={c.danger} />
          <Text style={[s.actionText, { color: c.danger }]}>Delete</Text>
        </TouchableOpacity>
      </View>

      <TimelineHistoryModal
        visible={timeline.visible}
        title={timeline.title}
        loading={timeline.loading}
        error={timeline.error}
        rows={timeline.rows}
        onClose={() => setTimeline((t) => ({ ...t, visible: false }))}
      />
      <ImagePreviewModal
        visible={!!preview}
        images={preview?.images ?? []}
        initialIndex={preview?.index ?? 0}
        onClose={() => setPreview(null)}
      />
      <FilePreviewModal
        visible={!!filePreviewUrl}
        url={filePreviewUrl}
        title="Document Viewer"
        onClose={() => setFilePreviewUrl(null)}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 16, fontFamily: "Poppins-SemiBold" },
  headerSub: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", marginTop: -1 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 24 },
  hint: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular", textAlign: "center" },
  content: { padding: 16, gap: 12, paddingBottom: 110 },
  heroCard: { borderWidth: 1, borderRadius: 18, padding: 16, alignItems: "center", gap: 6 },
  heroIcon: { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  heroPlate: { fontSize: 22, fontFamily: "Poppins-Bold" },
  heroModel: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular" },
  chips: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 4 },
  chip: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  chipText: { fontSize: 10, fontFamily: "SpaceGrotesk-SemiBold" },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 8 },
  cardTitle: { fontSize: 14, fontFamily: "Poppins-SemiBold" },
  bodyText: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular", lineHeight: 18 },
  innerCard: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 2 },
  metaLabel: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular" },
  metaValue: { fontSize: 13, fontFamily: "SpaceGrotesk-SemiBold" },
  metaSub: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", marginTop: 1 },
  urlText: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular", marginTop: 2 },
  thumbRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 },
  thumbWrap: { width: 72, height: 72, borderRadius: 10, overflow: "hidden" },
  thumb: { width: 72, height: 72 },
  fileRow: {
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  fileName: { flex: 1, fontSize: 12, fontFamily: "SpaceGrotesk-Medium" },
  driverRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  openHint: { fontSize: 11, fontFamily: "SpaceGrotesk-SemiBold", marginTop: 5 },
  composeRow: { flexDirection: "row", gap: 8 },
  composeCard: { flex: 1, borderWidth: 1, borderRadius: 10, padding: 9 },
  actions: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingTop: 10,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 8,
  },
  actionBtn: {
    width: "48.5%",
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
  },
  actionText: { fontSize: 12, fontFamily: "SpaceGrotesk-SemiBold" },
});
