import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
    ArrowLeft,
    ArrowRightLeft,
    Banknote,
    CalendarRange,
    Droplets,
    FileText,
    Map,
    MapPin,
    Plus,
    Receipt,
    Save,
    Truck,
    UserRound
} from "lucide-react-native";
import { useMemo, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import PagerView from "react-native-pager-view";
import { SafeAreaView } from "react-native-safe-area-context";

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
};

type FuelItem = {
  id: string;
  litres: string;
  place: string;
  description: string;
  filledFor: JourneyTripType;
};

const PAGES = ["overview", "expenses", "fuel", "return"] as const;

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

export default function JourneyDetailsScreen() {
  const router = useRouter();
  const pagerRef = useRef<PagerView>(null);
  const { journey: rawJourney } = useLocalSearchParams<{ journey?: string }>();
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const c = colors;

  const [pageIndex, setPageIndex] = useState(0);
  const [expenseType, setExpenseType] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseNote, setExpenseNote] = useState("");
  const [expenses, setExpenses] = useState<ExpenseItem[]>([
    { id: "1", type: "Fuel", amount: "$180", note: "Top-up before Morogoro checkpoint." },
    { id: "2", type: "Road fee", amount: "$22", note: "Bridge and weighbridge payment." },
  ]);
  const [isFuelModalOpen, setIsFuelModalOpen] = useState(false);
  const [fuelLitres, setFuelLitres] = useState("");
  const [fuelPlace, setFuelPlace] = useState("");
  const [fuelDescription, setFuelDescription] = useState("");
  const [fuelFilledFor, setFuelFilledFor] = useState<JourneyTripType>("go");
  const [fuelItems, setFuelItems] = useState<FuelItem[]>([
    { id: "1", litres: "120", place: "Morogoro Station", description: "Morning top-up before long stretch.", filledFor: "go" },
    { id: "2", litres: "80", place: "Dodoma Yard Pump", description: "Final top-up before unloading.", filledFor: "return" },
  ]);
  const [returnAmount, setReturnAmount] = useState("");
  const [returnNote, setReturnNote] = useState("");
  const [returnSaved, setReturnSaved] = useState(false);

  const journey = useMemo(() => {
    if (typeof rawJourney !== "string") {
      return FALLBACK_JOURNEY;
    }

    try {
      return JSON.parse(rawJourney) as Journey;
    } catch {
      return FALLBACK_JOURNEY;
    }
  }, [rawJourney]);

  const handlePageChange = (index: number) => {
    setPageIndex(index);
    pagerRef.current?.setPage(index);
  };

  const handleAddExpense = () => {
    if (!expenseType.trim() || !expenseAmount.trim()) {
      return;
    }

    setExpenses((current) => [
      {
        id: `${Date.now()}`,
        type: expenseType.trim(),
        amount: expenseAmount.trim(),
        note: expenseNote.trim() || t("journey_details.expenses.default_note"),
      },
      ...current,
    ]);
    setExpenseType("");
    setExpenseAmount("");
    setExpenseNote("");
  };

  const totalFuelLitres = useMemo(
    () => fuelItems.reduce((sum, item) => sum + Number(item.litres || 0), 0),
    [fuelItems],
  );

  const handleAddFuel = () => {
    if (!fuelLitres.trim() || !fuelPlace.trim()) {
      return;
    }

    setFuelItems((current) => [
      {
        id: `${Date.now()}`,
        litres: fuelLitres.trim(),
        place: fuelPlace.trim(),
        description: fuelDescription.trim() || t("journey_details.fuel.default_description"),
        filledFor: fuelFilledFor,
      },
      ...current,
    ]);
    setFuelLitres("");
    setFuelPlace("");
    setFuelDescription("");
    setFuelFilledFor("go");
    setIsFuelModalOpen(false);
  };

  const handleSaveReturn = () => {
    if (!returnAmount.trim()) {
      return;
    }

    setReturnSaved(true);
  };

  const infoRows = [
    { key: "driver", label: t("journeys.driver"), value: journey.driverName, icon: UserRound },
    { key: "date", label: t("journeys.date"), value: formatDate(journey.startDate), icon: CalendarRange },
    { key: "horse", label: t("journeys.horse_number"), value: journey.horseNumber, icon: Truck },
    { key: "trailer", label: t("journeys.trailer_number"), value: journey.trailerNumber, icon: ArrowRightLeft },
    { key: "km", label: t("journeys.estimated_km"), value: journey.estimatedKm, icon: Map },
    { key: "litres", label: t("journeys.estimated_litres"), value: journey.estimatedLitres, icon: Droplets },
  ];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.background }]} edges={["top"]}>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <TouchableOpacity
            activeOpacity={0.86}
            onPress={() => router.back()}
            style={[styles.backButton, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFFFFF" }]}
          >
            <ArrowLeft size={18} color={c.textPrimary} strokeWidth={2.2} />
          </TouchableOpacity>

          <View style={styles.headerCopy}>
            <Text style={[styles.title, { color: c.textPrimary }]}>{journey.title}</Text>
            <Text style={[styles.subtitle, { color: c.textSecondary }]}>{journey.id}</Text>
          </View>
        </View>

        <View style={styles.pagerTabs}>
          {PAGES.map((page, index) => {
            const selected = index === pageIndex;

            return (
              <TouchableOpacity
                key={page}
                activeOpacity={0.9}
                onPress={() => handlePageChange(index)}
                style={[
                  styles.pagerTab,
                  {
                    backgroundColor: selected ? c.primary : isDark ? c.surface : "#FFFFFF",
                    borderColor: selected ? c.primary : c.border,
                  },
                ]}
              >
                <Text style={[styles.pagerTabText, { color: selected ? "#FFFFFF" : c.textSecondary }]}>
                  {t(`journey_details.tabs.${page}`)}
                </Text>
              </TouchableOpacity>
            );
          })}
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

            <View style={styles.infoGrid}>
              {infoRows.map(({ key, label, value, icon: Icon }) => (
                <View key={key} style={[styles.infoCard, { backgroundColor: c.surfaceMuted }]}> 
                  <Icon size={15} color={c.primary} strokeWidth={2} />
                  <Text style={[styles.infoLabel, { color: c.textMuted }]}>{label}</Text>
                  <Text style={[styles.infoValue, { color: c.textPrimary }]}>{value}</Text>
                </View>
              ))}
            </View>

            <View style={[styles.noteCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}> 
              <Text style={[styles.noteLabel, { color: c.textMuted }]}>{t("journeys.notes")}</Text>
              <Text style={[styles.noteText, { color: c.textSecondary }]}>{journey.note}</Text>
            </View>
          </ScrollView>

          <ScrollView key="expenses" style={styles.page} contentContainerStyle={styles.pageContent} showsVerticalScrollIndicator={false}>
            <View style={[styles.sectionCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}> 
              <View style={styles.sectionHeader}>
                <Receipt size={18} color={c.primary} strokeWidth={2.2} />
                <View style={styles.sectionHeaderCopy}>
                  <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>{t("journey_details.expenses.title")}</Text>
                  <Text style={[styles.sectionSubtitle, { color: c.textSecondary }]}>{t("journey_details.expenses.subtitle")}</Text>
                </View>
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
                  onChangeText={setExpenseAmount}
                  placeholder={t("journey_details.expenses.amount_placeholder")}
                  placeholderTextColor={c.textMuted}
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

              <TouchableOpacity activeOpacity={0.9} onPress={handleAddExpense} style={[styles.primaryButton, { backgroundColor: c.primary }]}> 
                <Text style={styles.primaryButtonText}>{t("journey_details.expenses.add")}</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.expenseList}>
              {expenses.map((expense) => (
                <View key={expense.id} style={[styles.expenseCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}> 
                  <View style={styles.expenseTopRow}>
                    <Text style={[styles.expenseType, { color: c.textPrimary }]}>{expense.type}</Text>
                    <Text style={[styles.expenseAmount, { color: c.primary }]}>{expense.amount}</Text>
                  </View>
                  <Text style={[styles.expenseNote, { color: c.textSecondary }]}>{expense.note}</Text>
                </View>
              ))}
            </View>
          </ScrollView>

          <ScrollView key="fuel" style={styles.page} contentContainerStyle={styles.pageContent} showsVerticalScrollIndicator={false}>
            <View style={styles.fuelSummaryGrid}>
              <View style={[styles.summaryStatCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}> 
                <Text style={[styles.summaryStatLabel, { color: c.textMuted }]}>{t("journey_details.fuel.total_usage")}</Text>
                <Text style={[styles.summaryStatValue, { color: c.textPrimary }]}>{`${totalFuelLitres} L`}</Text>
              </View>
              <View style={[styles.summaryStatCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}> 
                <Text style={[styles.summaryStatLabel, { color: c.textMuted }]}>{t("journey_details.fuel.stops")}</Text>
                <Text style={[styles.summaryStatValue, { color: c.textPrimary }]}>{fuelItems.length}</Text>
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

            <View style={styles.expenseList}>
              {fuelItems.map((item) => (
                <View key={item.id} style={[styles.expenseCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}> 
                  <View style={styles.expenseTopRow}>
                    <View style={styles.fuelEntryHeading}>
                      <Text style={[styles.expenseType, { color: c.textPrimary }]}>{item.place}</Text>
                      <View style={[styles.phaseBadge, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}> 
                        <Text style={[styles.phaseBadgeText, { color: c.textSecondary }]}>
                          {t(`journey_details.fuel.stages.${item.filledFor}`)}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.expenseAmount, { color: c.primary }]}>{`${item.litres} L`}</Text>
                  </View>
                  <Text style={[styles.expenseNote, { color: c.textSecondary }]}>{item.description}</Text>
                </View>
              ))}
            </View>
          </ScrollView>

          <ScrollView key="return" style={styles.page} contentContainerStyle={styles.pageContent} showsVerticalScrollIndicator={false}>
            <View style={[styles.sectionCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}> 
              <View style={styles.sectionHeader}>
                <Banknote size={18} color={c.primary} strokeWidth={2.2} />
                <View style={styles.sectionHeaderCopy}>
                  <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>{t("journey_details.return.title")}</Text>
                  <Text style={[styles.sectionSubtitle, { color: c.textSecondary }]}>{t("journey_details.return.subtitle")}</Text>
                </View>
              </View>

              <View style={[styles.sharedNotice, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}> 
                <FileText size={16} color={c.primary} strokeWidth={2} />
                <Text style={[styles.sharedNoticeText, { color: c.textSecondary }]}>{t("journey_details.return.shared_note")}</Text>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journey_details.return.amount")}</Text>
                <TextInput
                  value={returnAmount}
                  onChangeText={setReturnAmount}
                  placeholder={t("journey_details.return.amount_placeholder")}
                  placeholderTextColor={c.textMuted}
                  style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{t("journey_details.return.note")}</Text>
                <TextInput
                  value={returnNote}
                  onChangeText={setReturnNote}
                  placeholder={t("journey_details.return.note_placeholder")}
                  placeholderTextColor={c.textMuted}
                  multiline
                  textAlignVertical="top"
                  style={[styles.input, styles.textArea, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                />
              </View>

              <TouchableOpacity activeOpacity={0.9} onPress={handleSaveReturn} style={[styles.primaryButton, { backgroundColor: c.primary }]}> 
                <Save size={16} color="#FFFFFF" strokeWidth={2.2} />
                <Text style={styles.primaryButtonText}>{t("journey_details.return.submit")}</Text>
              </TouchableOpacity>
            </View>

            {returnSaved ? (
              <View style={[styles.returnSummaryCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}> 
                <Text style={[styles.returnSummaryTitle, { color: c.textPrimary }]}>{t("journey_details.return.saved_title")}</Text>
                <Text style={[styles.returnSummaryLine, { color: c.textSecondary }]}>{`${t("journey_details.return.amount")}: ${returnAmount}`}</Text>
                <Text style={[styles.returnSummaryLine, { color: c.textSecondary }]}>{`${t("journey_details.return.note")}: ${returnNote || t("journey_details.return.empty_note")}`}</Text>
              </View>
            ) : null}
          </ScrollView>
        </PagerView>

        <Modal visible={isFuelModalOpen} animationType="slide" transparent onRequestClose={() => setIsFuelModalOpen(false)}>
          <Pressable style={styles.modalOverlay} onPress={() => setIsFuelModalOpen(false)}>
            <Pressable style={[styles.fuelModalCard, { backgroundColor: isDark ? c.surface : "#FFFFFF" }]} onPress={() => undefined}>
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

              <TouchableOpacity activeOpacity={0.9} onPress={handleAddFuel} style={[styles.primaryButton, { backgroundColor: c.primary }]}> 
                <Text style={styles.primaryButtonText}>{t("journey_details.fuel.save")}</Text>
              </TouchableOpacity>
            </Pressable>
          </Pressable>
        </Modal>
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
    padding: 20,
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
    lineHeight: 18,
    fontFamily: "SpaceGrotesk-Regular",
  },
  pagerTabs: {
    flexDirection: "row",
    gap: 10,
  },
  pagerTab: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  pagerTabText: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Medium",
  },
  pager: {
    flex: 1,
  },
  page: {
    flex: 1,
  },
  pageContent: {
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
  fuelModalCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    gap: 14,
  },
});