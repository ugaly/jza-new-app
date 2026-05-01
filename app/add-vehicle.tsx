import { resolveUrl } from "@/api/config";
import { type VehiclePart, createVehicle, getCompanyVehicles } from "@/api/vehicles";
import { getVehicleParts } from "@/api/vehicle-parts";
import AuthImage from "@/components/AuthImage";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowLeft,
  Car,
  CheckCircle2,
  ChevronDown,
  FileText,
  Layers,
  Truck,
  User,
  X,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// ─── Types ────────────────────────────────────────────────────────────────────

type VehicleType = "NORMAL" | "HEAVY";

interface Form {
  type:        VehicleType;
  plateNumber: string;
  model:       string;
  description: string;
  horseId:     string | null;
  trailerId:   string | null;
}

const INIT: Form = {
  type: "NORMAL", plateNumber: "", model: "",
  description: "", horseId: null, trailerId: null,
};

// ─── Field ────────────────────────────────────────────────────────────────────

function Field({
  label, required, value, onChangeText, placeholder, multiline, autoCapitalize = "words", c,
}: {
  label: string; required?: boolean; value: string;
  onChangeText: (v: string) => void; placeholder?: string;
  multiline?: boolean; autoCapitalize?: "none" | "sentences" | "words" | "characters";
  c: ReturnType<typeof useTheme>["colors"];
}) {
  return (
    <View style={fs.group}>
      <View style={fs.labelRow}>
        <Text style={[fs.label, { color: c.textSecondary }]}>{label}</Text>
        {required && <Text style={{ color: c.danger, fontSize: 12 }}>*</Text>}
      </View>
      <View style={[fs.inputWrap, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={c.textMuted}
          multiline={multiline}
          autoCapitalize={autoCapitalize}
          style={[fs.input, { color: c.textPrimary }, multiline && { height: 72, textAlignVertical: "top" }]}
        />
      </View>
    </View>
  );
}

const fs = StyleSheet.create({
  group:    { gap: 6 },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  label:    { fontSize: 13, fontFamily: "SpaceGrotesk-Medium" },
  inputWrap:{ borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  input:    { fontSize: 14, fontFamily: "SpaceGrotesk-Regular", padding: 0 },
});

// ─── Part picker modal ────────────────────────────────────────────────────────

function PartPickerModal({
  visible,
  title,
  parts,
  selectedId,
  onSelect,
  onClose,
  c,
  isDark,
}: {
  visible: boolean;
  title: string;
  parts: VehiclePart[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onClose: () => void;
  c: ReturnType<typeof useTheme>["colors"];
  isDark: boolean;
}) {
  const [search, setSearch] = useState("");
  const filtered = parts.filter((p) =>
    !search.trim() ||
    p.plateNumber?.toLowerCase().includes(search.toLowerCase()) ||
    p.model.toLowerCase().includes(search.toLowerCase()),
  );
  const accent = title.includes("Horse") ? "#F97316" : "#8B5CF6";

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={pm.overlay}>
        <View style={[pm.sheet, { backgroundColor: isDark ? c.surface : "#FFF" }]}>
          {/* Handle */}
          <View style={[pm.handle, { backgroundColor: c.border }]} />

          {/* Header */}
          <View style={pm.header}>
            <Text style={[pm.title, { color: c.textPrimary }]}>{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <X size={18} color={c.textMuted} strokeWidth={2} />
            </TouchableOpacity>
          </View>

          {/* Search */}
          <View style={[pm.searchWrap, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search by plate or model…"
              placeholderTextColor={c.textMuted}
              style={[pm.searchInput, { color: c.textPrimary }]}
              autoCorrect={false}
            />
          </View>

          {/* None option */}
          <TouchableOpacity
            onPress={() => { onSelect(null); onClose(); }}
            style={[pm.row, { borderBottomColor: c.border }]}
          >
            <View style={[pm.iconBox, { backgroundColor: c.border + "60" }]}>
              <X size={14} color={c.textMuted} strokeWidth={2} />
            </View>
            <Text style={[pm.rowText, { color: c.textMuted }]}>None (unassign)</Text>
            {selectedId === null && <CheckCircle2 size={16} color={c.primary} strokeWidth={2} />}
          </TouchableOpacity>

          {/* Parts */}
          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 320 }}>
            {filtered.map((p) => {
              const selected = selectedId === p.id;
              return (
                <TouchableOpacity
                  key={p.id}
                  onPress={() => { onSelect(p.id); onClose(); }}
                  style={[pm.row, { borderBottomColor: c.border }]}
                  activeOpacity={0.75}
                >
                  <View style={[pm.iconBox, { backgroundColor: accent + "18" }]}>
                    <Truck size={14} color={accent} strokeWidth={2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[pm.rowText, { color: c.textPrimary }]}>{p.plateNumber ?? p.model}</Text>
                    <Text style={[pm.rowSub, { color: c.textMuted }]}>{p.model}</Text>
                  </View>
                  {selected && <CheckCircle2 size={16} color={c.primary} strokeWidth={2} />}
                </TouchableOpacity>
              );
            })}
            {filtered.length === 0 && (
              <Text style={[pm.empty, { color: c.textMuted }]}>
                {parts.length === 0
                  ? "No active parts found. Add parts in Vehicle Parts first."
                  : "All parts are already assigned to other vehicles."}
              </Text>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const pm = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 32, paddingTop: 10 },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 12 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, marginBottom: 12 },
  title:  { fontSize: 16, fontFamily: "Poppins-SemiBold" },
  searchWrap: { marginHorizontal: 16, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 8 },
  searchInput: { fontSize: 14, fontFamily: "SpaceGrotesk-Regular", padding: 0 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  iconBox: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  rowText: { fontSize: 14, fontFamily: "SpaceGrotesk-SemiBold" },
  rowSub:  { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", marginTop: 1 },
  empty:   { textAlign: "center", padding: 24, fontFamily: "SpaceGrotesk-Regular", fontSize: 13 },
});

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AddVehicleScreen() {
  const { colors, isDark } = useTheme();
  const { user }           = useAuth();
  const router             = useRouter();
  const c                  = colors;

  const [form,       setForm]       = useState<Form>(INIT);
  const [submitting, setSubmitting] = useState(false);
  const [formError,  setFormError]  = useState("");

  // Available horses/trailers (unassigned only)
  const [horses,   setHorses]   = useState<VehiclePart[]>([]);
  const [trailers, setTrailers] = useState<VehiclePart[]>([]);
  const [loadingParts, setLoadingParts] = useState(false);

  // Picker visibility
  const [showHorsePicker,   setShowHorsePicker]   = useState(false);
  const [showTrailerPicker, setShowTrailerPicker] = useState(false);

  const set = (key: keyof Form) => (v: string) => setForm((f) => ({ ...f, [key]: v }));

  // ── Load available parts when HEAVY selected ─────────────────────────────────
  // Fetch all parts + all vehicles in parallel, then exclude parts already
  // assigned to an existing vehicle so the user can't pick something that
  // would cause a 400 "already assigned" error from the backend.

  useEffect(() => {
    if (form.type !== "HEAVY" || !user?.companyId) return;
    setLoadingParts(true);

    Promise.all([
      getVehicleParts(user.companyId, "HORSE"),
      getVehicleParts(user.companyId, "TRAILER"),
      getCompanyVehicles(user.companyId),
    ]).then(([h, t, v]) => {
      // Collect IDs of parts already wired to a vehicle
      const assignedHorseIds   = new Set<string>();
      const assignedTrailerIds = new Set<string>();
      if (v.success) {
        for (const veh of v.data) {
          if (veh.horse)   assignedHorseIds.add(veh.horse.id);
          if (veh.trailer) assignedTrailerIds.add(veh.trailer.id);
        }
      }

      if (h.success)
        setHorses(h.data.filter((p) => p.active && !assignedHorseIds.has(p.id)));
      if (t.success)
        setTrailers(t.data.filter((p) => p.active && !assignedTrailerIds.has(p.id)));

      setLoadingParts(false);
    });
  }, [form.type, user?.companyId]);

  // ── Validate ─────────────────────────────────────────────────────────────────

  const validate = (): string | null => {
    if (!form.model.trim()) return "Model is required.";
    if (form.type === "NORMAL" && !form.plateNumber.trim())
      return "Plate number is required for NORMAL vehicles.";
    if (form.type === "HEAVY" && !form.horseId)
      return "A horse is required for HEAVY vehicles.";
    return null;
  };

  // ── Submit ───────────────────────────────────────────────────────────────────

  const handleSubmit = async () => {
    const err = validate();
    if (err) { setFormError(err); return; }
    setSubmitting(true);
    setFormError("");

    const res = await createVehicle({
      companyId:   user?.companyId ?? "",
      type:        form.type,
      plateNumber: form.type === "NORMAL" ? form.plateNumber.trim().toUpperCase() : null,
      model:       form.model.trim(),
      description: form.description.trim(),
      horseId:     form.type === "HEAVY" ? form.horseId   : undefined,
      trailerId:   form.type === "HEAVY" ? form.trailerId : undefined,
    });

    setSubmitting(false);
    if (!res.success) { setFormError(res.error); return; }
    router.back();
  };

  // ── Helpers ──────────────────────────────────────────────────────────────────

  const selectedHorse   = horses.find((h) => h.id === form.horseId);
  const selectedTrailer = trailers.find((t) => t.id === form.trailerId);

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: c.surface }]} edges={["top"]}>
      {/* Header */}
      <View style={[s.header, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <ArrowLeft size={20} color={c.textPrimary} strokeWidth={2} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[s.headerTitle, { color: c.textPrimary }]}>Add Vehicle</Text>
          <Text style={[s.headerSub, { color: c.textMuted }]}>Normal or Heavy</Text>
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          style={{ backgroundColor: c.background }}
          contentContainerStyle={s.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Error */}
          {!!formError && (
            <View style={[s.errorBox, { backgroundColor: c.danger + "12", borderColor: c.danger + "40" }]}>
              <AlertCircle size={15} color={c.danger} strokeWidth={2} />
              <Text style={[s.errorText, { color: c.danger }]}>{formError}</Text>
            </View>
          )}

          {/* Type picker */}
          <View style={[s.card, { backgroundColor: isDark ? c.surface : "#FFF", borderColor: c.border }]}>
            <View style={s.cardHeader}>
              <View style={[s.cardIconBox, { backgroundColor: c.primary + "18" }]}>
                <Truck size={16} color={c.primary} strokeWidth={2} />
              </View>
              <Text style={[s.cardTitle, { color: c.textPrimary }]}>Vehicle Type</Text>
            </View>
            <View style={s.typeRow}>
              {(["NORMAL", "HEAVY"] as VehicleType[]).map((t) => {
                const active = form.type === t;
                const color  = t === "NORMAL" ? "#3B82F6" : "#F97316";
                return (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setForm((f) => ({ ...f, type: t, horseId: null, trailerId: null }))}
                    activeOpacity={0.8}
                    style={[s.typeBtn, { borderColor: active ? color : c.border }, active && { backgroundColor: color + "15" }]}
                  >
                    {t === "NORMAL" ? <Car size={18} color={active ? color : c.textMuted} strokeWidth={2} /> : <Truck size={18} color={active ? color : c.textMuted} strokeWidth={2} />}
                    <Text style={[s.typeBtnText, { color: active ? color : c.textMuted }]}>{t}</Text>
                    {active && <CheckCircle2 size={14} color={color} strokeWidth={2.5} />}
                  </TouchableOpacity>
                );
              })}
            </View>
            {form.type === "NORMAL" && (
              <Text style={[s.typeHint, { color: c.textMuted }]}>A single-unit vehicle with its own plate number.</Text>
            )}
            {form.type === "HEAVY" && (
              <Text style={[s.typeHint, { color: c.textMuted }]}>A horse + optional trailer composition. Plate number is optional.</Text>
            )}
          </View>

          {/* Basic details */}
          <View style={[s.card, { backgroundColor: isDark ? c.surface : "#FFF", borderColor: c.border }]}>
            <View style={s.cardHeader}>
              <View style={[s.cardIconBox, { backgroundColor: "#3B82F618" }]}>
                <FileText size={16} color="#3B82F6" strokeWidth={2} />
              </View>
              <Text style={[s.cardTitle, { color: c.textPrimary }]}>Details</Text>
            </View>
            <View style={s.fields}>
              <Field label="Model" required value={form.model} onChangeText={set("model")} placeholder="e.g. Toyota Hiace, Fleet Unit" c={c} />
              {form.type === "NORMAL" && (
                <Field label="Plate Number" required value={form.plateNumber} onChangeText={set("plateNumber")} placeholder="e.g. T888ABC" autoCapitalize="characters" c={c} />
              )}
              <Field label="Description" value={form.description} onChangeText={set("description")} placeholder="Optional notes…" multiline c={c} />
            </View>
          </View>

          {/* HEAVY: Horse + Trailer pickers */}
          {form.type === "HEAVY" && (
            <View style={[s.card, { backgroundColor: isDark ? c.surface : "#FFF", borderColor: c.border }]}>
              <View style={s.cardHeader}>
                <View style={[s.cardIconBox, { backgroundColor: "#F9731618" }]}>
                  <Layers size={16} color="#F97316" strokeWidth={2} />
                </View>
                <Text style={[s.cardTitle, { color: c.textPrimary }]}>Composition</Text>
              </View>

              {loadingParts ? (
                <View style={{ alignItems: "center", padding: 16 }}>
                  <ActivityIndicator color={c.primary} />
                  <Text style={[{ color: c.textMuted, marginTop: 8, fontSize: 13, fontFamily: "SpaceGrotesk-Regular" }]}>Loading available parts…</Text>
                </View>
              ) : (
                <View style={s.fields}>
                  {/* Horse picker */}
                  <View style={fs.group}>
                    <View style={fs.labelRow}>
                      <Text style={[fs.label, { color: c.textSecondary }]}>Horse</Text>
                      <Text style={{ color: c.danger, fontSize: 12 }}>*</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setShowHorsePicker(true)}
                      style={[s.pickerBtn, { borderColor: !form.horseId ? c.danger : c.border, backgroundColor: c.surfaceMuted }]}
                      activeOpacity={0.8}
                    >
                      <Truck size={15} color={form.horseId ? "#F97316" : c.textMuted} strokeWidth={2} />
                      <Text style={[s.pickerText, { color: form.horseId ? c.textPrimary : c.textMuted }]}>
                        {selectedHorse ? `${selectedHorse.plateNumber ?? selectedHorse.model} · ${selectedHorse.model}` : "Select a horse…"}
                      </Text>
                      <ChevronDown size={15} color={c.textMuted} strokeWidth={2} />
                    </TouchableOpacity>
                  </View>

                  {/* Trailer picker */}
                  <View style={fs.group}>
                    <Text style={[fs.label, { color: c.textSecondary }]}>Trailer (optional)</Text>
                    <TouchableOpacity
                      onPress={() => setShowTrailerPicker(true)}
                      style={[s.pickerBtn, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                      activeOpacity={0.8}
                    >
                      <Truck size={15} color={form.trailerId ? "#8B5CF6" : c.textMuted} strokeWidth={2} />
                      <Text style={[s.pickerText, { color: form.trailerId ? c.textPrimary : c.textMuted }]}>
                        {selectedTrailer ? `${selectedTrailer.plateNumber ?? selectedTrailer.model} · ${selectedTrailer.model}` : "Select a trailer…"}
                      </Text>
                      <ChevronDown size={15} color={c.textMuted} strokeWidth={2} />
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Submit */}
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={submitting}
            activeOpacity={0.88}
            style={[s.submitBtn, { backgroundColor: c.primary, opacity: submitting ? 0.7 : 1 }]}
          >
            {submitting
              ? <ActivityIndicator color="#FFF" size="small" />
              : <Text style={s.submitText}>Save Vehicle</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Pickers */}
      <PartPickerModal
        visible={showHorsePicker}
        title="Select Horse"
        parts={horses}
        selectedId={form.horseId}
        onSelect={(id) => setForm((f) => ({ ...f, horseId: id }))}
        onClose={() => setShowHorsePicker(false)}
        c={c}
        isDark={isDark}
      />
      <PartPickerModal
        visible={showTrailerPicker}
        title="Select Trailer"
        parts={trailers}
        selectedId={form.trailerId}
        onSelect={(id) => setForm((f) => ({ ...f, trailerId: id }))}
        onClose={() => setShowTrailerPicker(false)}
        c={c}
        isDark={isDark}
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 16, paddingVertical: 12, gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn:     { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 16, fontFamily: "Poppins-SemiBold" },
  headerSub:   { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", marginTop: -1 },

  scrollContent: { padding: 16, gap: 14, paddingBottom: 50 },

  errorBox: {
    flexDirection: "row", alignItems: "center", gap: 8,
    borderWidth: 1, borderRadius: 12, padding: 12,
  },
  errorText: { flex: 1, fontSize: 13, fontFamily: "SpaceGrotesk-Regular" },

  card:       { borderWidth: 1, borderRadius: 16, padding: 16, gap: 14 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  cardIconBox:{ width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  cardTitle:  { fontSize: 14, fontFamily: "Poppins-SemiBold" },
  fields:     { gap: 14 },

  typeRow:     { flexDirection: "row", gap: 10 },
  typeBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, borderWidth: 1.5, borderRadius: 14, paddingVertical: 12,
  },
  typeBtnText: { fontSize: 14, fontFamily: "SpaceGrotesk-SemiBold" },
  typeHint:    { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", lineHeight: 17 },

  pickerBtn: {
    flexDirection: "row", alignItems: "center", gap: 10,
    borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12,
  },
  pickerText: { flex: 1, fontSize: 14, fontFamily: "SpaceGrotesk-Regular" },

  submitBtn: {
    borderRadius: 14, paddingVertical: 15,
    alignItems: "center", justifyContent: "center",
    marginTop: 4,
  },
  submitText: { color: "#FFF", fontSize: 15, fontFamily: "SpaceGrotesk-SemiBold" },
});
