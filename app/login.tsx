import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Eye, EyeOff, Lock, User } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import { SafeAreaView } from "react-native-safe-area-context";

const { height } = Dimensions.get("window");
const HERO_HEIGHT = height * 0.56;

const BG_IMAGE =
  "https://i.pinimg.com/1200x/9e/15/b3/9e15b34828c89eb4a50438479004dc8d.jpg";

export default function LoginScreen() {
  const { colors, isDark } = useTheme();
  const { login, isLoading } = useAuth();
  const { t } = useI18n();
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [usernameFocused, setUsernameFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;
  const usernameInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 550,
        delay: 100,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 550,
        delay: 100,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      setError(t("login.error_empty"));
      return;
    }
    setError("");
    const ok = await login(username.trim(), password);
    if (ok) {
      router.replace("/(tabs)");
    } else {
      setError(t("login.error_invalid"));
    }
  };

  const c = colors;

  return (
    <View style={styles.root}>
      <View style={styles.heroMedia}>
        <Image
          source={{ uri: BG_IMAGE }}
          style={styles.heroImage}
          contentFit="cover"
          contentPosition="center"
        />

        <LinearGradient
          colors={[
            "rgba(13,15,26,0.15)",
            "rgba(13,15,26,0.38)",
            "rgba(13,15,26,0.72)",
            "#0D0F1A",
          ]}
          locations={[0, 0.28, 0.72, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>

      <SafeAreaView style={styles.safe} edges={["top"]}>
        <KeyboardAvoidingView
          style={styles.kav}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={0}
        >
          {/* Spacer that keeps the hero visible */}
          <View style={styles.heroSpacer} />

          {/* Login card */}
          <Animated.View
            style={[
              styles.cardWrap,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            <View
              style={[
                styles.card,
                {
                  backgroundColor: isDark ? "rgba(22,24,39,0.97)" : "rgba(255,255,255,0.97)",
                },
              ]}
            >
              <CardContent
                c={c}
                isDark={isDark}
                t={t}
                username={username}
                setUsername={setUsername}
                password={password}
                setPassword={setPassword}
                showPassword={showPassword}
                setShowPassword={setShowPassword}
                error={error}
                isLoading={isLoading}
                usernameInputRef={usernameInputRef}
                passwordInputRef={passwordInputRef}
                usernameFocused={usernameFocused}
                setUsernameFocused={setUsernameFocused}
                passwordFocused={passwordFocused}
                setPasswordFocused={setPasswordFocused}
                handleLogin={handleLogin}
              />
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

type CardProps = {
  c: ReturnType<typeof useTheme>["colors"];
  isDark: boolean;
  t: (key: string) => string;
  username: string;
  setUsername: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  showPassword: boolean;
  setShowPassword: (v: (prev: boolean) => boolean) => void;
  error: string;
  isLoading: boolean;
  usernameInputRef: React.RefObject<TextInput | null>;
  passwordInputRef: React.RefObject<TextInput | null>;
  usernameFocused: boolean;
  setUsernameFocused: (v: boolean) => void;
  passwordFocused: boolean;
  setPasswordFocused: (v: boolean) => void;
  handleLogin: () => void;
};

function CardContent({
  c,
  isDark,
  t,
  username,
  setUsername,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  error,
  isLoading,
  usernameInputRef,
  passwordInputRef,
  usernameFocused,
  setUsernameFocused,
  passwordFocused,
  setPasswordFocused,
  handleLogin,
}: CardProps) {
  return (
    <View style={styles.cardInner}>
      <Text style={[styles.cardTitle, { color: c.textPrimary }]}>
        {t("login.title")}
      </Text>
      <Text style={[styles.cardSubtitle, { color: c.textSecondary }]}>
        {t("login.subtitle")}
      </Text>

      {/* Username */}
      <Pressable
        onPressIn={() => usernameInputRef.current?.focus()}
        style={[
          styles.inputWrapper,
          {
            backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.04)",
            borderColor: usernameFocused ? c.primary : c.border,
          },
        ]}
      >
        <User
          size={18}
          color={usernameFocused ? c.primary : c.textMuted}
          strokeWidth={2}
        />
        <TextInput
          ref={usernameInputRef}
          style={[styles.input, { color: c.textPrimary }]}
          placeholder={t("login.username_placeholder")}
          placeholderTextColor={c.textMuted}
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
          onFocus={() => setUsernameFocused(true)}
          onBlur={() => setUsernameFocused(false)}
          onSubmitEditing={() => passwordInputRef.current?.focus()}
        />
      </Pressable>

      {/* Password */}
      <Pressable
        onPressIn={() => passwordInputRef.current?.focus()}
        style={[
          styles.inputWrapper,
          {
            backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.04)",
            borderColor: passwordFocused ? c.primary : c.border,
          },
        ]}
      >
        <Lock
          size={18}
          color={passwordFocused ? c.primary : c.textMuted}
          strokeWidth={2}
        />
        <TextInput
          ref={passwordInputRef}
          style={[styles.input, { color: c.textPrimary }]}
          placeholder={t("login.password_placeholder")}
          placeholderTextColor={c.textMuted}
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          returnKeyType="done"
          onFocus={() => setPasswordFocused(true)}
          onBlur={() => setPasswordFocused(false)}
          onSubmitEditing={handleLogin}
        />
        <TouchableOpacity
          onPress={() => setShowPassword((v) => !v)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          {showPassword ? (
            <EyeOff size={18} color={c.textMuted} strokeWidth={2} />
          ) : (
            <Eye size={18} color={c.textMuted} strokeWidth={2} />
          )}
        </TouchableOpacity>
      </Pressable>

      {/* Error */}
      {error ? (
        <View style={[styles.errorBox, { backgroundColor: c.dangerLight }]}>
          <Text style={[styles.errorText, { color: c.danger }]}>{error}</Text>
        </View>
      ) : null}

      {/* Forgot */}
      <TouchableOpacity style={styles.forgotRow} activeOpacity={0.7}>
        <Text style={[styles.forgotText, { color: c.primary }]}>
          {t("login.forgot_password")}
        </Text>
      </TouchableOpacity>

      {/* Login button */}
      <LinearGradient
        colors={["#F97316", "#EA6C0A"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.loginGradient, { opacity: isLoading ? 0.8 : 1 }]}
      >
        <TouchableOpacity
          style={styles.loginBtn}
          onPress={handleLogin}
          activeOpacity={0.88}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.loginBtnText}>{t("login.sign_in")}</Text>
          )}
        </TouchableOpacity>
      </LinearGradient>

      {/* Divider */}
      <View style={styles.dividerRow}>
        <View style={[styles.dividerLine, { backgroundColor: c.border }]} />
        <Text style={[styles.dividerText, { color: c.textMuted }]}>
          {t("login.secure_portal")}
        </Text>
        <View style={[styles.dividerLine, { backgroundColor: c.border }]} />
      </View>

      {/* Help */}
      <Text style={[styles.helpText, { color: c.textMuted }]}>
        {t("login.help_text")}{" "}
        <Text style={{ color: c.primary }}>{t("login.dispatch_support")}</Text>
      </Text>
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
  },
  kav: {
    flex: 1,
  },
  heroMedia: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: HERO_HEIGHT,
    overflow: "hidden",
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  heroSpacer: {
    flex: 1,
    minHeight: HERO_HEIGHT - height * 0.48,
  },
  cardWrap: {
    marginHorizontal: 0,
    marginBottom: 0,
    minHeight: height * 0.48,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 16,
  },
  card: {
    flex: 1,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  cardInner: {
    paddingHorizontal: 26,
    paddingTop: 24,
    paddingBottom: 36,
  },
  cardTitle: {
    fontSize: 26,
    fontFamily: "Poppins-Bold",
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Regular",
    marginBottom: 24,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 12,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: "SpaceGrotesk-Regular",
  },
  errorBox: {
    borderRadius: 10,
    padding: 11,
    marginBottom: 10,
  },
  errorText: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Medium",
  },
  forgotRow: {
    alignItems: "flex-end",
    marginBottom: 20,
    marginTop: 2,
  },
  forgotText: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Medium",
  },
  loginGradient: {
    borderRadius: 14,
    marginBottom: 20,
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 8,
  },
  loginBtn: {
    paddingVertical: 16,
    alignItems: "center",
  },
  loginBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: "Poppins-SemiBold",
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Regular",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  helpText: {
    textAlign: "center",
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Regular",
  },
});
