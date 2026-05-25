import { type DocumentEntry, type FileEntry, registerDriver } from "@/api/register-driver";
import { type Vehicle, getUnassignedActiveVehicles } from "@/api/vehicles";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import * as DocumentPicker from "expo-document-picker";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronLeft,
  Circle,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  Fingerprint,
  Mail,
  Paperclip,
  Plus,
  Search,
  ShieldCheck,
  StickyNote,
  Trash2,
  Truck,
  User,
  UserRound,
  X,
} from "lucide-react-native";
import { useMemo, useState } from "react";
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
import CountryPicker, {
  type CountryCode,
} from "react-native-country-picker-modal";
import { SafeAreaView } from "react-native-safe-area-context";

// ─── Steps ────────────────────────────────────────────────────────────────────

type StepKey = "info" | "details" | "documents" | "vehicle" | "confirm";
const STEPS: StepKey[] = ["info", "details", "documents", "vehicle", "confirm"];
const STEP_LABELS: Record<StepKey, string> = {
  info: "Info",
  details: "Details",
  documents: "Docs",
  vehicle: "Vehicle",
  confirm: "Confirm",
};

// ─── Form state ───────────────────────────────────────────────────────────────

interface DriverForm {
  fullName: string;
  username: string;
  callingCode: string;
  countryCode: CountryCode;
  phoneNumber: string;
  email: string;
  password: string;
  licenseNumber: string;
  nationalId: string;
  notes: string;
  documents: DocumentEntry[];
  vehicleId: string;
  vehicleLabel: string;
  avatarFile: FileEntry | null;
  avatarPreview: string | null;
}

function uid() {
  return Math.random().toString(36).slice(2);
}

function initialForm(): DriverForm {
  return {
    fullName: "",
    username: "",
    callingCode: "255",
    countryCode: "TZ",
    phoneNumber: "",
    email: "",
    password: "",
    licenseNumber: "",
    nationalId: "",
    notes: "",
    documents: [],
    vehicleId: "",
    vehicleLabel: "",
    avatarFile: null,
    avatarPreview: null,
  };
}

// ─── Vehicle helpers ──────────────────────────────────────────────────────────

function vehicleDisplayLabel(v: Vehicle) {
  if (v.type === "HEAVY") {
    const hp = v.horse?.plateNumber ?? v.horse?.model ?? "—";
    const tp = v.trailer?.plateNumber ?? v.trailer?.model ?? "—";
    return `${v.code}  ·  ${hp} / ${tp}`;
  }
  return `${v.code}  ·  ${v.plateNumber ?? v.model}`;
}

function vehicleSubLabel(v: Vehicle) {
  if (v.type === "HEAVY")
    return `Horse: ${v.horse?.model ?? "—"}  ·  Trailer: ${v.trailer?.model ?? "—"}`;
  return v.model;
}

// ─── Reusable Field ───────────────────────────────────────────────────────────

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  icon,
  keyboardType = "default",
  autoCapitalize = "none",
  secureTextEntry = false,
  rightSlot,
  c,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  icon: React.ReactNode;
  keyboardType?: "default" | "email-address" | "phone-pad" | "numeric";
  autoCapitalize?: "none" | "words" | "sentences";
  secureTextEntry?: boolean;
  rightSlot?: React.ReactNode;
  c: ReturnType<typeof useTheme>["colors"];
}) {
  return (
    <View style={fs.group}>
      <Text style={[fs.label, { color: c.textSecondary }]}>{label}</Text>
      <View style={[fs.wrap, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
        {icon}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={c.textMuted}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          secureTextEntry={secureTextEntry}
          style={[fs.input, { color: c.textPrimary }]}
        />
        {rightSlot}
      </View>
    </View>
  );
}

const fs = StyleSheet.create({
  group: { gap: 7 },
  label: { fontSize: 12, fontFamily: "SpaceGrotesk-Medium" },
  wrap: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Regular",
    padding: 0,
    margin: 0,
  },
});

// ─── SummaryRow ───────────────────────────────────────────────────────────────

function SummaryRow({
  label,
  value,
  c,
  last,
}: {
  label: string;
  value: string;
  c: ReturnType<typeof useTheme>["colors"];
  last?: boolean;
}) {
  return (
    <>
      <View style={st.sumRow}>
        <Text style={[st.sumLabel, { color: c.textMuted }]}>{label}</Text>
        <Text style={[st.sumValue, { color: c.textPrimary }]} numberOfLines={2}>
          {value}
        </Text>
      </View>
      {!last && <View style={[st.hairline, { backgroundColor: c.border }]} />}
    </>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function AddDriverScreen() {
  const router   = useRouter();
  const { colors, isDark } = useTheme();
  const { user }  = useAuth();
  const c = colors;

  const [step, setStep]         = useState(0);
  const [form, setForm]         = useState<DriverForm>(initialForm());
  const [formError, setFormError] = useState("");
  const [showPwd, setShowPwd]   = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showCountryPicker, setShowCountryPicker] = useState(false);

  // Vehicle picker
  const [vehicleModal, setVehicleModal]   = useState(false);
  const [vehicles, setVehicles]           = useState<Vehicle[]>([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(false);
  const [vehiclesError, setVehiclesError] = useState("");
  const [vehicleSearch, setVehicleSearch] = useState("");

  const stepKey = STEPS[step];
  const set = (key: keyof DriverForm) => (val: string) =>
    setForm((f) => ({ ...f, [key]: val }));

  // ── Avatar picker ───────────────────────────────────────────────────────────

  const showAvatarPicker = () => {
    Alert.alert("Upload Photo", "Choose how to add the driver's photo", [
      { text: "Take a Photo", onPress: () => pickAvatarFrom("camera") },
      { text: "Choose from Gallery", onPress: () => pickAvatarFrom("gallery") },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const pickAvatarFrom = async (source: "camera" | "gallery") => {
    // Small delay so the Alert dismisses before the native picker opens
    await new Promise((r) => setTimeout(r, 100));
    try {
      if (source === "camera") {
        const { granted } = await ImagePicker.requestCameraPermissionsAsync();
        if (!granted) {
          setFormError("Camera access denied. Please enable it in Settings → JZA Driver.");
          return;
        }
        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          quality: 0.85,
          allowsEditing: true,
          aspect: [1, 1],
        });
        if (result.canceled) return;
        const asset = result.assets[0];
        setForm((f) => ({
          ...f,
          avatarFile: { uri: asset.uri, name: asset.fileName ?? `avatar-${uid()}.jpg`, mimeType: asset.mimeType ?? "image/jpeg" },
          avatarPreview: asset.uri,
        }));
      } else {
        const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!granted) {
          setFormError("Photo library access denied. Please enable it in Settings → JZA Driver.");
          return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 0.85,
          allowsEditing: true,
          aspect: [1, 1],
        });
        if (result.canceled) return;
        const asset = result.assets[0];
        setForm((f) => ({
          ...f,
          avatarFile: { uri: asset.uri, name: asset.fileName ?? `avatar-${uid()}.jpg`, mimeType: asset.mimeType ?? "image/jpeg" },
          avatarPreview: asset.uri,
        }));
      }
    } catch (err) {
      console.error("[Avatar] ERROR:", err);
      setFormError(`Could not open ${source === "camera" ? "camera" : "gallery"}. Error: ${String(err)}`);
    }
  };

  const removeAvatar = () => setForm((f) => ({ ...f, avatarFile: null, avatarPreview: null }));

  // ── Document helpers ────────────────────────────────────────────────────────

  const showDocFilePicker = (docId: string) => {
    Alert.alert("Add Files", "Choose source", [
      { text: "Take a Photo", onPress: () => pickDocFilesFromCamera(docId) },
      { text: "Choose from Gallery", onPress: () => pickDocFilesFromGallery(docId) },
      { text: "Browse Files", onPress: () => pickDocFilesFromBrowser(docId) },
      { text: "Cancel", style: "cancel" },
    ]);
  };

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

  const appendFiles = (docId: string, picked: FileEntry[]) => {
    setForm((f) => ({
      ...f,
      documents: f.documents.map((d) =>
        d.id === docId ? { ...d, files: [...d.files, ...picked] } : d,
      ),
    }));
  };

  const pickDocFilesFromGallery = async (docId: string) => {
    await new Promise((r) => setTimeout(r, 100));
    try {
      const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!granted) {
        setFormError("Photo library access denied. Please enable it in Settings → JZA Driver.");
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        quality: 0.85,
      });
      if (res.canceled) return;
      appendFiles(docId, res.assets.map((a) => ({
        uri: a.uri,
        name: a.fileName ?? `img-${uid()}.jpg`,
        mimeType: a.mimeType ?? "image/jpeg",
      })));
    } catch (err) {
      console.error("[Doc] gallery ERROR:", err);
      setFormError(`Could not open gallery. Error: ${String(err)}`);
    }
  };

  const pickDocFilesFromCamera = async (docId: string) => {
    await new Promise((r) => setTimeout(r, 100));
    try {
      const { granted } = await ImagePicker.requestCameraPermissionsAsync();
      if (!granted) {
        setFormError("Camera access denied. Please enable it in Settings → JZA Driver.");
        return;
      }
      const res = await ImagePicker.launchCameraAsync({ quality: 0.85 });
      if (res.canceled) return;
      const a = res.assets[0];
      appendFiles(docId, [{ uri: a.uri, name: a.fileName ?? `photo-${uid()}.jpg`, mimeType: a.mimeType ?? "image/jpeg" }]);
    } catch (err) {
      console.error("[Doc] camera ERROR:", err);
      setFormError(`Could not open camera. Error: ${String(err)}`);
    }
  };

  const pickDocFilesFromBrowser = async (docId: string) => {
    await new Promise((r) => setTimeout(r, 100));
    try {
      const res = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
      if (res.canceled) return;
      appendFiles(docId, res.assets.map((a) => ({
        uri: a.uri,
        name: a.name,
        mimeType: a.mimeType ?? "application/octet-stream",
      })));
    } catch (err) {
      console.error("[Doc] file browser ERROR:", err);
      setFormError(`Could not open file browser. Error: ${String(err)}`);
    }
  };

  const removeFile = (docId: string, fileIndex: number) => {
    setForm((f) => ({
      ...f,
      documents: f.documents.map((d) =>
        d.id === docId
          ? { ...d, files: d.files.filter((_, i) => i !== fileIndex) }
          : d,
      ),
    }));
  };

  const isImageMime = (mime: string) => mime.startsWith("image/");

  // ── Vehicle picker ──────────────────────────────────────────────────────────

  const openVehicleModal = async () => {
    setVehicleModal(true);
    if (vehicles.length > 0) return;
    setVehiclesLoading(true);
    setVehiclesError("");
    const res = await getUnassignedActiveVehicles(user?.companyId ?? "");
    if (res.success) setVehicles(res.data);
    else setVehiclesError(res.error);
    setVehiclesLoading(false);
  };

  const filteredVehicles = useMemo(() => {
    const q = vehicleSearch.trim().toLowerCase();
    if (!q) return vehicles;
    return vehicles.filter((v) =>
      [v.code, v.model, v.plateNumber, v.horse?.plateNumber, v.horse?.model,
        v.trailer?.plateNumber, v.trailer?.model]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [vehicles, vehicleSearch]);

  // ── Validation ──────────────────────────────────────────────────────────────

  const validate = (s: number) => {
    if (s === 0) {
      if (!form.fullName.trim())   return "Full name is required.";
      if (!form.username.trim())   return "Username is required.";
      if (!form.phoneNumber.trim()) return "Phone number is required.";
      if (!form.email.trim())      return "Email is required.";
      if (!form.password.trim())   return "Password is required.";
      if (form.password.length < 6) return "Password must be at least 6 characters.";
    }
    return "";
  };

  const handleNext = () => {
    const err = validate(step);
    if (err) { setFormError(err); return; }
    setFormError("");
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const handleBack = () => {
    setFormError("");
    setStep((s) => Math.max(s - 1, 0));
  };

  // ── Submit ──────────────────────────────────────────────────────────────────

  const handleSubmit = async () => {
    const err = validate(0);
    if (err) { setFormError(err); return; }

    // Warn if any document card has no name
    const unnamedDocs = form.documents.filter((d) => !d.name.trim());
    if (unnamedDocs.length > 0) {
      setFormError(`${unnamedDocs.length} document(s) are missing a name. Please fill in all document names or remove them before submitting.`);
      return;
    }

    setSubmitting(true);
    setFormError("");

    const hasDetails = form.licenseNumber.trim() || form.nationalId.trim() || form.notes.trim();

    const res = await registerDriver({
      companyId: user?.companyId ?? "",
      username:  form.username.trim(),
      fullName:  form.fullName.trim(),
      countryCode: `+${form.callingCode}`,
      phoneNumber: form.phoneNumber.trim(),
      email:     form.email.trim(),
      password:  form.password,
      otp: null,
      vehicleId: form.vehicleId || null,
      avatarFile: form.avatarFile ?? null,
      driverDetails: hasDetails
        ? { licenseNumber: form.licenseNumber.trim(), nationalId: form.nationalId.trim(), notes: form.notes.trim() }
        : null,
      documents: form.documents,
    });

    setSubmitting(false);
    if (!res.success) { setFormError(res.error); return; }
    router.back();
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  const cardBg = { backgroundColor: isDark ? c.surface : "#FFF", borderColor: c.border };

  const renderStepper = () => (
    <View style={st.stepperRow}>
      {STEPS.map((s, i) => {
        const isActive = i === step;
        const isDone   = i < step;
        return (
          <View key={s} style={st.stepItem}>
            <View style={[st.stepBullet, {
              backgroundColor: isActive || isDone ? c.primary : c.surfaceMuted,
              borderColor: isActive || isDone ? c.primary : c.border,
            }]}>
              {isDone   ? <CheckCircle2 size={15} color="#FFF" strokeWidth={2.2} />
               : isActive ? <Circle size={8} color="#FFF" fill="#FFF" strokeWidth={2} />
               : <Text style={[st.stepNum, { color: c.textMuted }]}>{i + 1}</Text>}
            </View>
            <Text style={[st.stepLabel, { color: isActive ? c.textPrimary : c.textMuted }]}>
              {STEP_LABELS[s]}
            </Text>
          </View>
        );
      })}
    </View>
  );

  // ── Step: Info ──────────────────────────────────────────────────────────────

  const renderInfo = () => (
    <View style={[st.card, cardBg]}>
      <View style={st.cardHead}>
        <UserRound size={18} color={c.primary} strokeWidth={2.2} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[st.cardTitle, { color: c.textPrimary }]}>Basic Information</Text>
          <Text style={[st.cardSub, { color: c.textSecondary }]}>Personal details for the driver account</Text>
        </View>
      </View>

      {/* Avatar picker */}
      <View style={st.avatarSection}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={showAvatarPicker}
          style={[st.avatarCircle, { borderColor: form.avatarPreview ? c.primary : c.border, backgroundColor: c.surfaceMuted }]}
        >
          {form.avatarPreview ? (
            <Image source={{ uri: form.avatarPreview }} style={st.avatarImg} contentFit="cover" />
          ) : (
            <UserRound size={32} color={c.textMuted} strokeWidth={1.5} />
          )}
          {/* Camera badge */}
          <View style={[st.cameraBadge, { backgroundColor: c.primary }]}>
            <Camera size={11} color="#FFF" strokeWidth={2.5} />
          </View>
        </TouchableOpacity>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[st.avatarLabel, { color: c.textPrimary }]}>Profile Photo</Text>
          <Text style={[st.avatarSub, { color: c.textMuted }]}>Optional · Tap to upload from camera or gallery</Text>
          {form.avatarPreview && (
            <TouchableOpacity onPress={removeAvatar} hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}>
              <Text style={[st.avatarRemove, { color: c.danger }]}>Remove photo</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <Field label="Full Name *" value={form.fullName} onChangeText={set("fullName")}
        placeholder="e.g. John Mwalwama" autoCapitalize="words"
        icon={<User size={16} color={c.primary} strokeWidth={2} />} c={c} />

      <Field label="Username *" value={form.username} onChangeText={set("username")}
        placeholder="e.g. john.driver"
        icon={<UserRound size={16} color={c.primary} strokeWidth={2} />} c={c} />

      {/* Phone with country code picker */}
      <View style={fs.group}>
        <Text style={[fs.label, { color: c.textSecondary }]}>Phone Number *</Text>
        <View style={st.phoneRow}>
          {/* Country code button */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setShowCountryPicker(true)}
            style={[st.countryBtn, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
          >
            <CountryPicker
              countryCode={form.countryCode}
              withFlag
              withCallingCode
              withFilter
              withAlphaFilter
              onSelect={(country) => {
                setForm((f) => ({
                  ...f,
                  countryCode: country.cca2,
                  callingCode: country.callingCode[0] ?? "255",
                }));
                setShowCountryPicker(false);
              }}
              visible={showCountryPicker}
              onClose={() => setShowCountryPicker(false)}
              containerButtonStyle={{ display: "none" }}
            />
            <Text style={[st.callingCode, { color: c.textPrimary }]}>
              +{form.callingCode}
            </Text>
          </TouchableOpacity>

          {/* Phone number input */}
          <View style={[st.phoneInput, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
            <TextInput
              value={form.phoneNumber}
              onChangeText={set("phoneNumber")}
              placeholder="700 000 001"
              placeholderTextColor={c.textMuted}
              keyboardType="phone-pad"
              style={[fs.input, { color: c.textPrimary }]}
            />
          </View>
        </View>
      </View>

      <Field label="Email *" value={form.email} onChangeText={set("email")}
        placeholder="driver@example.com" keyboardType="email-address"
        icon={<Mail size={16} color={c.primary} strokeWidth={2} />} c={c} />

      <Field label="Password *" value={form.password} onChangeText={set("password")}
        placeholder="Min. 6 characters" secureTextEntry={!showPwd}
        icon={<ShieldCheck size={16} color={c.primary} strokeWidth={2} />}
        rightSlot={
          <TouchableOpacity onPress={() => setShowPwd((v) => !v)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
            {showPwd ? <EyeOff size={16} color={c.textMuted} strokeWidth={2} />
                     : <Eye    size={16} color={c.textMuted} strokeWidth={2} />}
          </TouchableOpacity>
        }
        c={c}
      />
    </View>
  );

  // ── Step: Details ───────────────────────────────────────────────────────────

  const renderDetails = () => (
    <View style={[st.card, cardBg]}>
      <View style={st.cardHead}>
        <CreditCard size={18} color={c.primary} strokeWidth={2.2} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[st.cardTitle, { color: c.textPrimary }]}>Driver Details</Text>
          <Text style={[st.cardSub, { color: c.textSecondary }]}>License and ID info — all optional</Text>
        </View>
      </View>

      <Field label="License Number" value={form.licenseNumber} onChangeText={set("licenseNumber")}
        placeholder="e.g. TZ-DL-9090"
        icon={<CreditCard size={16} color={c.primary} strokeWidth={2} />} c={c} />

      <Field label="National ID" value={form.nationalId} onChangeText={set("nationalId")}
        placeholder="e.g. NIDA-12345"
        icon={<Fingerprint size={16} color={c.primary} strokeWidth={2} />} c={c} />

      <Field label="Notes" value={form.notes} onChangeText={set("notes")}
        placeholder="Any additional notes…"
        icon={<StickyNote size={16} color={c.primary} strokeWidth={2} />} c={c} />
    </View>
  );

  // ── Step: Documents ─────────────────────────────────────────────────────────

  const renderDocuments = () => (
    <View style={st.docsWrap}>
      <View style={[st.card, cardBg]}>
        <View style={st.cardHead}>
          <FileText size={18} color={c.primary} strokeWidth={2.2} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[st.cardTitle, { color: c.textPrimary }]}>Documents</Text>
            <Text style={[st.cardSub, { color: c.textSecondary }]}>
              Add any number of documents — all optional. Each document can have multiple files.
            </Text>
          </View>
        </View>
      </View>

      {/* Document entries */}
      {form.documents.map((doc, di) => (
        <View key={doc.id} style={[st.docCard, cardBg]}>

          {/* ── Title row ── */}
          <View style={st.docCardHead}>
            <View style={[st.docNumBadge, { backgroundColor: c.primary + "18" }]}>
              <Text style={[st.docNum, { color: c.primary }]}>{di + 1}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Text style={[st.docFieldLabel, { color: c.textMuted }]}>Document name</Text>
                <Text style={{ color: c.danger, fontSize: 11 }}>*</Text>
                {!doc.name.trim() && (
                  <Text style={{ color: c.danger, fontSize: 10, fontFamily: "SpaceGrotesk-Medium" }}>required</Text>
                )}
              </View>
              <TextInput
                value={doc.name}
                onChangeText={(v) => updateDocName(doc.id, v)}
                placeholder="e.g. Driving License, National ID…"
                placeholderTextColor={c.textMuted}
                style={[
                  st.docNameInput,
                  { color: c.textPrimary, borderBottomColor: !doc.name.trim() ? c.danger : c.border },
                ]}
                autoCapitalize="words"
              />
            </View>
            <TouchableOpacity
              onPress={() => removeDocument(doc.id)}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              style={[st.docDeleteBtn, { backgroundColor: c.dangerLight }]}
            >
              <Trash2 size={14} color={c.danger} strokeWidth={2} />
            </TouchableOpacity>
          </View>

          {/* ── Files section label ── */}
          {doc.files.length > 0 && (
            <Text style={[st.docFieldLabel, { color: c.textMuted, marginBottom: -4 }]}>
              Attached files · {doc.files.length}
            </Text>
          )}

          {/* ── Image thumbnails ── */}
          {doc.files.some((f) => isImageMime(f.mimeType)) && (
            <View style={st.thumbRow}>
              {doc.files.map((file, fi) =>
                isImageMime(file.mimeType) ? (
                  <View key={fi} style={st.thumbWrap}>
                    <Image source={{ uri: file.uri }} style={st.thumb} contentFit="cover" />
                    <TouchableOpacity
                      style={[st.thumbRemove, { backgroundColor: "rgba(0,0,0,0.55)" }]}
                      onPress={() => removeFile(doc.id, fi)}
                    >
                      <X size={10} color="#FFF" strokeWidth={3} />
                    </TouchableOpacity>
                  </View>
                ) : null,
              )}
            </View>
          )}

          {/* ── Non-image file chips ── */}
          {doc.files.some((f) => !isImageMime(f.mimeType)) && (
            <View style={st.fileList}>
              {doc.files.map((file, fi) =>
                !isImageMime(file.mimeType) ? (
                  <View key={fi} style={[st.fileRow, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}>
                    <FileText size={13} color="#3B82F6" strokeWidth={2} />
                    <Text style={[st.fileName, { color: c.textPrimary }]} numberOfLines={1}>{file.name}</Text>
                    <TouchableOpacity onPress={() => removeFile(doc.id, fi)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                      <X size={12} color={c.textMuted} strokeWidth={2.5} />
                    </TouchableOpacity>
                  </View>
                ) : null,
              )}
            </View>
          )}

          {/* ── Add files button ── */}
          <TouchableOpacity
            activeOpacity={0.8}
              onPress={() => showDocFilePicker(doc.id)}
            style={[st.attachBtn, { borderColor: c.primary, backgroundColor: c.primary + "08" }]}
          >
            <Paperclip size={14} color={c.primary} strokeWidth={2} />
            <Text style={[st.attachBtnText, { color: c.primary }]}>
              {doc.files.length > 0 ? "Add more files" : "Attach files"}
            </Text>
            {doc.files.length > 0 && (
              <View style={[st.fileCountBadge, { backgroundColor: c.primary + "20" }]}>
                <Text style={[st.fileCountText, { color: c.primary }]}>{doc.files.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      ))}

      {/* Add document button */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={addDocument}
        style={[st.addDocBtn, { borderColor: c.primary, backgroundColor: c.primary + "0D" }]}
      >
        <Plus size={16} color={c.primary} strokeWidth={2.5} />
        <Text style={[st.addDocBtnText, { color: c.primary }]}>Add Document</Text>
      </TouchableOpacity>

      {form.documents.length === 0 && (
        <View style={[st.emptyDocs, { backgroundColor: isDark ? c.surface : "#FFF", borderColor: c.border }]}>
          <FileText size={36} color={c.textMuted} strokeWidth={1.2} />
          <Text style={[st.emptyDocsText, { color: c.textMuted }]}>
            No documents added yet — tap "Add Document" to start.
          </Text>
        </View>
      )}
    </View>
  );

  // ── Step: Vehicle ───────────────────────────────────────────────────────────

  const renderVehicle = () => (
    <View style={[st.card, cardBg]}>
      <View style={st.cardHead}>
        <Truck size={18} color={c.primary} strokeWidth={2.2} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[st.cardTitle, { color: c.textPrimary }]}>Vehicle Assignment</Text>
          <Text style={[st.cardSub, { color: c.textSecondary }]}>Optional — assign a vehicle now or later</Text>
        </View>
      </View>

      <View style={fs.group}>
        <Text style={[fs.label, { color: c.textSecondary }]}>Vehicle</Text>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={openVehicleModal}
          style={[fs.wrap, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
        >
          <Truck size={16} color={c.primary} strokeWidth={2} />
          <Text style={[fs.input, { color: form.vehicleLabel ? c.textPrimary : c.textMuted }]} numberOfLines={1}>
            {form.vehicleLabel || "Select a vehicle…"}
          </Text>
          {form.vehicleId ? (
            <TouchableOpacity
              onPress={() => setForm((f) => ({ ...f, vehicleId: "", vehicleLabel: "" }))}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            >
              <X size={14} color={c.textMuted} strokeWidth={2.5} />
            </TouchableOpacity>
          ) : null}
        </TouchableOpacity>
      </View>

      {!form.vehicleId && (
        <View style={[st.hintBox, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}>
          <Text style={[st.hintText, { color: c.textSecondary }]}>
            Only unassigned vehicles are shown. You can skip this step and assign a vehicle later.
          </Text>
        </View>
      )}
    </View>
  );

  // ── Step: Confirm ───────────────────────────────────────────────────────────

  const renderConfirm = () => (
    <View style={st.confirmWrap}>
      <View style={[st.card, cardBg]}>
        <View style={st.cardHead}>
          <View style={[st.heroBadge, { backgroundColor: c.primary + "18" }]}>
            <ShieldCheck size={20} color={c.primary} strokeWidth={2.2} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[st.cardTitle, { color: c.textPrimary }]}>Review & Register</Text>
            <Text style={[st.cardSub, { color: c.textSecondary }]}>
              Check the details below then tap Register to create the driver account.
            </Text>
          </View>
        </View>
      </View>

      <View style={[st.sumCard, cardBg]}>
        <View style={st.sumHead}>
          <View style={[st.sumIcon, { backgroundColor: "#3B82F618" }]}><UserRound size={15} color="#3B82F6" strokeWidth={2} /></View>
          <Text style={[st.sumTitle, { color: c.textPrimary }]}>Account Info</Text>
        </View>
        <SummaryRow label="Full Name" value={form.fullName || "—"} c={c} />
        <SummaryRow label="Username"  value={form.username  || "—"} c={c} />
        <SummaryRow label="Phone"     value={`+${form.callingCode} ${form.phoneNumber}` || "—"} c={c} />
        <SummaryRow label="Email"     value={form.email     || "—"} c={c} last />
      </View>

      {(form.licenseNumber || form.nationalId || form.notes) ? (
        <View style={[st.sumCard, cardBg]}>
          <View style={st.sumHead}>
            <View style={[st.sumIcon, { backgroundColor: "#F9731618" }]}><CreditCard size={15} color="#F97316" strokeWidth={2} /></View>
            <Text style={[st.sumTitle, { color: c.textPrimary }]}>Driver Details</Text>
          </View>
          {form.licenseNumber ? <SummaryRow label="License" value={form.licenseNumber} c={c} /> : null}
          {form.nationalId    ? <SummaryRow label="Nat. ID"  value={form.nationalId}   c={c} /> : null}
          {form.notes         ? <SummaryRow label="Notes"    value={form.notes}         c={c} last /> : null}
        </View>
      ) : null}

      {form.documents.length > 0 && (
        <View style={[st.sumCard, cardBg]}>
          <View style={st.sumHead}>
            <View style={[st.sumIcon, { backgroundColor: "#3B82F618" }]}><FileText size={15} color="#3B82F6" strokeWidth={2} /></View>
            <Text style={[st.sumTitle, { color: c.textPrimary }]}>Documents</Text>
          </View>
          {form.documents.map((doc, i) => (
            <SummaryRow
              key={doc.id}
              label={doc.name || `Document ${i + 1}`}
              value={`${doc.files.length} file${doc.files.length !== 1 ? "s" : ""}`}
              c={c}
              last={i === form.documents.length - 1}
            />
          ))}
        </View>
      )}

      <View style={[st.sumCard, cardBg]}>
        <View style={st.sumHead}>
          <View style={[st.sumIcon, { backgroundColor: "#22C55E18" }]}><Truck size={15} color="#22C55E" strokeWidth={2} /></View>
          <Text style={[st.sumTitle, { color: c.textPrimary }]}>Vehicle</Text>
        </View>
        <SummaryRow label="Assigned" value={form.vehicleLabel || "None (can be assigned later)"} c={c} last />
      </View>
    </View>
  );

  // ── Main JSX ────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={[st.safe, { backgroundColor: c.background }]} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={st.content}
        >
          {/* Header */}
          <View style={st.headerRow}>
            <TouchableOpacity
              activeOpacity={0.86}
              onPress={() => router.back()}
              style={[st.backBtn, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFF" }]}
            >
              <ArrowLeft size={18} color={c.textPrimary} strokeWidth={2.2} />
            </TouchableOpacity>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[st.title, { color: c.textPrimary }]}>Add Driver</Text>
              <Text style={[st.subtitle, { color: c.textSecondary }]}>
                {stepKey === "info"      && "Enter the driver's account details"}
                {stepKey === "details"   && "Optional license and ID information"}
                {stepKey === "documents" && "Attach documents and files"}
                {stepKey === "vehicle"   && "Optionally assign a vehicle now"}
                {stepKey === "confirm"   && "Review and confirm registration"}
              </Text>
            </View>
          </View>

          {renderStepper()}

          {stepKey === "info"      && renderInfo()}
          {stepKey === "details"   && renderDetails()}
          {stepKey === "documents" && renderDocuments()}
          {stepKey === "vehicle"   && renderVehicle()}
          {stepKey === "confirm"   && renderConfirm()}

          {formError ? (
            <View style={[st.errorBox, { backgroundColor: c.dangerLight }]}>
              <AlertCircle size={14} color={c.danger} strokeWidth={2} />
              <Text style={[st.errorText, { color: c.danger }]}>{formError}</Text>
            </View>
          ) : null}

          {/* Navigation */}
          <View style={st.actionRow}>
            {step > 0 ? (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={handleBack}
                style={[st.secondaryBtn, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFF" }]}
              >
                <ChevronLeft size={18} color={c.textPrimary} strokeWidth={2.2} />
                <Text style={[st.secondaryBtnText, { color: c.textPrimary }]}>Back</Text>
              </TouchableOpacity>
            ) : <View style={{ flex: 1 }} />}

            {step < STEPS.length - 1 ? (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={handleNext}
                style={[st.primaryBtn, { backgroundColor: c.primary }]}
              >
                <Text style={st.primaryBtnText}>Next</Text>
                <ArrowRight size={18} color="#FFF" strokeWidth={2.2} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={handleSubmit}
                disabled={submitting}
                style={[st.primaryBtn, { backgroundColor: c.primary, opacity: submitting ? 0.7 : 1 }]}
              >
                {submitting
                  ? <ActivityIndicator color="#FFF" size="small" />
                  : <>
                      <Text style={st.primaryBtnText}>Register</Text>
                      <CheckCircle2 size={18} color="#FFF" strokeWidth={2.2} />
                    </>}
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Vehicle picker modal ─────────────────────────────────────────── */}
      <Modal visible={vehicleModal} animationType="slide" transparent onRequestClose={() => setVehicleModal(false)}>
        <Pressable style={st.modalOverlay} onPress={() => setVehicleModal(false)}>
          <Pressable style={[st.modalSheet, { backgroundColor: isDark ? c.surface : "#FFF" }]} onPress={() => undefined}>
            <View style={st.modalHeader}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={[st.modalTitle, { color: c.textPrimary }]}>Select Vehicle</Text>
                <Text style={[st.modalSub, { color: c.textSecondary }]}>Showing unassigned vehicles only</Text>
              </View>
              <TouchableOpacity onPress={() => setVehicleModal(false)} style={[st.closeBtn, { backgroundColor: c.surfaceMuted }]} activeOpacity={0.8}>
                <X size={18} color={c.textPrimary} strokeWidth={2.2} />
              </TouchableOpacity>
            </View>

            <View style={[st.modalSearch, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
              <Search size={15} color={c.textMuted} strokeWidth={2} />
              <TextInput
                value={vehicleSearch}
                onChangeText={setVehicleSearch}
                placeholder="Search by code, plate, model…"
                placeholderTextColor={c.textMuted}
                style={[fs.input, { color: c.textPrimary }]}
                autoCorrect={false}
                autoCapitalize="none"
              />
              {vehicleSearch.length > 0 && (
                <TouchableOpacity onPress={() => setVehicleSearch("")} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                  <X size={13} color={c.textMuted} strokeWidth={2.5} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={st.modalList}>
              {vehiclesLoading ? (
                <View style={st.modalCenter}><ActivityIndicator color={c.primary} /><Text style={[st.modalHint, { color: c.textMuted }]}>Loading vehicles…</Text></View>
              ) : vehiclesError ? (
                <View style={st.modalCenter}><AlertCircle size={32} color={c.danger} strokeWidth={1.5} /><Text style={[st.modalHint, { color: c.textMuted }]}>{vehiclesError}</Text></View>
              ) : filteredVehicles.length === 0 ? (
                <View style={st.modalCenter}>
                  <Truck size={36} color={c.textMuted} strokeWidth={1.2} />
                  <Text style={[st.modalHint, { color: c.textMuted }]}>
                    {vehicleSearch ? `No vehicles match "${vehicleSearch}"` : "No unassigned vehicles"}
                  </Text>
                </View>
              ) : filteredVehicles.map((v) => (
                <TouchableOpacity
                  key={v.id}
                  activeOpacity={0.82}
                  onPress={() => { setForm((f) => ({ ...f, vehicleId: v.id, vehicleLabel: vehicleDisplayLabel(v) })); setVehicleModal(false); }}
                  style={[st.vehicleRow, { borderColor: form.vehicleId === v.id ? c.primary : c.border, backgroundColor: form.vehicleId === v.id ? c.primary + "10" : c.surfaceMuted }]}
                >
                  <View style={[st.vehicleIcon, { backgroundColor: c.primary + "18" }]}>
                    <Truck size={18} color={c.primary} strokeWidth={2} />
                  </View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={[st.vehicleCode, { color: c.textPrimary }]} numberOfLines={1}>{vehicleDisplayLabel(v)}</Text>
                    <Text style={[st.vehicleSub, { color: c.textSecondary }]} numberOfLines={1}>{vehicleSubLabel(v)}</Text>
                    {v.type === "HEAVY" && (
                      <View style={[st.typeBadge, { backgroundColor: "#3B82F618" }]}>
                        <Text style={[st.typeBadgeText, { color: "#3B82F6" }]}>HEAVY</Text>
                      </View>
                    )}
                  </View>
                  {form.vehicleId === v.id && <CheckCircle2 size={18} color={c.primary} strokeWidth={2} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const st = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 20, paddingBottom: 40, gap: 16 },

  headerRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  backBtn: { width: 42, height: 42, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 24, fontFamily: "Poppins-Bold" },
  subtitle: { fontSize: 13, lineHeight: 19, fontFamily: "SpaceGrotesk-Regular" },

  stepperRow: { flexDirection: "row", justifyContent: "space-between", gap: 6 },
  stepItem: { flex: 1, alignItems: "center", gap: 7 },
  stepBullet: { width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  stepNum: { fontSize: 12, fontFamily: "Poppins-SemiBold" },
  stepLabel: { fontSize: 10, textAlign: "center", fontFamily: "SpaceGrotesk-Medium" },

  card: { borderWidth: 1, borderRadius: 24, padding: 18, gap: 14 },
  cardHead: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  cardTitle: { fontSize: 17, fontFamily: "Poppins-SemiBold" },
  cardSub: { fontSize: 12, lineHeight: 18, fontFamily: "SpaceGrotesk-Regular" },

  // Avatar picker
  avatarSection: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatarCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    position: "relative",
  },
  avatarImg: { width: 76, height: 76, borderRadius: 38 },
  cameraBadge: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#FFF",
  },
  avatarLabel: { fontSize: 14, fontFamily: "Poppins-SemiBold" },
  avatarSub: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular", lineHeight: 16 },
  avatarRemove: { fontSize: 12, fontFamily: "SpaceGrotesk-Medium" },

  // Avatar source modal
  avatarSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 36,
    gap: 0,
  },
  avatarSourceBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },
  avatarSourceIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  avatarSourceTitle: { fontSize: 14, fontFamily: "Poppins-SemiBold", marginBottom: 2 },
  avatarSourceSub: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },
  avatarCancelBtn: { borderWidth: 1, borderRadius: 14, paddingVertical: 13, alignItems: "center", marginTop: 4 },
  avatarCancelText: { fontSize: 14, fontFamily: "SpaceGrotesk-Medium" },

  // Phone row
  phoneRow: { flexDirection: "row", gap: 8 },
  countryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  callingCode: { fontSize: 14, fontFamily: "SpaceGrotesk-Medium" },
  phoneInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
  },

  hintBox: { borderWidth: 1, borderRadius: 14, padding: 12 },
  hintText: { fontSize: 12, lineHeight: 18, fontFamily: "SpaceGrotesk-Regular" },

  // Documents
  docsWrap: { gap: 12 },
  docCard: { borderWidth: 1, borderRadius: 20, padding: 14, gap: 10 },
  docCardHead: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  docNumBadge: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", marginBottom: 2 },
  docNum: { fontSize: 12, fontFamily: "Poppins-SemiBold" },
  docFieldLabel: { fontSize: 11, fontFamily: "SpaceGrotesk-Medium", marginBottom: 4 },
  docNameInput: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Medium",
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 6,
    padding: 0,
    margin: 0,
  },
  docDeleteBtn: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center", marginBottom: 2 },
  // Image thumbnails
  thumbRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  thumbWrap: { width: 72, height: 72, borderRadius: 10, overflow: "hidden", position: "relative" },
  thumb: { width: 72, height: 72 },
  thumbRemove: { position: "absolute", top: 4, right: 4, width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  // File chips
  fileList: { gap: 6 },
  fileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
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
  fileCountBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  fileCountText: { fontSize: 11, fontFamily: "SpaceGrotesk-Bold" },
  addDocBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderRadius: 16,
    paddingVertical: 14,
  },
  addDocBtnText: { fontSize: 14, fontFamily: "Poppins-SemiBold" },
  emptyDocs: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  emptyDocsText: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular", textAlign: "center", lineHeight: 20 },

  // Error
  errorBox: { borderRadius: 14, padding: 12, flexDirection: "row", alignItems: "center", gap: 8 },
  errorText: { fontSize: 13, fontFamily: "SpaceGrotesk-Medium", flex: 1 },

  // Action row
  actionRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  secondaryBtn: { flex: 1, borderWidth: 1, borderRadius: 18, paddingVertical: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 },
  secondaryBtnText: { fontSize: 14, fontFamily: "Poppins-SemiBold" },
  primaryBtn: { flex: 1.2, borderRadius: 18, paddingVertical: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  primaryBtnText: { color: "#FFF", fontSize: 15, fontFamily: "Poppins-SemiBold" },

  // Confirm
  confirmWrap: { gap: 12 },
  heroBadge: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  sumCard: { borderWidth: 1, borderRadius: 20, padding: 14 },
  sumHead: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  sumIcon: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  sumTitle: { fontSize: 14, fontFamily: "Poppins-SemiBold" },
  sumRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", paddingVertical: 9, gap: 12 },
  sumLabel: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", flex: 1 },
  sumValue: { fontSize: 13, fontFamily: "SpaceGrotesk-Medium", flex: 2, textAlign: "right" },
  hairline: { height: StyleSheet.hairlineWidth },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: "rgba(10,14,24,0.55)", justifyContent: "flex-end" },
  modalSheet: { height: "72%", borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 32 },
  modalHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 16 },
  modalTitle: { fontSize: 20, fontFamily: "Poppins-SemiBold" },
  modalSub: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },
  closeBtn: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  modalSearch: { flexDirection: "row", alignItems: "center", gap: 9, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, paddingVertical: 10, marginBottom: 14 },
  modalList: { gap: 10, paddingBottom: 12 },
  modalCenter: { alignItems: "center", paddingVertical: 40, gap: 12 },
  modalHint: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular", textAlign: "center" },
  vehicleRow: { borderWidth: 1, borderRadius: 16, padding: 13, flexDirection: "row", alignItems: "center", gap: 12 },
  vehicleIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  vehicleCode: { fontSize: 13, fontFamily: "Poppins-SemiBold" },
  vehicleSub: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular" },
  typeBadge: { alignSelf: "flex-start", paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, marginTop: 3 },
  typeBadgeText: { fontSize: 9, fontFamily: "SpaceGrotesk-SemiBold", letterSpacing: 0.5 },
});
