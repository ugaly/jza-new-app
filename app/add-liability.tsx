import { createLiability } from "@/api/liabilities";
import { getCompanyDrivers } from "@/api/drivers";
import { resolveUrl } from "@/api/config";
import type { FileEntry } from "@/api/register-driver";
import AuthImage from "@/components/AuthImage";
import { useApiError } from "@/context/ApiErrorContext";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { formatTzsAmountInput, parseFormattedAmount } from "@/lib/amount";
import { useRouter } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, CreditCard, Search, X } from "lucide-react-native";
import { useMemo, useState } from "react";

export default function AddLiabilityScreen() {
  const { colors } = useTheme();
  const { user, isOwner } = useAuth();
  const { showApiError } = useApiError();
  const router = useRouter();
  const c = colors;

  const [saving, setSaving] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [driverSearch, setDriverSearch] = useState("");
  const [driversLoading, setDriversLoading] = useState(false);
  const [drivers, setDrivers] = useState<{ id: string; fullName: string; avatarUrl: string | null }[]>([]);
  const [driverId, setDriverId] = useState("");
  const [driverName, setDriverName] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [file, setFile] = useState<FileEntry | null>(null);

  const filteredDrivers = useMemo(() => {
    const q = driverSearch.trim().toLowerCase();
    if (!q) return drivers;
    return drivers.filter((d) => d.fullName.toLowerCase().includes(q));
  }, [driverSearch, drivers]);

  const openDriverPicker = async () => {
    if (!isOwner || !user?.companyId) return;
    setPickerOpen(true);
    if (drivers.length > 0) return;
    setDriversLoading(true);
    const res = await getCompanyDrivers(user.companyId, 0, 120, { status: "active" });
    setDriversLoading(false);
    if (!res.success) {
      showApiError(res.error);
      return;
    }
    setDrivers(
      res.data.items
        .filter((d) => d.userType === "DRIVER")
        .map((d) => ({ id: d.id, fullName: d.fullName, avatarUrl: d.avatarUrl ?? null })),
    );
  };

  const pickSingleFile = async () => {
    const res = await DocumentPicker.getDocumentAsync({ multiple: false, copyToCacheDirectory: true });
    if (res.canceled) return;
    const a = res.assets[0];
    setFile({ uri: a.uri, name: a.name, mimeType: a.mimeType ?? "application/octet-stream" });
  };

  const submit = async () => {
    if (!driverId || !name.trim() || !amount.trim() || saving) return;
    const parsedAmount = parseFormattedAmount(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return;
    setSaving(true);
    const res = await createLiability(
      {
        driverUserId: driverId,
        name: name.trim(),
        description: description.trim() || null,
        amount: parsedAmount,
        referenceNumber: reference.trim() || null,
      },
      file,
    );
    setSaving(false);
    if (!res.success) {
      showApiError(res.error);
      return;
    }
    router.back();
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.surface }]} edges={["top"]}>
      <View style={[styles.header, { borderBottomColor: c.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={c.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: c.textPrimary }]}>Add liability</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity
          onPress={() => void openDriverPicker()}
          style={[styles.inputLike, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
        >
          <Text style={{ color: driverName ? c.textPrimary : c.textMuted }}>
            {driverName || "Select active driver"}
          </Text>
        </TouchableOpacity>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Name"
          placeholderTextColor={c.textMuted}
          style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
        />
        <TextInput
          value={amount}
          onChangeText={(v) => setAmount(formatTzsAmountInput(v))}
          placeholder="Amount"
          placeholderTextColor={c.textMuted}
          keyboardType="numeric"
          style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
        />
        <TextInput
          value={reference}
          onChangeText={setReference}
          placeholder="Reference number (optional)"
          placeholderTextColor={c.textMuted}
          style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
        />
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="Description (optional)"
          placeholderTextColor={c.textMuted}
          style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
        />
        <TouchableOpacity onPress={() => void pickSingleFile()} style={[styles.ghostBtn, { borderColor: c.border }]}>
          <Text style={{ color: c.textSecondary }}>{file ? file.name : "Attach document"}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          disabled={saving}
          onPress={() => void submit()}
          style={[styles.primaryBtn, { backgroundColor: c.primary, opacity: saving ? 0.6 : 1 }]}
        >
          {saving ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={styles.primaryBtnText}>Add liability</Text>}
        </TouchableOpacity>
      </ScrollView>

      <Modal visible={pickerOpen} transparent animationType="slide" onRequestClose={() => setPickerOpen(false)}>
        <View style={styles.overlay}>
          <View style={[styles.pickerCard, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={styles.pickerHeader}>
              <Text style={[styles.modalTitle, { color: c.textPrimary }]}>Select driver</Text>
              <TouchableOpacity onPress={() => setPickerOpen(false)}><X size={20} color={c.textMuted} /></TouchableOpacity>
            </View>
            <View style={[styles.searchWrap, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
              <Search size={14} color={c.textMuted} />
              <TextInput
                value={driverSearch}
                onChangeText={setDriverSearch}
                placeholder="Search active driver"
                placeholderTextColor={c.textMuted}
                style={{ flex: 1, color: c.textPrimary }}
              />
            </View>
            {driversLoading ? (
              <ActivityIndicator color={c.primary} style={{ marginTop: 16 }} />
            ) : (
              <ScrollView style={{ marginTop: 10 }}>
                {filteredDrivers.map((d) => (
                  <TouchableOpacity
                    key={d.id}
                    style={[styles.driverRow, { borderBottomColor: c.border }]}
                    onPress={() => {
                      setDriverId(d.id);
                      setDriverName(d.fullName);
                      setPickerOpen(false);
                    }}
                  >
                    {d.avatarUrl ? (
                      <AuthImage
                        source={{ uri: resolveUrl(d.avatarUrl) }}
                        style={styles.driverAvatar}
                        contentFit="cover"
                      />
                    ) : (
                      <View style={[styles.driverAvatarFallback, { backgroundColor: c.primary + "20" }]}>
                        <Text style={[styles.driverAvatarInitials, { color: c.primary }]}>
                          {d.fullName
                            .split(" ")
                            .map((w) => w[0] ?? "")
                            .join("")
                            .toUpperCase()
                            .slice(0, 2)}
                        </Text>
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: c.textPrimary, fontFamily: "Poppins-SemiBold", fontSize: 14 }}>
                        {d.fullName}
                      </Text>
                      <Text style={{ color: c.textMuted, fontFamily: "SpaceGrotesk-Regular", fontSize: 12 }}>
                        Active driver
                      </Text>
                    </View>
                    <CreditCard size={14} color={c.primary} />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontFamily: "Poppins-SemiBold" },
  content: { padding: 16, gap: 10 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: "SpaceGrotesk-Regular",
  },
  inputLike: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12 },
  primaryBtn: { borderRadius: 12, paddingVertical: 12, alignItems: "center", justifyContent: "center" },
  primaryBtnText: { color: "#FFF", fontFamily: "Poppins-SemiBold" },
  ghostBtn: { borderWidth: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 },
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  pickerCard: {
    height: "80%",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  pickerHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  modalTitle: { fontSize: 17, fontFamily: "Poppins-SemiBold" },
  searchWrap: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  driverRow: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
    paddingHorizontal: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  driverAvatar: { width: 36, height: 36, borderRadius: 18 },
  driverAvatarFallback: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  driverAvatarInitials: { fontSize: 12, fontFamily: "Poppins-SemiBold" },
});
