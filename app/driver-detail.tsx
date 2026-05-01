import { resolveUrl } from "@/api/config";
import {
  type DriverDocument,
  type FullAssignment,
  type FullDriverProfile,
  type VehicleDocument,
  activateDriver,
  deactivateDriver,
  deleteDriver,
  getDriverFullProfile,
} from "@/api/driver-detail";
import { getVehiclePartHistory, type VehiclePartHistoryEntry } from "@/api/vehicle-parts";
import {
  type Vehicle,
  type VehicleDriverAssignmentRecord,
  type VehicleHistoryEntry,
  assignDriverToVehicle,
  getCompanyVehicles,
  getDriverAssignmentHistory,
  getVehicleDriverHistory,
  getVehicleHistory,
  unassignDriverFromVehicle,
} from "@/api/vehicles";
import AuthImage from "@/components/AuthImage";
import ImagePreviewModal from "@/components/ImagePreviewModal";
import TimelineHistoryModal, { type TimelineHistoryRow } from "@/components/TimelineHistoryModal";
import { useTheme } from "@/context/ThemeContext";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Car,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  Fingerprint,
  History,
  Mail,
  Phone,
  StickyNote,
  Truck,
  User,
  XCircle,
  PowerOff,
  Trash2,
  Zap,
  X,
  Link2,
  UserMinus,
  ChevronRight,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const TABS = ["Info", "Documents", "Assignment"] as const;
type Tab = (typeof TABS)[number];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isImage(url: string) {
  return /\.(jpe?g|png|gif|webp)$/i.test(url);
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function mapVehicleHistoryToRows(items: VehicleHistoryEntry[]): TimelineHistoryRow[] {
  return [...items]
    .sort((a, b) => new Date(b.happenedAt).getTime() - new Date(a.happenedAt).getTime())
    .map((e) => ({
      id: e.id,
      title: e.details,
      badge: e.eventType,
      dateLine: formatDate(e.happenedAt),
    }));
}

function mapPartHistoryToRows(items: VehiclePartHistoryEntry[]): TimelineHistoryRow[] {
  return [...items]
    .sort((a, b) => new Date(b.happenedAt).getTime() - new Date(a.happenedAt).getTime())
    .map((e) => ({
      id: e.id,
      title: e.details,
      badge: e.eventType,
      dateLine: formatDate(e.happenedAt),
    }));
}

function mapDriverAssignmentToRows(items: VehicleDriverAssignmentRecord[]): TimelineHistoryRow[] {
  return [...items]
    .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime())
    .map((r) => ({
      id: r.id,
      title: r.driverFullName,
      subtitle: `Vehicle ${r.vehicleId}`,
      badge: r.active ? "ACTIVE" : "ENDED",
      dateLine: `${formatDate(r.startAt)} → ${r.endAt ? formatDate(r.endAt) : "Ongoing"}`,
    }));
}

// ─── Sub-components ───────────────────────────────────────────────────────────

type C = ReturnType<typeof useTheme>["colors"];

function InfoRow({
  icon: Icon,
  accent,
  label,
  value,
  c,
  last,
}: {
  icon: React.ElementType;
  accent: string;
  label: string;
  value?: string | null;
  c: C;
  last?: boolean;
}) {
  if (!value) return null;
  return (
    <>
      <View style={s.infoRow}>
        <View style={[s.infoIcon, { backgroundColor: accent + "18" }]}>
          <Icon size={15} color={accent} strokeWidth={2} />
        </View>
        <View style={s.infoTexts}>
          <Text style={[s.infoLabel, { color: c.textMuted }]}>{label}</Text>
          <Text style={[s.infoValue, { color: c.textPrimary }]}>{value}</Text>
        </View>
      </View>
      {!last && <View style={[s.hairline, { backgroundColor: c.border }]} />}
    </>
  );
}

function SectionCard({
  title,
  accent = "#F97316",
  c,
  isDark,
  children,
  headerAccessory,
  onCardPress,
}: {
  title: string;
  accent?: string;
  c: C;
  isDark: boolean;
  children: React.ReactNode;
  headerAccessory?: React.ReactNode;
  onCardPress?: () => void;
}) {
  const cardSurface = [s.card, { backgroundColor: isDark ? c.surface : "#FFF", borderColor: c.border }];

  return (
    <View style={s.sectionWrap}>
      <View style={[s.sectionHeader, headerAccessory ? { justifyContent: "space-between" } : null]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
          <View style={[s.sectionAccentBar, { backgroundColor: accent }]} />
          <Text style={[s.sectionTitle, { color: c.textMuted }]}>{title.toUpperCase()}</Text>
        </View>
        {headerAccessory}
      </View>
      {onCardPress ? (
        <TouchableOpacity style={cardSurface} onPress={onCardPress} activeOpacity={0.82}>
          {children}
        </TouchableOpacity>
      ) : (
        <View style={cardSurface}>{children}</View>
      )}
    </View>
  );
}

function DocCard({
  doc,
  c,
  isDark,
  onImagePress,
}: {
  doc: DriverDocument | VehicleDocument;
  c: C;
  isDark: boolean;
  onImagePress: (images: string[], index: number) => void;
}) {
  const images = doc.fileUrls.filter(isImage).map((u) => resolveUrl(u)).filter(Boolean) as string[];
  const others = doc.fileUrls.filter((u) => !isImage(u));

  return (
    <View style={[s.docCard, { backgroundColor: isDark ? c.surface : "#FFF", borderColor: c.border }]}>
      {/* ── Header ── */}
      <View style={s.docHeader}>
        <View style={[s.docIconBox, { backgroundColor: "#3B82F618" }]}>
          <FileText size={16} color="#3B82F6" strokeWidth={2} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[s.docName, { color: c.textPrimary }]}>{doc.name}</Text>
          <Text style={[s.docCount, { color: c.textMuted }]}>
            {doc.fileUrls.length} file{doc.fileUrls.length !== 1 ? "s" : ""}
          </Text>
        </View>
      </View>

      {/* ── Image thumbnails ── */}
      {images.length > 0 && (
        <View style={s.thumbRow}>
          {images.map((uri, i) => (
            <TouchableOpacity
              key={i}
              onPress={() => onImagePress(images, i)}
              activeOpacity={0.82}
              style={s.thumbWrap}
            >
              <AuthImage source={{ uri }} style={s.thumb} contentFit="cover" />
              {/* dim overlay on non-first when there are many */}
              {images.length > 3 && i === 2 && (
                <View style={s.thumbMore}>
                  <Text style={s.thumbMoreText}>+{images.length - 2}</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* ── Non-image files ── */}
      {others.map((url, i) => {
        const resolved = resolveUrl(url) ?? url;
        return (
          <TouchableOpacity
            key={i}
            onPress={() => Linking.openURL(resolved)}
            style={[s.fileRow, { borderTopColor: c.border }]}
          >
            <FileText size={13} color="#3B82F6" strokeWidth={2} />
            <Text style={[s.fileName, { color: "#3B82F6" }]} numberOfLines={1}>
              {url.split("/").pop()}
            </Text>
            <ExternalLink size={12} color={c.textMuted} strokeWidth={2} />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function VehicleCard({
  assignment,
  c,
  isDark,
  onImagePress,
  onHorseHistoryPress,
  onTrailerHistoryPress,
}: {
  assignment: FullAssignment;
  c: C;
  isDark: boolean;
  onImagePress: (images: string[], index: number) => void;
  onHorseHistoryPress?: () => void;
  onTrailerHistoryPress?: () => void;
}) {
  const v = assignment.vehicle;
  const isHeavy = v.type === "HEAVY";

  return (
    <>
      <SectionCard title="Vehicle" accent="#3B82F6" c={c} isDark={isDark}>
        <InfoRow icon={Truck}    accent="#3B82F6" label="Code"        value={v.code}        c={c} />
        <InfoRow icon={Truck}    accent="#3B82F6" label="Type"        value={v.type}        c={c} />
        <InfoRow icon={Truck}    accent="#3B82F6" label="Model"       value={v.model}       c={c} />
        <InfoRow icon={Truck}    accent="#3B82F6" label="Plate"       value={v.plateNumber} c={c} />
        <InfoRow icon={Calendar} accent="#F97316" label="Started"     value={formatDate(assignment.startAt)} c={c} last />
      </SectionCard>

      {isHeavy && v.horse && (
        <SectionCard
          title="Horse"
          accent="#22C55E"
          c={c}
          isDark={isDark}
          onCardPress={onHorseHistoryPress}
          headerAccessory={
            onHorseHistoryPress ? (
              <ChevronRight size={18} color="#22C55E" strokeWidth={2} />
            ) : undefined
          }
        >
          <InfoRow icon={Truck} accent="#22C55E" label="Plate"       value={v.horse.plateNumber} c={c} />
          <InfoRow icon={Truck} accent="#22C55E" label="Model"       value={v.horse.model}       c={c} />
          <InfoRow icon={Truck} accent="#22C55E" label="Description" value={v.horse.description} c={c} last />
        </SectionCard>
      )}

      {isHeavy && v.horse && v.horse.documents?.length > 0 && (
        <SectionCard title="Horse Documents" accent="#22C55E" c={c} isDark={isDark}>
          <View style={s.docList}>
            {v.horse.documents.map((d) => (
              <DocCard key={d.id} doc={d} c={c} isDark={isDark} onImagePress={onImagePress} />
            ))}
          </View>
        </SectionCard>
      )}

      {isHeavy && v.trailer && (
        <SectionCard
          title="Trailer"
          accent="#A855F7"
          c={c}
          isDark={isDark}
          onCardPress={onTrailerHistoryPress}
          headerAccessory={
            onTrailerHistoryPress ? (
              <ChevronRight size={18} color="#A855F7" strokeWidth={2} />
            ) : undefined
          }
        >
          <InfoRow icon={Truck} accent="#A855F7" label="Plate"       value={v.trailer.plateNumber} c={c} />
          <InfoRow icon={Truck} accent="#A855F7" label="Model"       value={v.trailer.model}       c={c} />
          <InfoRow icon={Truck} accent="#A855F7" label="Description" value={v.trailer.description} c={c} last />
        </SectionCard>
      )}

      {isHeavy && v.trailer && v.trailer.documents?.length > 0 && (
        <SectionCard title="Trailer Documents" accent="#A855F7" c={c} isDark={isDark}>
          <View style={s.docList}>
            {v.trailer.documents.map((d) => (
              <DocCard key={d.id} doc={d} c={c} isDark={isDark} onImagePress={onImagePress} />
            ))}
          </View>
        </SectionCard>
      )}
    </>
  );
}

// ─── Assign vehicle modal ─────────────────────────────────────────────────────

function AssignVehicleModal({
  visible,
  companyId,
  driverUserId,
  c,
  isDark,
  onClose,
  onAssigned,
}: {
  visible: boolean;
  companyId: string;
  driverUserId: string;
  c: C;
  isDark: boolean;
  onClose: () => void;
  onAssigned: () => void;
}) {
  const [loading, setLoading]     = useState(false);
  const [vehicles, setVehicles]   = useState<Vehicle[]>([]);
  const [fetchErr, setFetchErr]   = useState<string | null>(null);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [search, setSearch]       = useState("");
  const [assignPartPeek, setAssignPartPeek] = useState<null | {
    partId: string;
    label: string;
    plate: string;
    model: string;
  }>(null);
  const [assignPartHistoryModal, setAssignPartHistoryModal] = useState<{
    visible: boolean;
    title: string;
    loading: boolean;
    error: string | null;
    rows: TimelineHistoryRow[];
  }>({ visible: false, title: "", loading: false, error: null, rows: [] });

  useEffect(() => {
    if (!visible || !companyId) {
      if (!visible) {
        setAssignPartPeek(null);
        setAssignPartHistoryModal({
          visible: false,
          title: "",
          loading: false,
          error: null,
          rows: [],
        });
      }
      return;
    }
    setLoading(true);
    setFetchErr(null);
    setSearch("");
    getCompanyVehicles(companyId, "active", false).then((res) => {
      setLoading(false);
      if (!res.success) {
        setFetchErr(res.error);
        setVehicles([]);
        return;
      }
      setVehicles(res.data);
    });
  }, [visible, companyId]);

  const filtered = vehicles.filter((v) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const hay =
      v.type === "HEAVY"
        ? [
            v.code,
            v.model,
            v.horse?.plateNumber,
            v.horse?.model,
            v.trailer?.plateNumber,
            v.trailer?.model,
          ].filter(Boolean).join(" ").toLowerCase()
        : [v.code, v.plateNumber ?? "", v.model].join(" ").toLowerCase();
    return hay.includes(q);
  });

  const pickVehicle = async (vehicleId: string) => {
    setAssigningId(vehicleId);
    const res = await assignDriverToVehicle({ vehicleId, driverUserId });
    setAssigningId(null);
    if (!res.success) {
      Alert.alert("Assignment failed", res.error);
      return;
    }
    onAssigned();
    onClose();
  };

  const closeAssignPartHistoryModal = () =>
    setAssignPartHistoryModal((t) => ({ ...t, visible: false }));

  const openAssignPartPeekHistory = async () => {
    if (!assignPartPeek) return;
    setAssignPartHistoryModal({
      visible: true,
      title: `${assignPartPeek.label} history`,
      loading: true,
      error: null,
      rows: [],
    });
    const res = await getVehiclePartHistory(assignPartPeek.partId);
    if (!res.success) {
      setAssignPartHistoryModal((t) => ({ ...t, loading: false, error: res.error }));
      return;
    }
    setAssignPartHistoryModal((t) => ({
      ...t,
      loading: false,
      rows: mapPartHistoryToRows(res.data),
    }));
  };

  return (
    <>
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={am.overlay}>
        <TouchableOpacity style={am.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={[am.sheet, { backgroundColor: isDark ? c.surface : "#FFF" }]}>
          <View style={[am.handle, { backgroundColor: c.border }]} />

          <View style={am.header}>
            <View style={{ flex: 1 }}>
              <Text style={[am.title, { color: c.textPrimary }]}>Assign to vehicle</Text>
              <Text style={[am.subtitle, { color: c.textMuted }]}>
                Active vehicles without a driver
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <X size={20} color={c.textMuted} strokeWidth={2} />
            </TouchableOpacity>
          </View>

          <View style={[am.searchWrap, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search code, plate, model…"
              placeholderTextColor={c.textMuted}
              style={[am.searchInput, { color: c.textPrimary }]}
              autoCorrect={false}
            />
          </View>

          {loading ? (
            <View style={am.center}>
              <ActivityIndicator color={c.primary} />
              <Text style={[am.hint, { color: c.textMuted }]}>Loading vehicles…</Text>
            </View>
          ) : fetchErr ? (
            <View style={am.center}>
              <AlertCircle size={28} color={c.danger} strokeWidth={1.5} />
              <Text style={[am.errText, { color: c.textPrimary }]}>{fetchErr}</Text>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 440 }} contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>
              {filtered.map((v) => {
                const accent = v.type === "HEAVY" ? "#F97316" : "#3B82F6";
                const busy   = assigningId === v.id;
                return (
                  <View
                    key={v.id}
                    style={[am.vehicleCard, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#F8FAFC" }]}
                  >
                    <View style={am.vehicleCardHead}>
                      <View style={[am.rowIcon, { backgroundColor: accent + "18" }]}>
                        {v.type === "HEAVY"
                          ? <Truck size={15} color={accent} strokeWidth={2} />
                          : <Car size={15} color={accent} strokeWidth={2} />}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[am.rowTitle, { color: c.textPrimary }]}>{v.code}</Text>
                        {v.model ? (
                          <Text style={[am.rowMeta, { color: c.textMuted }]} numberOfLines={1}>{v.model}</Text>
                        ) : null}
                      </View>
                    </View>

                    {v.type === "HEAVY" ? (
                      <View style={{ gap: 8 }}>
                        <TouchableOpacity
                          disabled={!v.horse || !!assigningId}
                          activeOpacity={v.horse ? 0.72 : 1}
                          onPress={() =>
                            v.horse &&
                            setAssignPartPeek({
                              partId: v.horse.id,
                              label: "Horse",
                              plate: v.horse.plateNumber ?? "—",
                              model: v.horse.model,
                            })
                          }
                          style={[
                            am.partTapCard,
                            {
                              borderColor: "#F9731645",
                              backgroundColor: isDark ? "rgba(249,115,22,0.08)" : "#FFF7ED",
                              opacity: v.horse ? 1 : 0.55,
                            },
                          ]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={[am.partTapEyebrow, { color: "#F97316" }]}>Horse · tap for details</Text>
                            <Text style={[am.partTapDetail, { color: c.textPrimary }]}>
                              {v.horse ? `${v.horse.plateNumber ?? "—"} · ${v.horse.model}` : "None"}
                            </Text>
                          </View>
                          {v.horse ? <ChevronRight size={18} color="#F97316" strokeWidth={2} /> : null}
                        </TouchableOpacity>

                        <TouchableOpacity
                          disabled={!v.trailer || !!assigningId}
                          activeOpacity={v.trailer ? 0.72 : 1}
                          onPress={() =>
                            v.trailer &&
                            setAssignPartPeek({
                              partId: v.trailer.id,
                              label: "Trailer",
                              plate: v.trailer.plateNumber ?? "—",
                              model: v.trailer.model,
                            })
                          }
                          style={[
                            am.partTapCard,
                            {
                              borderColor: "#8B5CF645",
                              backgroundColor: isDark ? "rgba(139,92,246,0.08)" : "#FAF5FF",
                              opacity: v.trailer ? 1 : 0.55,
                            },
                          ]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={[am.partTapEyebrow, { color: "#8B5CF6" }]}>Trailer · tap for details</Text>
                            <Text style={[am.partTapDetail, { color: c.textPrimary }]}>
                              {v.trailer ? `${v.trailer.plateNumber ?? "—"} · ${v.trailer.model}` : "None attached"}
                            </Text>
                          </View>
                          {v.trailer ? <ChevronRight size={18} color="#8B5CF6" strokeWidth={2} /> : null}
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={{ paddingHorizontal: 2 }}>
                        <Text style={[am.rowSub, { color: c.textMuted }]}>{v.plateNumber ?? v.model}</Text>
                        {v.description ? (
                          <Text style={[am.rowMeta, { color: c.textMuted }]} numberOfLines={2}>{v.description}</Text>
                        ) : null}
                      </View>
                    )}

                    <TouchableOpacity
                      style={[am.assignCta, { backgroundColor: c.primary, opacity: busy ? 0.65 : 1 }]}
                      onPress={() => pickVehicle(v.id)}
                      disabled={!!assigningId}
                      activeOpacity={0.88}
                    >
                      {busy ? (
                        <ActivityIndicator color="#FFF" size="small" />
                      ) : (
                        <>
                          <Link2 size={16} color="#FFF" strokeWidth={2} />
                          <Text style={am.assignCtaText}>Assign driver to this vehicle</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                );
              })}
              {filtered.length === 0 && (
                <Text style={[am.emptyModal, { color: c.textMuted }]}>
                  {vehicles.length === 0
                    ? "No active unassigned vehicles. Add a vehicle or free one up first."
                    : "No vehicles match your search."}
                </Text>
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>

    {/* Horse / trailer detail peek before assigning */}
    <Modal
      visible={assignPartPeek !== null}
      transparent
      animationType="fade"
      onRequestClose={() => setAssignPartPeek(null)}
    >
      <View style={am.peekBackdrop}>
        <Pressable style={StyleSheet.absoluteFillObject} onPress={() => setAssignPartPeek(null)} />
        <View style={[am.peekCard, { backgroundColor: isDark ? c.surface : "#FFF", borderColor: c.border }]}>
          <Text style={[am.peekTitle, { color: c.textPrimary }]}>{assignPartPeek?.label}</Text>
          <Text style={[am.peekLine, { color: c.textSecondary }]}>Plate: {assignPartPeek?.plate}</Text>
          <Text style={[am.peekLine, { color: c.textSecondary }]}>Model: {assignPartPeek?.model}</Text>
          <TouchableOpacity
            style={[am.peekHistBtn, { backgroundColor: c.primary + "18" }]}
            onPress={openAssignPartPeekHistory}
            activeOpacity={0.82}
          >
            <History size={15} color={c.primary} strokeWidth={2} />
            <Text style={[am.peekHistBtnText, { color: c.primary }]}>View history</Text>
          </TouchableOpacity>
          <TouchableOpacity style={am.peekCloseBtn} onPress={() => setAssignPartPeek(null)} activeOpacity={0.75}>
            <Text style={[am.peekCloseText, { color: c.textMuted }]}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>

    <TimelineHistoryModal
      visible={assignPartHistoryModal.visible}
      title={assignPartHistoryModal.title}
      loading={assignPartHistoryModal.loading}
      error={assignPartHistoryModal.error}
      rows={assignPartHistoryModal.rows}
      onClose={closeAssignPartHistoryModal}
    />
    </>
  );
}

const am = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.45)" },
  backdrop: { flex: 1 },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 16, paddingBottom: 28 },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: "center", marginTop: 8, marginBottom: 12 },
  header: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 12 },
  title:    { fontSize: 17, fontFamily: "Poppins-SemiBold" },
  subtitle: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", marginTop: 2 },
  searchWrap: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 8 },
  searchInput: { fontSize: 14, fontFamily: "SpaceGrotesk-Regular", padding: 0 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  rowIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", marginTop: 2 },
  rowTitle: { fontSize: 14, fontFamily: "SpaceGrotesk-SemiBold" },
  rowSub:   { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", marginTop: 2 },
  rowMeta:  { fontSize: 11, fontFamily: "SpaceGrotesk-Regular" },
  partRow: {
    marginTop: 2,
    paddingLeft: 8,
    borderLeftWidth: 3,
    gap: 2,
  },
  partLabel: { fontSize: 10, fontFamily: "SpaceGrotesk-SemiBold", letterSpacing: 0.3 },
  partDetail: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", lineHeight: 16 },
  center:   { alignItems: "center", justifyContent: "center", paddingVertical: 28, gap: 10 },
  hint:     { fontSize: 13, fontFamily: "SpaceGrotesk-Regular" },
  errText:  { fontSize: 13, fontFamily: "SpaceGrotesk-Regular", textAlign: "center", paddingHorizontal: 16 },
  emptyModal: { textAlign: "center", paddingVertical: 28, paddingHorizontal: 16, fontSize: 13, fontFamily: "SpaceGrotesk-Regular" },
  vehicleCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  vehicleCardHead: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  partTapCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  partTapEyebrow: { fontSize: 10, fontFamily: "SpaceGrotesk-SemiBold", letterSpacing: 0.4, marginBottom: 3 },
  partTapDetail: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular", lineHeight: 18 },
  assignCta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 2,
  },
  assignCtaText: { color: "#FFF", fontSize: 14, fontFamily: "SpaceGrotesk-SemiBold" },
  peekBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    paddingHorizontal: 22,
  },
  peekCard: {
    borderRadius: 16,
    padding: 18,
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
  },
  peekTitle: { fontSize: 17, fontFamily: "Poppins-SemiBold" },
  peekLine: { fontSize: 14, fontFamily: "SpaceGrotesk-Regular", marginTop: 2 },
  peekHistBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 12,
  },
  peekHistBtnText: { fontSize: 14, fontFamily: "SpaceGrotesk-SemiBold" },
  peekCloseBtn: { paddingVertical: 10, alignItems: "center" },
  peekCloseText: { fontSize: 14, fontFamily: "SpaceGrotesk-Regular" },
});

// ─── Main screen ──────────────────────────────────────────────────────────────

const BANNER_HEIGHT = 180;
const AVATAR_SIZE   = 88;

export default function DriverDetailScreen() {
  const { colors, isDark } = useTheme();
  const router   = useRouter();
  const insets   = useSafeAreaInsets();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const c = colors;

  const [profile, setProfile] = useState<FullDriverProfile | null>(null);
  const [loading, setLoading]  = useState(true);
  const [error, setError]      = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("Info");
  const [preview, setPreview]  = useState<{ images: string[]; index: number } | null>(null);
  const [toggling,  setToggling]  = useState(false);
  const [deleting,  setDeleting]  = useState(false);
  const [assignModalVisible, setAssignModalVisible] = useState(false);
  const [timeline, setTimeline] = useState<{
    visible: boolean;
    title: string;
    loading: boolean;
    error: string | null;
    rows: TimelineHistoryRow[];
  }>({ visible: false, title: "", loading: false, error: null, rows: [] });
  const [unassigningVehicle, setUnassigningVehicle] = useState(false);

  const handleDelete = () => {
    Alert.alert(
      "Delete Driver",
      "This will permanently remove the driver, close any active vehicle assignment, and revoke access. This cannot be undone.\n\nAre you sure?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeleting(true);
            const res = await deleteDriver(userId);
            setDeleting(false);
            if (!res.success) {
              Alert.alert("Error", res.error);
              return;
            }
            // Go back to the driver list after successful deletion
            router.back();
          },
        },
      ],
    );
  };

  const handleToggleActive = (currentlyActive: boolean) => {
    const action   = currentlyActive ? "deactivate" : "activate";
    const label    = currentlyActive ? "Deactivate" : "Activate";
    const message  = currentlyActive
      ? "This driver will lose access to the app immediately. Continue?"
      : "This driver will regain access to the app. Continue?";

    Alert.alert(label + " Driver", message, [
      { text: "Cancel", style: "cancel" },
      {
        text: label,
        style: currentlyActive ? "destructive" : "default",
        onPress: async () => {
          setToggling(true);
          const res = currentlyActive
            ? await deactivateDriver(userId)
            : await activateDriver(userId);
          setToggling(false);
          if (!res.success) {
            Alert.alert("Error", res.error);
            return;
          }
          // Optimistically flip the active flag on the local profile
          setProfile((p) => p ? { ...p, active: !currentlyActive } : p);
        },
      },
    ]);
  };

  const indicatorX = useRef(new Animated.Value(0)).current;
  const tabWidth    = SCREEN_WIDTH / TABS.length;

  useEffect(() => {
    if (!userId) return;
    getDriverFullProfile(userId).then((res) => {
      if (res.success) setProfile(res.data);
      else setError(res.error);
      setLoading(false);
    });
  }, [userId]);

  const switchTab = (tab: Tab) => {
    const idx = TABS.indexOf(tab);
    Animated.spring(indicatorX, {
      toValue: idx * tabWidth,
      useNativeDriver: true,
      tension: 120,
      friction: 10,
    }).start();
    setActiveTab(tab);
  };

  // ── Hero ─────────────────────────────────────────────────────────────────────

  const renderHero = (p: FullDriverProfile) => {
    const initials    = p.fullName.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);
    const hasAssignment = !!p.currentAssignment;

    return (
      <View style={s.heroContainer}>
        {/* Gradient banner */}
        <LinearGradient
          colors={["#0F172A", "#1E3A5F"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[s.heroBanner, { paddingTop: insets.top + 4 }]}
        >
          {/* Back button inside the banner */}
          <TouchableOpacity
            onPress={() => router.back()}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={s.heroBack}
          >
            <ArrowLeft size={18} color="#FFFFFF" strokeWidth={2} />
          </TouchableOpacity>
        </LinearGradient>

        {/* Avatar sits at the junction of banner ↔ surface */}
        <TouchableOpacity
          activeOpacity={p.avatarUrl ? 0.8 : 1}
          onPress={() => {
            const uri = resolveUrl(p.avatarUrl);
            if (uri) setPreview({ images: [uri], index: 0 });
          }}
          style={[s.heroAvatarWrap, { borderColor: isDark ? c.surface : "#FFFFFF" }]}
        >
          {p.avatarUrl ? (
            <AuthImage
              source={{ uri: resolveUrl(p.avatarUrl) }}
              style={s.heroAvatar}
              contentFit="cover"
            />
          ) : (
            <View style={[s.heroAvatarFallback, { backgroundColor: c.primary }]}>
              <Text style={s.heroInitials}>{initials}</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Name / badges on the surface section */}
        <View style={[s.heroInfo, { backgroundColor: c.surface }]}>
          <Text style={[s.heroName, { color: c.textPrimary }]}>{p.fullName}</Text>
          <Text style={[s.heroUsername, { color: c.textMuted }]}>@{p.username}</Text>

          <View style={s.heroBadges}>
            <View style={[s.statusBadge, { backgroundColor: hasAssignment ? "#3B82F618" : "#64748B18" }]}>
              {hasAssignment
                ? <Truck size={10} color="#3B82F6" strokeWidth={2.5} />
                : <CheckCircle2 size={10} color="#64748B" strokeWidth={2.5} />}
              <Text style={[s.statusText, { color: hasAssignment ? "#3B82F6" : "#64748B" }]}>
                {hasAssignment ? "Assigned" : "Unassigned"}
              </Text>
            </View>

            <View style={[s.statusBadge, { backgroundColor: p.active ? "#22C55E18" : "#EF444418" }]}>
              {p.active
                ? <CheckCircle2 size={10} color="#22C55E" strokeWidth={2.5} />
                : <XCircle size={10} color="#EF4444" strokeWidth={2.5} />}
              <Text style={[s.statusText, { color: p.active ? "#22C55E" : "#EF4444" }]}>
                {p.active ? "Active" : "Inactive"}
              </Text>
            </View>
          </View>

          {/* Activate / Deactivate + Delete row */}
          <View style={s.heroActions}>
            <TouchableOpacity
              onPress={() => handleToggleActive(p.active)}
              disabled={toggling || deleting}
              activeOpacity={0.82}
              style={[
                s.toggleBtn,
                { backgroundColor: p.active ? "#EF444415" : "#22C55E15",
                  borderColor:      p.active ? "#EF4444"   : "#22C55E" },
              ]}
            >
              {toggling ? (
                <ActivityIndicator size={13} color={p.active ? "#EF4444" : "#22C55E"} />
              ) : p.active ? (
                <PowerOff size={13} color="#EF4444" strokeWidth={2.5} />
              ) : (
                <Zap size={13} color="#22C55E" strokeWidth={2.5} />
              )}
              <Text style={[s.toggleBtnText, { color: p.active ? "#EF4444" : "#22C55E" }]}>
                {toggling ? "Please wait…" : p.active ? "Deactivate" : "Activate"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleDelete}
              disabled={toggling || deleting}
              activeOpacity={0.82}
              style={[s.toggleBtn, s.deleteBtn]}
            >
              {deleting
                ? <ActivityIndicator size={13} color="#EF4444" />
                : <Trash2 size={13} color="#EF4444" strokeWidth={2.5} />}
              <Text style={[s.toggleBtnText, { color: "#EF4444" }]}>
                {deleting ? "Deleting…" : "Delete"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  // ── Tab: Info ────────────────────────────────────────────────────────────────

  const renderInfo = (p: FullDriverProfile) => (
    <ScrollView contentContainerStyle={s.tabContent} showsVerticalScrollIndicator={false}>
      <SectionCard title="Contact" c={c} isDark={isDark}>
        <InfoRow icon={Phone} accent="#22C55E" label="Phone"    value={p.phoneNumber} c={c} />
        <InfoRow icon={Mail}  accent="#3B82F6" label="Email"    value={p.email}       c={c} last />
      </SectionCard>

      {p.driverDetails && (
        <SectionCard title="Driver Details" c={c} isDark={isDark}>
          <InfoRow icon={CreditCard}  accent="#F97316" label="License No." value={p.driverDetails.licenseNumber} c={c} />
          <InfoRow icon={Fingerprint} accent="#8B5CF6" label="National ID"  value={p.driverDetails.nationalId}   c={c} />
          <InfoRow icon={StickyNote}  accent="#F59E0B" label="Notes"        value={p.driverDetails.notes}        c={c} last />
        </SectionCard>
      )}

      <SectionCard title="Company" c={c} isDark={isDark}>
        <InfoRow icon={User} accent="#64748B" label="Company" value={p.companyName} c={c} last />
      </SectionCard>
    </ScrollView>
  );

  // ── Tab: Documents ───────────────────────────────────────────────────────────

  const renderDocuments = (p: FullDriverProfile) => (
    <ScrollView contentContainerStyle={s.tabContent} showsVerticalScrollIndicator={false}>
      {p.driverDocuments?.length > 0 ? (
        <View style={s.sectionWrap}>
          <View style={s.sectionHeader}>
            <View style={[s.sectionAccentBar, { backgroundColor: "#3B82F6" }]} />
            <Text style={[s.sectionTitle, { color: c.textMuted }]}>DRIVER DOCUMENTS</Text>
          </View>
          <View style={s.docList}>
            {p.driverDocuments.map((doc) => (
              <DocCard key={doc.id} doc={doc} c={c} isDark={isDark} onImagePress={(imgs, idx) => setPreview({ images: imgs, index: idx })} />
            ))}
          </View>
        </View>
      ) : (
        <View style={s.empty}>
          <FileText size={44} color={c.textMuted} strokeWidth={1.2} />
          <Text style={[s.emptyText, { color: c.textMuted }]}>No documents uploaded</Text>
        </View>
      )}
    </ScrollView>
  );

  // ── Tab: Assignment ──────────────────────────────────────────────────────────

  const refreshProfile = async () => {
    if (!userId) return;
    const r = await getDriverFullProfile(userId);
    if (r.success) setProfile(r.data);
    else Alert.alert("Error", r.error);
  };

  const closeTimeline = () =>
    setTimeline((t) => ({ ...t, visible: false }));

  const openVehicleHistoryAssignTab = async (vehicleId: string) => {
    setTimeline({ visible: true, title: "Vehicle history", loading: true, error: null, rows: [] });
    const res = await getVehicleHistory(vehicleId);
    if (!res.success) {
      setTimeline((t) => ({ ...t, loading: false, error: res.error }));
      return;
    }
    setTimeline((t) => ({ ...t, loading: false, rows: mapVehicleHistoryToRows(res.data) }));
  };

  const openVehicleDriverHistoryAssignTab = async (vehicleId: string) => {
    setTimeline({ visible: true, title: "Drivers on this vehicle", loading: true, error: null, rows: [] });
    const res = await getVehicleDriverHistory(vehicleId);
    if (!res.success) {
      setTimeline((t) => ({ ...t, loading: false, error: res.error }));
      return;
    }
    setTimeline((t) => ({ ...t, loading: false, rows: mapDriverAssignmentToRows(res.data) }));
  };

  const openDriverAssignmentHistoryModal = async (driverUid: string) => {
    setTimeline({ visible: true, title: "Driver assignment history", loading: true, error: null, rows: [] });
    const res = await getDriverAssignmentHistory(driverUid);
    if (!res.success) {
      setTimeline((t) => ({ ...t, loading: false, error: res.error }));
      return;
    }
    setTimeline((t) => ({ ...t, loading: false, rows: mapDriverAssignmentToRows(res.data) }));
  };

  const openPartHistoryAssignTab = async (partId: string, label: string) => {
    setTimeline({
      visible: true,
      title: `${label} history`,
      loading: true,
      error: null,
      rows: [],
    });
    const res = await getVehiclePartHistory(partId);
    if (!res.success) {
      setTimeline((t) => ({ ...t, loading: false, error: res.error }));
      return;
    }
    setTimeline((t) => ({ ...t, loading: false, rows: mapPartHistoryToRows(res.data) }));
  };

  const handleUnassignFromVehicle = (vehicleId: string) => {
    Alert.alert(
      "Unassign driver",
      "Remove this driver from the vehicle?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Unassign",
          style: "destructive",
          onPress: async () => {
            setUnassigningVehicle(true);
            const res = await unassignDriverFromVehicle(vehicleId);
            setUnassigningVehicle(false);
            if (!res.success) {
              Alert.alert("Error", res.error);
              return;
            }
            await refreshProfile();
          },
        },
      ],
    );
  };

  const renderAssignment = (p: FullDriverProfile) => (
    <ScrollView
      contentContainerStyle={[
        s.tabContent,
        !p.currentAssignment && s.tabContentAssignCenter,
      ]}
      showsVerticalScrollIndicator={false}
    >
      {p.currentAssignment ? (
        <>
          <VehicleCard
            assignment={p.currentAssignment}
            c={c}
            isDark={isDark}
            onImagePress={(imgs, idx) => setPreview({ images: imgs, index: idx })}
            onHorseHistoryPress={
              p.currentAssignment.vehicle.horse
                ? () => openPartHistoryAssignTab(p.currentAssignment!.vehicle.horse!.id, "Horse")
                : undefined
            }
            onTrailerHistoryPress={
              p.currentAssignment.vehicle.trailer
                ? () => openPartHistoryAssignTab(p.currentAssignment!.vehicle.trailer!.id, "Trailer")
                : undefined
            }
          />
          <View style={s.assignVehicleActions}>
            <TouchableOpacity
              style={[s.assignVehicleBtn, { borderColor: c.danger }, unassigningVehicle && { opacity: 0.55 }]}
              onPress={() => handleUnassignFromVehicle(p.currentAssignment!.vehicle.id)}
              disabled={unassigningVehicle || toggling || deleting}
              activeOpacity={0.82}
            >
              {unassigningVehicle ? (
                <ActivityIndicator size="small" color={c.danger} />
              ) : (
                <UserMinus size={15} color={c.danger} strokeWidth={2} />
              )}
              <Text style={[s.assignVehicleBtnText, { color: c.danger }]}>
                {unassigningVehicle ? "Unassigning…" : "Unassign"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.assignVehicleBtn, { borderColor: c.border }]}
              onPress={() => openVehicleHistoryAssignTab(p.currentAssignment!.vehicle.id)}
              activeOpacity={0.82}
            >
              <History size={15} color={c.primary} strokeWidth={2} />
              <Text style={[s.assignVehicleBtnText, { color: c.textPrimary }]}>Vehicle history</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.assignVehicleBtn, { borderColor: c.border }]}
              onPress={() => openVehicleDriverHistoryAssignTab(p.currentAssignment!.vehicle.id)}
              activeOpacity={0.82}
            >
              <User size={15} color="#22C55E" strokeWidth={2} />
              <Text style={[s.assignVehicleBtnText, { color: c.textPrimary }]}>Vehicle drivers</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.assignVehicleBtn, { borderColor: c.border }]}
              onPress={() => openDriverAssignmentHistoryModal(p.userId)}
              activeOpacity={0.82}
            >
              <Calendar size={15} color="#F97316" strokeWidth={2} />
              <Text style={[s.assignVehicleBtnText, { color: c.textPrimary }]}>My assignments</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : (
        <View style={s.assignEmpty}>
          <Truck size={44} color={c.textMuted} strokeWidth={1.2} />
          <Text style={[s.assignEmptyTitle, { color: c.textPrimary }]}>No active assignment</Text>
          <Text style={[s.assignEmptySub, { color: c.textMuted }]}>
            Pick an active vehicle that does not have a driver yet.
          </Text>
          <TouchableOpacity
            style={[s.assignBtn, { backgroundColor: c.primary }, (!p.active || toggling || deleting) && { opacity: 0.45 }]}
            activeOpacity={0.85}
            disabled={!p.active || toggling || deleting}
            onPress={() => {
              if (!p.active) {
                Alert.alert("Driver inactive", "Activate this driver before assigning a vehicle.");
                return;
              }
              setAssignModalVisible(true);
            }}
          >
            <Link2 size={16} color="#FFF" strokeWidth={2} />
            <Text style={s.assignBtnText}>Assign vehicle</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <View style={[s.safe, { backgroundColor: c.background }]}>
      {loading ? (
        /* Loading state — show banner skeleton so the back button is always available */
        <>
          <LinearGradient
            colors={["#0F172A", "#1E3A5F"]}
            style={[s.heroBanner, { paddingTop: insets.top + 4 }]}
          >
            <TouchableOpacity
              onPress={() => router.back()}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={s.heroBack}
            >
              <ArrowLeft size={18} color="#FFFFFF" strokeWidth={2} />
            </TouchableOpacity>
          </LinearGradient>
          <View style={[s.centered, { backgroundColor: c.background }]}>
            <ActivityIndicator color={c.primary} size="large" />
            <Text style={[s.loadingText, { color: c.textMuted }]}>Loading profile…</Text>
          </View>
        </>
      ) : error ? (
        <>
          <LinearGradient
            colors={["#0F172A", "#1E3A5F"]}
            style={[s.heroBanner, { paddingTop: insets.top + 4 }]}
          >
            <TouchableOpacity
              onPress={() => router.back()}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={s.heroBack}
            >
              <ArrowLeft size={18} color="#FFFFFF" strokeWidth={2} />
            </TouchableOpacity>
          </LinearGradient>
          <View style={[s.centered, { backgroundColor: c.background }]}>
            <AlertCircle size={40} color={c.danger} strokeWidth={1.5} />
            <Text style={[s.errorText, { color: c.textPrimary }]}>Failed to load</Text>
            <Text style={[s.errorSub, { color: c.textMuted }]}>{error}</Text>
            <TouchableOpacity
              onPress={() => {
                setLoading(true);
                setError(null);
                getDriverFullProfile(userId!).then((r) => {
                  if (r.success) setProfile(r.data);
                  else setError(r.error);
                  setLoading(false);
                });
              }}
              style={[s.retryBtn, { backgroundColor: c.primary }]}
            >
              <Text style={s.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : profile ? (
        <View style={s.body}>
          {renderHero(profile)}

          {/* Tab bar */}
          <View style={[s.tabBar, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
            {TABS.map((tab) => (
              <TouchableOpacity
                key={tab}
                style={s.tabItem}
                onPress={() => switchTab(tab)}
                activeOpacity={0.7}
              >
                <Text style={[s.tabLabel, { color: activeTab === tab ? c.primary : c.textMuted }]}>
                  {tab}
                </Text>
              </TouchableOpacity>
            ))}
            <Animated.View
              style={[
                s.tabIndicator,
                { backgroundColor: c.primary, width: tabWidth - 32, transform: [{ translateX: indicatorX }] },
              ]}
            />
          </View>

          {/* Tab content */}
          <View style={s.tabContentWrap}>
            {activeTab === "Info"       && renderInfo(profile)}
            {activeTab === "Documents"  && renderDocuments(profile)}
            {activeTab === "Assignment" && renderAssignment(profile)}
          </View>
        </View>
      ) : null}

      {/* ── Assign vehicle modal ───────────────────────────────────────── */}
      {profile && (
        <AssignVehicleModal
          visible={assignModalVisible}
          companyId={profile.companyId}
          driverUserId={profile.userId}
          c={c}
          isDark={isDark}
          onClose={() => setAssignModalVisible(false)}
          onAssigned={refreshProfile}
        />
      )}

      <TimelineHistoryModal
        visible={timeline.visible}
        title={timeline.title}
        loading={timeline.loading}
        error={timeline.error}
        rows={timeline.rows}
        onClose={closeTimeline}
      />

      {/* ── Global image preview modal ──────────────────────────────────── */}
      <ImagePreviewModal
        visible={!!preview}
        images={preview?.images ?? []}
        initialIndex={preview?.index ?? 0}
        onClose={() => setPreview(null)}
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  safe: { flex: 1 },
  body: { flex: 1 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 32, paddingTop: 40 },
  loadingText: { fontSize: 14, fontFamily: "SpaceGrotesk-Regular" },
  errorText: { fontSize: 16, fontFamily: "Poppins-SemiBold" },
  errorSub: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular", textAlign: "center" },
  retryBtn: { paddingHorizontal: 24, paddingVertical: 11, borderRadius: 12, marginTop: 4 },
  retryText: { color: "#FFF", fontSize: 14, fontFamily: "SpaceGrotesk-SemiBold" },

  // ── Hero ─────────────────────────────────────────────────────────────────────
  heroContainer: { position: "relative" },
  heroBanner: {
    height: BANNER_HEIGHT,
    justifyContent: "flex-start",
    paddingHorizontal: 16,
  },
  heroBack: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroAvatarWrap: {
    position: "absolute",
    top: BANNER_HEIGHT - AVATAR_SIZE / 2,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 10,
    borderRadius: AVATAR_SIZE / 2 + 4,
  },
  heroAvatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },
  heroAvatarFallback: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },
  heroInitials: { color: "#FFF", fontSize: 26, fontFamily: "Poppins-Bold" },
  heroInfo: {
    paddingTop: AVATAR_SIZE / 2 + 12,
    paddingBottom: 16,
    alignItems: "center",
    gap: 3,
  },
  heroName: { fontSize: 18, fontFamily: "Poppins-SemiBold" },
  heroUsername: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular" },
  heroBadges: { flexDirection: "row", gap: 8, marginTop: 6 },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusText: { fontSize: 10, fontFamily: "SpaceGrotesk-SemiBold" },
  heroActions: {
    flexDirection: "row", gap: 8, marginTop: 12,
    alignSelf: "center", alignItems: "center",
  },
  toggleBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    borderWidth: 1, borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 7,
  },
  deleteBtn: {
    backgroundColor: "#EF444412",
    borderColor: "#EF4444",
  },
  toggleBtnText: { fontSize: 12, fontFamily: "SpaceGrotesk-SemiBold" },

  // Tab bar
  tabBar: { flexDirection: "row", borderBottomWidth: StyleSheet.hairlineWidth, position: "relative" },
  tabItem: { flex: 1, paddingVertical: 13, alignItems: "center" },
  tabLabel: { fontSize: 13, fontFamily: "SpaceGrotesk-SemiBold" },
  tabIndicator: { position: "absolute", bottom: 0, left: 16, height: 2.5, borderRadius: 2 },

  // Tab content
  tabContentWrap: { flex: 1 },
  tabContent: { padding: 16, gap: 4, paddingBottom: 40 },

  // Section
  sectionWrap: { marginBottom: 16 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  sectionAccentBar: { width: 3, height: 14, borderRadius: 2 },
  sectionTitle: { fontSize: 10, fontFamily: "SpaceGrotesk-SemiBold", letterSpacing: 1 },
  card: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },

  // Info rows
  infoRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  infoIcon: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  infoTexts: { flex: 1 },
  infoLabel: { fontSize: 10, fontFamily: "SpaceGrotesk-Regular", marginBottom: 1 },
  infoValue: { fontSize: 14, fontFamily: "SpaceGrotesk-Medium" },
  hairline: { height: StyleSheet.hairlineWidth, marginLeft: 58 },

  // Documents
  docList: { gap: 10 },
  docCard: { borderRadius: 14, borderWidth: 1, overflow: "hidden", padding: 14 },
  docHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  docIconBox: { width: 34, height: 34, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  docName: { fontSize: 14, fontFamily: "Poppins-SemiBold" },
  docCount: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular" },
  thumbRow: { flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: 4 },
  thumbWrap: { position: "relative" },
  thumb: { width: 88, height: 88, borderRadius: 12 },
  thumbMore: {
    position: "absolute", inset: 0, borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.52)",
    alignItems: "center", justifyContent: "center",
  },
  thumbMoreText: { color: "#FFF", fontSize: 15, fontFamily: "SpaceGrotesk-SemiBold" },
  fileRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, marginTop: 4 },
  fileName: { flex: 1, fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },

  // Empty
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 14, fontFamily: "SpaceGrotesk-Regular" },

  tabContentAssignCenter: { flexGrow: 1, justifyContent: "center", paddingVertical: 40 },
  assignEmpty: { alignItems: "center", gap: 10, paddingHorizontal: 24 },
  assignEmptyTitle: { fontSize: 16, fontFamily: "Poppins-SemiBold", marginTop: 4 },
  assignEmptySub: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular", textAlign: "center", lineHeight: 19 },
  assignBtn: {
    flexDirection: "row", alignItems: "center", gap: 8,
    marginTop: 14, paddingHorizontal: 22, paddingVertical: 13, borderRadius: 14,
  },
  assignBtnText: { color: "#FFF", fontSize: 15, fontFamily: "SpaceGrotesk-SemiBold" },

  assignVehicleActions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  assignVehicleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minWidth: "47%",
    flexGrow: 1,
    justifyContent: "center",
  },
  assignVehicleBtnText: { fontSize: 12, fontFamily: "SpaceGrotesk-SemiBold" },
});
