import { getDrivingDistanceKm, GOOGLE_MAPS_API_KEY } from "@/api/google-places";
import type { DocumentEntry, FileEntry } from "@/api/register-driver";
import {
  createReturnJourneyMultipart,
  getJourney,
  getJourneyRoundTrip,
  hasReturnLegSummary,
  normalizeJourneyDateYmd,
  type JourneyResponse,
} from "@/api/journeys";
import LocationSearchModal from "@/components/LocationSearchModal";
import { useApiError } from "@/context/ApiErrorContext";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import { formatTzsAmountInput, parseFormattedAmount } from "@/lib/amount";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import {
  ArrowLeft,
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  CircleDollarSign,
  FileText,
  MapPin,
  Plus,
  Trash2,
  UserRound,
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type StepKey = "details" | "product" | "documents" | "confirm";

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

type FormState = {
  title: string;
  from: string;
  to: string;
  fromPlaceId: string;
  toPlaceId: string;
  /** Commercial price for the return leg — maps to API `price` on the return row */
  price: string;
  load: string;
  estimatedKm: string;
  estimatedLitres: string;
  note: string;
  startDate: Date;
  vehicleId: string;
  assignedDriverUserId: string;
  driverName: string;
  horseNumber: string;
};

function parseOptionalNumber(value: string): number | null {
  const t = value.trim();
  if (!t) return null;
  const n = Number(t.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function formatKmForForm(km: number): string {
  if (!Number.isFinite(km) || km < 0) return "";
  if (km >= 100) return String(Math.round(km));
  return (Math.round(km * 10) / 10).toFixed(1);
}

function formatLitresFromKmRate(km: number, litresPerKm: number): string {
  if (!Number.isFinite(km) || !Number.isFinite(litresPerKm)) return "";
  const L = km * litresPerKm;
  return String(Math.round(L * 100) / 100);
}

function toJourneyDateInstant(date: Date) {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0)).toISOString();
}

function formatDate(date: Date) {
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${String(date.getDate()).padStart(2, "0")} ${monthNames[date.getMonth()]} ${date.getFullYear()}`;
}

/** Default return date: day after go journey (local). */
function defaultReturnStartDate(goJourneyDateIso: string | null | undefined): Date {
  const datePart = normalizeJourneyDateYmd(goJourneyDateIso);
  if (!datePart) return new Date();
  const d = new Date(`${datePart}T12:00:00`);
  if (Number.isNaN(d.getTime())) return new Date();
  d.setDate(d.getDate() + 1);
  return d;
}

function buildFormDefaults(go: JourneyResponse): FormState {
  return {
    title: "",
    from: go.toLocation,
    to: go.fromLocation,
    fromPlaceId: "",
    toPlaceId: "",
    price: "",
    load: go.loadDescription?.trim() ?? "",
    estimatedKm: go.estimatedKm != null ? String(go.estimatedKm) : "",
    estimatedLitres: go.estimatedLitres != null ? String(go.estimatedLitres) : "",
    note: go.details?.trim() ?? "",
    startDate: defaultReturnStartDate(go.journeyDate),
    vehicleId: go.vehicleId,
    assignedDriverUserId: go.assignedDriverUserId,
    driverName: go.assignedDriverName,
    horseNumber: go.vehicleCode,
  };
}

const STEPS: StepKey[] = ["details", "product", "documents", "confirm"];

export default function AddReturnJourneyScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ goJourneyId?: string }>();
  const goJourneyId = typeof params.goJourneyId === "string" ? params.goJourneyId : "";
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const c = colors;
  const { user } = useAuth();
  const { showApiError } = useApiError();

  const [loadingGo, setLoadingGo] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);

  const [locationTarget, setLocationTarget] = useState<"from" | "to" | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [formError, setFormError] = useState("");
  const [currentStep, setCurrentStep] = useState(0);
  const [form, setForm] = useState<FormState | null>(null);
  const [litresPerKmRate, setLitresPerKmRate] = useState("0.5");
  const litresPerKmRateRef = useRef("0.5");
  const litresManuallyEdited = useRef(false);
  const [saving, setSaving] = useState(false);
  const [pendingDocuments, setPendingDocuments] = useState<DocumentEntry[]>([]);

  litresPerKmRateRef.current = litresPerKmRate;

  const stepKey = STEPS[currentStep];

  const loadGo = useCallback(async () => {
    if (!goJourneyId) {
      setInitError(t("journeys.return_add.missing_go_id"));
      setLoadingGo(false);
      return;
    }
    setLoadingGo(true);
    setInitError(null);
    const res = await getJourney(goJourneyId);
    if (!res.success) {
      setInitError(res.error);
      setLoadingGo(false);
      return;
    }
    if (res.data.tripType !== "GO") {
      setInitError(t("journeys.return_add.not_go_leg"));
      setLoadingGo(false);
      return;
    }
    const rt = await getJourneyRoundTrip(goJourneyId);
    if (rt.success && rt.data.returnLeg != null) {
      setInitError(t("journeys.return_add.already_exists"));
      setLoadingGo(false);
      return;
    }
    if (hasReturnLegSummary(res.data)) {
      setInitError(t("journeys.return_add.already_exists"));
      setLoadingGo(false);
      return;
    }
    setForm(buildFormDefaults(res.data));
    setLoadingGo(false);
  }, [goJourneyId, t]);

  useEffect(() => {
    void loadGo();
  }, [loadGo]);

  const fromPlaceId = form?.fromPlaceId ?? "";
  const toPlaceId = form?.toPlaceId ?? "";

  useEffect(() => {
    const fromId = fromPlaceId.trim();
    const toId = toPlaceId.trim();
    if (!form || !GOOGLE_MAPS_API_KEY || !fromId || !toId) return;
    let cancelled = false;
    void getDrivingDistanceKm(fromId, toId).then((km) => {
      if (cancelled || km == null) return;
      const kmStr = formatKmForForm(km);
      const rate = parseOptionalNumber(litresPerKmRateRef.current) ?? 0.5;
      litresManuallyEdited.current = false;
      setForm((prev) =>
        prev
          ? {
              ...prev,
              estimatedKm: kmStr,
              estimatedLitres: formatLitresFromKmRate(km, rate),
            }
          : prev,
      );
    });
    return () => {
      cancelled = true;
    };
  }, [fromPlaceId, toPlaceId]);

  const addPendingDocument = () => {
    setPendingDocuments((d) => [...d, { id: uid(), name: "", files: [] }]);
  };

  const removePendingDocument = (id: string) => {
    setPendingDocuments((d) => d.filter((x) => x.id !== id));
  };

  const updatePendingDocName = (id: string, name: string) => {
    setPendingDocuments((d) => d.map((x) => (x.id === id ? { ...x, name } : x)));
  };

  const appendPendingFiles = (docId: string, picked: FileEntry[]) => {
    setPendingDocuments((d) =>
      d.map((x) => (x.id === docId ? { ...x, files: [...x.files, ...picked] } : x)),
    );
  };

  const removePendingFile = (docId: string, fileIndex: number) => {
    setPendingDocuments((d) =>
      d.map((x) =>
        x.id === docId ? { ...x, files: x.files.filter((_, i) => i !== fileIndex) } : x,
      ),
    );
  };

  const pickPendingDocGallery = async (docId: string) => {
    try {
      const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!granted) {
        setFormError("Photo library access denied.");
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        quality: 0.85,
      });
      if (res.canceled) return;
      appendPendingFiles(
        docId,
        res.assets.map((a) => ({
          uri: a.uri,
          name: a.fileName ?? `img-${uid()}.jpg`,
          mimeType: a.mimeType ?? "image/jpeg",
        })),
      );
    } catch (e) {
      setFormError(`Gallery: ${String(e)}`);
    }
  };

  const pickPendingDocCamera = async (docId: string) => {
    try {
      const { granted } = await ImagePicker.requestCameraPermissionsAsync();
      if (!granted) {
        setFormError("Camera access denied.");
        return;
      }
      const res = await ImagePicker.launchCameraAsync({ quality: 0.85 });
      if (res.canceled) return;
      const a = res.assets[0];
      appendPendingFiles(docId, [
        { uri: a.uri, name: a.fileName ?? `photo-${uid()}.jpg`, mimeType: a.mimeType ?? "image/jpeg" },
      ]);
    } catch (e) {
      setFormError(`Camera: ${String(e)}`);
    }
  };

  const pickPendingDocBrowse = async (docId: string) => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
      if (res.canceled) return;
      appendPendingFiles(
        docId,
        res.assets.map((a) => ({
          uri: a.uri,
          name: a.name,
          mimeType: a.mimeType ?? "application/octet-stream",
        })),
      );
    } catch (e) {
      setFormError(`Files: ${String(e)}`);
    }
  };

  const showPendingDocPicker = (docId: string) => {
    Alert.alert(t("journeys.add.documents_pick_title"), undefined, [
      { text: t("journeys.add.documents_pick_gallery"), onPress: () => void pickPendingDocGallery(docId) },
      { text: t("journeys.add.documents_pick_camera"), onPress: () => void pickPendingDocCamera(docId) },
      { text: t("journeys.add.documents_pick_files"), onPress: () => void pickPendingDocBrowse(docId) },
      { text: t("journeys.add.documents_pick_cancel"), style: "cancel" },
    ]);
  };

  const validateStep = (step: number) => {
    if (!form) return false;
    if (step === 0) {
      if (!form.title.trim() || !form.from.trim() || !form.to.trim()) {
        setFormError(t("journeys.add.error_step_details"));
        return false;
      }
    }
    if (step === 1) {
      if (!form.price.trim()) {
        setFormError(t("journeys.return_add.error_return_price"));
        return false;
      }
      if (!form.estimatedLitres.trim()) {
        setFormError(t("journeys.add.error_litres"));
        return false;
      }
      if (!form.estimatedKm.trim()) {
        setFormError(t("journeys.add.error_km"));
        return false;
      }
    }
    if (step === 2) {
      for (const d of pendingDocuments) {
        const hasName = d.name.trim().length > 0;
        const hasFiles = d.files.length > 0;
        if (hasName !== hasFiles) {
          setFormError(t("journeys.add.error_documents_incomplete"));
          return false;
        }
      }
    }
    setFormError("");
    return true;
  };

  const handleNext = () => {
    if (!validateStep(currentStep)) return;
    setCurrentStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const handleBack = () => {
    setFormError("");
    if (currentStep === 0) {
      router.back();
      return;
    }
    setCurrentStep((s) => Math.max(s - 1, 0));
  };

  const handleSubmit = async () => {
    if (!form || !user?.companyId) return;
    if (!validateStep(0) || !validateStep(1) || !validateStep(2)) return;
    const priceNum = parseFormattedAmount(String(form.price));
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      setFormError(t("journeys.return_add.error_return_price"));
      return;
    }
    setSaving(true);
    setFormError("");
    const journeyPayload = {
      companyId: user.companyId,
      name: form.title.trim(),
      fromLocation: form.from.trim(),
      toLocation: form.to.trim(),
      journeyDate: toJourneyDateInstant(form.startDate),
      price: priceNum,
      returnPrice: null,
      loadDescription: form.load.trim() || null,
      estimatedLitres: parseOptionalNumber(form.estimatedLitres),
      estimatedKm: parseOptionalNumber(form.estimatedKm),
      details: form.note.trim() || null,
      vehicleId: form.vehicleId,
      assignedDriverUserId: form.assignedDriverUserId,
      status: "SCHEDULED" as const,
    };
    const res = await createReturnJourneyMultipart(goJourneyId, journeyPayload, pendingDocuments);
    setSaving(false);
    if (!res.success) {
      showApiError(res.error);
      return;
    }
    router.back();
  };

  const confirmLines = useMemo(() => {
    if (!form) return [];
    const completeDocs = pendingDocuments.filter((d) => d.name.trim() && d.files.length > 0);
    const docLines =
      completeDocs.length > 0
        ? completeDocs.map((d) => `${d.name.trim()} (${d.files.length})`)
        : [t("journeys.add.documents_summary_none")];
    return [
      form.title,
      `${form.from} → ${form.to}`,
      formatDate(form.startDate),
      `${t("journeys.return_add.return_price")}: ${form.price}`,
      `${t("journeys.load")}: ${form.load || "—"}`,
      `${t("journeys.estimated_km")}: ${form.estimatedKm}`,
      `${t("journeys.estimated_litres")}: ${form.estimatedLitres}`,
      `${t("journeys.notes")}: ${form.note || "—"}`,
      `${t("journeys.driver")}: ${form.driverName} · ${form.horseNumber}`,
      `${t("journeys.add.steps.documents")}: ${docLines.join(", ")}`,
    ].filter(Boolean) as string[];
  }, [form, pendingDocuments, t]);

  if (loadingGo || !form) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: c.background }]} edges={["top"]}>
        <View style={styles.centered}>
          {initError ? (
            <>
              <Text style={[styles.errTitle, { color: c.textPrimary }]}>{initError}</Text>
              <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: c.primary }]} onPress={() => router.back()}>
                <Text style={styles.primaryBtnText}>{t("journeys.return_add.go_back")}</Text>
              </TouchableOpacity>
            </>
          ) : (
            <ActivityIndicator size="large" color={c.primary} />
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.background }]} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.kav}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          <View style={styles.headerRow}>
            <TouchableOpacity
              onPress={() => router.back()}
              style={[styles.backButton, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFFFFF" }]}
            >
              <ArrowLeft size={18} color={c.textPrimary} strokeWidth={2.2} />
            </TouchableOpacity>
            <View style={styles.headerCopy}>
              <Text style={[styles.title, { color: c.textPrimary }]}>{t("journeys.return_add.title")}</Text>
              <Text style={[styles.subtitle, { color: c.textSecondary }]}>{t(`journeys.return_add.step_subtitles.${stepKey}`)}</Text>
              {goJourneyId ? (
                <Text selectable style={[styles.goJourneyIdHint, { color: c.textMuted }]}>
                  {t("journeys.return_add.linked_go_journey", { goId: goJourneyId })}
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.stepperRow}>
            {STEPS.map((step, index) => {
              const isActive = index === currentStep;
              const done = index < currentStep;
              return (
                <View key={step} style={styles.stepItem}>
                  <View
                    style={[
                      styles.stepBullet,
                      {
                        borderColor: isActive ? c.primary : c.border,
                        backgroundColor: done ? c.primary : isDark ? c.surface : "#FFFFFF",
                      },
                    ]}
                  >
                    {done ? (
                      <CheckCircle2 size={14} color="#FFF" strokeWidth={2.5} />
                    ) : (
                      <Text style={[styles.stepBulletText, { color: isActive ? c.primary : c.textMuted }]}>{index + 1}</Text>
                    )}
                  </View>
                  <Text style={[styles.stepLabel, { color: isActive ? c.textPrimary : c.textMuted }]}>
                    {t(`journeys.return_add.steps.${step}`)}
                  </Text>
                </View>
              );
            })}
          </View>

          {formError ? (
            <Text style={[styles.formError, { color: c.danger }]}>{formError}</Text>
          ) : null}

          {stepKey === "details" ? (
            <View style={[styles.stepCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
              <View style={styles.stepCardHeader}>
                <MapPin size={18} color={c.primary} strokeWidth={2.2} />
                <View style={styles.stepCardCopy}>
                  <Text style={[styles.stepCardTitle, { color: c.textPrimary }]}>{t("journeys.return_add.steps.details")}</Text>
                  <Text style={[styles.stepCardSubtitle, { color: c.textSecondary }]}>{t("journeys.return_add.hints.details")}</Text>
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.add.journey_name")}</Text>
                <TextInput
                  value={form.title}
                  onChangeText={(value) => setForm((f) => (f ? { ...f, title: value } : f))}
                  placeholder={t("journeys.return_add.name_placeholder")}
                  placeholderTextColor={c.textMuted}
                  style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
              </View>

              <View style={styles.twoColumnRow}>
                <View style={styles.fieldColumn}>
                  <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.from")}</Text>
                  <TouchableOpacity
                    onPress={() => setLocationTarget("from")}
                    style={[styles.input, styles.selectorLikeInput, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                  >
                    <MapPin size={16} color={c.primary} strokeWidth={2} />
                    <Text
                      style={[styles.selectorInputText, { color: form.from ? c.textPrimary : c.textMuted }]}
                      numberOfLines={2}
                    >
                      {form.from || t("journeys.add.from_placeholder")}
                    </Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.fieldColumn}>
                  <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.to")}</Text>
                  <TouchableOpacity
                    onPress={() => setLocationTarget("to")}
                    style={[styles.input, styles.selectorLikeInput, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                  >
                    <MapPin size={16} color={c.success} strokeWidth={2} />
                    <Text style={[styles.selectorInputText, { color: form.to ? c.textPrimary : c.textMuted }]} numberOfLines={2}>
                      {form.to || t("journeys.add.to_placeholder")}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.date")}</Text>
                <TouchableOpacity
                  onPress={() => setShowDatePicker((v) => !v)}
                  style={[styles.dateButton, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                >
                  <CalendarRange size={16} color={c.primary} strokeWidth={2} />
                  <Text style={[styles.dateButtonText, { color: c.textPrimary }]}>{formatDate(form.startDate)}</Text>
                </TouchableOpacity>
                {showDatePicker ? (
                  <View style={[styles.pickerWrap, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
                    <DateTimePicker
                      value={form.startDate}
                      mode="date"
                      display={Platform.OS === "ios" ? "spinner" : "default"}
                      onChange={(_, selectedDate) => {
                        if (selectedDate) setForm((f) => (f ? { ...f, startDate: selectedDate } : f));
                        if (Platform.OS === "android") setShowDatePicker(false);
                      }}
                    />
                  </View>
                ) : null}
              </View>

              <View style={[styles.driverPreviewCard, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}>
                <UserRound size={18} color={c.primary} strokeWidth={2} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.driverPreviewName, { color: c.textPrimary }]}>{form.driverName}</Text>
                  <Text style={[styles.driverPreviewMeta, { color: c.textSecondary }]}>
                    {t("journeys.return_add.same_as_go")}
                  </Text>
                </View>
              </View>
            </View>
          ) : null}

          {stepKey === "product" ? (
            <View style={[styles.stepCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
              <View style={styles.stepCardHeader}>
                <CircleDollarSign size={18} color={c.primary} strokeWidth={2.2} />
                <View style={styles.stepCardCopy}>
                  <Text style={[styles.stepCardTitle, { color: c.textPrimary }]}>{t("journeys.return_add.steps.product")}</Text>
                  <Text style={[styles.stepCardSubtitle, { color: c.textSecondary }]}>{t("journeys.return_add.hints.product")}</Text>
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.return_add.return_price")}</Text>
                <TextInput
                  value={form.price}
                  onChangeText={(value) =>
                    setForm((f) => (f ? { ...f, price: formatTzsAmountInput(value) } : f))
                  }
                  placeholder={t("journeys.return_add.return_price_placeholder")}
                  placeholderTextColor={c.textMuted}
                  keyboardType="numeric"
                  style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
                <Text style={[styles.fieldHint, { color: c.textMuted }]}>{t("journeys.return_add.return_price_hint")}</Text>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.load")}</Text>
                <TextInput
                  value={form.load}
                  onChangeText={(value) => setForm((f) => (f ? { ...f, load: value } : f))}
                  placeholder={t("journeys.add.load_placeholder")}
                  placeholderTextColor={c.textMuted}
                  style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.add.consumption_rate_label")}</Text>
                <TextInput
                  value={litresPerKmRate}
                  onChangeText={(value) => {
                    const cleaned = value.replace(/[^0-9.]/g, "");
                    setLitresPerKmRate(cleaned);
                    const rate = parseOptionalNumber(cleaned) ?? 0.5;
                    setForm((prev) => {
                      if (!prev) return prev;
                      const km = parseOptionalNumber(prev.estimatedKm);
                      if (km == null) return { ...prev };
                      litresManuallyEdited.current = false;
                      return { ...prev, estimatedLitres: formatLitresFromKmRate(km, rate) };
                    });
                  }}
                  placeholder="0.5"
                  placeholderTextColor={c.textMuted}
                  keyboardType="decimal-pad"
                  style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
                <Text style={[styles.fieldHint, { color: c.textMuted }]}>{t("journeys.add.consumption_rate_hint")}</Text>
              </View>

              <View style={styles.twoColumnRow}>
                <View style={styles.fieldColumn}>
                  <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.estimated_km")}</Text>
                  <TextInput
                    value={form.estimatedKm}
                    onChangeText={(value) => {
                      const cleaned = value.replace(/[^0-9.]/g, "");
                      litresManuallyEdited.current = false;
                      const rate = parseOptionalNumber(litresPerKmRateRef.current) ?? 0.5;
                      setForm((prev) => {
                        if (!prev) return prev;
                        const km = parseOptionalNumber(cleaned);
                        const litresStr =
                          km != null ? formatLitresFromKmRate(km, rate) : prev.estimatedLitres;
                        return { ...prev, estimatedKm: cleaned, estimatedLitres: litresStr };
                      });
                    }}
                    placeholder={t("journeys.add.km_placeholder")}
                    placeholderTextColor={c.textMuted}
                    keyboardType="numeric"
                    style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                  />
                </View>
                <View style={styles.fieldColumn}>
                  <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.estimated_litres")}</Text>
                  <TextInput
                    value={form.estimatedLitres}
                    onChangeText={(value) => {
                      const cleaned = value.replace(/[^0-9.]/g, "");
                      litresManuallyEdited.current = true;
                      setForm((f) => (f ? { ...f, estimatedLitres: cleaned } : f));
                    }}
                    placeholder={t("journeys.add.litres_placeholder")}
                    placeholderTextColor={c.textMuted}
                    keyboardType="numeric"
                    style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.notes")}</Text>
                <TextInput
                  value={form.note}
                  onChangeText={(value) => setForm((f) => (f ? { ...f, note: value } : f))}
                  placeholder={t("journeys.add.note_placeholder")}
                  placeholderTextColor={c.textMuted}
                  multiline
                  textAlignVertical="top"
                  style={[styles.input, styles.textArea, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
              </View>
            </View>
          ) : null}

          {stepKey === "documents" ? (
            <View style={[styles.stepCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
              <View style={styles.stepCardHeader}>
                <FileText size={18} color={c.primary} strokeWidth={2.2} />
                <View style={styles.stepCardCopy}>
                  <Text style={[styles.stepCardTitle, { color: c.textPrimary }]}>{t("journeys.return_add.steps.documents")}</Text>
                  <Text style={[styles.stepCardSubtitle, { color: c.textSecondary }]}>{t("journeys.return_add.hints.documents")}</Text>
                </View>
              </View>

              <View style={[styles.helperBox, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}>
                <Text style={[styles.helperText, { color: c.textSecondary }]}>{t("journeys.add.documents_section_hint")}</Text>
              </View>

              {pendingDocuments.map((doc) => (
                <View
                  key={doc.id}
                  style={[styles.pendingDocCard, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                >
                  <View style={styles.pendingDocHeader}>
                    <TextInput
                      value={doc.name}
                      onChangeText={(v) => updatePendingDocName(doc.id, v)}
                      placeholder={t("journeys.add.documents_name_placeholder")}
                      placeholderTextColor={c.textMuted}
                      style={[styles.pendingDocNameInput, { color: c.textPrimary, borderColor: c.border }]}
                    />
                    <TouchableOpacity onPress={() => removePendingDocument(doc.id)} hitSlop={10}>
                      <Trash2 size={18} color={c.danger} strokeWidth={2} />
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity
                    style={[styles.pendingDocAddFiles, { borderColor: c.primary }]}
                    onPress={() => showPendingDocPicker(doc.id)}
                  >
                    <Plus size={16} color={c.primary} strokeWidth={2.2} />
                    <Text style={{ color: c.primary, fontFamily: "Poppins-SemiBold", fontSize: 13 }}>
                      {t("journeys.add.documents_add_files")}
                    </Text>
                  </TouchableOpacity>
                  {doc.files.length > 0 ? (
                    <View style={styles.pendingFileList}>
                      {doc.files.map((f, fi) => (
                        <View key={`${f.uri}-${fi}`} style={styles.pendingFileRow}>
                          <Text style={[styles.pendingFileName, { color: c.textSecondary }]} numberOfLines={1}>
                            {f.name}
                          </Text>
                          <TouchableOpacity onPress={() => removePendingFile(doc.id, fi)}>
                            <Text style={{ color: c.danger, fontSize: 12, fontFamily: "SpaceGrotesk-Medium" }}>Remove</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              ))}

              <TouchableOpacity
                style={[styles.pendingDocAddGroup, { borderColor: c.border }]}
                onPress={addPendingDocument}
              >
                <Plus size={16} color={c.primary} strokeWidth={2.2} />
                <Text style={{ color: c.primary, fontFamily: "Poppins-SemiBold", fontSize: 14 }}>
                  {t("journeys.add.documents_add_group")}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {stepKey === "confirm" ? (
            <View style={[styles.stepCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
              <Text style={[styles.confirmTitle, { color: c.textPrimary }]}>{t("journeys.return_add.confirm_title")}</Text>
              {confirmLines.map((line, i) => (
                <Text key={i} style={[styles.confirmLine, { color: c.textSecondary }]}>
                  {line}
                </Text>
              ))}
            </View>
          ) : null}

          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.secondaryActionButton, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFFFFF" }]}
              onPress={handleBack}
            >
              <ChevronLeft size={18} color={c.textPrimary} strokeWidth={2.2} />
              <Text style={[styles.secondaryActionText, { color: c.textPrimary }]}>
                {currentStep === 0 ? t("journeys.add.previous") : t("journeys.add.previous")}
              </Text>
            </TouchableOpacity>
            {currentStep < STEPS.length - 1 ? (
              <TouchableOpacity style={[styles.primaryActionButton, { backgroundColor: c.primary }]} onPress={handleNext}>
                <Text style={styles.primaryActionText}>{t("journeys.add.next")}</Text>
                <ArrowRight size={18} color="#FFFFFF" strokeWidth={2.2} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.primaryActionButton, { backgroundColor: c.primary, opacity: saving ? 0.75 : 1 }]}
                onPress={() => void handleSubmit()}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.primaryActionText}>{t("journeys.return_add.submit")}</Text>
                    <CheckCircle2 size={18} color="#FFFFFF" strokeWidth={2.2} />
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <LocationSearchModal
        visible={locationTarget !== null}
        title={locationTarget === "to" ? t("journeys.to") : t("journeys.from")}
        onClose={() => setLocationTarget(null)}
        onSelect={(place) => {
          const label = place.placeName;
          setForm((current) =>
            current
              ? locationTarget === "to"
                ? { ...current, to: label, toPlaceId: place.id }
                : { ...current, from: label, fromPlaceId: place.id }
              : current,
          );
          setLocationTarget(null);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  kav: { flex: 1 },
  content: { padding: 20, paddingBottom: 40, gap: 16 },
  centered: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: 16 },
  errTitle: { fontSize: 15, fontFamily: "SpaceGrotesk-Regular", textAlign: "center" },
  primaryBtn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 14 },
  primaryBtnText: { color: "#FFF", fontFamily: "Poppins-SemiBold", fontSize: 14 },
  headerRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCopy: { flex: 1, gap: 4 },
  title: { fontSize: 24, fontFamily: "Poppins-Bold" },
  subtitle: { fontSize: 13, lineHeight: 19, fontFamily: "SpaceGrotesk-Regular" },
  goJourneyIdHint: { fontSize: 11, lineHeight: 16, fontFamily: "SpaceGrotesk-Regular", marginTop: 6 },
  stepperRow: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  stepItem: { flex: 1, alignItems: "center", gap: 8 },
  stepBullet: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  stepBulletText: { fontSize: 12, fontFamily: "Poppins-SemiBold" },
  stepLabel: { fontSize: 11, textAlign: "center", fontFamily: "SpaceGrotesk-Medium" },
  formError: { fontSize: 13, fontFamily: "SpaceGrotesk-Medium" },
  stepCard: { borderWidth: 1, borderRadius: 24, padding: 18, gap: 16 },
  stepCardHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  stepCardCopy: { flex: 1, gap: 3 },
  stepCardTitle: { fontSize: 18, fontFamily: "Poppins-SemiBold" },
  stepCardSubtitle: { fontSize: 12, lineHeight: 18, fontFamily: "SpaceGrotesk-Regular" },
  helperBox: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
  },
  helperText: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: "SpaceGrotesk-Regular",
  },
  pendingDocCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 10,
    marginTop: 8,
  },
  pendingDocHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  pendingDocNameInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Regular",
  },
  pendingDocAddFiles: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
  },
  pendingFileList: {
    gap: 6,
  },
  pendingFileRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  pendingFileName: {
    flex: 1,
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Regular",
  },
  pendingDocAddGroup: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 12,
    marginTop: 6,
  },
  fieldGroup: { gap: 8 },
  fieldLabel: { fontSize: 12, fontFamily: "SpaceGrotesk-Medium" },
  fieldHint: { fontSize: 11, lineHeight: 16, fontFamily: "SpaceGrotesk-Regular", marginTop: 2 },
  input: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Regular",
  },
  textArea: { minHeight: 88 },
  twoColumnRow: { flexDirection: "row", gap: 12 },
  fieldColumn: { flex: 1, gap: 8 },
  selectorLikeInput: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48 },
  selectorInputText: { flex: 1, fontSize: 14, fontFamily: "SpaceGrotesk-Regular" },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  dateButtonText: { fontSize: 14, fontFamily: "SpaceGrotesk-Medium" },
  pickerWrap: { borderWidth: 1, borderRadius: 16, marginTop: 8, overflow: "hidden" },
  driverPreviewCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  driverPreviewName: { fontSize: 15, fontFamily: "Poppins-SemiBold" },
  driverPreviewMeta: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", marginTop: 2 },
  confirmTitle: { fontSize: 17, fontFamily: "Poppins-SemiBold", marginBottom: 8 },
  confirmLine: { fontSize: 13, lineHeight: 20, fontFamily: "SpaceGrotesk-Regular" },
  actionsRow: { flexDirection: "row", gap: 12, alignItems: "center", marginTop: 8 },
  secondaryActionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 18,
    borderWidth: 1,
  },
  secondaryActionText: { fontSize: 14, fontFamily: "Poppins-SemiBold" },
  primaryActionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 18,
  },
  primaryActionText: { color: "#FFFFFF", fontSize: 14, fontFamily: "Poppins-SemiBold" },
});
