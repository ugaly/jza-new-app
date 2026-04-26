import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import DateTimePicker from "@react-native-community/datetimepicker";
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
    MapPin,
    Plus,
    Search,
    ShieldCheck,
    UserRound,
    X
} from "lucide-react-native";
import { useMemo, useState } from "react";
import {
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

type JourneyTripType = "go" | "return";
type StepKey = "details" | "product" | "driver" | "confirm";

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

type DriverOption = {
  id: string;
  name: string;
  horseNumber: string;
  trailerNumber: string;
};

type JourneyForm = {
  title: string;
  from: string;
  to: string;
  driverId: string;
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

const DRIVER_OPTIONS: DriverOption[] = [
  {
    id: "DRV-001",
    name: "Juma Mfinanga",
    horseNumber: "HZ-2041",
    trailerNumber: "TRL-7712",
  },
  {
    id: "DRV-002",
    name: "Neema Mushi",
    horseNumber: "HZ-2079",
    trailerNumber: "TRL-7154",
  },
  {
    id: "DRV-003",
    name: "Hassan Mzava",
    horseNumber: "HZ-1933",
    trailerNumber: "TRL-6988",
  },
  {
    id: "DRV-004",
    name: "Asha Mbise",
    horseNumber: "HZ-2204",
    trailerNumber: "TRL-8031",
  },
];

function createInitialForm(): JourneyForm {
  return {
    title: "",
    from: "",
    to: "",
    driverId: "",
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

function toIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const STEPS: StepKey[] = ["details", "product", "driver", "confirm"];

export default function AddJourneyScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const c = colors;

  const [isDriverPickerOpen, setIsDriverPickerOpen] = useState(false);
  const [driverSearch, setDriverSearch] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [formError, setFormError] = useState("");
  const [currentStep, setCurrentStep] = useState(0);
  const [form, setForm] = useState<JourneyForm>(createInitialForm());

  const stepKey = STEPS[currentStep];

  const filteredDrivers = useMemo(() => {
    const query = driverSearch.trim().toLowerCase();

    if (!query) {
      return DRIVER_OPTIONS;
    }

    return DRIVER_OPTIONS.filter((driver) => {
      const haystack = `${driver.name} ${driver.horseNumber} ${driver.trailerNumber}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [driverSearch]);

  const summaryCards = [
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

  const handleSelectDriver = (driver: DriverOption) => {
    setForm((current) => ({
      ...current,
      driverId: driver.id,
      driverName: driver.name,
      horseNumber: driver.horseNumber,
      trailerNumber: driver.trailerNumber,
    }));
    setIsDriverPickerOpen(false);
  };

  const handleOpenAddDriverScreen = () => {
    setIsDriverPickerOpen(false);
    router.push("/add-driver");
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

    if (step === 2 && !form.driverId) {
      setFormError(t("journeys.add.error_driver"));
      return false;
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

  const handleSaveJourney = () => {
    if (!validateStep(0) || !validateStep(1) || !validateStep(2)) {
      return;
    }

    const createdJourney: Journey = {
      id: `JRNY-${Date.now().toString().slice(-5)}`,
      title: form.title.trim(),
      from: form.from.trim(),
      to: form.to.trim(),
      status: "active",
      tripType: "go",
      startDate: toIsoDate(form.startDate),
      driverName: form.driverName,
      horseNumber: form.horseNumber,
      trailerNumber: form.trailerNumber,
      load: form.load.trim() || "-",
      estimatedKm: `${form.estimatedKm.trim()} km`,
      estimatedLitres: `${form.estimatedLitres.trim()} L`,
      price: form.price.trim(),
      note: form.note.trim() || "-",
    };

    router.replace({
      pathname: "/(tabs)/journeys",
      params: { createdJourney: JSON.stringify(createdJourney) },
    });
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
                  <TextInput
                    value={form.from}
                    onChangeText={(value) => setForm((current) => ({ ...current, from: value }))}
                    placeholder={t("journeys.add.from_placeholder")}
                    placeholderTextColor={c.textMuted}
                    style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                  />
                </View>
                <View style={styles.fieldColumn}>
                  <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.to")}</Text>
                  <TextInput
                    value={form.to}
                    onChangeText={(value) => setForm((current) => ({ ...current, to: value }))}
                    placeholder={t("journeys.add.to_placeholder")}
                    placeholderTextColor={c.textMuted}
                    style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                  />
                </View>
              </View>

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
                  onChangeText={(value) => setForm((current) => ({ ...current, price: value }))}
                  placeholder={t("journeys.add.price_placeholder")}
                  placeholderTextColor={c.textMuted}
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

              <View style={styles.twoColumnRow}>
                <View style={styles.fieldColumn}>
                  <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.estimated_litres")}</Text>
                  <TextInput
                    value={form.estimatedLitres}
                    onChangeText={(value) => setForm((current) => ({ ...current, estimatedLitres: value.replace(/[^0-9.]/g, "") }))}
                    placeholder={t("journeys.add.litres_placeholder")}
                    placeholderTextColor={c.textMuted}
                    keyboardType="numeric"
                    style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                  />
                </View>
                <View style={styles.fieldColumn}>
                  <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journeys.estimated_km")}</Text>
                  <TextInput
                    value={form.estimatedKm}
                    onChangeText={(value) => setForm((current) => ({ ...current, estimatedKm: value.replace(/[^0-9.]/g, "") }))}
                    placeholder={t("journeys.add.km_placeholder")}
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
              <TouchableOpacity activeOpacity={0.9} onPress={handleSaveJourney} style={[styles.primaryActionButton, { backgroundColor: c.primary }]}> 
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
              {filteredDrivers.map((driver) => (
                <TouchableOpacity
                  key={driver.id}
                  activeOpacity={0.86}
                  onPress={() => handleSelectDriver(driver)}
                  style={[styles.driverRow, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                >
                  <View style={[styles.driverAvatar, { backgroundColor: c.primary + "18" }]}> 
                    <UserRound size={18} color={c.primary} strokeWidth={2} />
                  </View>
                  <View style={styles.driverRowCopy}>
                    <Text style={[styles.driverName, { color: c.textPrimary }]}>{driver.name}</Text>
                    <Text style={[styles.driverMeta, { color: c.textSecondary }]}>{`${driver.horseNumber} · ${driver.trailerNumber}`}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity activeOpacity={0.9} onPress={handleOpenAddDriverScreen} style={[styles.secondaryButton, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}> 
              <Plus size={16} color={c.primary} strokeWidth={2.3} />
              <Text style={[styles.secondaryButtonText, { color: c.primary }]}>{t("journeys.add.add_driver_screen")}</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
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
});