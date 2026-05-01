import { type CreateVehiclePartPayload, type VehiclePartType, createVehiclePart } from "@/api/vehicle-parts";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Truck,
} from "lucide-react-native";
import { useState } from "react";
import {
  ActivityIndicator,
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

// ─── Form ─────────────────────────────────────────────────────────────────────

interface Form {
  partType: VehiclePartType;
  plateNumber: string;
  model: string;
  description: string;
}

const INIT: Form = { partType: "HORSE", plateNumber: "", model: "", description: "" };

// ─── Field ────────────────────────────────────────────────────────────────────

function Field({
  label,
  required,
  value,
  onChangeText,
  placeholder,
  multiline,
  c,
}: {
  label: string;
  required?: boolean;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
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
          style={[fs.input, { color: c.textPrimary }, multiline && { height: 80, textAlignVertical: "top" }]}
          autoCapitalize="characters"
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

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AddVehiclePartScreen() {
  const { colors, isDark } = useTheme();
  const { user }           = useAuth();
  const router             = useRouter();
  const c                  = colors;

  const [form,       setForm]       = useState<Form>(INIT);
  const [submitting, setSubmitting] = useState(false);
  const [formError,  setFormError]  = useState("");

  const set = (key: keyof Form) => (v: string) =>
    setForm((f) => ({ ...f, [key]: v }));

  const validate = (): string | null => {
    if (!form.plateNumber.trim()) return "Plate number is required.";
    if (!form.model.trim())       return "Model is required.";
    return null;
  };

  const handleSubmit = async () => {
    const err = validate();
    if (err) { setFormError(err); return; }
    setSubmitting(true);
    setFormError("");

    const payload: CreateVehiclePartPayload = {
      companyId:   user?.companyId ?? "",
      partType:    form.partType,
      plateNumber: form.plateNumber.trim().toUpperCase(),
      model:       form.model.trim(),
      description: form.description.trim(),
    };

    const res = await createVehiclePart(payload);
    setSubmitting(false);
    if (!res.success) { setFormError(res.error); return; }
    router.back();
  };

  // ── Part type toggle ─────────────────────────────────────────────────────────

  const renderTypeToggle = () => (
    <View style={s.typeRow}>
      {(["HORSE", "TRAILER"] as VehiclePartType[]).map((t) => {
        const active = form.partType === t;
        const color  = t === "HORSE" ? "#F97316" : "#8B5CF6";
        return (
          <TouchableOpacity
            key={t}
            onPress={() => setForm((f) => ({ ...f, partType: t }))}
            activeOpacity={0.8}
            style={[
              s.typeBtn,
              { borderColor: active ? color : c.border },
              active && { backgroundColor: color + "15" },
            ]}
          >
            <Truck size={18} color={active ? color : c.textMuted} strokeWidth={2} />
            <Text style={[s.typeBtnText, { color: active ? color : c.textMuted }]}>{t}</Text>
            {active && <CheckCircle2 size={14} color={color} strokeWidth={2.5} />}
          </TouchableOpacity>
        );
      })}
    </View>
  );

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: c.surface }]} edges={["top"]}>
      {/* Header */}
      <View style={[s.header, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <ArrowLeft size={20} color={c.textPrimary} strokeWidth={2} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[s.headerTitle, { color: c.textPrimary }]}>Add Vehicle Part</Text>
          <Text style={[s.headerSub, { color: c.textMuted }]}>Horse or Trailer</Text>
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

          {/* Part type */}
          <View style={[s.card, { backgroundColor: isDark ? c.surface : "#FFF", borderColor: c.border }]}>
            <View style={s.cardHeader}>
              <View style={[s.cardIconBox, { backgroundColor: c.primary + "18" }]}>
                <Truck size={16} color={c.primary} strokeWidth={2} />
              </View>
              <Text style={[s.cardTitle, { color: c.textPrimary }]}>Part Type</Text>
            </View>
            {renderTypeToggle()}
          </View>

          {/* Details */}
          <View style={[s.card, { backgroundColor: isDark ? c.surface : "#FFF", borderColor: c.border }]}>
            <View style={s.cardHeader}>
              <View style={[s.cardIconBox, { backgroundColor: "#3B82F618" }]}>
                <FileText size={16} color="#3B82F6" strokeWidth={2} />
              </View>
              <Text style={[s.cardTitle, { color: c.textPrimary }]}>Details</Text>
            </View>
            <View style={s.fields}>
              <Field label="Plate Number" required value={form.plateNumber} onChangeText={set("plateNumber")} placeholder="e.g. T123ABC" c={c} />
              <Field label="Model"        required value={form.model}       onChangeText={set("model")}       placeholder="e.g. MAN TGX, Schmitz" c={c} />
              <Field label="Description"           value={form.description} onChangeText={set("description")} placeholder="Optional notes…" multiline c={c} />
            </View>
          </View>

          {/* Submit */}
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={submitting}
            activeOpacity={0.88}
            style={[s.submitBtn, { backgroundColor: c.primary, opacity: submitting ? 0.7 : 1 }]}
          >
            {submitting
              ? <ActivityIndicator color="#FFF" size="small" />
              : <Text style={s.submitText}>Save {form.partType === "HORSE" ? "Horse" : "Trailer"}</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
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

  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 14 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  cardIconBox: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontSize: 14, fontFamily: "Poppins-SemiBold" },
  fields: { gap: 14 },

  typeRow: { flexDirection: "row", gap: 10 },
  typeBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, borderWidth: 1.5, borderRadius: 14,
    paddingVertical: 12,
  },
  typeBtnText: { fontSize: 14, fontFamily: "SpaceGrotesk-SemiBold" },

  submitBtn: {
    borderRadius: 14, paddingVertical: 15,
    alignItems: "center", justifyContent: "center",
  },
  submitText: { color: "#FFF", fontSize: 15, fontFamily: "SpaceGrotesk-SemiBold" },
});
