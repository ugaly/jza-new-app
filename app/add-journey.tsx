import { getDrivingDistanceKm, GOOGLE_MAPS_API_KEY } from "@/api/google-places";
import { getAllCompanyDrivers } from "@/api/drivers";
import { createGoJourneyMultipart } from "@/api/journeys";
import type { DocumentEntry, FileEntry } from "@/api/register-driver";
import { getCompanyVehicles, type Vehicle } from "@/api/vehicles";
import LocationSearchModal from "@/components/LocationSearchModal";
import { useApiError } from "@/context/ApiErrorContext";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import { formatTzsAmountInput, parseFormattedAmount } from "@/lib/amount";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import {
    ArrowLeft,
    ArrowRight,
    ArrowRightLeft,
    CalendarRange,
    CheckCircle2,
    ChevronLeft,
    Circle,
    CircleDollarSign,
    FileText,
    MapPin,
    Plus,
    Search,
    ShieldCheck,
    Trash2,
    UserRound,
    X
} from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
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
import { SafeAreaView } from "react-native-safe-area-context";

type StepKey = "details" | "product" | "driver" | "documents" | "confirm";

type JourneyForm = {
  title: string;
  from: string;
  to: string;
  /** Google Place ID when picked from search — used for route distance only */
  fromPlaceId: string;
  toPlaceId: string;
  vehicleId: string;
  assignedDriverUserId: string;
  driverName: string;
  horseNumber: string;
  trailerNumber: string;
  load: string;
  estimatedKm: string;
  estimatedLitres: string;
  price: string;
  note: string;
  startDate: Date;
};

function createInitialForm(): JourneyForm {
  return {
    title: "",
    from: "",
    to: "",
    fromPlaceId: "",
    toPlaceId: "",
    vehicleId: "",
    assignedDriverUserId: "",
    driverName: "",
    horseNumber: "",
    trailerNumber: "",
    load: "",
    estimatedKm: "",
    estimatedLitres: "",
    price: "",
    note: "",
    startDate: new Date(),
  };
}

function formatDate(date: Date) {
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${String(date.getDate()).padStart(2, "0")} ${monthNames[date.getMonth()]} ${date.getFullYear()}`;
}

function toJourneyDateInstant(date: Date) {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0)).toISOString();
}

function parseOptionalNumber(value: string): number | null {
  const t = value.trim();
  if (!t) return null;
  const n = Number(t.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

/** Format route km for the form (one decimal when under 100 km, else whole km). */
function formatKmForForm(km: number): string {
  if (!Number.isFinite(km) || km < 0) return "";
  if (km >= 100) return String(Math.round(km));
  return (Math.round(km * 10) / 10).toFixed(1);
}

/** litres = km × L/km */
function formatLitresFromKmRate(km: number, litresPerKm: number): string {
  if (!Number.isFinite(km) || !Number.isFinite(litresPerKm)) return "";
  const L = km * litresPerKm;
  const rounded = Math.round(L * 100) / 100;
  return String(rounded);
}

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

const STEPS: StepKey[] = ["details", "product", "driver", "documents", "confirm"];

export default function AddJourneyScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const c = colors;
  const { user } = useAuth();
  const { showApiError } = useApiError();

  const [isDriverPickerOpen, setIsDriverPickerOpen] = useState(false);
  const [driverSearch, setDriverSearch] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [formError, setFormError] = useState("");
  const [currentStep, setCurrentStep] = useState(0);
  const [form, setForm] = useState<JourneyForm>(createInitialForm());
  const [locationTarget, setLocationTarget] = useState<"from" | "to" | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingDocuments, setPendingDocuments] = useState<DocumentEntry[]>([]);
  /** L/km — frontend only, used to estimate litres from km; not sent to API */
  const [litresPerKmRate, setLitresPerKmRate] = useState("0.5");
  const litresPerKmRateRef = useRef("0.5");
  const [routeDistanceLoading, setRouteDistanceLoading] = useState(false);
  const [routeDistanceFailed, setRouteDistanceFailed] = useState(false);
  const litresManuallyEdited = useRef(false);

  litresPerKmRateRef.current = litresPerKmRate;

  const stepKey = STEPS[currentStep];

  useEffect(() => {
    const companyId = user?.companyId;
    if (!companyId) {
      setVehicles([]);
      return;
    }
    let cancelled = false;
    (async () => {
      setVehiclesLoading(true);
      const [vehRes, availRes] = await Promise.all([
        getCompanyVehicles(companyId, "active", true),
        getAllCompanyDrivers(companyId, {
          status: "active",
          assigned: "assigned",
          activeJourney: false,
        }),
      ]);
      if (cancelled) return;
      setVehiclesLoading(false);
      if (!vehRes.success) {
        showApiError(vehRes.error);
        setVehicles([]);
        return;
      }
      if (!availRes.success) {
        showApiError(availRes.error);
        setVehicles([]);
        return;
      }
      const allowedDriverIds = new Set(availRes.items.map((u) => u.id));
      const list = vehRes.data.filter(
        (v) => v.currentDriver && allowedDriverIds.has(v.currentDriver.driverUserId),
      );
      setVehicles(list);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.companyId, showApiError]);

  useEffect(() => {
    const fromId = form.fromPlaceId.trim();
    const toId = form.toPlaceId.trim();
    if (!GOOGLE_MAPS_API_KEY || !fromId || !toId) {
      setRouteDistanceLoading(false);
      setRouteDistanceFailed(false);
      return;
    }
    let cancelled = false;
    setRouteDistanceLoading(true);
    setRouteDistanceFailed(false);
    void getDrivingDistanceKm(fromId, toId).then((km) => {
      if (cancelled) return;
      setRouteDistanceLoading(false);
      if (km == null) {
        setRouteDistanceFailed(true);
        return;
      }
      const kmStr = formatKmForForm(km);
      const rate = parseOptionalNumber(litresPerKmRateRef.current) ?? 0.5;
      const litresStr = formatLitresFromKmRate(km, rate);
      litresManuallyEdited.current = false;
      setForm((prev) => ({
        ...prev,
        estimatedKm: kmStr,
        estimatedLitres: litresStr,
      }));
    });
    return () => {
      cancelled = true;
    };
  }, [form.fromPlaceId, form.toPlaceId]);

  const filteredVehicles = useMemo(() => {
    const query = driverSearch.trim().toLowerCase();
    if (!query) {
      return vehicles;
    }
    return vehicles.filter((v) => {
      const driver = v.currentDriver;
      const haystack = [
        v.code,
        v.plateNumber,
        driver?.fullName,
        v.horse?.plateNumber,
        v.trailer?.plateNumber,
        v.model,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [driverSearch, vehicles]);

  const summaryCards = useMemo(() => {
    const cards = [
      {
        key: "journey",
        icon: MapPin,
        title: t("journeys.add.steps.details"),
        lines: [
          form.title || t("journeys.add.confirm.empty_journey_name"),
          `${form.from || t("journeys.add.confirm.empty_from")} -> ${form.to || t("journeys.add.confirm.empty_to")}`,
          formatDate(form.startDate),
        ],
      },
      {
        key: "product",
        icon: CircleDollarSign,
        title: t("journeys.add.steps.product"),
        lines: [
          `${t("journeys.price")}: ${form.price || "-"}`,
          `${t("journeys.load")}: ${form.load || "-"}`,
          `${t("journeys.estimated_litres")}: ${form.estimatedLitres ? `${form.estimatedLitres} L` : "-"}`,
          `${t("journeys.estimated_km")}: ${form.estimatedKm ? `${form.estimatedKm} km` : "-"}`,
        ],
      },
      {
        key: "driver",
        icon: UserRound,
        title: t("journeys.add.steps.driver"),
        lines: [
          form.driverName || t("journeys.add.confirm.no_driver"),
          form.horseNumber || "-",
          form.trailerNumber || "-",
        ],
      },
    ];
    const completeDocs = pendingDocuments.filter((d) => d.name.trim() && d.files.length > 0);
    cards.push({
      key: "documents",
      icon: FileText,
      title: t("journeys.add.steps.documents"),
      lines:
        completeDocs.length > 0
          ? completeDocs.map((d) => `${d.name.trim()} (${d.files.length})`)
          : [t("journeys.add.documents_summary_none")],
    });
    return cards;
  }, [form, pendingDocuments, t]);

  const handleSelectVehicle = (vehicle: Vehicle) => {
    const driver = vehicle.currentDriver;
    if (!driver) {
      return;
    }
    setForm((current) => ({
      ...current,
      vehicleId: vehicle.id,
      assignedDriverUserId: driver.driverUserId,
      driverName: driver.fullName,
      horseNumber: vehicle.horse?.plateNumber?.trim() || vehicle.code,
      trailerNumber: vehicle.trailer?.plateNumber?.trim() || "—",
    }));
    setIsDriverPickerOpen(false);
  };

  const handleOpenAddDriverScreen = () => {
    setIsDriverPickerOpen(false);
    router.push("/add-driver");
  };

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
    if (step === 0) {
      if (!form.title.trim() || !form.from.trim() || !form.to.trim()) {
        setFormError(t("journeys.add.error_step_details"));
        return false;
      }
    }

    if (step === 1) {
      if (!form.price.trim()) {
        setFormError(t("journeys.add.error_required"));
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

    if (step === 2 && !form.vehicleId) {
      setFormError(t("journeys.add.error_driver"));
      return false;
    }

    if (step === 3) {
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

  const handleNextStep = () => {
    if (!validateStep(currentStep)) {
      return;
    }

    setCurrentStep((value) => Math.min(value + 1, STEPS.length - 1));
  };

  const handlePreviousStep = () => {
    setFormError("");
    setCurrentStep((value) => Math.max(value - 1, 0));
  };

  const handleSaveJourney = async () => {
    if (!validateStep(0) || !validateStep(1) || !validateStep(2) || !validateStep(3)) {
      return;
    }
    const companyId = user?.companyId;
    if (!companyId) {
      setFormError("Not signed in.");
      return;
    }
    const priceNum = parseFormattedAmount(String(form.price));
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      setFormError(t("journeys.add.error_required"));
      return;
    }
    setSaving(true);
    setFormError("");
    const journeyPayload = {
      companyId,
      name: form.title.trim(),
      fromLocation: form.from.trim(),
      toLocation: form.to.trim(),
      journeyDate: toJourneyDateInstant(form.startDate),
      price: priceNum,
      loadDescription: form.load.trim() || null,
      estimatedLitres: parseOptionalNumber(form.estimatedLitres),
      estimatedKm: parseOptionalNumber(form.estimatedKm),
      details: form.note.trim() || null,
      vehicleId: form.vehicleId,
      assignedDriverUserId: form.assignedDriverUserId,
      status: "SCHEDULED" as const,
    };
    const res = await createGoJourneyMultipart(journeyPayload, pendingDocuments);
    setSaving(false);
    if (!res.success) {
      showApiError(res.error);
      return;
    }

    router.replace("/journeys-screen");
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.background }]} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.kav}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={styles.content}
        >
          <View style={styles.headerRow}>
            <TouchableOpacity
              activeOpacity={0.86}
              onPress={() => router.back()}
              style={[styles.backButton, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFFFFF" }]}
            >
              <ArrowLeft size={18} color={c.textPrimary} strokeWidth={2.2} />
            </TouchableOpacity>

            <View style={styles.headerCopy}>
              <Text style={[styles.title, { color: c.textPrimary }]}>{t("journeys.add.title")}</Text>
              <Text style={[styles.subtitle, { color: c.textSecondary }]}>{t(`journeys.add.step_subtitles.${stepKey}`)}</Text>
            </View>
          </View>

          <View style={styles.stepperRow}>
            {STEPS.map((step, index) => {
              const isActive = index === currentStep;
              const isDone = index < currentStep;

              return (
                <View key={step} style={styles.stepItem}>
                  <View
                    style={[
                      styles.stepBullet,
                      {
                        backgroundColor: isActive || isDone ? c.primary : c.surfaceMuted,
                        borderColor: isActive || isDone ? c.primary : c.border,
                      },
                    ]}
                  >
                    {isDone ? (
                      <CheckCircle2 size={16} color="#FFFFFF" strokeWidth={2.2} />
                    ) : isActive ? (
                      <Circle size={10} color="#FFFFFF" fill="#FFFFFF" strokeWidth={1.6} />
                    ) : (
                      <Text style={[styles.stepBulletText, { color: c.textMuted }]}>{index + 1}</Text>
                    )}
                  </View>
                  <Text style={[styles.stepLabel, { color: isActive ? c.textPrimary : c.textMuted }]}>
                    {t(`journeys.add.steps.${step}`)}
                  </Text>
                </View>
              );
            })}
          </View>

          {stepKey === "details" ? (
            <View style={[styles.stepCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
              <View style={styles.stepCardHeader}>
                <MapPin size={18} color={c.primary} strokeWidth={2.2} />
                <View style={styles.stepCardCopy}>
                  <Text style={[styles.stepCardTitle, { color: c.textPrimary }]}>{t("journeys.add.steps.details")}</Text>
                  <Text style={[styles.stepCardSubtitle, { color: c.textSecondary }]}>{t("journeys.add.step_hints.details")}</Text>
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.add.journey_name")}</Text>
                <TextInput
                  value={form.title}
                  onChangeText={(value) => setForm((current) => ({ ...current, title: value }))}
                  placeholder={t("journeys.add.journey_name_placeholder")}
                  placeholderTextColor={c.textMuted}
                  style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
              </View>

              <View style={styles.twoColumnRow}>
                <View style={styles.fieldColumn}>
                  <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.from")}</Text>
                  <TouchableOpacity
                    activeOpacity={0.86}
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
                    activeOpacity={0.86}
                    onPress={() => setLocationTarget("to")}
                    style={[styles.input, styles.selectorLikeInput, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                  >
                    <MapPin size={16} color={c.success} strokeWidth={2} />
                    <Text
                      style={[styles.selectorInputText, { color: form.to ? c.textPrimary : c.textMuted }]}
                      numberOfLines={2}
                    >
                      {form.to || t("journeys.add.to_placeholder")}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {!GOOGLE_MAPS_API_KEY ? (
                <View style={[styles.helperBox, { borderColor: c.danger + "55", backgroundColor: c.dangerLight }]}>
                  <Text style={[styles.helperText, { color: c.textSecondary }]}>
                    {t("journeys.add.maps_key_missing")}
                  </Text>
                </View>
              ) : null}

              {form.fromPlaceId && form.toPlaceId && GOOGLE_MAPS_API_KEY ? (
                <View style={[styles.helperBox, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}>
                  {routeDistanceLoading ? (
                    <View style={styles.routeDistanceRow}>
                      <ActivityIndicator color={c.primary} size="small" />
                      <Text style={[styles.helperText, { color: c.textSecondary }]}>
                        {t("journeys.add.route_distance_loading")}
                      </Text>
                    </View>
                  ) : routeDistanceFailed ? (
                    <Text style={[styles.helperText, { color: c.textSecondary }]}>
                      {t("journeys.add.route_distance_failed")}
                    </Text>
                  ) : form.estimatedKm ? (
                    <Text style={[styles.helperText, { color: c.textSecondary }]}>
                      {t("journeys.add.route_distance_estimate", { km: form.estimatedKm })}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.date")}</Text>
                <TouchableOpacity
                  activeOpacity={0.86}
                  onPress={() => setShowDatePicker((current) => !current)}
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
                        if (selectedDate) {
                          setForm((current) => ({ ...current, startDate: selectedDate }));
                        }

                        if (Platform.OS === "android") {
                          setShowDatePicker(false);
                        }
                      }}
                    />
                  </View>
                ) : null}
              </View>
            </View>
          ) : null}

          {stepKey === "product" ? (
            <View style={[styles.stepCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
              <View style={styles.stepCardHeader}>
                <CircleDollarSign size={18} color={c.primary} strokeWidth={2.2} />
                <View style={styles.stepCardCopy}>
                  <Text style={[styles.stepCardTitle, { color: c.textPrimary }]}>{t("journeys.add.steps.product")}</Text>
                  <Text style={[styles.stepCardSubtitle, { color: c.textSecondary }]}>{t("journeys.add.step_hints.product")}</Text>
                </View>
              </View>

              <View style={[styles.helperBox, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}> 
                <Text style={[styles.helperText, { color: c.textSecondary }]}>{t("journeys.add.return_later_hint")}</Text>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.price")}</Text>
                <TextInput
                  value={form.price}
                  onChangeText={(value) =>
                    setForm((current) => ({ ...current, price: formatTzsAmountInput(value) }))
                  }
                  placeholder={t("journeys.add.price_placeholder")}
                  placeholderTextColor={c.textMuted}
                  keyboardType="numeric"
                  style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.load")}</Text>
                <TextInput
                  value={form.load}
                  onChangeText={(value) => setForm((current) => ({ ...current, load: value }))}
                  placeholder={t("journeys.add.load_placeholder")}
                  placeholderTextColor={c.textMuted}
                  style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
                  {t("journeys.add.consumption_rate_label")}
                </Text>
                <TextInput
                  value={litresPerKmRate}
                  onChangeText={(value) => {
                    const cleaned = value.replace(/[^0-9.]/g, "");
                    setLitresPerKmRate(cleaned);
                    const rate = parseOptionalNumber(cleaned) ?? 0.5;
                    setForm((prev) => {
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
                      setForm((current) => ({ ...current, estimatedLitres: cleaned }));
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
                  onChangeText={(value) => setForm((current) => ({ ...current, note: value }))}
                  placeholder={t("journeys.add.note_placeholder")}
                  placeholderTextColor={c.textMuted}
                  multiline
                  textAlignVertical="top"
                  style={[styles.input, styles.textArea, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
              </View>
            </View>
          ) : null}

          {stepKey === "driver" ? (
            <View style={[styles.stepCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
              <View style={styles.stepCardHeader}>
                <UserRound size={18} color={c.primary} strokeWidth={2.2} />
                <View style={styles.stepCardCopy}>
                  <Text style={[styles.stepCardTitle, { color: c.textPrimary }]}>{t("journeys.add.steps.driver")}</Text>
                  <Text style={[styles.stepCardSubtitle, { color: c.textSecondary }]}>{t("journeys.add.step_hints.driver")}</Text>
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.driver")}</Text>
                <TouchableOpacity
                  activeOpacity={0.86}
                  onPress={() => setIsDriverPickerOpen(true)}
                  style={[styles.selectorButton, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                >
                  <View style={styles.selectorLeft}>
                    <UserRound size={16} color={c.primary} strokeWidth={2} />
                    <View style={styles.selectorCopy}>
                      <Text style={[styles.selectorTitle, { color: form.driverName ? c.textPrimary : c.textMuted }]}>
                        {form.driverName || t("journeys.add.driver_placeholder")}
                      </Text>
                      {form.driverName ? (
                        <Text style={[styles.selectorSubtitle, { color: c.textSecondary }]}>{`${form.horseNumber} · ${form.trailerNumber}`}</Text>
                      ) : null}
                    </View>
                  </View>
                  <ArrowRightLeft size={16} color={c.textMuted} strokeWidth={2} />
                </TouchableOpacity>
              </View>

              {form.driverName ? (
                <View style={[styles.driverPreviewCard, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}> 
                  <View style={[styles.driverPreviewBadge, { backgroundColor: c.primary + "18" }]}> 
                    <UserRound size={20} color={c.primary} strokeWidth={2} />
                  </View>
                  <View style={styles.driverPreviewCopy}>
                    <Text style={[styles.driverPreviewName, { color: c.textPrimary }]}>{form.driverName}</Text>
                    <Text style={[styles.driverPreviewMeta, { color: c.textSecondary }]}>{`${t("journeys.horse_number")}: ${form.horseNumber}`}</Text>
                    <Text style={[styles.driverPreviewMeta, { color: c.textSecondary }]}>{`${t("journeys.trailer_number")}: ${form.trailerNumber}`}</Text>
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}

          {stepKey === "documents" ? (
            <View style={[styles.stepCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
              <View style={styles.stepCardHeader}>
                <FileText size={18} color={c.primary} strokeWidth={2.2} />
                <View style={styles.stepCardCopy}>
                  <Text style={[styles.stepCardTitle, { color: c.textPrimary }]}>{t("journeys.add.steps.documents")}</Text>
                  <Text style={[styles.stepCardSubtitle, { color: c.textSecondary }]}>{t("journeys.add.step_hints.documents")}</Text>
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
            <View style={styles.confirmWrap}>
              <View style={[styles.heroConfirmCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}> 
                <View style={styles.confirmHeroTop}>
                  <View style={[styles.confirmHeroBadge, { backgroundColor: c.primary + "18" }]}> 
                    <ShieldCheck size={20} color={c.primary} strokeWidth={2.2} />
                  </View>
                  <Text style={[styles.confirmHeroTitle, { color: c.textPrimary }]}>{t("journeys.add.confirm.title")}</Text>
                </View>
                <Text style={[styles.confirmHeroText, { color: c.textSecondary }]}>{t("journeys.add.confirm.subtitle")}</Text>
              </View>

              {summaryCards.map(({ key, icon: Icon, title, lines }) => (
                <View key={key} style={[styles.summaryCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}> 
                  <View style={styles.summaryHeader}>
                    <View style={[styles.summaryIconWrap, { backgroundColor: c.primary + "18" }]}> 
                      <Icon size={18} color={c.primary} strokeWidth={2.1} />
                    </View>
                    <Text style={[styles.summaryTitle, { color: c.textPrimary }]}>{title}</Text>
                  </View>
                  {lines.map((line, index) => (
                    <Text key={`${key}-${index}`} style={[styles.summaryLine, { color: index === 0 ? c.textPrimary : c.textSecondary }]}>
                      {line}
                    </Text>
                  ))}
                </View>
              ))}
            </View>
          ) : null}

          {formError ? (
            <View style={[styles.errorBox, { backgroundColor: c.dangerLight }]}> 
              <Text style={[styles.errorText, { color: c.danger }]}>{formError}</Text>
            </View>
          ) : null}

          <View style={styles.actionRow}>
            {currentStep > 0 ? (
              <TouchableOpacity activeOpacity={0.9} onPress={handlePreviousStep} style={[styles.secondaryActionButton, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFFFFF" }]}> 
                <ChevronLeft size={18} color={c.textPrimary} strokeWidth={2.2} />
                <Text style={[styles.secondaryActionText, { color: c.textPrimary }]}>{t("journeys.add.previous")}</Text>
              </TouchableOpacity>
            ) : <View style={styles.actionSpacer} />}

            {currentStep < STEPS.length - 1 ? (
              <TouchableOpacity activeOpacity={0.9} onPress={handleNextStep} style={[styles.primaryActionButton, { backgroundColor: c.primary }]}> 
                <Text style={styles.primaryActionText}>{t("journeys.add.next")}</Text>
                <ArrowRight size={18} color="#FFFFFF" strokeWidth={2.2} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={handleSaveJourney}
                disabled={saving}
                style={[styles.primaryActionButton, { backgroundColor: c.primary, opacity: saving ? 0.7 : 1 }]}
              >
                <Text style={styles.primaryActionText}>{t("journeys.add.save")}</Text>
                <CheckCircle2 size={18} color="#FFFFFF" strokeWidth={2.2} />
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={isDriverPickerOpen} animationType="slide" transparent onRequestClose={() => setIsDriverPickerOpen(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setIsDriverPickerOpen(false)}>
          <Pressable style={[styles.driverPickerCard, { backgroundColor: isDark ? c.surface : "#FFFFFF" }]} onPress={() => undefined}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleWrap}>
                <Text style={[styles.modalTitle, { color: c.textPrimary }]}>{t("journeys.add.select_driver")}</Text>
                <Text style={[styles.modalSubtitle, { color: c.textSecondary }]}>{t("journeys.add.select_driver_subtitle")}</Text>
              </View>
              <TouchableOpacity onPress={() => setIsDriverPickerOpen(false)} activeOpacity={0.8} style={[styles.closeButton, { backgroundColor: c.surfaceMuted }]}> 
                <X size={18} color={c.textPrimary} strokeWidth={2.2} />
              </TouchableOpacity>
            </View>

            <View style={[styles.searchBar, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}> 
              <Search size={16} color={c.textMuted} strokeWidth={2} />
              <TextInput
                value={driverSearch}
                onChangeText={setDriverSearch}
                placeholder={t("journeys.add.search_driver_placeholder")}
                placeholderTextColor={c.textMuted}
                style={[styles.searchInput, { color: c.textPrimary }]}
              />
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.driverList}>
              {vehiclesLoading ? (
                <Text style={[styles.driverMeta, { color: c.textMuted, textAlign: "center", paddingVertical: 20 }]}>
                  Loading vehicles…
                </Text>
              ) : filteredVehicles.length === 0 ? (
                <Text style={[styles.driverMeta, { color: c.textMuted, textAlign: "center", paddingVertical: 20 }]}>
                  {t("journeys.add.no_dispatch_vehicles")}
                </Text>
              ) : (
                filteredVehicles.map((vehicle) => {
                  const driver = vehicle.currentDriver;
                  const subtitle = driver
                    ? `${vehicle.code}${vehicle.horse?.plateNumber ? ` · ${vehicle.horse.plateNumber}` : ""}${vehicle.trailer?.plateNumber ? ` · ${vehicle.trailer.plateNumber}` : ""}`
                    : vehicle.code;
                  return (
                    <TouchableOpacity
                      key={vehicle.id}
                      activeOpacity={0.86}
                      onPress={() => handleSelectVehicle(vehicle)}
                      style={[styles.driverRow, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                    >
                      <View style={[styles.driverAvatar, { backgroundColor: c.primary + "18" }]}>
                        <UserRound size={18} color={c.primary} strokeWidth={2} />
                      </View>
                      <View style={styles.driverRowCopy}>
                        <Text style={[styles.driverName, { color: c.textPrimary }]}>
                          {driver?.fullName ?? "—"}
                        </Text>
                        <Text style={[styles.driverMeta, { color: c.textSecondary }]} numberOfLines={2}>
                          {subtitle}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>

            <TouchableOpacity activeOpacity={0.9} onPress={handleOpenAddDriverScreen} style={[styles.secondaryButton, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}> 
              <Plus size={16} color={c.primary} strokeWidth={2.3} />
              <Text style={[styles.secondaryButtonText, { color: c.primary }]}>{t("journeys.add.add_driver_screen")}</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      <LocationSearchModal
        visible={locationTarget !== null}
        title={locationTarget === "to" ? t("journeys.to") : t("journeys.from")}
        onClose={() => setLocationTarget(null)}
        onSelect={(place) => {
          const label = place.placeName;
          setForm((current) =>
            locationTarget === "to"
              ? { ...current, to: label, toPlaceId: place.id }
              : { ...current, from: label, fromPlaceId: place.id },
          );
          setLocationTarget(null);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  kav: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 36,
    gap: 16,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCopy: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 24,
    fontFamily: "Poppins-Bold",
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: "SpaceGrotesk-Regular",
  },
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
  routeDistanceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  stepperRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  stepItem: {
    flex: 1,
    alignItems: "center",
    gap: 8,
  },
  stepBullet: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  stepBulletText: {
    fontSize: 12,
    fontFamily: "Poppins-SemiBold",
  },
  stepLabel: {
    fontSize: 11,
    textAlign: "center",
    fontFamily: "SpaceGrotesk-Medium",
  },
  stepCard: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
    gap: 16,
  },
  stepCardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  stepCardCopy: {
    flex: 1,
    gap: 3,
  },
  stepCardTitle: {
    fontSize: 18,
    fontFamily: "Poppins-SemiBold",
  },
  stepCardSubtitle: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: "SpaceGrotesk-Regular",
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Medium",
  },
  fieldHint: {
    fontSize: 11,
    lineHeight: 16,
    fontFamily: "SpaceGrotesk-Regular",
    marginTop: 2,
  },
  twoColumnRow: {
    flexDirection: "row",
    gap: 12,
  },
  fieldColumn: {
    flex: 1,
    gap: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Regular",
  },
  selectorLikeInput: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
  },
  selectorInputText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Regular",
    lineHeight: 20,
  },
  textArea: {
    minHeight: 96,
  },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  dateButtonText: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Regular",
  },
  pickerWrap: {
    borderWidth: 1,
    borderRadius: 18,
    overflow: "hidden",
  },
  selectorButton: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  selectorLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  selectorCopy: {
    flex: 1,
    gap: 2,
  },
  selectorTitle: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Medium",
  },
  selectorSubtitle: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Regular",
  },
  driverPreviewCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  driverPreviewBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  driverPreviewCopy: {
    flex: 1,
    gap: 4,
  },
  driverPreviewName: {
    fontSize: 15,
    fontFamily: "Poppins-SemiBold",
  },
  driverPreviewMeta: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Regular",
  },
  errorBox: {
    borderRadius: 14,
    padding: 12,
  },
  errorText: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Medium",
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  actionSpacer: {
    flex: 1,
  },
  secondaryActionButton: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  secondaryActionText: {
    fontSize: 14,
    fontFamily: "Poppins-SemiBold",
  },
  primaryActionButton: {
    flex: 1.2,
    borderRadius: 18,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryActionText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "Poppins-SemiBold",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(10,14,24,0.55)",
    justifyContent: "flex-end",
  },
  driverPickerCard: {
    height: "75%",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 18,
  },
  modalTitleWrap: {
    flex: 1,
    gap: 4,
  },
  modalTitle: {
    fontSize: 22,
    fontFamily: "Poppins-SemiBold",
  },
  modalSubtitle: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: "SpaceGrotesk-Regular",
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBar: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Regular",
  },
  driverList: {
    flexGrow: 1,
    gap: 10,
    paddingBottom: 16,
  },
  driverRow: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  driverAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  driverRowCopy: {
    flex: 1,
    gap: 3,
  },
  driverName: {
    fontSize: 14,
    fontFamily: "Poppins-SemiBold",
  },
  driverMeta: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Regular",
  },
  secondaryButton: {
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  secondaryButtonText: {
    fontSize: 14,
    fontFamily: "Poppins-SemiBold",
  },
  confirmWrap: {
    gap: 14,
  },
  heroConfirmCard: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
    gap: 12,
  },
  confirmHeroTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  confirmHeroBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmHeroTitle: {
    fontSize: 18,
    fontFamily: "Poppins-SemiBold",
  },
  confirmHeroText: {
    fontSize: 13,
    lineHeight: 20,
    fontFamily: "SpaceGrotesk-Regular",
  },
  summaryCard: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 16,
    gap: 10,
  },
  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  summaryIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryTitle: {
    fontSize: 15,
    fontFamily: "Poppins-SemiBold",
  },
  summaryLine: {
    fontSize: 13,
    lineHeight: 19,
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
});