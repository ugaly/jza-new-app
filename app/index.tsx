import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Redirect, useRouter } from "expo-router";
import { ArrowRight, Package, Shield, Zap } from "lucide-react-native";
import { useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const { width, height } = Dimensions.get("window");

const HERO_IMAGE =
  "https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=900&q=80";

export default function WelcomeScreen() {
  const router = useRouter();
  const { isLocaleSelected, t } = useI18n();
  const { isAuthenticated, isInitializing } = useAuth();

  // While restoring session from SecureStore, show nothing (splash is still visible)
  if (isInitializing) {
    return (
      <View style={{ flex: 1, backgroundColor: "#0D0F1A", alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color="#F97316" size="large" />
      </View>
    );
  }

  // Skip welcome + login if already authenticated
  if (isAuthenticated) {
    return <Redirect href="/(tabs)" />;
  }

  if (!isLocaleSelected) {
    return <Redirect href="/language" />;
  }

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(36)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 700,
        delay: 150,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 700,
        delay: 150,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const features = [
    { icon: Zap, label: t("welcome.feature_tracking") },
    { icon: Package, label: t("welcome.feature_deliveries") },
    { icon: Shield, label: t("welcome.feature_secure") },
  ];

  return (
    <View style={styles.root}>
      {/* Hero image — top 55% of screen */}
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: HERO_IMAGE }}
          style={styles.heroImage}
          contentFit="cover"
          contentPosition={{ top: "10%", left: "50%" }}
        />
        {/* Bottom fade from image into dark bg */}
        <LinearGradient
          colors={["transparent", "rgba(13,15,26,0.6)", "#0D0F1A"]}
          locations={[0.45, 0.78, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        {/* Top dark fade for status bar readability */}
        <LinearGradient
          colors={["rgba(13,15,26,0.55)", "transparent"]}
          locations={[0, 1]}
          style={[StyleSheet.absoluteFill, { height: 120 }]}
          pointerEvents="none"
        />
      </View>

      {/* Content pane — bottom 50% */}
      <View style={styles.contentPane}>
        <SafeAreaView style={styles.safeContent} edges={["bottom"]}>
          {/* Top badge — overlaps image/content boundary */}
          <View style={styles.badgeRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{t("welcome.badge")}</Text>
            </View>
          </View>

          <Animated.View
            style={{
              flex: 1,
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            }}
          >
            {/* Feature pills */}
            <View style={styles.featureRow}>
              {features.map(({ icon: Icon, label }) => (
                <View key={label} style={styles.featurePill}>
                  <Icon size={12} color="#F97316" strokeWidth={2.5} />
                  <Text style={styles.featurePillText}>{label}</Text>
                </View>
              ))}
            </View>

            {/* Headline */}
            <Text style={styles.headline}>{t("welcome.headline")}</Text>
            <Text style={styles.subtitle}>{t("welcome.subtitle")}</Text>

            {/* CTA */}
            <TouchableOpacity
              style={styles.ctaButton}
              activeOpacity={0.88}
              onPress={() => router.push("/login")}
            >
              <Text style={styles.ctaText}>{t("welcome.get_started")}</Text>
              <View style={styles.ctaArrow}>
                <ArrowRight size={18} color="#FFFFFF" strokeWidth={2.5} />
              </View>
            </TouchableOpacity>

            <Text style={styles.footerNote}>{t("welcome.footer")}</Text>
          </Animated.View>
        </SafeAreaView>
      </View>

      {/* Absolute top-left badge (above everything) */}
      <SafeAreaView
        style={styles.topSafe}
        edges={["top"]}
        pointerEvents="none"
      >
        <View style={styles.topBadgeWrap}>
          <View style={styles.topLogoChip}>
            <Text style={styles.topLogoText}>JZA</Text>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0D0F1A",
  },
  imageContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: height * 0.56,
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  contentPane: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    top: height * 0.38,
    paddingHorizontal: 24,
  },
  safeContent: {
    flex: 1,
    justifyContent: "flex-end",
    paddingBottom: 16,
  },
  topSafe: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
  topBadgeWrap: {
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  topLogoChip: {
    backgroundColor: "rgba(249,115,22,0.2)",
    borderWidth: 1,
    borderColor: "rgba(249,115,22,0.4)",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
    alignSelf: "flex-start",
  },
  topLogoText: {
    color: "#F97316",
    fontSize: 13,
    fontFamily: "Poppins-Bold",
    letterSpacing: 1,
  },
  badgeRow: {
    marginBottom: 16,
  },
  badge: {
    backgroundColor: "rgba(249,115,22,0.12)",
    borderWidth: 1,
    borderColor: "rgba(249,115,22,0.28)",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    alignSelf: "flex-start",
  },
  badgeText: {
    color: "#F97316",
    fontSize: 12,
    fontFamily: "SpaceGrotesk-SemiBold",
    letterSpacing: 0.5,
  },
  featureRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginBottom: 18,
  },
  featurePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  featurePillText: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Medium",
  },
  headline: {
    fontSize: 38,
    lineHeight: 46,
    color: "#FFFFFF",
    fontFamily: "Poppins-Bold",
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 22,
    color: "rgba(255,255,255,0.55)",
    fontFamily: "SpaceGrotesk-Regular",
    marginBottom: 28,
    maxWidth: 310,
  },
  ctaButton: {
    backgroundColor: "#F97316",
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: 26,
    paddingRight: 8,
    paddingVertical: 8,
    marginBottom: 18,
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 10,
  },
  ctaText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontFamily: "Poppins-SemiBold",
    flex: 1,
    textAlign: "center",
  },
  ctaArrow: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  footerNote: {
    color: "rgba(255,255,255,0.28)",
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Regular",
    textAlign: "center",
  },
});
