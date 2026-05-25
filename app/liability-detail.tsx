import {
  createLiabilityInstallment,
  getLiability,
  type LiabilityResponse,
} from "@/api/liabilities";
import type { FileEntry } from "@/api/register-driver";
import { useApiError } from "@/context/ApiErrorContext";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { resolveUrl } from "@/api/config";
import FilePreviewModal from "@/components/FilePreviewModal";
import ImagePreviewModal from "@/components/ImagePreviewModal";
import { formatTzsAmountInput, parseFormattedAmount } from "@/lib/amount";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { ActivityIndicator, Alert, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, Paperclip, Plus, X } from "lucide-react-native";
import { useCallback, useState } from "react";

function money(v: number) {
  return v.toLocaleString(undefined, { maximumFractionDigits: 0 });
}

export default function LiabilityDetailScreen() {
  const { colors } = useTheme();
  const { isOwner } = useAuth();
  const { showApiError } = useApiError();
  const router = useRouter();
  const { liabilityId } = useLocalSearchParams<{ liabilityId: string }>();
  const c = colors;
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [row, setRow] = useState<LiabilityResponse | null>(null);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [reference, setReference] = useState("");
  const [file, setFile] = useState<FileEntry | null>(null);
  const [saving, setSaving] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [previewFileUrl, setPreviewFileUrl] = useState<string | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!liabilityId) return;
    setLoading(true);
    const res = await getLiability(liabilityId);
    setLoading(false);
    if (!res.success) {
      showApiError(res.error);
      return;
    }
    setRow(res.data);
  }, [liabilityId, showApiError]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const pickFilePrompt = () => {
    Alert.alert("Attach file", "Choose source", [
      {
        text: "Gallery",
        onPress: () =>
          void (async () => {
            const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (!p.granted) return;
            const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.85 });
            if (res.canceled) return;
            const a = res.assets[0];
            setFile({ uri: a.uri, name: a.fileName ?? `img-${Date.now()}.jpg`, mimeType: a.mimeType ?? "image/jpeg" });
          })(),
      },
      {
        text: "Take photo",
        onPress: () =>
          void (async () => {
            const p = await ImagePicker.requestCameraPermissionsAsync();
            if (!p.granted) return;
            const res = await ImagePicker.launchCameraAsync({ quality: 0.85 });
            if (res.canceled) return;
            const a = res.assets[0];
            setFile({ uri: a.uri, name: a.fileName ?? `photo-${Date.now()}.jpg`, mimeType: a.mimeType ?? "image/jpeg" });
          })(),
      },
      {
        text: "Upload file",
        onPress: () =>
          void (async () => {
            const res = await DocumentPicker.getDocumentAsync({ multiple: false, copyToCacheDirectory: true });
            if (res.canceled) return;
            const a = res.assets[0];
            setFile({ uri: a.uri, name: a.name, mimeType: a.mimeType ?? "application/octet-stream" });
          })(),
      },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const submitInstallment = async () => {
    if (!row || row.status !== "IN_PROGRESS" || !isOwner || saving) return;
    const parsed = parseFormattedAmount(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    setSaving(true);
    const res = await createLiabilityInstallment(
      row.id,
      {
        amount: parsed,
        paidAt: new Date().toISOString(),
        description: description.trim() || null,
        referenceNumber: reference.trim() || null,
      },
      file,
    );
    setSaving(false);
    if (!res.success) {
      showApiError(res.error);
      return;
    }
    setAmount("");
    setDescription("");
    setReference("");
    setFile(null);
    await load();
  };

  const isImageUrl = (url: string) => /\.(jpe?g|png|gif|webp)$/i.test(url);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.surface }]} edges={["top"]}>
      <View style={[styles.header, { borderBottomColor: c.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={c.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: c.textPrimary }]}>Liability details</Text>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={c.primary} /></View>
      ) : !row ? (
        <View style={styles.center}><Text style={{ color: c.textMuted }}>No liability found.</Text></View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={[styles.card, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
            <Text style={[styles.name, { color: c.textPrimary }]}>{row.name}</Text>
            <Text style={{ color: c.textSecondary }}>{row.driverName}</Text>
            <Text style={{ color: c.textMuted }}>Status: {row.status}</Text>
            <View style={styles.row}><Text style={{ color: c.textMuted }}>Amount</Text><Text style={{ color: c.textPrimary }}>{money(row.amount)}</Text></View>
            <View style={styles.row}><Text style={{ color: c.textMuted }}>Paid</Text><Text style={{ color: "#22C55E" }}>{money(row.paidAmount)}</Text></View>
            <View style={styles.row}><Text style={{ color: c.textMuted }}>Remaining</Text><Text style={{ color: c.textPrimary }}>{money(row.remainingAmount)}</Text></View>
          </View>

          <View style={[styles.card, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>Installments</Text>
              {isOwner && row.status === "IN_PROGRESS" ? (
                <TouchableOpacity onPress={() => setAddOpen(true)} style={[styles.addBtn, { backgroundColor: c.primary }]}>
                  <Plus size={15} color="#FFF" />
                  <Text style={styles.addBtnText}>Add installment</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            {row.installments.length === 0 ? (
              <Text style={{ color: c.textMuted }}>No installments yet.</Text>
            ) : (
              <View style={[styles.tableWrap, { borderColor: c.border }]}>
                <View style={[styles.tableHead, { borderBottomColor: c.border, backgroundColor: c.surface }]}>
                  <Text style={[styles.th, { color: c.textMuted }]}>Amount</Text>
                  <Text style={[styles.th, { color: c.textMuted }]}>Paid at</Text>
                  <Text style={[styles.th, { color: c.textMuted }]}>File</Text>
                </View>
                {row.installments.map((it) => (
                  <View key={it.id} style={[styles.tr, { borderBottomColor: c.border }]}>
                    <Text style={[styles.tdStrong, { color: c.textPrimary }]}>{money(it.amount)}</Text>
                    <Text style={[styles.td, { color: c.textSecondary }]}>{new Date(it.paidAt).toLocaleDateString()}</Text>
                    {it.documentUrl ? (
                      <TouchableOpacity
                        onPress={() => {
                          const url = resolveUrl(it.documentUrl) ?? it.documentUrl;
                          if (isImageUrl(url)) setPreviewImageUrl(url);
                          else setPreviewFileUrl(url);
                        }}
                      >
                        <Paperclip size={16} color={c.primary} />
                      </TouchableOpacity>
                    ) : (
                      <Text style={[styles.td, { color: c.textMuted }]}>—</Text>
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      )}

      <Modal visible={addOpen} transparent animationType="slide" onRequestClose={() => setAddOpen(false)}>
        <View style={styles.overlay}>
          <View style={[styles.addModalCard, { backgroundColor: c.surface, borderColor: c.border, paddingTop: insets.top + 10 }]}>
            <View style={styles.modalHead}>
              <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>Add installment</Text>
              <TouchableOpacity onPress={() => setAddOpen(false)}>
                <X size={20} color={c.textMuted} />
              </TouchableOpacity>
            </View>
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
              placeholder="Reference (optional)"
              placeholderTextColor={c.textMuted}
              style={[styles.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
            />
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Description (optional)"
              placeholderTextColor={c.textMuted}
              multiline
              textAlignVertical="top"
              style={[styles.input, styles.textArea, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
            />
            <TouchableOpacity onPress={pickFilePrompt} style={[styles.attachBtn, { borderColor: c.border }]}>
              <Text style={{ color: c.textSecondary }}>{file ? file.name : "Attach file (photo / upload)"}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={saving}
              onPress={async () => {
                await submitInstallment();
                setAddOpen(false);
              }}
              style={[styles.primaryBtn, { backgroundColor: c.primary, opacity: saving ? 0.6 : 1 }]}
            >
              {saving ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={styles.primaryBtnText}>Add installment</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <ImagePreviewModal
        visible={!!previewImageUrl}
        images={previewImageUrl ? [previewImageUrl] : []}
        initialIndex={0}
        onClose={() => setPreviewImageUrl(null)}
      />
      <FilePreviewModal
        visible={!!previewFileUrl}
        url={previewFileUrl}
        title="Installment document"
        onClose={() => setPreviewFileUrl(null)}
      />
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
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: { padding: 16, gap: 12 },
  card: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 8 },
  tableHeaderRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  addBtnText: { color: "#FFF", fontSize: 12, fontFamily: "SpaceGrotesk-SemiBold" },
  name: { fontSize: 16, fontFamily: "Poppins-SemiBold" },
  sectionTitle: { fontSize: 15, fontFamily: "Poppins-SemiBold" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  tableWrap: { borderWidth: 1, borderRadius: 10, overflow: "hidden" },
  tableHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  th: { width: "33%", fontSize: 11, fontFamily: "SpaceGrotesk-SemiBold" },
  tr: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  td: { width: "33%", fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },
  tdStrong: { width: "33%", fontSize: 12, fontFamily: "SpaceGrotesk-SemiBold" },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: "SpaceGrotesk-Regular",
  },
  textArea: {
    minHeight: 110,
  },
  attachBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  modalHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  addModalCard: {
    height: "80%",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  primaryBtn: { borderRadius: 12, paddingVertical: 12, alignItems: "center", justifyContent: "center" },
  primaryBtnText: { color: "#FFF", fontFamily: "Poppins-SemiBold" },
});
