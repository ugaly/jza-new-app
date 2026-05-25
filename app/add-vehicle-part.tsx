import {
  type RegisterVehiclePartPayload,
  type VehiclePartDocumentEntry,
  type VehiclePartFileEntry,
  type VehiclePartType,
  registerVehiclePart,
} from "@/api/vehicle-parts";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import * as DocumentPicker from "expo-document-picker";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Paperclip,
  Plus,
  Trash2,
  Truck,
  X,
} from "lucide-react-native";
import { useState } from "react";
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

// ─── Form ─────────────────────────────────────────────────────────────────────

interface Form {
  partType: VehiclePartType;
  plateNumber: string;
  model: string;
  description: string;
  documents: VehiclePartDocumentEntry[];
}

const INIT: Form = { partType: "HORSE", plateNumber: "", model: "", description: "", documents: [] };

function uid() {
  return Math.random().toString(36).slice(2);
}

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

  const isImageMime = (mime: string) => mime.startsWith("image/");

  const addDocument = () => {
    setForm((f) => ({
      ...f,
      documents: [...f.documents, { id: uid(), name: "", files: [] }],
    }));
  };

  const removeDocument = (id: string) => {
    setForm((f) => ({ ...f, documents: f.documents.filter((d) => d.id !== id) }));
  };

  const updateDocName = (id: string, name: string) => {
    setForm((f) => ({
      ...f,
      documents: f.documents.map((d) => (d.id === id ? { ...d, name } : d)),
    }));
  };

  const appendFiles = (docId: string, picked: VehiclePartFileEntry[]) => {
    setForm((f) => ({
      ...f,
      documents: f.documents.map((d) =>
        d.id === docId ? { ...d, files: [...d.files, ...picked] } : d,
      ),
    }));
  };

  const removeFile = (docId: string, fileIndex: number) => {
    setForm((f) => ({
      ...f,
      documents: f.documents.map((d) =>
        d.id === docId ? { ...d, files: d.files.filter((_, i) => i !== fileIndex) } : d,
      ),
    }));
  };

  const pickDocFilesFromGallery = async (docId: string) => {
    await new Promise((r) => setTimeout(r, 100));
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
      appendFiles(
        docId,
        res.assets.map((a) => ({
          uri: a.uri,
          name: a.fileName ?? `img-${uid()}.jpg`,
          mimeType: a.mimeType ?? "image/jpeg",
        })),
      );
    } catch (err) {
      setFormError(`Could not open gallery. Error: ${String(err)}`);
    }
  };

  const pickDocFilesFromCamera = async (docId: string) => {
    await new Promise((r) => setTimeout(r, 100));
    try {
      const { granted } = await ImagePicker.requestCameraPermissionsAsync();
      if (!granted) {
        setFormError("Camera access denied.");
        return;
      }
      const res = await ImagePicker.launchCameraAsync({ quality: 0.85 });
      if (res.canceled) return;
      const a = res.assets[0];
      appendFiles(docId, [{
        uri: a.uri,
        name: a.fileName ?? `photo-${uid()}.jpg`,
        mimeType: a.mimeType ?? "image/jpeg",
      }]);
    } catch (err) {
      setFormError(`Could not open camera. Error: ${String(err)}`);
    }
  };

  const pickDocFilesFromBrowser = async (docId: string) => {
    await new Promise((r) => setTimeout(r, 100));
    try {
      const res = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
      if (res.canceled) return;
      appendFiles(
        docId,
        res.assets.map((a) => ({
          uri: a.uri,
          name: a.name,
          mimeType: a.mimeType ?? "application/octet-stream",
        })),
      );
    } catch (err) {
      setFormError(`Could not open file browser. Error: ${String(err)}`);
    }
  };

  const showDocFilePicker = (docId: string) => {
    Alert.alert("Add Files", "Choose source", [
      { text: "Take a Photo", onPress: () => pickDocFilesFromCamera(docId) },
      { text: "Choose from Gallery", onPress: () => pickDocFilesFromGallery(docId) },
      { text: "Browse Files", onPress: () => pickDocFilesFromBrowser(docId) },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const validate = (): string | null => {
    if (!form.plateNumber.trim()) return "Plate number is required.";
    if (!form.model.trim())       return "Model is required.";
    return null;
  };

  const handleSubmit = async () => {
    const err = validate();
    if (err) { setFormError(err); return; }
    const unnamedDocs = form.documents.filter((d) => !d.name.trim());
    if (unnamedDocs.length > 0) {
      setFormError("Some documents are missing a name. Fill names or remove those cards.");
      return;
    }
    setSubmitting(true);
    setFormError("");

    const payload: RegisterVehiclePartPayload = {
      companyId:   user?.companyId ?? "",
      partType:    form.partType,
      plateNumber: form.plateNumber.trim().toUpperCase(),
      model:       form.model.trim(),
      description: form.description.trim(),
      documents: form.documents,
    };

    const res = await registerVehiclePart(payload);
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

          {/* Documents (optional) */}
          <View style={[s.card, { backgroundColor: isDark ? c.surface : "#FFF", borderColor: c.border }]}>
            <View style={s.cardHeader}>
              <View style={[s.cardIconBox, { backgroundColor: "#3B82F618" }]}>
                <FileText size={16} color="#3B82F6" strokeWidth={2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.cardTitle, { color: c.textPrimary }]}>Documents (Optional)</Text>
                <Text style={[s.cardSub, { color: c.textMuted }]}>
                  Add document cards with optional files.
                </Text>
              </View>
            </View>

            {form.documents.map((doc, di) => (
              <View key={doc.id} style={[s.docCard, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
                <View style={s.docHead}>
                  <Text style={[s.docIndex, { color: c.primary }]}>#{di + 1}</Text>
                  <TextInput
                    value={doc.name}
                    onChangeText={(v) => updateDocName(doc.id, v)}
                    placeholder="Document name (e.g. Insurance)"
                    placeholderTextColor={c.textMuted}
                    style={[s.docNameInput, { color: c.textPrimary, borderBottomColor: c.border }]}
                  />
                  <TouchableOpacity onPress={() => removeDocument(doc.id)} style={s.docDeleteBtn}>
                    <Trash2 size={14} color={c.danger} strokeWidth={2} />
                  </TouchableOpacity>
                </View>

                {doc.files.some((f) => isImageMime(f.mimeType)) && (
                  <View style={s.thumbRow}>
                    {doc.files.map((file, fi) =>
                      isImageMime(file.mimeType) ? (
                        <View key={`${doc.id}-img-${fi}`} style={s.thumbWrap}>
                          <Image source={{ uri: file.uri }} style={s.thumb} contentFit="cover" />
                          <TouchableOpacity style={s.thumbRemove} onPress={() => removeFile(doc.id, fi)}>
                            <X size={10} color="#FFF" strokeWidth={3} />
                          </TouchableOpacity>
                        </View>
                      ) : null,
                    )}
                  </View>
                )}

                {doc.files.some((f) => !isImageMime(f.mimeType)) && (
                  <View style={s.fileList}>
                    {doc.files.map((file, fi) =>
                      !isImageMime(file.mimeType) ? (
                        <View key={`${doc.id}-file-${fi}`} style={[s.fileRow, { borderColor: c.border }]}>
                          <FileText size={13} color="#3B82F6" strokeWidth={2} />
                          <Text style={[s.fileName, { color: c.textPrimary }]} numberOfLines={1}>
                            {file.name}
                          </Text>
                          <TouchableOpacity onPress={() => removeFile(doc.id, fi)}>
                            <X size={12} color={c.textMuted} strokeWidth={2.5} />
                          </TouchableOpacity>
                        </View>
                      ) : null,
                    )}
                  </View>
                )}

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => showDocFilePicker(doc.id)}
                  style={[s.attachBtn, { borderColor: c.primary, backgroundColor: c.primary + "08" }]}
                >
                  <Paperclip size={14} color={c.primary} strokeWidth={2} />
                  <Text style={[s.attachBtnText, { color: c.primary }]}>
                    {doc.files.length > 0 ? "Add more files" : "Attach files"}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={addDocument}
              style={[s.addDocBtn, { borderColor: c.primary, backgroundColor: c.primary + "0D" }]}
            >
              <Plus size={16} color={c.primary} strokeWidth={2.5} />
              <Text style={[s.addDocBtnText, { color: c.primary }]}>Add Document</Text>
            </TouchableOpacity>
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
  cardSub: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", marginTop: 1 },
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

  docCard: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 9 },
  docHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  docIndex: { width: 22, fontSize: 12, fontFamily: "Poppins-SemiBold" },
  docNameInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Medium",
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 6,
    padding: 0,
    margin: 0,
  },
  docDeleteBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EF444418",
  },
  thumbRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  thumbWrap: { width: 72, height: 72, borderRadius: 10, overflow: "hidden", position: "relative" },
  thumb: { width: 72, height: 72 },
  thumbRemove: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  fileList: { gap: 6 },
  fileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: "#FFFFFF10",
  },
  fileName: { flex: 1, fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },
  attachBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  attachBtnText: { flex: 1, fontSize: 13, fontFamily: "SpaceGrotesk-Medium" },
  addDocBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderRadius: 14,
    paddingVertical: 12,
  },
  addDocBtnText: { fontSize: 14, fontFamily: "Poppins-SemiBold" },
});
