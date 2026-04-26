import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import { useRouter } from "expo-router";
import { ArrowLeft, IdCard, Phone, Save, Truck, UserRound } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function AddDriverScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const c = colors;

  const [name, setName] = useState("");
  const [horseNumber, setHorseNumber] = useState("");
  const [trailerNumber, setTrailerNumber] = useState("");
  const [phone, setPhone] = useState("");

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.background }]} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <TouchableOpacity
            activeOpacity={0.86}
            onPress={() => router.back()}
            style={[styles.backButton, { borderColor: c.border, backgroundColor: isDark ? c.surface : "#FFFFFF" }]}
          >
            <ArrowLeft size={18} color={c.textPrimary} strokeWidth={2.2} />
          </TouchableOpacity>

          <View style={styles.headerCopy}>
            <Text style={[styles.title, { color: c.textPrimary }]}>{t("driver_add.title")}</Text>
            <Text style={[styles.subtitle, { color: c.textSecondary }]}>{t("driver_add.subtitle")}</Text>
          </View>
        </View>

        <View style={[styles.infoCard, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}> 
          <Text style={[styles.infoText, { color: c.textSecondary }]}>{t("driver_add.info")}</Text>
        </View>

        <Field
          label={t("driver_add.name")}
          value={name}
          onChangeText={setName}
          placeholder={t("driver_add.name_placeholder")}
          colors={{ border: c.border, background: c.surfaceMuted, text: c.textPrimary, muted: c.textMuted }}
          icon={<UserRound size={16} color={c.primary} strokeWidth={2} />}
        />
        <Field
          label={t("driver_add.horse_number")}
          value={horseNumber}
          onChangeText={setHorseNumber}
          placeholder={t("driver_add.horse_number_placeholder")}
          colors={{ border: c.border, background: c.surfaceMuted, text: c.textPrimary, muted: c.textMuted }}
          icon={<Truck size={16} color={c.primary} strokeWidth={2} />}
        />
        <Field
          label={t("driver_add.trailer_number")}
          value={trailerNumber}
          onChangeText={setTrailerNumber}
          placeholder={t("driver_add.trailer_number_placeholder")}
          colors={{ border: c.border, background: c.surfaceMuted, text: c.textPrimary, muted: c.textMuted }}
          icon={<IdCard size={16} color={c.primary} strokeWidth={2} />}
        />
        <Field
          label={t("driver_add.phone")}
          value={phone}
          onChangeText={setPhone}
          placeholder={t("driver_add.phone_placeholder")}
          colors={{ border: c.border, background: c.surfaceMuted, text: c.textPrimary, muted: c.textMuted }}
          icon={<Phone size={16} color={c.primary} strokeWidth={2} />}
        />

        <TouchableOpacity activeOpacity={0.9} onPress={() => router.back()} style={[styles.saveButton, { backgroundColor: c.primary }]}> 
          <Save size={16} color="#FFFFFF" strokeWidth={2.2} />
          <Text style={styles.saveText}>{t("driver_add.save")}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  colors,
  icon,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  colors: { border: string; background: string; text: string; muted: string };
  icon: React.ReactNode;
}) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={[styles.fieldLabel, { color: colors.text }]}>{label}</Text>
      <View style={[styles.inputWrap, { borderColor: colors.border, backgroundColor: colors.background }]}> 
        {icon}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          style={[styles.input, { color: colors.text }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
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
  infoCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
  },
  infoText: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: "SpaceGrotesk-Regular",
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Medium",
  },
  inputWrap: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Regular",
  },
  saveButton: {
    marginTop: 8,
    borderRadius: 18,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  saveText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "Poppins-SemiBold",
  },
});