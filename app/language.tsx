import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Check, Globe } from "lucide-react-native";
import { useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { type Locale, useI18n } from "@/context/I18nContext";

const { height } = Dimensions.get("window");

const BG_IMAGE =
  "https://images.unsplash.com/photo-1473968512647-3e447244af8f?w=900&q=80";

type LangOption = {
  code: Locale;
  label: string;
  nativeLabel: string;
  flag: string;
  description: string;
};

const LANGUAGES: LangOption[] = [
  {
    code: "en",
    label: "English",
    nativeLabel: "English",
    flag: "🇬🇧",
    description: "Continue in English",
  },
  {
    code: "sw",
    label: "Kiswahili",
    nativeLabel: "Kiswahili",
    flag: "🇹🇿",
    description: "Endelea kwa Kiswahili",
  },
];

export default function LanguageScreen() {
  const { setLocale, markLocaleSelected, locale: currentLocale } = useI18n();
  const router = useRouter();
  const [selected, setSelected] = useState<Locale>(currentLocale);
  const scaleAnims = useRef(
    LANGUAGES.reduce(
      (acc, l) => ({ ...acc, [l.code]: new Animated.Value(1) }),
      {} as Record<Locale, Animated.Value>,
    ),
  ).current;

  const handleSelect = (code: Locale) => {
    setSelected(code);
    Animated.sequence([
      Animated.timing(scaleAnims[code], {
        toValue: 0.96,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnims[code], {
        toValue: 1,
        useNativeDriver: true,
        friction: 5,
      }),
    ]).start();
  };

  const { isLocaleSelected } = useI18n();

  const handleContinue = () => {
    setLocale(selected);
    markLocaleSelected();
    if (isLocaleSelected) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  return (
    <View style={styles.root}>
      {/* Full-screen hero */}
      <Image
        source={{ uri: BG_IMAGE }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />

      {/* Dark overlay gradient */}
      <LinearGradient
        colors={["rgba(13,15,26,0.3)", "rgba(13,15,26,0.75)", "#0D0F1A"]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView style={styles.safe}>
        {/* Top globe icon */}
        <View style={styles.topSection}>
          <View style={styles.globeCircle}>
            <Globe size={28} color="#F97316" strokeWidth={1.8} />
          </View>
        </View>

        {/* Bottom content */}
        <View style={styles.bottomSection}>
          <Text style={styles.title}>Choose Your{"\n"}Language</Text>
          <Text style={styles.subtitle}>
            Chagua lugha / Select your preferred language
          </Text>

          {/* Language options */}
          <View style={styles.optionsWrapper}>
            {LANGUAGES.map((lang) => {
              const isSelected = selected === lang.code;
              return (
                  <Animated.View
                  key={lang.code}
                  style={{ transform: [{ scale: scaleAnims[lang.code] }] }}
                >
                  <TouchableOpacity
                    activeOpacity={0.88}
                    onPress={() => handleSelect(lang.code)}
                    style={styles.optionTouchable}
                  >
                    <View
                      style={[
                        styles.optionCard,
                        isSelected && styles.optionCardSelected,
                        {
                          backgroundColor: isSelected
                            ? "rgba(249,115,22,0.18)"
                            : "rgba(22,24,39,0.82)",
                        },
                      ]}
                    >
                      <OptionCardContent lang={lang} isSelected={isSelected} />
                    </View>
                  </TouchableOpacity>
                </Animated.View>
              );
            })}
          </View>

          {/* Continue button */}
          <LinearGradient
            colors={["#F97316", "#EA6C0A"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.continueGradient}
          >
            <TouchableOpacity
              style={styles.continueBtn}
              onPress={handleContinue}
              activeOpacity={0.88}
            >
              <Text style={styles.continueBtnText}>
                {selected === "sw" ? "Endelea" : "Continue"}
              </Text>
            </TouchableOpacity>
          </LinearGradient>

          <Text style={styles.footerNote}>
            You can change this later in Profile settings
          </Text>
        </View>
      </SafeAreaView>
    </View>
  );
}

function OptionCardContent({
  lang,
  isSelected,
}: {
  lang: LangOption;
  isSelected: boolean;
}) {
  return (
    <View style={styles.optionInner}>
      <Text style={styles.optionFlag}>{lang.flag}</Text>
      <View style={styles.optionText}>
        <Text style={styles.optionLabel}>{lang.nativeLabel}</Text>
        <Text style={styles.optionDesc}>{lang.description}</Text>
      </View>
      <View
        style={[
          styles.checkCircle,
          isSelected
            ? { backgroundColor: "#F97316", borderColor: "#F97316" }
            : { backgroundColor: "transparent", borderColor: "rgba(255,255,255,0.25)" },
        ]}
      >
        {isSelected && <Check size={14} color="#FFFFFF" strokeWidth={3} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0D0F1A",
  },
  safe: {
    flex: 1,
    justifyContent: "space-between",
  },
  topSection: {
    paddingHorizontal: 24,
    paddingTop: 16,
    alignItems: "flex-start",
  },
  globeCircle: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: "rgba(249,115,22,0.15)",
    borderWidth: 1,
    borderColor: "rgba(249,115,22,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  bottomSection: {
    paddingHorizontal: 24,
    paddingBottom: 12,
  },
  title: {
    fontSize: 40,
    lineHeight: 48,
    fontFamily: "Poppins-Bold",
    color: "#FFFFFF",
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: "SpaceGrotesk-Regular",
    color: "rgba(255,255,255,0.5)",
    marginBottom: 28,
    lineHeight: 20,
  },
  optionsWrapper: {
    gap: 12,
    marginBottom: 28,
  },
  optionTouchable: {
    borderRadius: 20,
    overflow: "hidden",
  },
  optionCard: {
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.1)",
    overflow: "hidden",
  },
  optionCardSelected: {
    borderColor: "#F97316",
  },
  optionInner: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 20,
    gap: 16,
  },
  optionFlag: {
    fontSize: 36,
  },
  optionText: {
    flex: 1,
  },
  optionLabel: {
    fontSize: 18,
    fontFamily: "Poppins-SemiBold",
    color: "#FFFFFF",
    marginBottom: 2,
  },
  optionDesc: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Regular",
    color: "rgba(255,255,255,0.5)",
  },
  checkCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  continueGradient: {
    borderRadius: 16,
    marginBottom: 16,
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 10,
  },
  continueBtn: {
    paddingVertical: 17,
    alignItems: "center",
  },
  continueBtnText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontFamily: "Poppins-SemiBold",
  },
  footerNote: {
    textAlign: "center",
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Regular",
    color: "rgba(255,255,255,0.28)",
    marginBottom: 8,
  },
});
