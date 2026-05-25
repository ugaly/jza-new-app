import { resolveUrl } from "@/api/config";
import {
  createJourneyPaymentInstallment,
  createJourneyExpense,
  createJourneyFuelFilling,
  formatMoney,
  getJourney,
  getJourneyHistory,
  getJourneyRoundTrip,
  getReturnLegStatusBlockReason,
  hasReturnLegSummary,
  journeyDateToListDatePart,
  updateJourneyStatus,
  uploadJourneyDocuments,
  type JourneyDocumentResponse,
  type JourneyExpenseResponse,
  type JourneyFuelFillingResponse,
  type JourneyHistoryResponse,
  type JourneyPaymentSummaryResponse,
  type JourneyResponse,
  type JourneyRoundTripResponse,
  type JourneyStatusApi,
} from "@/api/journeys";
import { getVehicle } from "@/api/vehicles";
import type { FileEntry } from "@/api/register-driver";
import AuthImage from "@/components/AuthImage";
import FilePreviewModal from "@/components/FilePreviewModal";
import JourneyFinanceNotchCard from "@/components/JourneyFinanceNotchCard";
import ImagePreviewModal from "@/components/ImagePreviewModal";
import { useApiError } from "@/context/ApiErrorContext";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import { formatTzsAmountInput, parseFormattedAmount } from "@/lib/amount";
import { computeJourneyFinance, formatCompactJourneyId } from "@/lib/computeJourneyFinance";
import { shareJourneySummaryPdf } from "@/lib/exportJourneySummaryPdf";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
    ArrowLeft,
    ArrowRightLeft,
    Banknote,
    CalendarRange,
    CircleDollarSign,
    Clock,
    Droplets,
    FileText,
    History,
    Map,
    MapPin,
    Package,
    Plus,
    Receipt,
    Truck,
    UserRound,
    X,
} from "lucide-react-native";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { type Dispatch, type SetStateAction, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Animated,
    Dimensions,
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
import PagerView from "react-native-pager-view";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

type JourneyTripType = "go" | "return";

type Journey = {
  id: string;
  title: string;
  from: string;
  to: string;
  status: "active" | "completed";
  tripType: JourneyTripType;
  startDate: string;
  driverName: string;
  horseNumber: string;
  trailerNumber: string;
  load: string;
  estimatedKm: string;
  estimatedLitres: string;
  price: string;
  returnPrice?: string;
  note: string;
};

type ExpenseItem = {
  id: string;
  type: string;
  amount: string;
  note: string;
  files: string[];
};

type FuelItem = {
  id: string;
  litres: string;
  place: string;
  description: string;
  filledFor: JourneyTripType;
  files: string[];
};

type PaymentItem = {
  id: string;
  occurredOn: JourneyTripType;
  amount: string;
  paidAt: string;
  description: string;
  referenceNumber: string;
  file: string | null;
};

type RowDetailKind = "expense" | "fuel" | "payment";
type RowDetailPayload = {
  kind: RowDetailKind;
  title: string;
  amount?: string;
  subtitle?: string;
  note?: string;
  reference?: string;
};

const PAGES = ["overview", "expenses", "fuel", "payments", "return"] as const;

/** Status transitions exposed in UI — exclude DRAFT per product rules */
const WORKFLOW_STATUSES: JourneyStatusApi[] = ["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"];

function statusBadgeTone(status: JourneyStatusApi, primary: string): { bg: string; fg: string } {
  switch (status) {
    case "COMPLETED":
      return { bg: "#22C55E22", fg: "#16A34A" };
    case "IN_PROGRESS":
      return { bg: "#F9731622", fg: primary };
    case "SCHEDULED":
      return { bg: "#3B82F622", fg: "#2563EB" };
    case "CANCELLED":
      return { bg: "#EF444422", fg: "#DC2626" };
    default:
      return { bg: "#64748B22", fg: "#64748B" };
  }
}

const JOURNEY_SCREEN_W = Dimensions.get("window").width;
const JOURNEY_H_PAD = 20;
const journeyTabWidth = (JOURNEY_SCREEN_W - JOURNEY_H_PAD * 2) / PAGES.length;

const FALLBACK_JOURNEY: Journey = {
  id: "JRNY-00000",
  title: "Journey",
  from: "-",
  to: "-",
  status: "active",
  tripType: "go",
  startDate: "2026-04-26",
  driverName: "-",
  horseNumber: "-",
  trailerNumber: "-",
  load: "-",
  estimatedKm: "-",
  estimatedLitres: "-",
  price: "-",
  note: "-",
};

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${String(date.getDate()).padStart(2, "0")} ${monthNames[date.getMonth()]} ${date.getFullYear()}`;
}

function formatIsoDateDisplay(iso: string | null | undefined) {
  if (iso == null || String(iso).trim() === "") return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return String(iso);
  }
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${String(date.getDate()).padStart(2, "0")} ${monthNames[date.getMonth()]} ${date.getFullYear()}`;
}

function formatIsoDateTimeDisplay(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isJourneyImageUrl(url: string): boolean {
  return /\.(jpe?g|png|gif|webp)$/i.test(url);
}

function extractUrlsFromUnknownFiles(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const urls: string[] = [];
  for (const item of raw) {
    if (typeof item === "string" && item.trim()) {
      urls.push(item.trim());
      continue;
    }
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const candidate =
      rec.url ??
      rec.fileUrl ??
      rec.path ??
      rec.filePath ??
      rec.downloadUrl;
    if (typeof candidate === "string" && candidate.trim()) {
      urls.push(candidate.trim());
    }
  }
  return urls;
}

function mapJourneyExpenseItems(apiLeg: JourneyResponse | null, fallbackNote: string): ExpenseItem[] {
  const raw = apiLeg?.expenses ?? [];
  return raw.map((x: JourneyExpenseResponse) => ({
    id: x.id,
    type: x.expenseType,
    amount: formatMoney(x.amount),
    note: x.description?.trim() || fallbackNote,
    files: extractUrlsFromUnknownFiles(
      (x as unknown as Record<string, unknown>).files ??
        (x as unknown as Record<string, unknown>).documents ??
        (x as unknown as Record<string, unknown>).attachments,
    ),
  }));
}

function mapJourneyFuelItems(apiLeg: JourneyResponse | null, fallbackDescription: string): FuelItem[] {
  const raw = apiLeg?.fuelFillings ?? [];
  return raw.map((x: JourneyFuelFillingResponse) => ({
    id: x.id,
    litres: `${x.litres}`,
    place: x.placeFilled,
    description: x.description?.trim() || fallbackDescription,
    filledFor: x.occurredOn === "RETURN" ? "return" : "go",
    files: extractUrlsFromUnknownFiles(
      (x as unknown as Record<string, unknown>).files ??
        (x as unknown as Record<string, unknown>).documents ??
        (x as unknown as Record<string, unknown>).attachments,
    ),
  }));
}

function mapJourneyPaymentItems(
  summary: JourneyPaymentSummaryResponse | undefined,
  fallbackDescription: string,
): PaymentItem[] {
  if (!summary) return [];
  const goItems = (summary.go ?? []).map((x) => ({
    id: x.id,
    occurredOn: "go" as const,
    amount: formatMoney(x.amount),
    paidAt: formatIsoDateTimeDisplay(x.paidAt),
    description: x.description?.trim() || fallbackDescription,
    referenceNumber: x.referenceNumber?.trim() || "—",
    file: x.documentUrl?.trim() || null,
    sortAt: x.paidAt,
  }));
  const returnItems = (summary.return ?? []).map((x) => ({
    id: x.id,
    occurredOn: "return" as const,
    amount: formatMoney(x.amount),
    paidAt: formatIsoDateTimeDisplay(x.paidAt),
    description: x.description?.trim() || fallbackDescription,
    referenceNumber: x.referenceNumber?.trim() || "—",
    file: x.documentUrl?.trim() || null,
    sortAt: x.paidAt,
  }));
  return [...goItems, ...returnItems]
    .sort((a, b) => (a.sortAt < b.sortAt ? 1 : -1))
    .map(({ sortAt: _sortAt, ...rest }) => rest);
}

type JourneyThemeColors = ReturnType<typeof useTheme>["colors"];

function JourneyDocumentCard({
  doc,
  c,
  isDark,
  onImagePress,
  onFilePress,
}: {
  doc: JourneyDocumentResponse;
  c: JourneyThemeColors;
  isDark: boolean;
  onImagePress: (images: string[], index: number) => void;
  onFilePress: (resolvedUrl: string) => void;
}) {
  const resolveOne = (raw: string) => resolveUrl(raw) ?? raw;
  const entries = doc.files;
  const imageEntries = entries.filter((e) => isJourneyImageUrl(e.url));
  const imageResolvedList = imageEntries.map((e) => resolveOne(e.url));
  let imgCounter = 0;
  const galleryIndexAt = entries.map((e) => {
    if (!isJourneyImageUrl(e.url)) return -1;
    const gi = imgCounter;
    imgCounter += 1;
    return gi;
  });

  return (
    <View
      style={[
        styles.journeyDocCard,
        { backgroundColor: isDark ? c.surface : "#FFF", borderColor: c.border },
      ]}
    >
      <View style={styles.journeyDocHeader}>
        <View style={[styles.journeyDocIconBox, { backgroundColor: "#3B82F618" }]}>
          <FileText size={16} color="#3B82F6" strokeWidth={2} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.journeyDocName, { color: c.textPrimary }]}>{doc.name}</Text>
          <Text style={[styles.journeyDocCount, { color: c.textMuted }]}>
            {entries.length} file{entries.length !== 1 ? "s" : ""}
          </Text>
        </View>
      </View>

      {entries.length > 0 ? (
        <View style={styles.journeyThumbRow}>
          {entries.map((e, i) => {
            const resolved = resolveOne(e.url);
            if (isJourneyImageUrl(e.url)) {
              const gi = galleryIndexAt[i]!;
              const uri = resolved;
              return (
                <View key={e.id} style={styles.journeyThumbWrapOuter}>
                  <TouchableOpacity
                    onPress={() => onImagePress(imageResolvedList, gi)}
                    activeOpacity={0.82}
                    style={styles.journeyThumbWrap}
                  >
                    <AuthImage source={{ uri }} style={styles.journeyThumb} contentFit="cover" />
                    {imageEntries.length > 3 && gi === 2 ? (
                      <View style={styles.journeyThumbMore}>
                        <Text style={styles.journeyThumbMoreText}>+{imageEntries.length - 2}</Text>
                      </View>
                    ) : null}
                  </TouchableOpacity>
                </View>
              );
            }
            return (
              <View key={e.id} style={styles.journeyThumbWrapOuter}>
                <TouchableOpacity
                  onPress={() => onFilePress(resolved)}
                  activeOpacity={0.82}
                  style={[styles.journeyFileThumb, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                >
                  <FileText size={24} color="#3B82F6" strokeWidth={2} />
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

function mapApiToJourney(j: JourneyResponse): Journey {
  const datePart = journeyDateToListDatePart(j.journeyDate);
  return {
    id: j.id,
    title: j.name,
    from: j.fromLocation,
    to: j.toLocation,
    status: j.status === "COMPLETED" ? "completed" : "active",
    tripType: j.tripType === "RETURN" ? "return" : "go",
    startDate: datePart,
    driverName: j.assignedDriverName,
    horseNumber: j.vehicleCode,
    trailerNumber: "—",
    load: j.loadDescription?.trim() || "—",
    estimatedKm: j.estimatedKm != null ? `${j.estimatedKm}` : "—",
    estimatedLitres: j.estimatedLitres != null ? `${j.estimatedLitres}` : "—",
    price: formatMoney(j.price),
    returnPrice: j.returnPrice != null ? formatMoney(j.returnPrice) : undefined,
    note: j.details?.trim() || "—",
  };
}

export default function JourneyDetailsScreen() {
  const router = useRouter();
  const pagerRef = useRef<PagerView>(null);
  const params = useLocalSearchParams<{ journey?: string; journeyId?: string | string[] }>();
  const rawJourney = params.journey;
  const journeyIdRaw = params.journeyId;
  const journeyId = typeof journeyIdRaw === "string" ? journeyIdRaw : journeyIdRaw?.[0];
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const c = colors;
  const { showApiError } = useApiError();

  const [pageIndex, setPageIndex] = useState(0);
  const [apiLeg, setApiLeg] = useState<JourneyResponse | null>(null);
  const [roundTrip, setRoundTrip] = useState<JourneyRoundTripResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [expenseType, setExpenseType] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseNote, setExpenseNote] = useState("");
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [expenseReference, setExpenseReference] = useState("");
  const [expenseFiles, setExpenseFiles] = useState<FileEntry[]>([]);
  const [expenseSaving, setExpenseSaving] = useState(false);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [isFuelModalOpen, setIsFuelModalOpen] = useState(false);
  const [fuelLitres, setFuelLitres] = useState("");
  const [fuelPlace, setFuelPlace] = useState("");
  const [fuelDescription, setFuelDescription] = useState("");
  const [fuelReference, setFuelReference] = useState("");
  const [fuelFiles, setFuelFiles] = useState<FileEntry[]>([]);
  const [fuelSaving, setFuelSaving] = useState(false);
  const [fuelFilledFor, setFuelFilledFor] = useState<JourneyTripType>("go");
  const [fuelItems, setFuelItems] = useState<FuelItem[]>([]);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentOccurredOn, setPaymentOccurredOn] = useState<JourneyTripType>("go");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentPaidAt, setPaymentPaidAt] = useState("");
  const [paymentDescription, setPaymentDescription] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentFile, setPaymentFile] = useState<FileEntry | null>(null);
  const [paymentSaving, setPaymentSaving] = useState(false);
  const [paymentItems, setPaymentItems] = useState<PaymentItem[]>([]);
  const [paymentListStage, setPaymentListStage] = useState<JourneyTripType>("go");
  const [fuelListStage, setFuelListStage] = useState<JourneyTripType>("go");
  const [rowDetail, setRowDetail] = useState<RowDetailPayload | null>(null);
  const [attachmentBrowser, setAttachmentBrowser] = useState<{ files: string[]; index: number } | null>(null);
  const [docModalVisible, setDocModalVisible] = useState(false);
  /** Journey row id to attach uploads (`go` vs `return` leg). Set when opening the add-document modal. */
  const [docUploadJourneyId, setDocUploadJourneyId] = useState<string | null>(null);
  const [newDocName, setNewDocName] = useState("");
  const [newDocFiles, setNewDocFiles] = useState<FileEntry[]>([]);
  const [docUploading, setDocUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<{ images: string[]; index: number } | null>(null);
  /** Trailer plate for the return leg’s vehicle (fleet API) */
  const [returnLegTrailerPlate, setReturnLegTrailerPlate] = useState<string | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRows, setHistoryRows] = useState<JourneyHistoryResponse[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [financeOpen, setFinanceOpen] = useState(false);
  const [pdfSharing, setPdfSharing] = useState(false);

  const pagerIndicatorX = useRef(new Animated.Value(0)).current;

  const apiStatusLabel = useCallback(
    (s: JourneyStatusApi) => t(`journey_details.api_status.${s}`),
    [t],
  );

  useEffect(() => {
    Animated.spring(pagerIndicatorX, {
      toValue: pageIndex * journeyTabWidth,
      useNativeDriver: true,
      tension: 120,
      friction: 10,
    }).start();
  }, [pageIndex, pagerIndicatorX]);

  const legacyParsed = useMemo(() => {
    if (typeof rawJourney !== "string") {
      return null;
    }
    try {
      return JSON.parse(rawJourney) as Journey;
    } catch {
      return null;
    }
  }, [rawJourney]);

  const reloadJourneyDetail = useCallback(async () => {
    if (!journeyId || legacyParsed) return;
    const res = await getJourney(journeyId);
    if (!res.success) return;
    setApiLeg(res.data);
    const goIdForRound =
      res.data.tripType === "GO" ? res.data.id : res.data.parentJourneyId;
    if (goIdForRound) {
      const rt = await getJourneyRoundTrip(goIdForRound);
      if (rt.success) setRoundTrip(rt.data);
      else setRoundTrip(null);
    } else {
      setRoundTrip(null);
    }
  }, [journeyId, legacyParsed]);

  const openHistoryModalFor = useCallback(
    async (forJourneyId: string) => {
      if (!forJourneyId || legacyParsed) return;
      setHistoryOpen(true);
      setHistoryLoading(true);
      const res = await getJourneyHistory(forJourneyId);
      setHistoryLoading(false);
      if (!res.success) {
        showApiError(res.error);
        setHistoryRows([]);
        return;
      }
      setHistoryRows(res.data);
    },
    [legacyParsed, showApiError],
  );

  /** Overview tab — **go** journey only */
  const handleSetGoWorkflowStatus = useCallback(
    async (target: JourneyStatusApi) => {
      if (!apiLeg || apiLeg.tripType !== "GO" || legacyParsed || statusBusy) return;
      if (apiLeg.status === target) return;
      if (target === "DRAFT") return;
      setStatusBusy(true);
      const res = await updateJourneyStatus(apiLeg.id, { status: target });
      setStatusBusy(false);
      if (!res.success) {
        showApiError(res.error);
        return;
      }
      await reloadJourneyDetail();
    },
    [apiLeg, legacyParsed, statusBusy, showApiError, reloadJourneyDetail],
  );

  useFocusEffect(
    useCallback(() => {
      if (legacyParsed) {
        setDetailLoading(false);
        setApiLeg(null);
        setRoundTrip(null);
        return;
      }
      if (!journeyId) {
        setDetailLoading(false);
        setApiLeg(null);
        setRoundTrip(null);
        return;
      }
      let cancelled = false;
      setDetailLoading(true);
      setApiLeg(null);
      setRoundTrip(null);
      void (async () => {
        const res = await getJourney(journeyId);
        if (cancelled) return;
        if (!res.success) {
          showApiError(res.error);
          setDetailLoading(false);
          return;
        }
        setApiLeg(res.data);
        const goIdForRound =
          res.data.tripType === "GO" ? res.data.id : res.data.parentJourneyId;
        if (goIdForRound) {
          const rt = await getJourneyRoundTrip(goIdForRound);
          if (!cancelled && rt.success) setRoundTrip(rt.data);
          else if (!cancelled) setRoundTrip(null);
        } else if (!cancelled) setRoundTrip(null);
        if (!cancelled) setDetailLoading(false);
      })();
      return () => {
        cancelled = true;
      };
    }, [journeyId, legacyParsed, showApiError]),
  );

  const journey = useMemo(() => {
    if (apiLeg) {
      return mapApiToJourney(apiLeg);
    }
    if (legacyParsed) {
      return legacyParsed;
    }
    return FALLBACK_JOURNEY;
  }, [apiLeg, legacyParsed]);

  useEffect(() => {
    setExpenses(mapJourneyExpenseItems(apiLeg, t("journey_details.expenses.default_note")));
    setFuelItems(mapJourneyFuelItems(apiLeg, t("journey_details.fuel.default_description")));
    setPaymentItems(mapJourneyPaymentItems(apiLeg?.journeyPayments, t("journey_details.payments.default_description")));
  }, [apiLeg, t]);

  /** Full return row from round-trip API, or the current row when viewing a RETURN journey */
  const effectiveReturnLeg = useMemo(() => {
    if (roundTrip?.returnLeg) return roundTrip.returnLeg;
    if (apiLeg?.tripType === "RETURN") return apiLeg;
    return null;
  }, [roundTrip?.returnLeg, apiLeg]);

  /** Trip reference rows: always show both slots (— when unknown); not tied to return tab only */
  const goTripReferenceId = useMemo(() => {
    if (!apiLeg || legacyParsed) return null;
    return apiLeg.tripType === "GO" ? apiLeg.id : apiLeg.parentJourneyId ?? null;
  }, [apiLeg, legacyParsed]);

  const returnTripReferenceId = useMemo(() => {
    if (!apiLeg || legacyParsed) return null;
    return effectiveReturnLeg?.id ?? null;
  }, [apiLeg, legacyParsed, effectiveReturnLeg]);

  const financeSummary = useMemo(
    () => (legacyParsed ? null : computeJourneyFinance(roundTrip, apiLeg)),
    [roundTrip, apiLeg, legacyParsed],
  );

  const headerJourneyId = goTripReferenceId ?? journey.id;

  const handleShareFinancePdf = useCallback(async () => {
    if (!financeSummary || pdfSharing) return;
    setPdfSharing(true);
    try {
      await shareJourneySummaryPdf(financeSummary, t);
    } catch {
      showApiError(t("journey_details.finance_summary.share_pdf"));
    } finally {
      setPdfSharing(false);
    }
  }, [financeSummary, pdfSharing, t, showApiError]);

  useEffect(() => {
    const vid = effectiveReturnLeg?.vehicleId;
    if (!vid) {
      setReturnLegTrailerPlate(null);
      return;
    }
    let cancelled = false;
    void getVehicle(vid).then((res) => {
      if (cancelled || !res.success) return;
      const plate = res.data.trailer?.plateNumber?.trim();
      setReturnLegTrailerPlate(plate ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [effectiveReturnLeg?.vehicleId]);

  const showAddReturnCta =
    apiLeg?.tripType === "GO" &&
    !legacyParsed &&
    roundTrip?.returnLeg == null &&
    !hasReturnLegSummary(apiLeg);

  /** Return tab — status actions for the return leg row */
  const handleSetReturnLegWorkflowStatus = useCallback(
    async (target: JourneyStatusApi) => {
      if (!effectiveReturnLeg || legacyParsed || statusBusy) return;
      if (effectiveReturnLeg.status === target) return;
      if (target === "DRAFT") return;
      const parentGo = roundTrip?.go;
      if (effectiveReturnLeg.tripType === "RETURN" && parentGo) {
        const blockKey = getReturnLegStatusBlockReason(effectiveReturnLeg, parentGo, target);
        if (blockKey) {
          Alert.alert(t("journey_details.status_block.alert_title"), t(`journey_details.status_block.${blockKey}`));
          return;
        }
      }
      setStatusBusy(true);
      const res = await updateJourneyStatus(effectiveReturnLeg.id, { status: target });
      setStatusBusy(false);
      if (!res.success) {
        showApiError(res.error);
        return;
      }
      await reloadJourneyDetail();
    },
    [effectiveReturnLeg, legacyParsed, statusBusy, roundTrip?.go, t, showApiError, reloadJourneyDetail],
  );

  const returnLegInfoRows = useMemo(() => {
    if (!effectiveReturnLeg) {
      return [];
    }
    const r = effectiveReturnLeg;
    const rows: { key: string; label: string; value: string; icon: typeof MapPin }[] = [
      {
        key: "date",
        label: t("journeys.date"),
        value: formatIsoDateDisplay(r.journeyDate),
        icon: CalendarRange,
      },
      {
        key: "status",
        label: t("journey_details.return.field_status"),
        value: apiStatusLabel(r.status),
        icon: Receipt,
      },
    ];
    if (r.arrivalAt) {
      rows.push({
        key: "arrival",
        label: t("journey_details.return.field_arrival"),
        value: formatIsoDateTimeDisplay(r.arrivalAt),
        icon: Clock,
      });
    }
    rows.push({
      key: "return_price",
      label: t("journeys.return_add.return_price"),
      value: formatMoney(r.price),
      icon: CircleDollarSign,
    });
    if (roundTrip?.go?.price != null) {
      rows.push({
        key: "go_price",
        label: t("journeys.price"),
        value: formatMoney(roundTrip.go.price),
        icon: Banknote,
      });
    }
    if (r.returnPrice != null) {
      rows.push({
        key: "optional_fee",
        label: t("journey_details.return.optional_fee_label"),
        value: formatMoney(r.returnPrice),
        icon: Banknote,
      });
    }
    rows.push(
      {
        key: "load",
        label: t("journeys.load"),
        value: r.loadDescription?.trim() || "—",
        icon: Package,
      },
      {
        key: "km",
        label: t("journeys.estimated_km"),
        value: r.estimatedKm != null ? `${r.estimatedKm}` : "—",
        icon: Map,
      },
      {
        key: "litres",
        label: t("journeys.estimated_litres"),
        value: r.estimatedLitres != null ? `${r.estimatedLitres}` : "—",
        icon: Droplets,
      },
      {
        key: "driver",
        label: t("journeys.driver"),
        value: r.assignedDriverName,
        icon: UserRound,
      },
      {
        key: "horse",
        label: t("journey_details.return.field_horse"),
        value: r.vehicleCode,
        icon: Truck,
      },
      {
        key: "trailer",
        label: t("journey_details.return.field_trailer"),
        value: returnLegTrailerPlate ?? "—",
        icon: ArrowRightLeft,
      },
    );
    return rows;
  }, [effectiveReturnLeg, returnLegTrailerPlate, t, apiStatusLabel, roundTrip?.go?.price]);

  const handlePageChange = (index: number) => {
    setPageIndex(index);
    pagerRef.current?.setPage(index);
  };

  const pickFiles = useCallback(
    async (setter: Dispatch<SetStateAction<FileEntry[]>>) => {
      Alert.alert(t("journeys.add.documents_pick_title"), undefined, [
        {
          text: t("journeys.add.documents_pick_gallery"),
          onPress: () => {
            void (async () => {
              const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync();
              if (!granted) return;
              const res = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ["images"],
                allowsMultipleSelection: true,
                quality: 0.85,
              });
              if (res.canceled) return;
              setter((f) => [
                ...f,
                ...res.assets.map((a) => ({
                  uri: a.uri,
                  name: a.fileName ?? `img-${Date.now()}.jpg`,
                  mimeType: a.mimeType ?? "image/jpeg",
                })),
              ]);
            })();
          },
        },
        {
          text: t("journeys.add.documents_pick_camera"),
          onPress: () => {
            void (async () => {
              const { granted } = await ImagePicker.requestCameraPermissionsAsync();
              if (!granted) return;
              const res = await ImagePicker.launchCameraAsync({ quality: 0.85 });
              if (res.canceled) return;
              const a = res.assets[0];
              setter((f) => [
                ...f,
                { uri: a.uri, name: a.fileName ?? `photo-${Date.now()}.jpg`, mimeType: a.mimeType ?? "image/jpeg" },
              ]);
            })();
          },
        },
        {
          text: t("journeys.add.documents_pick_files"),
          onPress: () => {
            void (async () => {
              const res = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
              if (res.canceled) return;
              setter((f) => [
                ...f,
                ...res.assets.map((a) => ({
                  uri: a.uri,
                  name: a.name,
                  mimeType: a.mimeType ?? "application/octet-stream",
                })),
              ]);
            })();
          },
        },
        { text: t("journeys.add.documents_pick_cancel"), style: "cancel" },
      ]);
    },
    [t],
  );

  const handleAddExpense = async () => {
    if (!apiLeg || legacyParsed || !expenseType.trim() || !expenseAmount.trim() || expenseSaving) return;
    const amount = parseFormattedAmount(expenseAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    setExpenseSaving(true);
    const res = await createJourneyExpense({
      journeyId: apiLeg.id,
      expense: {
        occurredOn: apiLeg.tripType,
        expenseType: expenseType.trim(),
        amount,
        description: expenseNote.trim() || null,
        referenceNumber: expenseReference.trim() || null,
      },
      files: expenseFiles,
    });
    setExpenseSaving(false);
    if (!res.success) {
      showApiError(res.error);
      return;
    }
    setExpenseType("");
    setExpenseAmount("");
    setExpenseNote("");
    setExpenseReference("");
    setExpenseFiles([]);
    setIsExpenseModalOpen(false);
    await reloadJourneyDetail();
  };

  const totalExpensesAmount = useMemo(
    () => expenses.reduce((sum, item) => sum + (parseFormattedAmount(item.amount) || 0), 0),
    [expenses],
  );
  const totalFuelLitres = useMemo(() => fuelItems.reduce((sum, item) => sum + Number(item.litres || 0), 0), [fuelItems]);
  const goFuelLitres = useMemo(
    () => fuelItems.filter((x) => x.filledFor === "go").reduce((sum, item) => sum + Number(item.litres || 0), 0),
    [fuelItems],
  );
  const returnFuelLitres = useMemo(
    () => fuelItems.filter((x) => x.filledFor === "return").reduce((sum, item) => sum + Number(item.litres || 0), 0),
    [fuelItems],
  );
  const filteredPaymentItems = useMemo(
    () => paymentItems.filter((item) => item.occurredOn === paymentListStage),
    [paymentItems, paymentListStage],
  );
  const goLegForPayments = useMemo(
    () => roundTrip?.go ?? (apiLeg?.tripType === "GO" ? apiLeg : null),
    [roundTrip?.go, apiLeg],
  );
  const activePaymentLegSummary = useMemo(() => {
    const payments = apiLeg?.journeyPayments;
    if (paymentListStage === "go") {
      const tripPrice = Number(goLegForPayments?.price) || 0;
      const paid = Number(payments?.totalgo) || 0;
      return { paid, remaining: tripPrice - paid };
    }
    const tripPrice = effectiveReturnLeg ? Number(effectiveReturnLeg.price) || 0 : 0;
    const paid = Number(payments?.totalreturn) || 0;
    return { paid, remaining: tripPrice - paid };
  }, [paymentListStage, goLegForPayments, effectiveReturnLeg, apiLeg?.journeyPayments]);
  const filteredFuelItems = useMemo(
    () => fuelItems.filter((item) => item.filledFor === fuelListStage),
    [fuelItems, fuelListStage],
  );

  const handleAddFuel = async () => {
    if (!apiLeg || legacyParsed || !fuelLitres.trim() || !fuelPlace.trim() || fuelSaving) return;
    const litres = Number(fuelLitres);
    if (!Number.isFinite(litres) || litres <= 0) return;
    setFuelSaving(true);
    const res = await createJourneyFuelFilling({
      journeyId: apiLeg.id,
      fuel: {
        occurredOn: fuelFilledFor === "return" ? "RETURN" : "GO",
        litres,
        placeFilled: fuelPlace.trim(),
        description: fuelDescription.trim() || null,
        referenceNumber: fuelReference.trim() || null,
      },
      files: fuelFiles,
    });
    setFuelSaving(false);
    if (!res.success) {
      showApiError(res.error);
      return;
    }
    setFuelLitres("");
    setFuelPlace("");
    setFuelDescription("");
    setFuelReference("");
    setFuelFiles([]);
    setFuelFilledFor("go");
    setIsFuelModalOpen(false);
    await reloadJourneyDetail();
  };

  const pickSinglePaymentFile = useCallback(async () => {
    Alert.alert(t("journeys.add.documents_pick_title"), undefined, [
      {
        text: t("journeys.add.documents_pick_gallery"),
        onPress: () => {
          void (async () => {
            const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (!granted) return;
            const res = await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ["images"],
              allowsMultipleSelection: false,
              quality: 0.85,
            });
            if (res.canceled || res.assets.length === 0) return;
            const a = res.assets[0];
            setPaymentFile({
              uri: a.uri,
              name: a.fileName ?? `img-${Date.now()}.jpg`,
              mimeType: a.mimeType ?? "image/jpeg",
            });
          })();
        },
      },
      {
        text: t("journeys.add.documents_pick_camera"),
        onPress: () => {
          void (async () => {
            const { granted } = await ImagePicker.requestCameraPermissionsAsync();
            if (!granted) return;
            const res = await ImagePicker.launchCameraAsync({ quality: 0.85 });
            if (res.canceled || res.assets.length === 0) return;
            const a = res.assets[0];
            setPaymentFile({
              uri: a.uri,
              name: a.fileName ?? `photo-${Date.now()}.jpg`,
              mimeType: a.mimeType ?? "image/jpeg",
            });
          })();
        },
      },
      {
        text: t("journeys.add.documents_pick_files"),
        onPress: () => {
          void (async () => {
            const res = await DocumentPicker.getDocumentAsync({ multiple: false, copyToCacheDirectory: true });
            if (res.canceled || res.assets.length === 0) return;
            const a = res.assets[0];
            setPaymentFile({
              uri: a.uri,
              name: a.name,
              mimeType: a.mimeType ?? "application/octet-stream",
            });
          })();
        },
      },
      { text: t("journeys.add.documents_pick_cancel"), style: "cancel" },
    ]);
  }, [t]);

  const handleAddPayment = async () => {
    if (!apiLeg || legacyParsed || paymentSaving) return;
    const amount = parseFormattedAmount(paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    setPaymentSaving(true);
    const res = await createJourneyPaymentInstallment({
      journeyId: apiLeg.id,
      payment: {
        occurredOn: paymentOccurredOn === "return" ? "RETURN" : "GO",
        amount,
        paidAt: paymentPaidAt.trim() || null,
        description: paymentDescription.trim() || null,
        referenceNumber: paymentReference.trim() || null,
      },
      file: paymentFile,
    });
    setPaymentSaving(false);
    if (!res.success) {
      showApiError(res.error);
      return;
    }
    setPaymentOccurredOn("go");
    setPaymentAmount("");
    setPaymentPaidAt("");
    setPaymentDescription("");
    setPaymentReference("");
    setPaymentFile(null);
    setIsPaymentModalOpen(false);
    await reloadJourneyDetail();
  };

  const docUid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

  const pickNewDocGallery = async () => {
    try {
      const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!granted) return;
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        quality: 0.85,
      });
      if (res.canceled) return;
      setNewDocFiles((f) => [
        ...f,
        ...res.assets.map((a) => ({
          uri: a.uri,
          name: a.fileName ?? `img-${docUid()}.jpg`,
          mimeType: a.mimeType ?? "image/jpeg",
        })),
      ]);
    } catch {
      /* ignore */
    }
  };

  const pickNewDocCamera = async () => {
    try {
      const { granted } = await ImagePicker.requestCameraPermissionsAsync();
      if (!granted) return;
      const res = await ImagePicker.launchCameraAsync({ quality: 0.85 });
      if (res.canceled) return;
      const a = res.assets[0];
      setNewDocFiles((f) => [
        ...f,
        { uri: a.uri, name: a.fileName ?? `photo-${docUid()}.jpg`, mimeType: a.mimeType ?? "image/jpeg" },
      ]);
    } catch {
      /* ignore */
    }
  };

  const pickNewDocBrowse = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
      if (res.canceled) return;
      setNewDocFiles((f) => [
        ...f,
        ...res.assets.map((a) => ({
          uri: a.uri,
          name: a.name,
          mimeType: a.mimeType ?? "application/octet-stream",
        })),
      ]);
    } catch {
      /* ignore */
    }
  };

  const showNewDocFilePicker = () => {
    Alert.alert(t("journeys.add.documents_pick_title"), undefined, [
      { text: t("journeys.add.documents_pick_gallery"), onPress: () => void pickNewDocGallery() },
      { text: t("journeys.add.documents_pick_camera"), onPress: () => void pickNewDocCamera() },
      { text: t("journeys.add.documents_pick_files"), onPress: () => void pickNewDocBrowse() },
      { text: t("journeys.add.documents_pick_cancel"), style: "cancel" },
    ]);
  };

  const handleSubmitNewDocuments = async () => {
    const targetId = docUploadJourneyId ?? apiLeg?.id;
    if (!targetId || !newDocName.trim() || newDocFiles.length === 0) {
      return;
    }
    setDocUploading(true);
    const up = await uploadJourneyDocuments({
      journeyId: targetId,
      name: newDocName.trim(),
      files: newDocFiles,
    });
    setDocUploading(false);
    if (!up.success) {
      showApiError(up.error);
      return;
    }
    setDocModalVisible(false);
    setDocUploadJourneyId(null);
    setNewDocName("");
    setNewDocFiles([]);
    await reloadJourneyDetail();
  };

  const closeDocModal = () => {
    setDocModalVisible(false);
    setDocUploadJourneyId(null);
  };

  const infoRows = useMemo(() => {
    if (apiLeg) {
      return [
        { key: "driver", label: t("journeys.driver"), value: apiLeg.assignedDriverName, icon: UserRound },
        { key: "date", label: t("journeys.date"), value: formatIsoDateDisplay(apiLeg.journeyDate), icon: CalendarRange },
        { key: "price", label: t("journeys.price"), value: formatMoney(apiLeg.price), icon: CircleDollarSign },
        { key: "vehicle", label: t("profile.vehicle"), value: apiLeg.vehicleCode, icon: Truck },
        {
          key: "workflow_status",
          label: t("journey_details.field_workflow_status"),
          value: apiStatusLabel(apiLeg.status),
          icon: Receipt,
        },
        {
          key: "trip",
          label: t("journeys.trip_type"),
          value: apiLeg.tripType === "GO" ? "Go" : "Return",
          icon: ArrowRightLeft,
        },
        {
          key: "km",
          label: t("journeys.estimated_km"),
          value: apiLeg.estimatedKm != null ? `${apiLeg.estimatedKm}` : "—",
          icon: Map,
        },
        {
          key: "litres",
          label: t("journeys.estimated_litres"),
          value: apiLeg.estimatedLitres != null ? `${apiLeg.estimatedLitres}` : "—",
          icon: Droplets,
        },
      ];
    }
    return [
      { key: "driver", label: t("journeys.driver"), value: journey.driverName, icon: UserRound },
      { key: "date", label: t("journeys.date"), value: formatDate(journey.startDate), icon: CalendarRange },
      { key: "price", label: t("journeys.price"), value: journey.price, icon: CircleDollarSign },
      { key: "horse", label: t("journeys.horse_number"), value: journey.horseNumber, icon: Truck },
      { key: "trailer", label: t("journeys.trailer_number"), value: journey.trailerNumber, icon: ArrowRightLeft },
      { key: "km", label: t("journeys.estimated_km"), value: journey.estimatedKm, icon: Map },
      { key: "litres", label: t("journeys.estimated_litres"), value: journey.estimatedLitres, icon: Droplets },
    ];
  }, [apiLeg, journey, t, apiStatusLabel]);

  if (!legacyParsed && journeyId && detailLoading) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: c.surface }]} edges={["top"]}>
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 12 }}>
          <ActivityIndicator color={c.primary} size="large" />
          <Text style={{ color: c.textSecondary, fontFamily: "SpaceGrotesk-Regular" }}>{t("journey_details.loading")}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.surface }]} edges={["top"]}>
      <View style={styles.container}>
        <View style={[styles.topSection, { backgroundColor: c.surface }]}>
          <View style={[styles.headerRow, { borderBottomColor: c.border }]}>
            <TouchableOpacity
              activeOpacity={0.86}
              onPress={() => router.back()}
              style={[styles.backButton, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFFFFF" }]}
            >
              <ArrowLeft size={18} color={c.textPrimary} strokeWidth={2.2} />
            </TouchableOpacity>

            <View style={styles.headerCopy}>
              <Text style={[styles.title, { color: c.textPrimary }]} numberOfLines={1}>
                {journey.title}
              </Text>
              <Text style={[styles.subtitle, { color: c.textSecondary }]} numberOfLines={1}>
                {legacyParsed ? journey.id : `${journey.from} → ${journey.to}`}
              </Text>
            </View>

            {!legacyParsed && financeSummary ? (
              <TouchableOpacity
                activeOpacity={0.86}
                onPress={() => setFinanceOpen(true)}
                style={[styles.financeHeaderChip, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFFFFF" }]}
                accessibilityLabel={t("journey_details.finance_summary.title")}
              >
                <Text style={[styles.financeHeaderId, { color: c.textPrimary }]} numberOfLines={1}>
                  {formatCompactJourneyId(headerJourneyId)}
                </Text>
                <CircleDollarSign size={17} color={c.primary} strokeWidth={2.2} />
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={[styles.pagerTabBar, { borderBottomColor: c.border }]}>
            <View style={styles.pagerTabRow}>
              {PAGES.map((page, index) => {
                const selected = index === pageIndex;
                return (
                  <TouchableOpacity
                    key={page}
                    activeOpacity={0.7}
                    onPress={() => handlePageChange(index)}
                    style={styles.pagerTabItem}
                  >
                    <Text
                      style={[
                        styles.pagerTabLabel,
                        { color: selected ? c.primary : c.textMuted },
                      ]}
                      numberOfLines={1}
                    >
                      {t(`journey_details.tabs.${page}`)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Animated.View
              style={[
                styles.pagerTabIndicator,
                {
                  backgroundColor: c.primary,
                  width: journeyTabWidth - 32,
                  transform: [{ translateX: pagerIndicatorX }],
                },
              ]}
            />
          </View>
        </View>

        <PagerView
          ref={pagerRef}
          style={styles.pager}
          initialPage={0}
          onPageSelected={(event) => setPageIndex(event.nativeEvent.position)}
        >
          <ScrollView key="overview" style={styles.page} contentContainerStyle={styles.pageContent} showsVerticalScrollIndicator={false}>
            <View style={[styles.heroCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}> 
              <Text style={[styles.heroEyebrow, { color: c.primary }]}>{t("journey_details.shared_title")}</Text>
              <Text style={[styles.heroRoute, { color: c.textPrimary }]}>{`${journey.from} -> ${journey.to}`}</Text>
              <Text style={[styles.heroText, { color: c.textSecondary }]}>{t("journey_details.shared_subtitle")}</Text>
              {apiLeg ? (
                <View style={[styles.heroStatusBadge, { backgroundColor: statusBadgeTone(apiLeg.status, c.primary).bg }]}>
                  <Text style={[styles.heroStatusBadgeText, { color: statusBadgeTone(apiLeg.status, c.primary).fg }]}>
                    {apiStatusLabel(apiLeg.status)}
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.routeCardWrap}>
              <View style={[styles.routeCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}> 
                <View style={styles.routeRow}>
                  <MapPin size={16} color={c.primary} strokeWidth={2} />
                  <View style={styles.routeCopy}>
                    <Text style={[styles.routeLabel, { color: c.textMuted }]}>{t("journeys.from")}</Text>
                    <Text style={[styles.routeValue, { color: c.textPrimary }]}>{journey.from}</Text>
                  </View>
                </View>
                <View style={[styles.routeDivider, { backgroundColor: c.border }]} />
                <View style={styles.routeRow}>
                  <Truck size={16} color={c.success} strokeWidth={2} />
                  <View style={styles.routeCopy}>
                    <Text style={[styles.routeLabel, { color: c.textMuted }]}>{t("journeys.to")}</Text>
                    <Text style={[styles.routeValue, { color: c.textPrimary }]}>{journey.to}</Text>
                  </View>
                </View>
              </View>
            </View>

            {effectiveReturnLeg ? (
              <View style={[styles.noteCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                <Text style={[styles.noteLabel, { color: c.textMuted }]}>{t("journey_details.return_leg_title")}</Text>
                <Text style={[styles.noteText, { color: c.textSecondary }]}>
                  {effectiveReturnLeg.fromLocation} → {effectiveReturnLeg.toLocation}
                </Text>
                <Text style={[styles.noteText, { color: c.textSecondary, marginTop: 6 }]}>
                  {`${formatIsoDateDisplay(effectiveReturnLeg.journeyDate)} · ${formatMoney(effectiveReturnLeg.price)}`}
                </Text>
              </View>
            ) : null}
            {showAddReturnCta ? (
              <View style={[styles.sharedNotice, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}>
                <FileText size={16} color={c.primary} strokeWidth={2} />
                <Text style={[styles.sharedNoticeText, { color: c.textSecondary }]}>
                  {t("journey_details.return_leg_pending")}
                </Text>
              </View>
            ) : null}

            <View
              style={[
                styles.sectionCard,
                { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border },
              ]}
            >
              <View style={styles.infoGrid}>
                {infoRows.map(({ key, label, value, icon: Icon }) => (
                  <View
                    key={key}
                    style={[
                      styles.infoCard,
                      { backgroundColor: c.surfaceMuted, borderWidth: 0 },
                    ]}
                  >
                    <Icon size={15} color={c.primary} strokeWidth={2} />
                    <Text style={[styles.infoLabel, { color: c.textMuted }]}>{label}</Text>
                    <Text style={[styles.infoValue, { color: c.textPrimary }]}>{value}</Text>
                  </View>
                ))}
              </View>
            </View>

            {apiLeg && !legacyParsed ? (
              <View style={[styles.sectionCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                <View style={styles.sectionHeader}>
                  <Receipt size={18} color={c.primary} strokeWidth={2.2} />
                  <View style={styles.sectionHeaderCopy}>
                    <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>
                      {t("journey_details.trip_reference_title")}
                    </Text>
                    <Text style={[styles.sectionSubtitle, { color: c.textSecondary }]}>
                      {t("journey_details.trip_reference_subtitle")}
                    </Text>
                  </View>
                </View>
                <View style={styles.tripRefRow}>
                  <View style={[styles.tripRefItem, { backgroundColor: c.surfaceMuted }]}>
                    <Text style={[styles.tripIdLabel, { color: c.textMuted }]}>{t("journey_details.ids_go_label")}</Text>
                    <Text selectable style={[styles.tripIdValue, { color: c.textPrimary }]} numberOfLines={1}>
                      {goTripReferenceId ?? "—"}
                    </Text>
                  </View>
                  <View style={[styles.tripRefItem, { backgroundColor: c.surfaceMuted }]}>
                    <Text style={[styles.tripIdLabel, { color: c.textMuted }]}>{t("journey_details.ids_return_label")}</Text>
                    <Text selectable style={[styles.tripIdValue, { color: c.textPrimary }]} numberOfLines={1}>
                      {returnTripReferenceId ?? "—"}
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}

            {apiLeg?.tripType === "GO" ? (
              <View style={[styles.sectionCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                <View style={styles.documentsSectionIntro}>
                  <View style={styles.documentsSectionHeadingRow}>
                    <View style={[styles.documentsAccentBar, { backgroundColor: "#3B82F6" }]} />
                    <Text style={[styles.documentsSectionLabel, { color: c.textMuted }]}>
                      {t("journey_details.documents_go_label")}
                    </Text>
                  </View>
                  <Text style={[styles.sectionSubtitle, { color: c.textSecondary }]}>
                    {t("journey_details.documents_go_subtitle")}
                  </Text>
                </View>

                {apiLeg.documents.length === 0 ? (
                  <View style={styles.documentsEmpty}>
                    <FileText size={44} color={c.textMuted} strokeWidth={1.2} />
                    <Text style={[styles.documentsEmptyText, { color: c.textMuted }]}>
                      {t("journey_details.documents_empty")}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.journeyDocList}>
                    {apiLeg.documents.map((doc) => (
                      <JourneyDocumentCard
                        key={doc.id}
                        doc={doc}
                        c={c}
                        isDark={isDark}
                        onImagePress={(imgs, idx) => setImagePreview({ images: imgs, index: idx })}
                        onFilePress={(url) => setPreviewUrl(url)}
                      />
                    ))}
                  </View>
                )}

                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => {
                    setDocUploadJourneyId(apiLeg.id);
                    setNewDocName("");
                    setNewDocFiles([]);
                    setDocModalVisible(true);
                  }}
                  style={[styles.primaryButton, { backgroundColor: c.primary }]}
                >
                  <Plus size={16} color="#FFFFFF" strokeWidth={2.2} />
                  <Text style={styles.primaryButtonText}>{t("journey_details.documents_add")}</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {effectiveReturnLeg ? (
              <View style={[styles.sectionCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                <View style={styles.documentsSectionIntro}>
                  <View style={styles.documentsSectionHeadingRow}>
                    <View style={[styles.documentsAccentBar, { backgroundColor: "#8B5CF6" }]} />
                    <Text style={[styles.documentsSectionLabel, { color: c.textMuted }]}>
                      {t("journey_details.documents_return_label")}
                    </Text>
                  </View>
                  <Text style={[styles.sectionSubtitle, { color: c.textSecondary }]}>
                    {t("journey_details.documents_return_subtitle")}
                  </Text>
                </View>

                {effectiveReturnLeg.documents.length === 0 ? (
                  <View style={styles.documentsEmpty}>
                    <FileText size={44} color={c.textMuted} strokeWidth={1.2} />
                    <Text style={[styles.documentsEmptyText, { color: c.textMuted }]}>
                      {t("journey_details.documents_empty")}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.journeyDocList}>
                    {effectiveReturnLeg.documents.map((doc) => (
                      <JourneyDocumentCard
                        key={doc.id}
                        doc={doc}
                        c={c}
                        isDark={isDark}
                        onImagePress={(imgs, idx) => setImagePreview({ images: imgs, index: idx })}
                        onFilePress={(url) => setPreviewUrl(url)}
                      />
                    ))}
                  </View>
                )}

                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => {
                    setDocUploadJourneyId(effectiveReturnLeg.id);
                    setNewDocName("");
                    setNewDocFiles([]);
                    setDocModalVisible(true);
                  }}
                  style={[styles.primaryButton, { backgroundColor: c.primary }]}
                >
                  <Plus size={16} color="#FFFFFF" strokeWidth={2.2} />
                  <Text style={styles.primaryButtonText}>{t("journey_details.documents_add")}</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <View style={[styles.noteCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}> 
              <Text style={[styles.noteLabel, { color: c.textMuted }]}>{t("journeys.notes")}</Text>
              <Text style={[styles.noteText, { color: c.textSecondary }]}>{journey.note}</Text>
            </View>

            {apiLeg?.tripType === "GO" && !legacyParsed ? (
              <View style={[styles.sectionCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                <View style={styles.sectionHeader}>
                  <ArrowRightLeft size={18} color={c.primary} strokeWidth={2.2} />
                  <View style={styles.sectionHeaderCopy}>
                    <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>
                      {t("journey_details.workflow_status_title")}
                    </Text>
                    <Text style={[styles.sectionSubtitle, { color: c.textSecondary }]}>
                      {t("journey_details.workflow_status_subtitle_go")}
                    </Text>
                  </View>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.statusChipScroll}
                >
                  {WORKFLOW_STATUSES.map((st) => {
                    const isCurrent = apiLeg.status === st;
                    return (
                      <TouchableOpacity
                        key={st}
                        activeOpacity={0.85}
                        disabled={statusBusy || isCurrent}
                        onPress={() => void handleSetGoWorkflowStatus(st)}
                        style={[
                          styles.statusChip,
                          {
                            borderColor: isCurrent ? c.primary : c.border,
                            backgroundColor: isCurrent ? c.primary + "22" : isDark ? c.surfaceMuted : "#F8FAFC",
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusChipText,
                            { color: isCurrent ? c.primary : c.textPrimary },
                          ]}
                          numberOfLines={1}
                        >
                          {apiStatusLabel(st)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {statusBusy ? (
                  <ActivityIndicator style={{ marginTop: 8 }} color={c.primary} />
                ) : null}

                <TouchableOpacity
                  activeOpacity={0.86}
                  onPress={() => void openHistoryModalFor(apiLeg.id)}
                  style={[styles.secondaryOutlineButton, { borderColor: c.border }]}
                >
                  <History size={18} color={c.primary} strokeWidth={2} />
                  <Text style={[styles.secondaryOutlineButtonText, { color: c.primary }]}>
                    {t("journey_details.status_history_cta")}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </ScrollView>

          <ScrollView key="expenses" style={styles.page} contentContainerStyle={styles.pageContent} showsVerticalScrollIndicator={false}>
            <View style={styles.fuelSummaryGrid}>
              <View style={[styles.summaryStatCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                <Text style={[styles.summaryStatLabel, { color: c.textMuted }]}>{t("journey_details.expenses.total")}</Text>
                <Text style={[styles.summaryStatValue, styles.summaryCompactValue, { color: c.textPrimary }]}>
                  {formatMoney(totalExpensesAmount)}
                </Text>
              </View>
            </View>

            <View style={[styles.sectionCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}> 
              <View style={styles.sectionHeader}>
                <Receipt size={18} color={c.primary} strokeWidth={2.2} />
                <View style={styles.sectionHeaderCopy}>
                  <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>{t("journey_details.expenses.title")}</Text>
                  <Text style={[styles.sectionSubtitle, { color: c.textSecondary }]}>{t("journey_details.expenses.subtitle")}</Text>
                </View>
              </View>
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => setIsExpenseModalOpen(true)}
                style={[styles.primaryButton, { backgroundColor: c.primary }]}
              >
                <Text style={styles.primaryButtonText}>{t("journey_details.expenses.add")}</Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.tableCard, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFFFFF" }]}>
              <View style={[styles.tableHeaderRow, { borderBottomColor: c.border }]}>
                <Text style={[styles.tableHeaderCell, styles.tableDateCell, { color: c.textMuted }]}>Type</Text>
                <Text style={[styles.tableHeaderCell, styles.tableAmountCell, { color: c.textMuted }]}>Amount</Text>
                <Text style={[styles.tableHeaderCell, styles.tableRefCell, { color: c.textMuted }]}>Note</Text>
                <Text style={[styles.tableHeaderCell, styles.tableFileCell, { color: c.textMuted }]}>File</Text>
              </View>
              {expenses.map((expense) => (
                <TouchableOpacity
                  key={expense.id}
                  activeOpacity={0.8}
                  onPress={() =>
                    setRowDetail({
                      kind: "expense",
                      title: expense.type,
                      amount: expense.amount,
                      note: expense.note,
                    })
                  }
                  style={[styles.tableBodyRow, { borderBottomColor: c.border }]}
                >
                  <Text numberOfLines={1} style={[styles.tableBodyCell, styles.tableDateCell, { color: c.textPrimary }]}>
                    {expense.type}
                  </Text>
                  <Text numberOfLines={1} style={[styles.tableBodyCell, styles.tableAmountCell, { color: c.primary }]}>
                    {expense.amount}
                  </Text>
                  <Text numberOfLines={1} style={[styles.tableBodyCell, styles.tableRefCell, { color: c.textSecondary }]}>
                    {expense.note}
                  </Text>
                  <View style={[styles.tableBodyCell, styles.tableFileCell]}>
                    {expense.files.length > 0 ? (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() =>
                          setAttachmentBrowser({
                            files: expense.files.map((u) => resolveUrl(u) ?? u).filter(Boolean),
                            index: 0,
                          })
                        }
                        style={[styles.fileIconBtn, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                      >
                        <FileText size={14} color={c.primary} strokeWidth={2} />
                      </TouchableOpacity>
                    ) : (
                      <Text style={{ color: c.textMuted, fontSize: 11 }}>—</Text>
                    )}
                  </View>
                </TouchableOpacity>
              ))}
              {expenses.length === 0 ? <Text style={[styles.tableEmptyText, { color: c.textMuted }]}>No records</Text> : null}
            </View>
          </ScrollView>

          <ScrollView key="fuel" style={styles.page} contentContainerStyle={styles.pageContent} showsVerticalScrollIndicator={false}>
            <View style={styles.fuelSummaryGrid}>
              <View style={[styles.summaryStatCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}> 
                <Text style={[styles.summaryStatLabel, { color: c.textMuted }]}>{t("journey_details.fuel.stages.go")}</Text>
                <Text style={[styles.summaryStatValue, styles.summaryCompactValue, { color: c.textPrimary }]}>{`${goFuelLitres} L`}</Text>
              </View>
              <View style={[styles.summaryStatCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}> 
                <Text style={[styles.summaryStatLabel, { color: c.textMuted }]}>{t("journey_details.fuel.stages.return")}</Text>
                <Text style={[styles.summaryStatValue, styles.summaryCompactValue, { color: c.textPrimary }]}>{`${returnFuelLitres} L`}</Text>
              </View>
              <View style={[styles.summaryStatCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                <Text style={[styles.summaryStatLabel, { color: c.textMuted }]}>{t("journey_details.fuel.total_usage")}</Text>
                <Text style={[styles.summaryStatValue, styles.summaryCompactValue, { color: c.textPrimary }]}>{`${totalFuelLitres} L`}</Text>
              </View>
            </View>

            <View style={[styles.sectionCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}> 
              <View style={styles.sectionHeader}>
                <Droplets size={18} color={c.primary} strokeWidth={2.2} />
                <View style={styles.sectionHeaderCopy}>
                  <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>{t("journey_details.fuel.title")}</Text>
                  <Text style={[styles.sectionSubtitle, { color: c.textSecondary }]}>{t("journey_details.fuel.subtitle")}</Text>
                </View>
              </View>

              <TouchableOpacity activeOpacity={0.9} onPress={() => setIsFuelModalOpen(true)} style={[styles.primaryButton, { backgroundColor: c.primary }]}> 
                <Plus size={16} color="#FFFFFF" strokeWidth={2.2} />
                <Text style={styles.primaryButtonText}>{t("journey_details.fuel.add")}</Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.segmentedRow, { marginTop: -2 }]}>
              {(["go", "return"] as JourneyTripType[]).map((stage) => {
                const selected = fuelListStage === stage;
                const count = fuelItems.filter((x) => x.filledFor === stage).length;
                return (
                  <TouchableOpacity
                    key={stage}
                    activeOpacity={0.9}
                    onPress={() => setFuelListStage(stage)}
                    style={[
                      styles.segmentedButton,
                      { backgroundColor: selected ? c.primary : c.surfaceMuted, borderColor: selected ? c.primary : c.border },
                    ]}
                  >
                    <Text style={[styles.segmentedButtonText, { color: selected ? "#FFFFFF" : c.textSecondary }]}>
                      {`${t(`journey_details.fuel.stages.${stage}`)} (${count})`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={[styles.tableCard, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFFFFF" }]}>
              <View style={[styles.tableHeaderRow, { borderBottomColor: c.border }]}>
                <Text style={[styles.tableHeaderCell, styles.tableDateCell, { color: c.textMuted }]}>Place</Text>
                <Text style={[styles.tableHeaderCell, styles.tableAmountCell, { color: c.textMuted }]}>Litres</Text>
                <Text style={[styles.tableHeaderCell, styles.tableRefCell, { color: c.textMuted }]}>Note</Text>
                <Text style={[styles.tableHeaderCell, styles.tableFileCell, { color: c.textMuted }]}>File</Text>
              </View>
              {filteredFuelItems.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.8}
                  onPress={() =>
                    setRowDetail({
                      kind: "fuel",
                      title: item.place,
                      amount: `${item.litres} L`,
                      subtitle: t(`journey_details.fuel.stages.${item.filledFor}`),
                      note: item.description,
                    })
                  }
                  style={[styles.tableBodyRow, { borderBottomColor: c.border }]}
                >
                  <Text numberOfLines={1} style={[styles.tableBodyCell, styles.tableDateCell, { color: c.textPrimary }]}>
                    {item.place}
                  </Text>
                  <Text numberOfLines={1} style={[styles.tableBodyCell, styles.tableAmountCell, { color: c.primary }]}>
                    {item.litres} L
                  </Text>
                  <Text numberOfLines={1} style={[styles.tableBodyCell, styles.tableRefCell, { color: c.textSecondary }]}>
                    {item.description}
                  </Text>
                  <View style={[styles.tableBodyCell, styles.tableFileCell]}>
                    {item.files.length > 0 ? (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() =>
                          setAttachmentBrowser({
                            files: item.files.map((u) => resolveUrl(u) ?? u).filter(Boolean),
                            index: 0,
                          })
                        }
                        style={[styles.fileIconBtn, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                      >
                        <FileText size={14} color={c.primary} strokeWidth={2} />
                      </TouchableOpacity>
                    ) : (
                      <Text style={{ color: c.textMuted, fontSize: 11 }}>—</Text>
                    )}
                  </View>
                </TouchableOpacity>
              ))}
              {filteredFuelItems.length === 0 ? <Text style={[styles.tableEmptyText, { color: c.textMuted }]}>No records</Text> : null}
            </View>
          </ScrollView>

          <ScrollView key="payments" style={styles.page} contentContainerStyle={styles.pageContent} showsVerticalScrollIndicator={false}>
            <View style={styles.fuelSummaryGrid}>
              <View style={[styles.summaryStatCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                <Text style={[styles.summaryStatLabel, { color: c.textMuted }]}>{t("journey_details.payments.total_go")}</Text>
                <Text style={[styles.summaryStatValue, styles.summaryCompactValue, { color: c.textPrimary }]}>
                  {formatMoney(apiLeg?.journeyPayments?.totalgo ?? 0)}
                </Text>
              </View>
              <View style={[styles.summaryStatCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                <Text style={[styles.summaryStatLabel, { color: c.textMuted }]}>{t("journey_details.payments.total_return")}</Text>
                <Text style={[styles.summaryStatValue, styles.summaryCompactValue, { color: c.textPrimary }]}>
                  {formatMoney(apiLeg?.journeyPayments?.totalreturn ?? 0)}
                </Text>
              </View>
            </View>

            <View style={[styles.sectionCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
              <View style={styles.sectionHeader}>
                <Banknote size={18} color={c.primary} strokeWidth={2.2} />
                <View style={styles.sectionHeaderCopy}>
                  <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>{t("journey_details.payments.title")}</Text>
                  <Text style={[styles.sectionSubtitle, { color: c.textSecondary }]}>{t("journey_details.payments.subtitle")}</Text>
                </View>
              </View>
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => setIsPaymentModalOpen(true)}
                style={[styles.primaryButton, { backgroundColor: c.primary }]}
              >
                <Plus size={16} color="#FFFFFF" strokeWidth={2.2} />
                <Text style={styles.primaryButtonText}>{t("journey_details.payments.add")}</Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.segmentedRow, { marginTop: -2 }]}>
              {(["go", "return"] as JourneyTripType[]).map((stage) => {
                const selected = paymentListStage === stage;
                const count = paymentItems.filter((x) => x.occurredOn === stage).length;
                return (
                  <TouchableOpacity
                    key={stage}
                    activeOpacity={0.9}
                    onPress={() => setPaymentListStage(stage)}
                    style={[
                      styles.segmentedButton,
                      {
                        backgroundColor: selected ? c.primary : c.surfaceMuted,
                        borderColor: selected ? c.primary : c.border,
                      },
                    ]}
                  >
                    <Text style={[styles.segmentedButtonText, { color: selected ? "#FFFFFF" : c.textSecondary }]}>
                      {`${t(`journey_details.fuel.stages.${stage}`)} (${count})`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={[styles.tableCard, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFFFFF" }]}>
              <View style={[styles.tableHeaderRow, { borderBottomColor: c.border }]}>
                <Text style={[styles.tableHeaderCell, styles.tableDateCell, { color: c.textMuted }]}>Date</Text>
                <Text style={[styles.tableHeaderCell, styles.tableAmountCell, { color: c.textMuted }]}>Amount</Text>
                <Text style={[styles.tableHeaderCell, styles.tableRefCell, { color: c.textMuted }]}>Ref</Text>
                <Text style={[styles.tableHeaderCell, styles.tableFileCell, { color: c.textMuted }]}>File</Text>
              </View>
              {filteredPaymentItems.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.8}
                  onPress={() =>
                    setRowDetail({
                      kind: "payment",
                      title: item.paidAt,
                      amount: item.amount,
                      subtitle: t(`journey_details.fuel.stages.${item.occurredOn}`),
                      note: item.description,
                      reference: item.referenceNumber,
                    })
                  }
                  style={[styles.tableBodyRow, { borderBottomColor: c.border }]}
                >
                  <Text numberOfLines={1} style={[styles.tableBodyCell, styles.tableDateCell, { color: c.textPrimary }]}>
                    {item.paidAt}
                  </Text>
                  <Text numberOfLines={1} style={[styles.tableBodyCell, styles.tableAmountCell, { color: c.primary }]}>
                    {item.amount}
                  </Text>
                  <Text numberOfLines={1} style={[styles.tableBodyCell, styles.tableRefCell, { color: c.textSecondary }]}>
                    {item.referenceNumber}
                  </Text>
                  <View style={[styles.tableBodyCell, styles.tableFileCell]}>
                    {item.file ? (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setAttachmentBrowser({ files: [resolveUrl(item.file ?? "") ?? item.file!], index: 0 })}
                        style={[styles.fileIconBtn, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                      >
                        <FileText size={14} color={c.primary} strokeWidth={2} />
                      </TouchableOpacity>
                    ) : (
                      <Text style={{ color: c.textMuted, fontSize: 11 }}>—</Text>
                    )}
                  </View>
                </TouchableOpacity>
              ))}
              {filteredPaymentItems.length === 0 ? (
                <Text style={[styles.tableEmptyText, { color: c.textMuted }]}>No records</Text>
              ) : null}
            </View>

            {paymentListStage === "go" || effectiveReturnLeg ? (
              <View style={styles.fuelSummaryGrid}>
                <View style={[styles.summaryStatCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                  <Text style={[styles.summaryStatLabel, { color: c.textMuted }]}>{t("journey_details.payments.payment_made")}</Text>
                  <Text style={[styles.summaryStatValue, styles.summaryCompactValue, { color: c.primary }]}>
                    {formatMoney(activePaymentLegSummary.paid)}
                  </Text>
                </View>
                <View style={[styles.summaryStatCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                  <Text style={[styles.summaryStatLabel, { color: c.textMuted }]}>{t("journey_details.payments.remaining")}</Text>
                  <Text style={[styles.summaryStatValue, styles.summaryCompactValue, { color: c.textPrimary }]}>
                    {formatMoney(activePaymentLegSummary.remaining)}
                  </Text>
                </View>
              </View>
            ) : null}
          </ScrollView>

          <ScrollView key="return" style={styles.page} contentContainerStyle={styles.pageContent} showsVerticalScrollIndicator={false}>
            {apiLeg && !legacyParsed ? (
              <View style={[styles.sectionCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                <View style={styles.sectionHeader}>
                  <Receipt size={18} color={c.primary} strokeWidth={2.2} />
                  <View style={styles.sectionHeaderCopy}>
                    <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>
                      {t("journey_details.trip_reference_title")}
                    </Text>
                    <Text style={[styles.sectionSubtitle, { color: c.textSecondary }]}>
                      {t("journey_details.trip_reference_subtitle")}
                    </Text>
                  </View>
                </View>
                <View style={styles.tripRefRow}>
                  <View style={[styles.tripRefItem, { backgroundColor: c.surfaceMuted }]}>
                    <Text style={[styles.tripIdLabel, { color: c.textMuted }]}>{t("journey_details.ids_go_label")}</Text>
                    <Text selectable style={[styles.tripIdValue, { color: c.textPrimary }]} numberOfLines={1}>
                      {goTripReferenceId ?? "—"}
                    </Text>
                  </View>
                  <View style={[styles.tripRefItem, { backgroundColor: c.surfaceMuted }]}>
                    <Text style={[styles.tripIdLabel, { color: c.textMuted }]}>{t("journey_details.ids_return_label")}</Text>
                    <Text selectable style={[styles.tripIdValue, { color: c.textPrimary }]} numberOfLines={1}>
                      {returnTripReferenceId ?? "—"}
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}

            {effectiveReturnLeg ? (
              <>
                <View style={[styles.sectionCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                  <View style={styles.sectionHeader}>
                    <ArrowRightLeft size={18} color={c.primary} strokeWidth={2.2} />
                    <View style={styles.sectionHeaderCopy}>
                      <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>{t("journey_details.return.summary_title")}</Text>
                      <Text style={[styles.sectionSubtitle, { color: c.textSecondary }]}>{effectiveReturnLeg.name}</Text>
                    </View>
                  </View>

                  <View style={styles.routeCardWrap}>
                    <View style={[styles.routeCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                      <View style={styles.routeRow}>
                        <MapPin size={16} color={c.primary} strokeWidth={2} />
                        <View style={styles.routeCopy}>
                          <Text style={[styles.routeLabel, { color: c.textMuted }]}>{t("journeys.from")}</Text>
                          <Text style={[styles.routeValue, { color: c.textPrimary }]}>{effectiveReturnLeg.fromLocation}</Text>
                        </View>
                      </View>
                      <View style={[styles.routeDivider, { backgroundColor: c.border }]} />
                      <View style={styles.routeRow}>
                        <Truck size={16} color={c.success} strokeWidth={2} />
                        <View style={styles.routeCopy}>
                          <Text style={[styles.routeLabel, { color: c.textMuted }]}>{t("journeys.to")}</Text>
                          <Text style={[styles.routeValue, { color: c.textPrimary }]}>{effectiveReturnLeg.toLocation}</Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  <View style={styles.infoGrid}>
                    {returnLegInfoRows.map(({ key, label, value, icon: Icon }) => (
                      <View
                        key={key}
                        style={[
                          styles.infoCard,
                          { backgroundColor: c.surfaceMuted, borderWidth: 0 },
                        ]}
                      >
                        <Icon size={15} color={c.primary} strokeWidth={2} />
                        <Text style={[styles.infoLabel, { color: c.textMuted }]}>{label}</Text>
                        <Text style={[styles.infoValue, { color: c.textPrimary }]} numberOfLines={4}>
                          {value}
                        </Text>
                      </View>
                    ))}
                  </View>

                  <View style={[styles.noteCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                    <Text style={[styles.noteLabel, { color: c.textMuted }]}>{t("journeys.notes")}</Text>
                    <Text style={[styles.noteText, { color: c.textSecondary }]}>
                      {effectiveReturnLeg.details?.trim() || "—"}
                    </Text>
                  </View>

                  <Text style={[styles.returnIdFooter, { color: c.textMuted }]}>
                    {t("journey_details.return.field_journey_id")}: {effectiveReturnLeg.id}
                  </Text>
                </View>

                <View style={[styles.sectionCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                  <View style={styles.documentsSectionIntro}>
                    <View style={styles.documentsSectionHeadingRow}>
                      <View style={[styles.documentsAccentBar, { backgroundColor: "#8B5CF6" }]} />
                      <Text style={[styles.documentsSectionLabel, { color: c.textMuted }]}>
                        {t("journey_details.return.documents_section_title")}
                      </Text>
                    </View>
                    <Text style={[styles.sectionSubtitle, { color: c.textSecondary }]}>
                      {t("journey_details.return.documents_section_subtitle")}
                    </Text>
                  </View>

                  {effectiveReturnLeg.documents.length === 0 ? (
                    <View style={styles.documentsEmpty}>
                      <FileText size={44} color={c.textMuted} strokeWidth={1.2} />
                      <Text style={[styles.documentsEmptyText, { color: c.textMuted }]}>
                        {t("journey_details.documents_empty")}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.journeyDocList}>
                      {effectiveReturnLeg.documents.map((doc) => (
                        <JourneyDocumentCard
                          key={doc.id}
                          doc={doc}
                          c={c}
                          isDark={isDark}
                          onImagePress={(imgs, idx) => setImagePreview({ images: imgs, index: idx })}
                          onFilePress={(url) => setPreviewUrl(url)}
                        />
                      ))}
                    </View>
                  )}

                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => {
                      setDocUploadJourneyId(effectiveReturnLeg.id);
                      setNewDocName("");
                      setNewDocFiles([]);
                      setDocModalVisible(true);
                    }}
                    style={[styles.primaryButton, { backgroundColor: c.primary }]}
                  >
                    <Plus size={16} color="#FFFFFF" strokeWidth={2.2} />
                    <Text style={styles.primaryButtonText}>{t("journey_details.documents_add")}</Text>
                  </TouchableOpacity>
                </View>

                {!legacyParsed ? (
                  <View style={[styles.sectionCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                    <View style={styles.sectionHeader}>
                      <ArrowRightLeft size={18} color={c.primary} strokeWidth={2.2} />
                      <View style={styles.sectionHeaderCopy}>
                        <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>
                          {t("journey_details.return.workflow_status_title")}
                        </Text>
                        <Text style={[styles.sectionSubtitle, { color: c.textSecondary }]}>
                          {t("journey_details.return.workflow_status_subtitle")}
                        </Text>
                      </View>
                    </View>

                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.statusChipScroll}
                    >
                      {WORKFLOW_STATUSES.map((st) => {
                        const isCurrent = effectiveReturnLeg.status === st;
                        const blockKey =
                          effectiveReturnLeg.tripType === "RETURN" && roundTrip?.go
                            ? getReturnLegStatusBlockReason(effectiveReturnLeg, roundTrip.go, st)
                            : null;
                        const blocked = blockKey != null && !isCurrent;
                        return (
                          <TouchableOpacity
                            key={st}
                            activeOpacity={0.85}
                            disabled={statusBusy || isCurrent}
                            onPress={() => {
                              if (blockKey && !isCurrent) {
                                Alert.alert(
                                  t("journey_details.status_block.alert_title"),
                                  t(`journey_details.status_block.${blockKey}`),
                                );
                                return;
                              }
                              void handleSetReturnLegWorkflowStatus(st);
                            }}
                            style={[
                              styles.statusChip,
                              {
                                borderColor: isCurrent ? c.primary : c.border,
                                backgroundColor: isCurrent ? c.primary + "22" : isDark ? c.surfaceMuted : "#F8FAFC",
                                opacity: blocked ? 0.5 : 1,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusChipText,
                                { color: isCurrent ? c.primary : c.textPrimary },
                              ]}
                              numberOfLines={1}
                            >
                              {apiStatusLabel(st)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>

                    {statusBusy ? (
                      <ActivityIndicator style={{ marginTop: 8 }} color={c.primary} />
                    ) : null}

                    <TouchableOpacity
                      activeOpacity={0.86}
                      onPress={() => void openHistoryModalFor(effectiveReturnLeg.id)}
                      style={[styles.secondaryOutlineButton, { borderColor: c.border }]}
                    >
                      <History size={18} color={c.primary} strokeWidth={2} />
                      <Text style={[styles.secondaryOutlineButtonText, { color: c.primary }]}>
                        {t("journey_details.status_history_cta")}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </>
            ) : null}

            {showAddReturnCta && apiLeg?.tripType === "GO" ? (
              <View style={[styles.sectionCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                <View style={styles.sectionHeader}>
                  <Banknote size={18} color={c.primary} strokeWidth={2.2} />
                  <View style={styles.sectionHeaderCopy}>
                    <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>{t("journey_details.return.add_title")}</Text>
                    <Text style={[styles.sectionSubtitle, { color: c.textSecondary }]}>{t("journey_details.return.add_subtitle")}</Text>
                  </View>
                </View>

                <View style={[styles.sharedNotice, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}>
                  <FileText size={16} color={c.primary} strokeWidth={2} />
                  <Text style={[styles.sharedNoticeText, { color: c.textSecondary }]}>{t("journey_details.return.shared_note")}</Text>
                </View>

                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() =>
                    router.push({
                      pathname: "/add-return-journey",
                      params: { goJourneyId: apiLeg.id },
                    })
                  }
                  style={[styles.primaryButton, { backgroundColor: c.primary }]}
                >
                  <Plus size={16} color="#FFFFFF" strokeWidth={2.2} />
                  <Text style={styles.primaryButtonText}>{t("journey_details.return.add_cta")}</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {!effectiveReturnLeg && !showAddReturnCta ? (
              <View style={[styles.sectionCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
                <Text style={[styles.sectionSubtitle, { color: c.textSecondary }]}>
                  {apiLeg?.tripType === "RETURN"
                    ? t("journey_details.return.viewing_return_leg")
                    : t("journey_details.return.unavailable")}
                </Text>
              </View>
            ) : null}
          </ScrollView>
        </PagerView>

        <Modal visible={isExpenseModalOpen} animationType="slide" transparent onRequestClose={() => setIsExpenseModalOpen(false)}>
          <Pressable style={styles.modalOverlay} onPress={() => setIsExpenseModalOpen(false)}>
            <KeyboardAvoidingView
              behavior={Platform.OS === "ios" ? "padding" : "height"}
              keyboardVerticalOffset={Platform.OS === "ios" ? 20 : 0}
              style={styles.modalKeyboardWrap}
            >
              <Pressable style={[styles.fullScreenModalCard, { backgroundColor: isDark ? c.surface : "#FFFFFF" }]} onPress={() => undefined}>
                <ScrollView
                  style={styles.modalScroll}
                  contentContainerStyle={[styles.modalScrollContent, { paddingTop: insets.top + 10 }]}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  <View style={styles.docModalHeader}>
                    <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>{t("journey_details.expenses.title")}</Text>
                    <TouchableOpacity onPress={() => setIsExpenseModalOpen(false)} hitSlop={12}>
                      <X size={22} color={c.textMuted} strokeWidth={2} />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journey_details.expenses.type")}</Text>
                    <TextInput
                      value={expenseType}
                      onChangeText={setExpenseType}
                      placeholder={t("journey_details.expenses.type_placeholder")}
                      placeholderTextColor={c.textMuted}
                      style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journey_details.expenses.amount")}</Text>
                    <TextInput
                      value={expenseAmount}
                      onChangeText={(value) => setExpenseAmount(formatTzsAmountInput(value))}
                      placeholder={t("journey_details.expenses.amount_placeholder")}
                      placeholderTextColor={c.textMuted}
                      keyboardType="numeric"
                      style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journey_details.expenses.note")}</Text>
                    <TextInput
                      value={expenseNote}
                      onChangeText={setExpenseNote}
                      placeholder={t("journey_details.expenses.note_placeholder")}
                      placeholderTextColor={c.textMuted}
                      multiline
                      textAlignVertical="top"
                      style={[styles.input, styles.textArea, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>Reference</Text>
                    <TextInput
                      value={expenseReference}
                      onChangeText={setExpenseReference}
                      placeholder="Optional reference number"
                      placeholderTextColor={c.textMuted}
                      style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                    />
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => void pickFiles(setExpenseFiles)}
                    style={[styles.secondaryDocPick, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                  >
                    <Plus size={16} color={c.primary} strokeWidth={2.2} />
                    <Text style={{ color: c.primary, fontFamily: "Poppins-SemiBold", fontSize: 14 }}>
                      {t("journeys.add.documents_add_files")}
                    </Text>
                  </TouchableOpacity>

                  {expenseFiles.length > 0 ? (
                    <View style={styles.newDocFileList}>
                      {expenseFiles.map((f, fi) => (
                        <View key={`${f.uri}-${fi}`} style={styles.newDocFileRow}>
                          <Text style={[styles.docFileName, { color: c.textSecondary }]} numberOfLines={1}>
                            {f.name}
                          </Text>
                          <TouchableOpacity onPress={() => setExpenseFiles((list) => list.filter((_, i) => i !== fi))}>
                            <Text style={{ color: c.danger, fontSize: 12 }}>Remove</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => void handleAddExpense()}
                    disabled={expenseSaving}
                    style={[styles.primaryButton, { backgroundColor: c.primary, opacity: expenseSaving ? 0.55 : 1 }]}
                  >
                    {expenseSaving ? (
                      <>
                        <ActivityIndicator size="small" color="#FFFFFF" />
                        <Text style={styles.primaryButtonText}>Saving...</Text>
                      </>
                    ) : (
                      <Text style={styles.primaryButtonText}>{t("journey_details.expenses.add")}</Text>
                    )}
                  </TouchableOpacity>
                </ScrollView>
              </Pressable>
            </KeyboardAvoidingView>
          </Pressable>
        </Modal>

        <Modal visible={isFuelModalOpen} animationType="slide" transparent onRequestClose={() => setIsFuelModalOpen(false)}>
          <Pressable style={styles.modalOverlay} onPress={() => setIsFuelModalOpen(false)}>
            <KeyboardAvoidingView
              behavior={Platform.OS === "ios" ? "padding" : "height"}
              keyboardVerticalOffset={Platform.OS === "ios" ? 20 : 0}
              style={styles.modalKeyboardWrap}
            >
            <Pressable style={[styles.fullScreenModalCard, { backgroundColor: isDark ? c.surface : "#FFFFFF" }]} onPress={() => undefined}>
              <ScrollView
                style={styles.modalScroll}
                contentContainerStyle={[styles.modalScrollContent, { paddingTop: insets.top + 10 }]}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
              <View style={styles.sectionHeader}>
                <Droplets size={18} color={c.primary} strokeWidth={2.2} />
                <View style={styles.sectionHeaderCopy}>
                  <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>{t("journey_details.fuel.modal_title")}</Text>
                  <Text style={[styles.sectionSubtitle, { color: c.textSecondary }]}>{t("journey_details.fuel.modal_subtitle")}</Text>
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journey_details.fuel.filled_for")}</Text>
                <View style={styles.segmentedRow}>
                  {(["go", "return"] as JourneyTripType[]).map((stage) => {
                    const selected = fuelFilledFor === stage;

                    return (
                      <TouchableOpacity
                        key={stage}
                        activeOpacity={0.9}
                        onPress={() => setFuelFilledFor(stage)}
                        style={[
                          styles.segmentedButton,
                          {
                            backgroundColor: selected ? c.primary : c.surfaceMuted,
                            borderColor: selected ? c.primary : c.border,
                          },
                        ]}
                      >
                        <Text style={[styles.segmentedButtonText, { color: selected ? "#FFFFFF" : c.textSecondary }]}>
                          {t(`journey_details.fuel.stages.${stage}`)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journey_details.fuel.litres")}</Text>
                <TextInput
                  value={fuelLitres}
                  onChangeText={(value) => setFuelLitres(value.replace(/[^0-9.]/g, ""))}
                  placeholder={t("journey_details.fuel.litres_placeholder")}
                  placeholderTextColor={c.textMuted}
                  keyboardType="numeric"
                  style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journey_details.fuel.place")}</Text>
                <TextInput
                  value={fuelPlace}
                  onChangeText={setFuelPlace}
                  placeholder={t("journey_details.fuel.place_placeholder")}
                  placeholderTextColor={c.textMuted}
                  style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journey_details.fuel.description")}</Text>
                <TextInput
                  value={fuelDescription}
                  onChangeText={setFuelDescription}
                  placeholder={t("journey_details.fuel.description_placeholder")}
                  placeholderTextColor={c.textMuted}
                  multiline
                  textAlignVertical="top"
                  style={[styles.input, styles.textArea, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>Reference</Text>
                <TextInput
                  value={fuelReference}
                  onChangeText={setFuelReference}
                  placeholder="Optional reference number"
                  placeholderTextColor={c.textMuted}
                  style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
              </View>

              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => void pickFiles(setFuelFiles)}
                style={[styles.secondaryDocPick, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
              >
                <Plus size={16} color={c.primary} strokeWidth={2.2} />
                <Text style={{ color: c.primary, fontFamily: "Poppins-SemiBold", fontSize: 14 }}>
                  {t("journeys.add.documents_add_files")}
                </Text>
              </TouchableOpacity>

              {fuelFiles.length > 0 ? (
                <View style={styles.newDocFileList}>
                  {fuelFiles.map((f, fi) => (
                    <View key={`${f.uri}-${fi}`} style={styles.newDocFileRow}>
                      <Text style={[styles.docFileName, { color: c.textSecondary }]} numberOfLines={1}>
                        {f.name}
                      </Text>
                      <TouchableOpacity onPress={() => setFuelFiles((list) => list.filter((_, i) => i !== fi))}>
                        <Text style={{ color: c.danger, fontSize: 12 }}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              ) : null}

              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => void handleAddFuel()}
                disabled={fuelSaving}
                style={[styles.primaryButton, { backgroundColor: c.primary, opacity: fuelSaving ? 0.55 : 1 }]}
              >
                {fuelSaving ? (
                  <>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.primaryButtonText}>Saving...</Text>
                  </>
                ) : (
                  <Text style={styles.primaryButtonText}>{t("journey_details.fuel.save")}</Text>
                )}
              </TouchableOpacity>
              </ScrollView>
            </Pressable>
            </KeyboardAvoidingView>
          </Pressable>
        </Modal>

        <Modal visible={isPaymentModalOpen} animationType="slide" transparent onRequestClose={() => setIsPaymentModalOpen(false)}>
          <Pressable style={styles.modalOverlay} onPress={() => setIsPaymentModalOpen(false)}>
            <KeyboardAvoidingView
              behavior={Platform.OS === "ios" ? "padding" : "height"}
              keyboardVerticalOffset={Platform.OS === "ios" ? 20 : 0}
              style={styles.modalKeyboardWrap}
            >
              <Pressable style={[styles.fullScreenModalCard, { backgroundColor: isDark ? c.surface : "#FFFFFF" }]} onPress={() => undefined}>
                <ScrollView
                  style={styles.modalScroll}
                  contentContainerStyle={[styles.modalScrollContent, { paddingTop: insets.top + 10 }]}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  <View style={styles.docModalHeader}>
                    <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>{t("journey_details.payments.modal_title")}</Text>
                    <TouchableOpacity onPress={() => setIsPaymentModalOpen(false)} hitSlop={12}>
                      <X size={22} color={c.textMuted} strokeWidth={2} />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journey_details.fuel.filled_for")}</Text>
                    <View style={styles.segmentedRow}>
                      {(["go", "return"] as JourneyTripType[]).map((stage) => {
                        const selected = paymentOccurredOn === stage;
                        return (
                          <TouchableOpacity
                            key={stage}
                            activeOpacity={0.9}
                            onPress={() => setPaymentOccurredOn(stage)}
                            style={[
                              styles.segmentedButton,
                              {
                                backgroundColor: selected ? c.primary : c.surfaceMuted,
                                borderColor: selected ? c.primary : c.border,
                              },
                            ]}
                          >
                            <Text style={[styles.segmentedButtonText, { color: selected ? "#FFFFFF" : c.textSecondary }]}>
                              {t(`journey_details.fuel.stages.${stage}`)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journey_details.payments.amount")}</Text>
                    <TextInput
                      value={paymentAmount}
                      onChangeText={(value) => setPaymentAmount(formatTzsAmountInput(value))}
                      placeholder={t("journey_details.payments.amount_placeholder")}
                      placeholderTextColor={c.textMuted}
                      keyboardType="numeric"
                      style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journey_details.payments.paid_at")}</Text>
                    <TextInput
                      value={paymentPaidAt}
                      onChangeText={setPaymentPaidAt}
                      placeholder={t("journey_details.payments.paid_at_placeholder")}
                      placeholderTextColor={c.textMuted}
                      style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journey_details.payments.description")}</Text>
                    <TextInput
                      value={paymentDescription}
                      onChangeText={setPaymentDescription}
                      placeholder={t("journey_details.payments.description_placeholder")}
                      placeholderTextColor={c.textMuted}
                      multiline
                      textAlignVertical="top"
                      style={[styles.input, styles.textArea, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journey_details.payments.reference")}</Text>
                    <TextInput
                      value={paymentReference}
                      onChangeText={setPaymentReference}
                      placeholder={t("journey_details.payments.reference_placeholder")}
                      placeholderTextColor={c.textMuted}
                      style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                    />
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => void pickSinglePaymentFile()}
                    style={[styles.secondaryDocPick, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                  >
                    <Plus size={16} color={c.primary} strokeWidth={2.2} />
                    <Text style={{ color: c.primary, fontFamily: "Poppins-SemiBold", fontSize: 14 }}>
                      {t("journey_details.payments.file")}
                    </Text>
                  </TouchableOpacity>

                  {paymentFile ? (
                    <View style={styles.newDocFileList}>
                      <View style={styles.newDocFileRow}>
                        <Text style={[styles.docFileName, { color: c.textSecondary }]} numberOfLines={1}>
                          {paymentFile.name}
                        </Text>
                        <TouchableOpacity onPress={() => setPaymentFile(null)}>
                          <Text style={{ color: c.danger, fontSize: 12 }}>Remove</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : null}

                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => void handleAddPayment()}
                    disabled={paymentSaving}
                    style={[styles.primaryButton, { backgroundColor: c.primary, opacity: paymentSaving ? 0.55 : 1 }]}
                  >
                    {paymentSaving ? (
                      <>
                        <ActivityIndicator size="small" color="#FFFFFF" />
                        <Text style={styles.primaryButtonText}>Saving...</Text>
                      </>
                    ) : (
                      <Text style={styles.primaryButtonText}>{t("journey_details.payments.save")}</Text>
                    )}
                  </TouchableOpacity>
                </ScrollView>
              </Pressable>
            </KeyboardAvoidingView>
          </Pressable>
        </Modal>

        <Modal visible={docModalVisible} animationType="slide" transparent onRequestClose={closeDocModal}>
          <Pressable style={styles.modalOverlay} onPress={closeDocModal}>
            <Pressable style={[styles.fuelModalCard, { backgroundColor: isDark ? c.surface : "#FFFFFF" }]} onPress={() => undefined}>
              <View style={styles.docModalHeader}>
                <Text style={[styles.sectionTitle, { color: c.textPrimary, flex: 1 }]}>
                  {t("journey_details.documents_modal_title")}
                </Text>
                <TouchableOpacity onPress={closeDocModal} hitSlop={12}>
                  <X size={22} color={c.textMuted} strokeWidth={2} />
                </TouchableOpacity>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journey_details.documents_modal_name")}</Text>
                <TextInput
                  value={newDocName}
                  onChangeText={setNewDocName}
                  placeholder={t("journeys.add.documents_name_placeholder")}
                  placeholderTextColor={c.textMuted}
                  style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
              </View>

              <TouchableOpacity
                activeOpacity={0.9}
                onPress={showNewDocFilePicker}
                style={[styles.secondaryDocPick, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
              >
                <Plus size={16} color={c.primary} strokeWidth={2.2} />
                <Text style={{ color: c.primary, fontFamily: "Poppins-SemiBold", fontSize: 14 }}>
                  {t("journeys.add.documents_add_files")}
                </Text>
              </TouchableOpacity>

              {newDocFiles.length > 0 ? (
                <View style={styles.newDocFileList}>
                  {newDocFiles.map((f, fi) => (
                    <View key={`${f.uri}-${fi}`} style={styles.newDocFileRow}>
                      <Text style={[styles.docFileName, { color: c.textSecondary }]} numberOfLines={1}>
                        {f.name}
                      </Text>
                      <TouchableOpacity onPress={() => setNewDocFiles((list) => list.filter((_, i) => i !== fi))}>
                        <Text style={{ color: c.danger, fontSize: 12 }}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              ) : null}

              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => void handleSubmitNewDocuments()}
                disabled={docUploading || !newDocName.trim() || newDocFiles.length === 0}
                style={[
                  styles.primaryButton,
                  {
                    backgroundColor: c.primary,
                    opacity: docUploading || !newDocName.trim() || newDocFiles.length === 0 ? 0.55 : 1,
                  },
                ]}
              >
                {docUploading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryButtonText}>{t("journey_details.documents_modal_upload")}</Text>
                )}
              </TouchableOpacity>
            </Pressable>
          </Pressable>
        </Modal>

        <Modal visible={financeOpen} animationType="fade" transparent onRequestClose={() => setFinanceOpen(false)}>
          <Pressable style={styles.modalOverlay} onPress={() => setFinanceOpen(false)}>
            <Pressable style={styles.financeModalBody} onPress={(e) => e.stopPropagation()}>
              <View style={styles.financeModalHeader}>
                <Text style={[styles.sectionTitle, { color: c.textPrimary, flex: 1 }]}>
                  {t("journey_details.finance_summary.title")}
                </Text>
                <TouchableOpacity onPress={() => setFinanceOpen(false)} hitSlop={12}>
                  <X size={22} color={c.textMuted} strokeWidth={2} />
                </TouchableOpacity>
              </View>
              {financeSummary ? (
                <JourneyFinanceNotchCard
                  summary={financeSummary}
                  onSharePdf={() => void handleShareFinancePdf()}
                  shareBusy={pdfSharing}
                />
              ) : null}
            </Pressable>
          </Pressable>
        </Modal>

        <Modal visible={historyOpen} animationType="slide" transparent onRequestClose={() => setHistoryOpen(false)}>
          <Pressable style={styles.modalOverlay} onPress={() => setHistoryOpen(false)}>
            <Pressable style={[styles.fuelModalCard, { backgroundColor: isDark ? c.surface : "#FFFFFF" }]} onPress={() => undefined}>
              <View style={styles.docModalHeader}>
                <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>{t("journey_details.status_history_title")}</Text>
                <TouchableOpacity onPress={() => setHistoryOpen(false)} hitSlop={12}>
                  <X size={22} color={c.textMuted} strokeWidth={2} />
                </TouchableOpacity>
              </View>
              {historyLoading ? (
                <ActivityIndicator style={{ paddingVertical: 24 }} color={c.primary} />
              ) : historyRows.length === 0 ? (
                <Text style={[styles.noteText, { color: c.textSecondary }]}>{t("journey_details.status_history_empty")}</Text>
              ) : (
                <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator>
                  {historyRows.map((row) => (
                    <View
                      key={row.id}
                      style={[styles.historyRow, { borderBottomColor: c.border, backgroundColor: c.surfaceMuted }]}
                    >
                      <Text style={[styles.historyTransition, { color: c.textPrimary }]}>
                        {apiStatusLabel(row.fromStatus)} → {apiStatusLabel(row.toStatus)}
                      </Text>
                      <Text style={[styles.historyMeta, { color: c.textMuted }]}>
                        {row.performedByUsername} · {formatIsoDateTimeDisplay(row.happenedAt)}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              )}
            </Pressable>
          </Pressable>
        </Modal>

        <Modal visible={rowDetail != null} animationType="slide" transparent onRequestClose={() => setRowDetail(null)}>
          <Pressable style={styles.modalOverlay} onPress={() => setRowDetail(null)}>
            <Pressable style={[styles.fuelModalCard, { backgroundColor: isDark ? c.surface : "#FFFFFF" }]} onPress={() => undefined}>
              <View style={styles.docModalHeader}>
                <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>Details</Text>
                <TouchableOpacity onPress={() => setRowDetail(null)} hitSlop={12}>
                  <X size={22} color={c.textMuted} strokeWidth={2} />
                </TouchableOpacity>
              </View>
              {rowDetail ? (
                <View style={{ gap: 10 }}>
                  <Text style={[styles.expenseType, { color: c.textPrimary }]}>{rowDetail.title}</Text>
                  {rowDetail.subtitle ? <Text style={[styles.expenseNote, { color: c.textSecondary }]}>{rowDetail.subtitle}</Text> : null}
                  {rowDetail.amount ? <Text style={[styles.expenseAmount, { color: c.primary }]}>{rowDetail.amount}</Text> : null}
                  {rowDetail.reference ? (
                    <Text style={[styles.expenseNote, { color: c.textMuted }]}>{`Ref: ${rowDetail.reference}`}</Text>
                  ) : null}
                  {rowDetail.note ? <Text style={[styles.expenseNote, { color: c.textSecondary }]}>{rowDetail.note}</Text> : null}
                </View>
              ) : null}
            </Pressable>
          </Pressable>
        </Modal>

        <Modal visible={attachmentBrowser != null} animationType="slide" transparent onRequestClose={() => setAttachmentBrowser(null)}>
          <Pressable style={styles.modalOverlay} onPress={() => setAttachmentBrowser(null)}>
            <Pressable style={[styles.fuelModalCard, { backgroundColor: isDark ? c.surface : "#FFFFFF" }]} onPress={() => undefined}>
              <View style={styles.docModalHeader}>
                <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>Attachments</Text>
                <TouchableOpacity onPress={() => setAttachmentBrowser(null)} hitSlop={12}>
                  <X size={22} color={c.textMuted} strokeWidth={2} />
                </TouchableOpacity>
              </View>
              {attachmentBrowser ? (
                <>
                  <Text style={[styles.expenseNote, { color: c.textSecondary }]}>
                    {`${attachmentBrowser.files.length} file(s)`}
                  </Text>
                  <View style={styles.attachmentPickerList}>
                    {attachmentBrowser.files.map((fileUrl, idx) => {
                      const isImg = isJourneyImageUrl(fileUrl);
                      return (
                        <TouchableOpacity
                          key={`${fileUrl}-${idx}`}
                          activeOpacity={0.86}
                          onPress={() => {
                            setAttachmentBrowser(null);
                            if (isImg) {
                              setImagePreview({ images: [fileUrl], index: 0 });
                              return;
                            }
                            setPreviewUrl(fileUrl);
                          }}
                          style={[
                            isImg ? styles.attachmentPickerImageTile : styles.attachmentPickerRow,
                            { borderColor: c.border, backgroundColor: c.surfaceMuted },
                          ]}
                        >
                          {isImg ? (
                            <AuthImage source={{ uri: fileUrl }} style={styles.attachmentPickerThumb} contentFit="cover" />
                          ) : (
                            <View style={[styles.attachmentPickerFileIcon, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFFFFF" }]}>
                              <FileText size={16} color={c.primary} strokeWidth={2} />
                            </View>
                          )}
                          {!isImg ? (
                            <Text numberOfLines={1} style={[styles.docFileName, { color: c.textSecondary }]}>
                              {fileUrl.split("/").pop() ?? "attachment"}
                            </Text>
                          ) : null}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              ) : null}
            </Pressable>
          </Pressable>
        </Modal>

        <ImagePreviewModal
          visible={imagePreview != null}
          images={imagePreview?.images ?? []}
          initialIndex={imagePreview?.index ?? 0}
          onClose={() => setImagePreview(null)}
        />
        <FilePreviewModal
          visible={previewUrl != null}
          url={previewUrl}
          title={t("journey_details.document_viewer_title")}
          onClose={() => setPreviewUrl(null)}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  topSection: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  financeHeaderChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    maxWidth: 118,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    flexShrink: 0,
    marginLeft: 8,
  },
  financeHeaderId: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-SemiBold",
    flexShrink: 1,
  },
  financeModalBody: {
    marginHorizontal: 16,
    marginTop: "auto",
    marginBottom: "auto",
    maxWidth: 400,
    alignSelf: "center",
    width: "100%",
    gap: 10,
    paddingVertical: 8,
  },
  financeModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
    gap: 10,
  },
  headerCopy: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  title: {
    fontSize: 20,
    fontFamily: "Poppins-SemiBold",
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: "SpaceGrotesk-Regular",
  },
  pagerTabBar: {
    position: "relative",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pagerTabRow: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  pagerTabItem: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  pagerTabLabel: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-SemiBold",
    textAlign: "center",
  },
  pagerTabIndicator: {
    position: "absolute",
    left: 16,
    bottom: 0,
    height: 2.5,
    borderRadius: 2,
  },
  pager: {
    flex: 1,
  },
  page: {
    flex: 1,
  },
  pageContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 36,
    gap: 16,
  },
  heroCard: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
    gap: 8,
  },
  heroEyebrow: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Medium",
    textTransform: "uppercase",
    letterSpacing: 0.7,
  },
  heroRoute: {
    fontSize: 20,
    fontFamily: "Poppins-SemiBold",
  },
  heroText: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: "SpaceGrotesk-Regular",
  },
  heroStatusBadge: {
    alignSelf: "flex-start",
    marginTop: 8,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  heroStatusBadgeText: {
    fontSize: 12,
    fontFamily: "Poppins-SemiBold",
  },
  tripIdBlock: {
    gap: 4,
    marginBottom: 12,
  },
  tripIdLabel: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Medium",
  },
  tripIdValue: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Regular",
  },
  tripRefRow: {
    flexDirection: "row",
    gap: 10,
  },
  tripRefItem: {
    flex: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 3,
  },
  statusChipScroll: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
  },
  statusChip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  statusChipText: {
    fontSize: 12,
    fontFamily: "Poppins-SemiBold",
  },
  secondaryOutlineButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  secondaryOutlineButtonText: {
    fontSize: 14,
    fontFamily: "Poppins-SemiBold",
  },
  historyRow: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    marginBottom: 8,
    gap: 4,
  },
  historyTransition: {
    fontSize: 13,
    fontFamily: "Poppins-SemiBold",
  },
  historyMeta: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Regular",
  },
  routeCardWrap: {
    gap: 10,
  },
  routeCard: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 16,
    gap: 12,
  },
  routeRow: {
    flexDirection: "row",
    gap: 10,
  },
  routeCopy: {
    flex: 1,
  },
  routeLabel: {
    fontSize: 11,
    marginBottom: 4,
    fontFamily: "SpaceGrotesk-Regular",
  },
  routeValue: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Medium",
    lineHeight: 20,
  },
  routeDivider: {
    marginLeft: 7,
    width: 1,
    height: 18,
  },
  infoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  infoCard: {
    width: "48%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
    gap: 5,
  },
  infoLabel: {
    fontSize: 10,
    fontFamily: "SpaceGrotesk-Regular",
  },
  infoValue: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-SemiBold",
  },
  noteCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    gap: 6,
  },
  noteLabel: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Medium",
    textTransform: "uppercase",
    letterSpacing: 0.7,
  },
  noteText: {
    fontSize: 13,
    lineHeight: 20,
    fontFamily: "SpaceGrotesk-Regular",
  },
  sectionCard: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
    gap: 14,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  sectionHeaderCopy: {
    flex: 1,
    gap: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Poppins-SemiBold",
  },
  sectionSubtitle: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: "SpaceGrotesk-Regular",
  },
  fieldGroup: {
    gap: 8,
  },
  segmentedRow: {
    flexDirection: "row",
    gap: 10,
  },
  segmentedButton: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  segmentedButtonText: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Medium",
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Medium",
  },
  input: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Regular",
  },
  textArea: {
    minHeight: 88,
  },
  primaryButton: {
    borderRadius: 18,
    paddingVertical: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: "Poppins-SemiBold",
  },
  fuelSummaryGrid: {
    flexDirection: "row",
    gap: 12,
  },
  summaryStatCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    gap: 6,
  },
  summaryCompactValue: {
    fontSize: 16,
  },
  summaryStatLabel: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Regular",
  },
  summaryStatValue: {
    fontSize: 22,
    fontFamily: "Poppins-SemiBold",
  },
  expenseList: {
    gap: 12,
  },
  expenseCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
    gap: 8,
  },
  compactCard: {
    padding: 11,
    gap: 6,
  },
  expenseTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  fuelEntryHeading: {
    flex: 1,
    gap: 8,
  },
  expenseType: {
    fontSize: 15,
    fontFamily: "Poppins-SemiBold",
  },
  phaseBadge: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  phaseBadgeText: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Medium",
  },
  expenseAmount: {
    fontSize: 14,
    fontFamily: "Poppins-SemiBold",
  },
  expenseNote: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: "SpaceGrotesk-Regular",
  },
  sharedNotice: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  sharedNoticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    fontFamily: "SpaceGrotesk-Regular",
  },
  returnIdFooter: {
    fontSize: 11,
    lineHeight: 16,
    fontFamily: "SpaceGrotesk-Regular",
  },
  returnSummaryCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    gap: 8,
  },
  returnSummaryTitle: {
    fontSize: 16,
    fontFamily: "Poppins-SemiBold",
  },
  returnSummaryLine: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: "SpaceGrotesk-Regular",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(10,14,24,0.55)",
    justifyContent: "flex-end",
  },
  modalKeyboardWrap: {
    flex: 1,
    width: "100%",
  },
  fullScreenModalCard: {
    flex: 1,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    overflow: "hidden",
  },
  modalScroll: {
    flex: 1,
  },
  modalScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    gap: 14,
  },
  fuelModalCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    gap: 14,
  },
  documentsSectionIntro: {
    gap: 8,
    marginBottom: 4,
  },
  documentsSectionHeadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  documentsAccentBar: {
    width: 3,
    height: 14,
    borderRadius: 2,
  },
  documentsSectionLabel: {
    fontSize: 10,
    fontFamily: "SpaceGrotesk-SemiBold",
    letterSpacing: 1,
  },
  journeyDocList: {
    gap: 10,
  },
  documentsEmpty: {
    alignItems: "center",
    paddingVertical: 20,
    gap: 10,
  },
  documentsEmptyText: {
    fontSize: 14,
    fontFamily: "Poppins-SemiBold",
    textAlign: "center",
  },
  journeyDocCard: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: "hidden",
    padding: 14,
  },
  journeyDocHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  journeyDocIconBox: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  journeyDocName: {
    fontSize: 14,
    fontFamily: "Poppins-SemiBold",
  },
  journeyDocCount: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Regular",
  },
  journeyThumbRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  journeyThumbWrapOuter: {
    position: "relative",
  },
  journeyThumbWrap: {
    position: "relative",
  },
  journeyThumb: {
    width: 88,
    height: 88,
    borderRadius: 12,
  },
  journeyFileThumb: {
    width: 88,
    height: 88,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  journeyThumbMore: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.52)",
    alignItems: "center",
    justifyContent: "center",
  },
  journeyThumbMoreText: {
    color: "#FFF",
    fontSize: 15,
    fontFamily: "SpaceGrotesk-SemiBold",
  },
  docModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  secondaryDocPick: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  newDocFileList: {
    gap: 8,
    marginTop: 4,
  },
  newDocFileRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  docFileName: {
    flex: 1,
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Regular",
  },
  entryAttachmentRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
  },
  entryAttachmentTile: {
    width: 90,
    borderRadius: 12,
    borderWidth: 1,
    padding: 6,
    gap: 5,
  },
  entryAttachmentThumb: {
    width: "100%",
    height: 60,
    borderRadius: 8,
  },
  entryAttachmentFile: {
    width: "100%",
    height: 60,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  entryAttachmentName: {
    fontSize: 10,
    fontFamily: "SpaceGrotesk-Regular",
  },
  tableCard: {
    borderWidth: 1,
    borderRadius: 16,
    overflow: "hidden",
  },
  tableHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: 34,
    paddingHorizontal: 10,
    gap: 8,
  },
  tableBodyRow: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: 40,
    paddingHorizontal: 10,
    gap: 8,
  },
  tableHeaderCell: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Medium",
  },
  tableBodyCell: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Regular",
  },
  tableDateCell: {
    flex: 2.2,
  },
  tableAmountCell: {
    flex: 1.2,
  },
  tableRefCell: {
    flex: 1.5,
  },
  tableFileCell: {
    flex: 0.7,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  fileIconBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  tableEmptyText: {
    paddingVertical: 12,
    textAlign: "center",
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Regular",
  },
  attachmentPickerList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    maxHeight: 320,
  },
  attachmentPickerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 8,
    width: "100%",
  },
  attachmentPickerImageTile: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 8,
    width: 108,
    height: 108,
    alignItems: "center",
    justifyContent: "center",
  },
  attachmentPickerThumb: {
    width: 92,
    height: 92,
    borderRadius: 10,
  },
  attachmentPickerFileIcon: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});