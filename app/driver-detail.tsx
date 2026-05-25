import { resolveDriverDocumentFileUrl, resolveUrl } from "@/api/config";
import {
  type DriverDocument,
  type FullAssignment,
  type FullDriverProfile,
  type VehicleDocument,
  activateDriver,
  deactivateDriver,
  deleteDriver,
  deleteDriverDocument,
  deleteDriverDocumentFile,
  getDriverFullProfile,
  normalizeDriverDocumentFiles,
  type PatchDriverProfilePayload,
  patchDriverProfile,
  upsertDriverDetails,
  uploadDriverDocuments,
} from "@/api/driver-detail";
import { type FileEntry } from "@/api/register-driver";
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
import FilePreviewModal from "@/components/FilePreviewModal";
import ImagePreviewModal from "@/components/ImagePreviewModal";
import TimelineHistoryModal, { type TimelineHistoryRow } from "@/components/TimelineHistoryModal";
import { useTheme } from "@/context/ThemeContext";
import * as DocumentPicker from "expo-document-picker";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Car,
  CheckCircle2,
  CreditCard,
  FileText,
  Fingerprint,
  History,
  Mail,
  Paperclip,
  Pencil,
  Phone,
  Plus,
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
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");
const TABS = ["Info", "Documents", "Assignment"] as const;
type Tab = (typeof TABS)[number];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isImage(url: string) {
  return /\.(jpe?g|png|gif|webp)$/i.test(url);
}

function uid() {
  return Math.random().toString(36).slice(2);
}

function isImageMime(mime: string) {
  return mime.startsWith("image/");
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
  const cardSurface = [
    s.card,
    {
      backgroundColor: isDark ? c.surface : "#FFF",
      borderColor: c.border,
      ...(Platform.OS === "ios"
        ? {
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: isDark ? 0.35 : 0.06,
            shadowRadius: 16,
          }
        : { elevation: 4 }),
    },
  ];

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

function normalizeDocCardFiles(doc: DriverDocument | VehicleDocument): Array<{ id?: string; url: string }> {
  return normalizeDriverDocumentFiles(doc as DriverDocument);
}

function DocCard({
  doc,
  c,
  isDark,
  onImagePress,
  onFilePress,
  driverMode,
  onDeleteDocument,
  onDeleteFile,
  deletingDocument,
  deletingFileId,
}: {
  doc: DriverDocument | VehicleDocument;
  c: C;
  isDark: boolean;
  onImagePress: (images: string[], index: number) => void;
  onFilePress: (url: string) => void;
  /** Driver docs: new `files[]` + delete APIs */
  driverMode?: boolean;
  onDeleteDocument?: () => void;
  onDeleteFile?: (fileId: string) => void;
  deletingDocument?: boolean;
  deletingFileId?: string | null;
}) {
  const entries = normalizeDocCardFiles(doc);
  const resolveOne = (raw: string) =>
    driverMode ? resolveDriverDocumentFileUrl(raw) ?? raw : resolveUrl(raw) ?? raw;

  const imageEntries = entries.filter((e) => isImage(e.url));
  const imageResolvedList = imageEntries.map((e) => resolveOne(e.url));
  let imgCounter = 0;
  const galleryIndexAt = entries.map((e) => {
    if (!isImage(e.url)) return -1;
    const gi = imgCounter;
    imgCounter += 1;
    return gi;
  });

  return (
    <View style={[s.docCard, { backgroundColor: isDark ? c.surface : "#FFF", borderColor: c.border }]}>
      <View style={s.docHeader}>
        <View style={[s.docIconBox, { backgroundColor: "#3B82F618" }]}>
          <FileText size={16} color="#3B82F6" strokeWidth={2} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[s.docName, { color: c.textPrimary }]}>{doc.name}</Text>
          <Text style={[s.docCount, { color: c.textMuted }]}>
            {entries.length} file{entries.length !== 1 ? "s" : ""}
          </Text>
        </View>
        {driverMode && onDeleteDocument ? (
          <TouchableOpacity
            onPress={onDeleteDocument}
            disabled={deletingDocument}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={{ padding: 4 }}
          >
            {deletingDocument ? (
              <ActivityIndicator size="small" color={c.danger} />
            ) : (
              <Trash2 size={18} color={c.danger} strokeWidth={2} />
            )}
          </TouchableOpacity>
        ) : null}
      </View>

      {entries.length > 0 && (
        <View style={s.thumbRow}>
          {entries.map((e, i) => {
            const resolved = resolveOne(e.url);
            if (isImage(e.url)) {
              const gi = galleryIndexAt[i]!;
              const uri = resolved;
              return (
                <View key={e.id ?? `img-${i}`} style={s.thumbWrapOuter}>
                  <TouchableOpacity
                    onPress={() => onImagePress(imageResolvedList, gi)}
                    activeOpacity={0.82}
                    style={s.thumbWrap}
                  >
                    <AuthImage source={{ uri }} style={s.thumb} contentFit="cover" />
                    {imageEntries.length > 3 && gi === 2 && (
                      <View style={s.thumbMore}>
                        <Text style={s.thumbMoreText}>+{imageEntries.length - 2}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                  {driverMode && e.id && onDeleteFile ? (
                    <TouchableOpacity
                      style={[s.fileDeleteFab, { backgroundColor: c.surface, borderColor: c.border }]}
                      onPress={() => onDeleteFile(e.id!)}
                      disabled={deletingFileId === e.id}
                      hitSlop={{ top: 6, left: 6, right: 6, bottom: 6 }}
                    >
                      {deletingFileId === e.id ? (
                        <ActivityIndicator size={11} color={c.danger} />
                      ) : (
                        <Trash2 size={12} color={c.danger} strokeWidth={2.2} />
                      )}
                    </TouchableOpacity>
                  ) : null}
                </View>
              );
            }
            return (
              <View key={e.id ?? `f-${i}`} style={s.thumbWrapOuter}>
                <TouchableOpacity
                  onPress={() => onFilePress(resolved)}
                  activeOpacity={0.82}
                  style={[s.fileThumb, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                >
                  <FileText size={24} color="#3B82F6" strokeWidth={2} />
                </TouchableOpacity>
                {driverMode && e.id && onDeleteFile ? (
                  <TouchableOpacity
                    style={[s.fileDeleteFab, { backgroundColor: c.surface, borderColor: c.border }]}
                    onPress={() => onDeleteFile(e.id!)}
                    disabled={deletingFileId === e.id}
                    hitSlop={{ top: 6, left: 6, right: 6, bottom: 6 }}
                  >
                    {deletingFileId === e.id ? (
                      <ActivityIndicator size={11} color={c.danger} />
                    ) : (
                      <Trash2 size={12} color={c.danger} strokeWidth={2.2} />
                    )}
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

function VehicleCard({
  assignment,
  c,
  isDark,
  onImagePress,
  onFilePress,
  onHorseHistoryPress,
  onTrailerHistoryPress,
}: {
  assignment: FullAssignment;
  c: C;
  isDark: boolean;
  onImagePress: (images: string[], index: number) => void;
  onFilePress: (url: string) => void;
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
              <DocCard key={d.id} doc={d} c={c} isDark={isDark} onImagePress={onImagePress} onFilePress={onFilePress} />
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
              <DocCard key={d.id} doc={d} c={c} isDark={isDark} onImagePress={onImagePress} onFilePress={onFilePress} />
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

const BANNER_HEIGHT = 208;
const AVATAR_LARGE = 96;
const AVATAR_SMALL = 36;
const COLLAPSE_RANGE = 155;
const TAB_BODY_MIN = Math.min(SCREEN_HEIGHT * 0.5, 520);

export default function DriverDetailScreen() {
  const { colors, isDark } = useTheme();
  const router   = useRouter();
  const insets   = useSafeAreaInsets();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const c = colors;
  /** Matches floating header / backdrop so sticky tabs pin below it, not under it */
  const floatingHeaderHeight = insets.top + 52;

  const [profile, setProfile] = useState<FullDriverProfile | null>(null);
  const [loading, setLoading]  = useState(true);
  const [error, setError]      = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("Info");
  const [preview, setPreview]  = useState<{ images: string[]; index: number } | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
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

  const [detailForm, setDetailForm] = useState({
    licenseNumber: "",
    nationalId: "",
    notes: "",
  });
  const [detailsSaving, setDetailsSaving] = useState(false);
  const [docDrafts, setDocDrafts] = useState<Array<{ id: string; name: string; files: FileEntry[] }>>([]);
  const [uploadingDocId, setUploadingDocId] = useState<string | null>(null);
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);
  const [deletingFileIdState, setDeletingFileIdState] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: "",
    phoneNumber: "",
    email: "",
    licenseNumber: "",
    nationalId: "",
    notes: "",
    password: "",
  });
  const [pendingAvatar, setPendingAvatar] = useState<FileEntry | null>(null);
  const [clearAvatarNextSave, setClearAvatarNextSave] = useState(false);
  const [patchingProfile, setPatchingProfile] = useState(false);
  const [editProfileModalVisible, setEditProfileModalVisible] = useState(false);
  const [editProfileKeyboardInset, setEditProfileKeyboardInset] = useState(0);
  const editProfileScrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (!editProfileModalVisible) {
      setEditProfileKeyboardInset(0);
      return;
    }
    const showEvt = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const onShow = Keyboard.addListener(showEvt, (e) => {
      const h = e.endCoordinates?.height ?? 0;
      setEditProfileKeyboardInset(h);
      requestAnimationFrame(() => {
        setTimeout(() => editProfileScrollRef.current?.scrollToEnd({ animated: true }), 100);
      });
    });
    const onHide = Keyboard.addListener(hideEvt, () => setEditProfileKeyboardInset(0));
    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, [editProfileModalVisible]);

  useEffect(() => {
    setDocDrafts([]);
    setDetailForm({ licenseNumber: "", nationalId: "", notes: "" });
  }, [userId]);

  useEffect(() => {
    if (!profile) return;
    setEditForm({
      fullName: profile.fullName,
      phoneNumber: profile.phoneNumber ?? "",
      email: profile.email ?? "",
      licenseNumber: profile.driverDetails?.licenseNumber ?? "",
      nationalId: profile.driverDetails?.nationalId ?? "",
      notes: profile.driverDetails?.notes ?? "",
      password: "",
    });
    setPendingAvatar(null);
    setClearAvatarNextSave(false);
  }, [profile]);

  const openEditProfileModal = () => {
    if (profile) {
      setEditForm({
        fullName: profile.fullName,
        phoneNumber: profile.phoneNumber ?? "",
        email: profile.email ?? "",
        licenseNumber: profile.driverDetails?.licenseNumber ?? "",
        nationalId: profile.driverDetails?.nationalId ?? "",
        notes: profile.driverDetails?.notes ?? "",
        password: "",
      });
      setPendingAvatar(null);
      setClearAvatarNextSave(false);
    }
    setEditProfileModalVisible(true);
  };

  const closeEditProfileModal = () => {
    setEditProfileModalVisible(false);
  };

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

  const scrollY = useRef(new Animated.Value(0)).current;
  const mainScrollRef = useRef<Animated.ScrollView | null>(null);
  const indicatorX = useRef(new Animated.Value(0)).current;
  const tabWidth    = SCREEN_WIDTH / TABS.length;

  const headerBgOpacity = scrollY.interpolate({
    inputRange: [24, 88],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  const compactTitleOpacity = scrollY.interpolate({
    inputRange: [40, 100],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  const heroMetaOpacity = scrollY.interpolate({
    inputRange: [0, 72],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });
  const heroAvatarOpacity = scrollY.interpolate({
    inputRange: [0, 48, 96],
    outputRange: [1, 0.4, 0],
    extrapolate: "clamp",
  });
  const compactAvatarOpacity = scrollY.interpolate({
    inputRange: [64, 108],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  const avatarTranslateX = scrollY.interpolate({
    inputRange: [0, COLLAPSE_RANGE],
    outputRange: [0, SCREEN_WIDTH * 0.33],
    extrapolate: "clamp",
  });
  const avatarTranslateY = scrollY.interpolate({
    inputRange: [0, COLLAPSE_RANGE],
    outputRange: [0, -152],
    extrapolate: "clamp",
  });
  const avatarScale = scrollY.interpolate({
    inputRange: [0, COLLAPSE_RANGE],
    outputRange: [1, AVATAR_SMALL / AVATAR_LARGE],
    extrapolate: "clamp",
  });

  useEffect(() => {
    if (!userId) return;
    getDriverFullProfile(userId).then((res) => {
      if (res.success) setProfile(res.data);
      else setError(res.error);
      setLoading(false);
    });
  }, [userId]);

  useEffect(() => {
    scrollY.setValue(0);
    mainScrollRef.current?.scrollTo?.({ y: 0, animated: false });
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

  const refreshProfile = async () => {
    if (!userId) return;
    const r = await getDriverFullProfile(userId);
    if (r.success) setProfile(r.data);
    else Alert.alert("Error", r.error);
  };

  const confirmDeleteDriverDocument = (doc: { id: string; name: string }) => {
    if (!userId) return;
    Alert.alert("Remove document", `Remove "${doc.name}" and all attached files?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          setDeletingDocId(doc.id);
          const res = await deleteDriverDocument(userId, doc.id);
          setDeletingDocId(null);
          if (!res.success) {
            Alert.alert("Error", res.error);
            return;
          }
          await refreshProfile();
        },
      },
    ]);
  };

  const confirmDeleteDriverFile = (fileId: string) => {
    if (!userId) return;
    Alert.alert(
      "Remove file",
      "Remove this file? If it was the last file, the document entry is removed too.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            setDeletingFileIdState(fileId);
            const res = await deleteDriverDocumentFile(userId, fileId);
            setDeletingFileIdState(null);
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

  const pickAvatarForPatch = async () => {
    try {
      const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!granted) {
        Alert.alert("Permission", "Photo library access is required.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: false,
        quality: 0.85,
      });
      if (result.canceled) return;
      const a = result.assets[0];
      setPendingAvatar({
        uri: a.uri,
        name: a.fileName ?? "avatar.jpg",
        mimeType: a.mimeType ?? "image/jpeg",
      });
      setClearAvatarNextSave(false);
    } catch {
      Alert.alert("Error", "Could not open gallery.");
    }
  };

  const saveProfilePatch = async () => {
    if (!userId || !profile) return;
    setPatchingProfile(true);
    const payload: PatchDriverProfilePayload = {};
    const fn = editForm.fullName.trim();
    const ph = editForm.phoneNumber.trim();
    const em = editForm.email.trim();
    if (fn !== (profile.fullName ?? "").trim()) payload.fullName = fn;
    if (ph !== (profile.phoneNumber ?? "").trim()) payload.phoneNumber = ph;
    if (em !== (profile.email ?? "").trim()) payload.email = em;

    const lic = editForm.licenseNumber.trim();
    const nid = editForm.nationalId.trim();
    const nt = editForm.notes.trim();
    const cur = profile.driverDetails;
    const dd: NonNullable<PatchDriverProfilePayload["driverDetails"]> = {};
    if (lic !== (cur?.licenseNumber ?? "").trim()) dd.licenseNumber = lic;
    if (nid !== (cur?.nationalId ?? "").trim()) dd.nationalId = nid;
    if (nt !== (cur?.notes ?? "").trim()) dd.notes = nt;
    if (Object.keys(dd).length) payload.driverDetails = dd;

    if (editForm.password.trim()) payload.password = editForm.password.trim();
    if (clearAvatarNextSave && !pendingAvatar) payload.clearAvatar = true;

    const nothingToPatch =
      Object.keys(payload).length === 0 && !pendingAvatar;
    if (nothingToPatch) {
      setPatchingProfile(false);
      Alert.alert("Nothing to save", "Change a field, choose a new photo, or remove your photo, then save.");
      return;
    }

    const res = await patchDriverProfile(userId, payload, pendingAvatar ?? undefined);
    setPatchingProfile(false);
    if (!res.success) {
      Alert.alert("Error", res.error);
      return;
    }
    await refreshProfile();
    setPendingAvatar(null);
    setClearAvatarNextSave(false);
    setEditForm((f) => ({ ...f, password: "" }));
    setEditProfileModalVisible(false);
    Alert.alert("Saved", "Profile updated.");
  };

  const saveDriverDetails = async () => {
    if (!userId) return;
    const licenseNumber = detailForm.licenseNumber.trim();
    const nationalId = detailForm.nationalId.trim();
    const notes = detailForm.notes.trim();
    if (!licenseNumber || !nationalId) {
      Alert.alert("Required", "Enter license number and national ID.");
      return;
    }
    setDetailsSaving(true);
    const res = await upsertDriverDetails({
      userId,
      licenseNumber,
      nationalId,
      notes,
    });
    setDetailsSaving(false);
    if (!res.success) {
      Alert.alert("Error", res.error);
      return;
    }
    if (res.data?.id) {
      setProfile((prev) => (prev ? { ...prev, driverDetails: res.data! } : prev));
    } else {
      await refreshProfile();
    }
  };

  const addDocDraft = () => {
    setDocDrafts((rows) => [...rows, { id: uid(), name: "", files: [] }]);
  };

  const removeDocDraft = (id: string) => {
    setDocDrafts((rows) => rows.filter((d) => d.id !== id));
  };

  const updateDocDraftName = (id: string, name: string) => {
    setDocDrafts((rows) => rows.map((d) => (d.id === id ? { ...d, name } : d)));
  };

  const appendDocDraftFiles = (docId: string, picked: FileEntry[]) => {
    setDocDrafts((rows) =>
      rows.map((d) => (d.id === docId ? { ...d, files: [...d.files, ...picked] } : d)),
    );
  };

  const removeDocDraftFile = (docId: string, fileIndex: number) => {
    setDocDrafts((rows) =>
      rows.map((d) =>
        d.id === docId ? { ...d, files: d.files.filter((_, i) => i !== fileIndex) } : d,
      ),
    );
  };

  const showDocFilePicker = (docId: string) => {
    Alert.alert("Add files", "Choose source", [
      { text: "Take a photo", onPress: () => pickDocFilesFromCamera(docId) },
      { text: "Gallery", onPress: () => pickDocFilesFromGallery(docId) },
      { text: "Browse files", onPress: () => pickDocFilesFromBrowser(docId) },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const pickDocFilesFromGallery = async (docId: string) => {
    await new Promise((r) => setTimeout(r, 100));
    try {
      const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!granted) {
        Alert.alert("Permission", "Photo library access is required.");
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        quality: 0.85,
      });
      if (res.canceled) return;
      appendDocDraftFiles(
        docId,
        res.assets.map((a) => ({
          uri: a.uri,
          name: a.fileName ?? `img-${uid()}.jpg`,
          mimeType: a.mimeType ?? "image/jpeg",
        })),
      );
    } catch {
      Alert.alert("Error", "Could not open gallery.");
    }
  };

  const pickDocFilesFromCamera = async (docId: string) => {
    await new Promise((r) => setTimeout(r, 100));
    try {
      const { granted } = await ImagePicker.requestCameraPermissionsAsync();
      if (!granted) {
        Alert.alert("Permission", "Camera access is required.");
        return;
      }
      const res = await ImagePicker.launchCameraAsync({ quality: 0.85 });
      if (res.canceled) return;
      const a = res.assets[0];
      appendDocDraftFiles(docId, [
        { uri: a.uri, name: a.fileName ?? `photo-${uid()}.jpg`, mimeType: a.mimeType ?? "image/jpeg" },
      ]);
    } catch {
      Alert.alert("Error", "Could not open camera.");
    }
  };

  const pickDocFilesFromBrowser = async (docId: string) => {
    await new Promise((r) => setTimeout(r, 100));
    try {
      const res = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
      if (res.canceled) return;
      appendDocDraftFiles(
        docId,
        res.assets.map((a) => ({
          uri: a.uri,
          name: a.name,
          mimeType: a.mimeType ?? "application/octet-stream",
        })),
      );
    } catch {
      Alert.alert("Error", "Could not pick files.");
    }
  };

  const submitDocDraft = async (driverDetailsId: string | undefined, draft: { id: string; name: string; files: FileEntry[] }) => {
    if (!driverDetailsId) {
      Alert.alert("Profile incomplete", "Save driver details first, then upload documents.");
      return;
    }
    const name = draft.name.trim();
    if (!name) {
      Alert.alert("Required", "Enter a document name (e.g. Driving license).");
      return;
    }
    if (!draft.files.length) {
      Alert.alert("Required", "Attach at least one file.");
      return;
    }
    setUploadingDocId(draft.id);
    const res = await uploadDriverDocuments({
      driverDetailsId,
      name,
      files: draft.files,
    });
    setUploadingDocId(null);
    if (!res.success) {
      Alert.alert("Error", res.error);
      return;
    }
    removeDocDraft(draft.id);
    await refreshProfile();
  };

  // ── Hero ─────────────────────────────────────────────────────────────────────

  const renderHero = (p: FullDriverProfile) => {
    const initials = p.fullName
      .split(" ")
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
    const hasAssignment = !!p.currentAssignment;
    const resolvedAvatar = resolveUrl(p.avatarUrl);

    return (
      <View style={s.heroScrollSection}>
        <LinearGradient
          colors={["#0B1220", "#142F55", "#1D4A7A"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={s.heroBanner}
        />

        <Animated.View
          style={[
            s.heroAvatarWrap,
            {
              borderColor: isDark ? c.surface : "#FFFFFF",
              opacity: heroAvatarOpacity,
              transform: [
                { translateX: avatarTranslateX },
                { translateY: avatarTranslateY },
                { scale: avatarScale },
              ],
            },
          ]}
        >
          <TouchableOpacity
            activeOpacity={p.avatarUrl ? 0.82 : 1}
            onPress={() => {
              const uri = resolveUrl(p.avatarUrl);
              if (uri) setPreview({ images: [uri], index: 0 });
            }}
            style={s.heroAvatarBtn}
          >
            {p.avatarUrl ? (
              <AuthImage source={{ uri: resolvedAvatar }} style={s.heroAvatar} contentFit="cover" />
            ) : (
              <View style={[s.heroAvatarFallback, { backgroundColor: c.primary }]}>
                <Text style={s.heroInitials}>{initials}</Text>
              </View>
            )}
          </TouchableOpacity>
        </Animated.View>

        <View
          style={[
            s.heroLower,
            {
              backgroundColor: c.surface,
              ...(Platform.OS === "android" ? { elevation: 6 } : {}),
            },
          ]}
        >
          <Animated.View style={[s.heroMeta, { opacity: heroMetaOpacity }]}>
            <Text style={[s.heroName, { color: c.textPrimary }]}>{p.fullName}</Text>
            <Text style={[s.heroUsername, { color: c.textMuted }]}>@{p.username}</Text>
            <View style={s.heroBadges}>
              <View style={[s.statusBadge, { backgroundColor: hasAssignment ? "#3B82F618" : "#64748B18" }]}>
                {hasAssignment ? (
                  <Truck size={10} color="#3B82F6" strokeWidth={2.5} />
                ) : (
                  <CheckCircle2 size={10} color="#64748B" strokeWidth={2.5} />
                )}
                <Text style={[s.statusText, { color: hasAssignment ? "#3B82F6" : "#64748B" }]}>
                  {hasAssignment ? "Assigned" : "Unassigned"}
                </Text>
              </View>
              <View style={[s.statusBadge, { backgroundColor: p.active ? "#22C55E18" : "#EF444418" }]}>
                {p.active ? (
                  <CheckCircle2 size={10} color="#22C55E" strokeWidth={2.5} />
                ) : (
                  <XCircle size={10} color="#EF4444" strokeWidth={2.5} />
                )}
                <Text style={[s.statusText, { color: p.active ? "#22C55E" : "#EF4444" }]}>
                  {p.active ? "Active" : "Inactive"}
                </Text>
              </View>
            </View>
          </Animated.View>

          <View style={s.heroActions}>
            <TouchableOpacity
              onPress={() => handleToggleActive(p.active)}
              disabled={toggling || deleting}
              activeOpacity={0.82}
              style={[
                s.toggleBtn,
                {
                  backgroundColor: p.active ? "#EF444415" : "#22C55E15",
                  borderColor: p.active ? "#EF4444" : "#22C55E",
                },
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
              {deleting ? (
                <ActivityIndicator size={13} color="#EF4444" />
              ) : (
                <Trash2 size={13} color="#EF4444" strokeWidth={2.5} />
              )}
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
    <View style={s.tabContent}>
      <SectionCard
        title="Contact"
        c={c}
        isDark={isDark}
        headerAccessory={
          <TouchableOpacity
            onPress={openEditProfileModal}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={s.editProfileHeaderBtn}
            activeOpacity={0.75}
          >
            <Pencil size={16} color={c.primary} strokeWidth={2.2} />
            <Text style={[s.editProfileHeaderBtnText, { color: c.primary }]}>Edit</Text>
          </TouchableOpacity>
        }
      >
        <InfoRow icon={Phone} accent="#22C55E" label="Phone" value={p.phoneNumber} c={c} />
        <InfoRow icon={Mail}  accent="#3B82F6" label="Email" value={p.email}       c={c} last />
      </SectionCard>

      {p.driverDetails ? (
        <SectionCard title="Driver Details" c={c} isDark={isDark}>
          <InfoRow icon={CreditCard}  accent="#F97316" label="License No." value={p.driverDetails.licenseNumber} c={c} />
          <InfoRow icon={Fingerprint} accent="#8B5CF6" label="National ID"  value={p.driverDetails.nationalId}   c={c} />
          <InfoRow icon={StickyNote}  accent="#F59E0B" label="Notes"        value={p.driverDetails.notes}        c={c} last />
        </SectionCard>
      ) : (
        <SectionCard title="Driver Details" c={c} isDark={isDark}>
          <Text style={[s.docHint, { color: c.textMuted }]}>
            License and ID were not saved at registration. Tap Edit on Contact or use the Documents tab.
          </Text>
        </SectionCard>
      )}

      <SectionCard title="Company" c={c} isDark={isDark}>
        <InfoRow icon={User} accent="#64748B" label="Company" value={p.companyName} c={c} last />
      </SectionCard>
    </View>
  );

  // ── Tab: Documents ───────────────────────────────────────────────────────────

  const renderDocuments = (p: FullDriverProfile) => (
    <View style={s.tabContent}>
      {!p.driverDetails ? (
        <View style={[s.uploadCard, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFF" }]}>
          <Text style={[s.uploadCardTitle, { color: c.textPrimary }]}>Driver profile</Text>
          <Text style={[s.docHint, { color: c.textMuted, marginBottom: 10 }]}>
            Save license and national ID first. You can upload documents after this step.
          </Text>
          <Text style={[s.fieldLabel, { color: c.textSecondary }]}>License number</Text>
          <TextInput
            value={detailForm.licenseNumber}
            onChangeText={(t) => setDetailForm((f) => ({ ...f, licenseNumber: t }))}
            placeholder="e.g. TZ-DL-9090"
            placeholderTextColor={c.textMuted}
            autoCapitalize="characters"
            style={[s.fieldInput, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
          />
          <Text style={[s.fieldLabel, { color: c.textSecondary }]}>National ID</Text>
          <TextInput
            value={detailForm.nationalId}
            onChangeText={(t) => setDetailForm((f) => ({ ...f, nationalId: t }))}
            placeholder="e.g. NIDA-12345"
            placeholderTextColor={c.textMuted}
            style={[s.fieldInput, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
          />
          <Text style={[s.fieldLabel, { color: c.textSecondary }]}>Notes (optional)</Text>
          <TextInput
            value={detailForm.notes}
            onChangeText={(t) => setDetailForm((f) => ({ ...f, notes: t }))}
            placeholder="Optional notes"
            placeholderTextColor={c.textMuted}
            multiline
            style={[s.fieldInput, s.fieldInputMulti, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
          />
          <TouchableOpacity
            style={[s.primaryUploadBtn, { backgroundColor: c.primary }, detailsSaving && { opacity: 0.55 }]}
            onPress={saveDriverDetails}
            disabled={detailsSaving}
            activeOpacity={0.85}
          >
            {detailsSaving ? (
              <ActivityIndicator color="#FFF" size="small" />
            ) : (
              <Text style={s.primaryUploadBtnText}>Save driver details</Text>
            )}
          </TouchableOpacity>
        </View>
      ) : null}

      {p.driverDetails ? (
        <>
          <View style={[s.uploadCard, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFF" }]}>
            <Text style={[s.uploadCardTitle, { color: c.textPrimary }]}>Add documents</Text>
            <Text style={[s.docHint, { color: c.textMuted }]}>
              Upload files for each document type (same as registration). You can add several entries.
            </Text>
            <TouchableOpacity
              style={[s.outlineBtn, { borderColor: c.primary }]}
              onPress={addDocDraft}
              activeOpacity={0.85}
            >
              <Plus size={18} color={c.primary} strokeWidth={2} />
              <Text style={[s.outlineBtnText, { color: c.primary }]}>Add document</Text>
            </TouchableOpacity>

            {docDrafts.map((draft) => (
              <View
                key={draft.id}
                style={[s.draftCard, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
              >
                <Text style={[s.fieldLabel, { color: c.textSecondary }]}>Document name</Text>
                <TextInput
                  value={draft.name}
                  onChangeText={(t) => updateDocDraftName(draft.id, t)}
                  placeholder="e.g. Driving license"
                  placeholderTextColor={c.textMuted}
                  style={[s.fieldInput, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surface }]}
                />
                <TouchableOpacity
                  style={[s.attachRow, { borderColor: c.border }]}
                  onPress={() => showDocFilePicker(draft.id)}
                  activeOpacity={0.82}
                >
                  <Paperclip size={16} color={c.primary} strokeWidth={2} />
                  <Text style={[s.attachRowText, { color: c.primary }]}>Attach files</Text>
                </TouchableOpacity>
                {draft.files.length > 0 && (
                  <View style={s.draftFiles}>
                    {draft.files.map((file, fi) => (
                      <View key={`${file.uri}-${fi}`} style={s.draftFileRow}>
                        {isImageMime(file.mimeType) ? (
                          <Image source={{ uri: file.uri }} style={s.draftThumb} contentFit="cover" />
                        ) : (
                          <View style={[s.draftFileIcon, { backgroundColor: c.primary + "18" }]}>
                            <FileText size={14} color={c.primary} strokeWidth={2} />
                          </View>
                        )}
                        <Text style={[s.draftFileName, { color: c.textPrimary }]} numberOfLines={1}>
                          {file.name}
                        </Text>
                        <TouchableOpacity onPress={() => removeDocDraftFile(draft.id, fi)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                          <Trash2 size={16} color={c.danger} strokeWidth={2} />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}
                <View style={s.draftActions}>
                  <TouchableOpacity onPress={() => removeDocDraft(draft.id)} disabled={uploadingDocId === draft.id}>
                    <Text style={{ color: c.textMuted, fontFamily: "SpaceGrotesk-Medium", fontSize: 13 }}>Remove</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.smallPrimaryBtn, { backgroundColor: c.primary }, uploadingDocId === draft.id && { opacity: 0.55 }]}
                    onPress={() => submitDocDraft(p.driverDetails?.id, draft)}
                    disabled={uploadingDocId === draft.id}
                  >
                    {uploadingDocId === draft.id ? (
                      <ActivityIndicator color="#FFF" size="small" />
                    ) : (
                      <Text style={s.smallPrimaryBtnText}>Upload</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        </>
      ) : null}

      {(Array.isArray(p.driverDocuments) ? p.driverDocuments : []).length > 0 ? (
        <View style={s.sectionWrap}>
          <View style={s.sectionHeader}>
            <View style={[s.sectionAccentBar, { backgroundColor: "#3B82F6" }]} />
            <Text style={[s.sectionTitle, { color: c.textMuted }]}>DRIVER DOCUMENTS</Text>
          </View>
          <View style={s.docList}>
            {(Array.isArray(p.driverDocuments) ? p.driverDocuments : []).map((doc) => (
              <DocCard
                key={doc.id}
                doc={doc}
                c={c}
                isDark={isDark}
                driverMode
                onImagePress={(imgs, idx) => setPreview({ images: imgs, index: idx })}
                onFilePress={setFilePreviewUrl}
                onDeleteDocument={() => confirmDeleteDriverDocument(doc)}
                onDeleteFile={(fileId) => confirmDeleteDriverFile(fileId)}
                deletingDocument={deletingDocId === doc.id}
                deletingFileId={deletingFileIdState}
              />
            ))}
          </View>
        </View>
      ) : p.driverDetails ? (
        <View style={s.empty}>
          <FileText size={44} color={c.textMuted} strokeWidth={1.2} />
          <Text style={[s.emptyText, { color: c.textMuted }]}>No documents yet</Text>
          <Text style={[s.emptySub, { color: c.textMuted }]}>Use &quot;Add document&quot; above to upload.</Text>
        </View>
      ) : null}
    </View>
  );

  // ── Tab: Assignment ──────────────────────────────────────────────────────────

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
    <View
      style={[
        s.tabContent,
        !p.currentAssignment && s.tabContentAssignCenter,
      ]}
    >
      {p.currentAssignment ? (
        <>
          <VehicleCard
            assignment={p.currentAssignment}
            c={c}
            isDark={isDark}
            onImagePress={(imgs, idx) => setPreview({ images: imgs, index: idx })}
            onFilePress={setFilePreviewUrl}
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
    </View>
  );

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <View style={[s.safe, { backgroundColor: c.background }]}>
      {loading ? (
        /* Loading state — show banner skeleton so the back button is always available */
        <>
          <LinearGradient
            colors={["#0F172A", "#1E3A5F"]}
            style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 20 }}
          >
            <TouchableOpacity
              onPress={() => router.back()}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={s.heroFloatingBack}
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
            style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 20 }}
          >
            <TouchableOpacity
              onPress={() => router.back()}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={s.heroFloatingBack}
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
        <View style={[s.body, { backgroundColor: c.background }]}>
          <Animated.View
            pointerEvents="none"
            style={[
              s.driverHeaderBackdrop,
              {
                height: floatingHeaderHeight,
                backgroundColor: c.surface,
                opacity: headerBgOpacity,
                borderBottomColor: c.border,
              },
            ]}
          />

          <View style={[s.driverHeaderOverlay, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
            <TouchableOpacity
              onPress={() => router.back()}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              style={s.heroFloatingBack}
            >
              <ArrowLeft size={18} color="#FFFFFF" strokeWidth={2} />
            </TouchableOpacity>

            <Animated.Text
              numberOfLines={1}
              style={[s.driverHeaderTitle, { opacity: compactTitleOpacity, color: c.textPrimary }]}
            >
              {profile.fullName}
            </Animated.Text>

            <Animated.View style={{ opacity: compactAvatarOpacity }}>
              <TouchableOpacity
                onPress={() => {
                  const uri = resolveUrl(profile.avatarUrl);
                  if (uri) setPreview({ images: [uri], index: 0 });
                }}
                activeOpacity={0.85}
                style={[s.compactAvatarRing, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
              >
                {profile.avatarUrl ? (
                  <AuthImage
                    source={{ uri: resolveUrl(profile.avatarUrl) }}
                    style={s.compactAvatarImg}
                    contentFit="cover"
                  />
                ) : (
                  <View style={[s.compactAvatarFallback, { backgroundColor: c.primary }]}>
                    <Text style={s.compactAvatarInitials}>
                      {profile.fullName
                        .split(" ")
                        .map((w) => w[0])
                        .join("")
                        .toUpperCase()
                        .slice(0, 2)}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </Animated.View>
          </View>

          <Animated.ScrollView
            ref={mainScrollRef}
            showsVerticalScrollIndicator={false}
            stickyHeaderIndices={[1]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
              useNativeDriver: false,
            })}
            scrollEventThrottle={16}
            contentContainerStyle={{
              paddingBottom: Math.max(insets.bottom, 12) + 24,
              flexGrow: 1,
              width: SCREEN_WIDTH,
            }}
          >
            {renderHero(profile)}

            <View
              style={[
                s.tabBar,
                {
                  backgroundColor: c.surface,
                  borderBottomColor: c.border,
                  paddingTop: floatingHeaderHeight,
                  marginTop: -floatingHeaderHeight,
                  zIndex: 20,
                },
              ]}
            >
              <View style={s.tabBarRow}>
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
              </View>
              <Animated.View
                style={[
                  s.tabIndicator,
                  {
                    backgroundColor: c.primary,
                    width: tabWidth - 32,
                    transform: [{ translateX: indicatorX }],
                  },
                ]}
              />
            </View>

            <View style={{ minHeight: TAB_BODY_MIN, backgroundColor: c.background }}>
              {activeTab === "Info" && renderInfo(profile)}
              {activeTab === "Documents" && renderDocuments(profile)}
              {activeTab === "Assignment" && renderAssignment(profile)}
            </View>
          </Animated.ScrollView>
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
      <FilePreviewModal
        visible={!!filePreviewUrl}
        url={filePreviewUrl}
        title="Document Viewer"
        onClose={() => setFilePreviewUrl(null)}
      />

      {/* ── Edit profile sheet (~80% height) ───────────────────────────────── */}
      <Modal
        visible={!!profile && editProfileModalVisible}
        transparent
        animationType="slide"
        onRequestClose={closeEditProfileModal}
      >
        <View style={s.editProfileModalRoot}>
          <Pressable style={s.editProfileModalBackdrop} onPress={closeEditProfileModal} />
          {profile ? (
            <View
              style={[
                s.editProfileModalSheet,
                {
                  height: SCREEN_HEIGHT * 0.8,
                  backgroundColor: isDark ? c.surface : "#FFF",
                  borderTopColor: c.border,
                },
              ]}
            >
              <View style={[s.editProfileModalHeader, { borderBottomColor: c.border }]}>
                <Text style={[s.editProfileModalTitle, { color: c.textPrimary }]}>Edit profile</Text>
                <TouchableOpacity
                  onPress={closeEditProfileModal}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                >
                  <X size={22} color={c.textMuted} strokeWidth={2} />
                </TouchableOpacity>
              </View>
              <ScrollView
                ref={editProfileScrollRef}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="interactive"
                showsVerticalScrollIndicator={false}
                style={{ flex: 1 }}
                contentContainerStyle={{
                  paddingHorizontal: 16,
                  paddingTop: 6,
                  paddingBottom:
                    Math.max(insets.bottom, 20) +
                    56 +
                    editProfileKeyboardInset +
                    (Platform.OS === "android" ? 24 : 0),
                }}
              >
                <Text style={[s.fieldLabel, { color: c.textSecondary, marginTop: 0 }]}>Full name</Text>
                <TextInput
                  value={editForm.fullName}
                  onChangeText={(t) => setEditForm((f) => ({ ...f, fullName: t }))}
                  placeholder="Full name"
                  placeholderTextColor={c.textMuted}
                  style={[s.fieldInput, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
                <Text style={[s.fieldLabel, { color: c.textSecondary }]}>Phone</Text>
                <TextInput
                  value={editForm.phoneNumber}
                  onChangeText={(t) => setEditForm((f) => ({ ...f, phoneNumber: t }))}
                  placeholder="Phone"
                  placeholderTextColor={c.textMuted}
                  keyboardType="phone-pad"
                  style={[s.fieldInput, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
                <Text style={[s.fieldLabel, { color: c.textSecondary }]}>Email</Text>
                <TextInput
                  value={editForm.email}
                  onChangeText={(t) => setEditForm((f) => ({ ...f, email: t }))}
                  placeholder="Email"
                  placeholderTextColor={c.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  style={[s.fieldInput, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
                <Text style={[s.fieldLabel, { color: c.textSecondary }]}>License number</Text>
                <TextInput
                  value={editForm.licenseNumber}
                  onChangeText={(t) => setEditForm((f) => ({ ...f, licenseNumber: t }))}
                  placeholder="License"
                  placeholderTextColor={c.textMuted}
                  style={[s.fieldInput, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
                <Text style={[s.fieldLabel, { color: c.textSecondary }]}>National ID</Text>
                <TextInput
                  value={editForm.nationalId}
                  onChangeText={(t) => setEditForm((f) => ({ ...f, nationalId: t }))}
                  placeholder="National ID"
                  placeholderTextColor={c.textMuted}
                  style={[s.fieldInput, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
                <Text style={[s.fieldLabel, { color: c.textSecondary }]}>Notes</Text>
                <TextInput
                  value={editForm.notes}
                  onChangeText={(t) => setEditForm((f) => ({ ...f, notes: t }))}
                  placeholder="Notes"
                  placeholderTextColor={c.textMuted}
                  multiline
                  style={[s.fieldInput, s.fieldInputMulti, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
                <Text style={[s.fieldLabel, { color: c.textSecondary }]}>New password (optional)</Text>
                <TextInput
                  value={editForm.password}
                  onChangeText={(t) => setEditForm((f) => ({ ...f, password: t }))}
                  placeholder="Leave blank to keep current"
                  placeholderTextColor={c.textMuted}
                  secureTextEntry
                  style={[s.fieldInput, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
                <View style={s.editProfilePhotoRow}>
                  <TouchableOpacity
                    style={[s.outlineBtnRow, { borderColor: c.border }]}
                    onPress={pickAvatarForPatch}
                    activeOpacity={0.85}
                  >
                    <Text style={[s.outlineBtnRowText, { color: c.primary }]} numberOfLines={2}>
                      Choose new photo
                    </Text>
                  </TouchableOpacity>
                  {profile.avatarUrl ? (
                    <TouchableOpacity
                      style={[s.outlineBtnRow, { borderColor: c.danger }]}
                      onPress={() => {
                        setClearAvatarNextSave(true);
                        setPendingAvatar(null);
                      }}
                      activeOpacity={0.85}
                    >
                      <Text style={[s.outlineBtnRowText, { color: c.danger }]} numberOfLines={2}>
                        {clearAvatarNextSave ? "Will remove on save" : "Remove on save"}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
                {pendingAvatar ? (
                  <Text style={[s.docHint, { color: c.textMuted, marginTop: 8 }]}>
                    New photo selected — save to upload.
                  </Text>
                ) : null}
                <TouchableOpacity
                  style={[
                    s.primaryUploadBtn,
                    s.editProfileSaveBtn,
                    { backgroundColor: c.primary },
                    patchingProfile && { opacity: 0.55 },
                  ]}
                  onPress={saveProfilePatch}
                  disabled={patchingProfile}
                  activeOpacity={0.85}
                >
                  {patchingProfile ? (
                    <ActivityIndicator color="#FFF" size="small" />
                  ) : (
                    <Text style={s.primaryUploadBtnText}>Save profile</Text>
                  )}
                </TouchableOpacity>
              </ScrollView>
            </View>
          ) : null}
        </View>
      </Modal>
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
  heroScrollSection: { position: "relative", overflow: "visible" },
  heroBanner: {
    height: BANNER_HEIGHT,
    width: "100%",
  },
  driverHeaderBackdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  driverHeaderOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 40,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingBottom: 6,
  },
  driverHeaderTitle: {
    flex: 1,
    marginHorizontal: 10,
    fontSize: 16,
    fontFamily: "Poppins-SemiBold",
    textAlign: "center",
  },
  heroFloatingBack: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "rgba(15,23,42,0.42)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.25)",
  },
  compactAvatarRing: {
    width: AVATAR_SMALL + 4,
    height: AVATAR_SMALL + 4,
    borderRadius: (AVATAR_SMALL + 4) / 2,
    borderWidth: 2,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  compactAvatarImg: {
    width: AVATAR_SMALL,
    height: AVATAR_SMALL,
    borderRadius: AVATAR_SMALL / 2,
  },
  compactAvatarFallback: {
    width: AVATAR_SMALL,
    height: AVATAR_SMALL,
    borderRadius: AVATAR_SMALL / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  compactAvatarInitials: {
    color: "#FFF",
    fontSize: 12,
    fontFamily: "Poppins-Bold",
  },
  heroAvatarWrap: {
    position: "absolute",
    top: BANNER_HEIGHT - AVATAR_LARGE / 2,
    left: 0,
    right: 0,
    alignItems: "center",
    /* Above tab strip (20) and hero card (26) so the circle isn’t clipped under tabs */
    zIndex: 32,
  },
  heroAvatarBtn: {
    borderRadius: AVATAR_LARGE / 2 + 3,
    overflow: "hidden",
    borderWidth: 3,
    borderColor: "#FFFFFF",
    ...(Platform.OS === "android" ? { elevation: 8 } : {}),
  },
  heroAvatar: {
    width: AVATAR_LARGE,
    height: AVATAR_LARGE,
    borderRadius: AVATAR_LARGE / 2,
  },
  heroAvatarFallback: {
    width: AVATAR_LARGE,
    height: AVATAR_LARGE,
    borderRadius: AVATAR_LARGE / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  heroInitials: { color: "#FFF", fontSize: 28, fontFamily: "Poppins-Bold" },
  heroLower: {
    paddingTop: AVATAR_LARGE / 2 + 16,
    paddingBottom: 10,
    paddingHorizontal: 18,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    marginTop: -14,
    position: "relative",
    zIndex: 26,
  },
  heroMeta: { alignItems: "center", gap: 4, marginTop: 2 },
  heroName: { fontSize: 19, fontFamily: "Poppins-SemiBold" },
  heroUsername: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },
  heroBadges: { flexDirection: "row", gap: 8, marginTop: 4 },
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
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
    alignSelf: "center",
    alignItems: "center",
    flexWrap: "wrap",
    justifyContent: "center",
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
  tabBar: {
    width: "100%",
    borderBottomWidth: StyleSheet.hairlineWidth,
    position: "relative",
    paddingVertical: 0,
    ...(Platform.OS === "ios"
      ? {
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06,
          shadowRadius: 6,
        }
      : { elevation: 3 }),
  },
  tabBarRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "stretch",
    flexWrap: "nowrap",
  },
  tabItem: { flex: 1, flexShrink: 1, paddingVertical: 10, alignItems: "center", justifyContent: "center" },
  tabLabel: { fontSize: 13, fontFamily: "SpaceGrotesk-SemiBold" },
  tabIndicator: { position: "absolute", bottom: 0, left: 16, height: 2.5, borderRadius: 2 },

  // Tab content
  tabContentWrap: { flex: 1 },
  tabContent: { padding: 18, gap: 14, paddingBottom: 48 },

  // Section
  sectionWrap: { marginBottom: 20 },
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
  thumbWrapOuter: { position: "relative" },
  thumbWrap: { position: "relative" },
  fileDeleteFab: {
    position: "absolute",
    top: -4,
    right: -4,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  thumb: { width: 88, height: 88, borderRadius: 12 },
  fileThumb: {
    width: 88,
    height: 88,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  thumbMore: {
    position: "absolute", inset: 0, borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.52)",
    alignItems: "center", justifyContent: "center",
  },
  thumbMoreText: { color: "#FFF", fontSize: 15, fontFamily: "SpaceGrotesk-SemiBold" },
  fileRow: { flexDirection: "row", alignItems: "center", paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, marginTop: 4 },
  fileRowInner: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 },
  fileName: { flex: 1, fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },

  docHint: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular", lineHeight: 19 },
  uploadCard: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 12, gap: 4 },
  uploadCardTitle: { fontSize: 15, fontFamily: "Poppins-SemiBold", marginBottom: 4 },
  fieldLabel: { fontSize: 11, fontFamily: "SpaceGrotesk-Medium", marginTop: 10 },
  fieldInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Regular",
    marginTop: 6,
  },
  fieldInputMulti: { minHeight: 72, textAlignVertical: "top" },
  editProfilePhotoRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
    marginTop: 8,
  },
  outlineBtnRow: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  outlineBtnRowText: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-SemiBold",
    textAlign: "center",
  },
  editProfileSaveBtn: {
    marginTop: 20,
    marginBottom: 8,
  },
  editProfileModalRoot: {
    flex: 1,
    justifyContent: "flex-end",
  },
  editProfileModalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  editProfileModalSheet: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  editProfileModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  editProfileModalTitle: {
    fontSize: 17,
    fontFamily: "Poppins-SemiBold",
  },
  editProfileHeaderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  editProfileHeaderBtnText: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk-SemiBold",
  },
  primaryUploadBtn: {
    marginTop: 16,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryUploadBtnText: { color: "#FFF", fontSize: 15, fontFamily: "SpaceGrotesk-SemiBold" },
  outlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 8,
  },
  outlineBtnText: { fontSize: 14, fontFamily: "SpaceGrotesk-SemiBold" },
  draftCard: { borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 12, gap: 2 },
  attachRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
    paddingVertical: 10,
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 10,
    justifyContent: "center",
  },
  attachRowText: { fontSize: 14, fontFamily: "SpaceGrotesk-SemiBold" },
  draftFiles: { marginTop: 10, gap: 8 },
  draftFileRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  draftThumb: { width: 40, height: 40, borderRadius: 8 },
  draftFileIcon: { width: 40, height: 40, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  draftFileName: { flex: 1, fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },
  draftActions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12 },
  smallPrimaryBtn: { borderRadius: 10, paddingHorizontal: 18, paddingVertical: 9, minWidth: 100, alignItems: "center" },
  smallPrimaryBtnText: { color: "#FFF", fontSize: 14, fontFamily: "SpaceGrotesk-SemiBold" },

  // Empty
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 14, fontFamily: "SpaceGrotesk-Regular" },
  emptySub: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", textAlign: "center", marginTop: -4 },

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
