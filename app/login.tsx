import { BlurView } from "expo-blur";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  Shield,
  User,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";

const BG_IMAGE =
  "https://i.pinimg.com/1200x/9e/15/b3/9e15b34828c89eb4a50438479004dc8d.jpg";

export default function LoginScreen() {
  const { colors, isDark } = useTheme();
  const { login, isLoading } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [usernameFocused, setUsernameFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.94)).current;
  const usernameRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        delay: 150,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 80,
        friction: 9,
        delay: 150,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      setError("Please enter your username and password.");
      return;
    }
    setError("");
    const result = await login(username.trim(), password);
    if (result.success) {
      router.replace("/(tabs)");
    } else {
      setError(result.error ?? "Login failed. Please try again.");
    }
  };

  const c = colors;
  const cardBg = isDark ? "rgba(15,17,32,0.92)" : "rgba(255,255,255,0.93)";
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)";

  return (
    <View style={styles.root}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

      {/* Full-screen background */}
      <Image
        source={{ uri: BG_IMAGE }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        contentPosition="center"
      />
      <LinearGradient
        colors={[
          "rgba(8,10,20,0.45)",
          "rgba(8,10,20,0.55)",
          "rgba(8,10,20,0.80)",
          "rgba(8,10,20,0.95)",
        ]}
        locations={[0, 0.35, 0.7, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* Brand mark (top) */}
      <View style={[styles.brandRow, { paddingTop: insets.top + 20 }]}>
        <View style={styles.logoCircle}>
          <Shield size={22} color="#F97316" strokeWidth={2.5} />
        </View>
        <View>
          <Text style={styles.brandName}>JZA Driver</Text>
          <Text style={styles.brandTagline}>Fleet Management System</Text>
        </View>
      </View>

      {/* Centered card — keyboard-safe */}
      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingTop: insets.top + 80, paddingBottom: insets.bottom + 32 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <Animated.View
            style={[
              styles.cardWrap,
              { opacity: fadeAnim, transform: [{ scale: scaleAnim }] },
            ]}
          >
            {/* Glass card */}
            {Platform.OS === "ios" ? (
              <BlurView intensity={isDark ? 60 : 50} tint={isDark ? "dark" : "light"} style={styles.card}>
                <CardBody
                  c={c}
                  isDark={isDark}
                  inputBg={inputBg}
                  username={username}
                  setUsername={setUsername}
                  password={password}
                  setPassword={setPassword}
                  showPassword={showPassword}
                  setShowPassword={setShowPassword}
                  error={error}
                  isLoading={isLoading}
                  usernameRef={usernameRef}
                  passwordRef={passwordRef}
                  usernameFocused={usernameFocused}
                  setUsernameFocused={setUsernameFocused}
                  passwordFocused={passwordFocused}
                  setPasswordFocused={setPasswordFocused}
                  handleLogin={handleLogin}
                />
              </BlurView>
            ) : (
              <View style={[styles.card, { backgroundColor: cardBg }]}>
                <CardBody
                  c={c}
                  isDark={isDark}
                  inputBg={inputBg}
                  username={username}
                  setUsername={setUsername}
                  password={password}
                  setPassword={setPassword}
                  showPassword={showPassword}
                  setShowPassword={setShowPassword}
                  error={error}
                  isLoading={isLoading}
                  usernameRef={usernameRef}
                  passwordRef={passwordRef}
                  usernameFocused={usernameFocused}
                  setUsernameFocused={setUsernameFocused}
                  passwordFocused={passwordFocused}
                  setPasswordFocused={setPasswordFocused}
                  handleLogin={handleLogin}
                />
              </View>
            )}
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

// ─── Card body (shared between BlurView / plain View) ────────────────────────

type CardBodyProps = {
  c: ReturnType<typeof useTheme>["colors"];
  isDark: boolean;
  inputBg: string;
  username: string;
  setUsername: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  showPassword: boolean;
  setShowPassword: React.Dispatch<React.SetStateAction<boolean>>;
  error: string;
  isLoading: boolean;
  usernameRef: React.RefObject<TextInput | null>;
  passwordRef: React.RefObject<TextInput | null>;
  usernameFocused: boolean;
  setUsernameFocused: (v: boolean) => void;
  passwordFocused: boolean;
  setPasswordFocused: (v: boolean) => void;
  handleLogin: () => void;
};

function CardBody({
  c,
  isDark,
  inputBg,
  username,
  setUsername,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  error,
  isLoading,
  usernameRef,
  passwordRef,
  usernameFocused,
  setUsernameFocused,
  passwordFocused,
  setPasswordFocused,
  handleLogin,
}: CardBodyProps) {
  return (
    <View style={styles.cardInner}>
      {/* Header */}
      <View style={styles.cardHeader}>
        <Text style={[styles.welcome, { color: isDark ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.4)" }]}>
          WELCOME BACK
        </Text>
        <Text style={[styles.title, { color: c.textPrimary }]}>Sign In</Text>
        <Text style={[styles.subtitle, { color: c.textSecondary }]}>
          Enter your credentials to access the fleet portal
        </Text>
      </View>

      {/* Divider accent */}
      <View style={styles.accentLine}>
        <LinearGradient
          colors={["#F97316", "#F59E0B"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.accentGradient}
        />
      </View>

      {/* Username */}
      <Pressable
        onPressIn={() => usernameRef.current?.focus()}
        style={[
          styles.inputRow,
          {
            backgroundColor: inputBg,
            borderColor: usernameFocused ? c.primary : c.border,
          },
        ]}
      >
        <User
          size={17}
          color={usernameFocused ? c.primary : c.textMuted}
          strokeWidth={2}
        />
        <TextInput
          ref={usernameRef}
          style={[styles.input, { color: c.textPrimary }]}
          placeholder="Username"
          placeholderTextColor={c.textMuted}
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
          onFocus={() => setUsernameFocused(true)}
          onBlur={() => setUsernameFocused(false)}
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
      </Pressable>

      {/* Password */}
      <Pressable
        onPressIn={() => passwordRef.current?.focus()}
        style={[
          styles.inputRow,
          {
            backgroundColor: inputBg,
            borderColor: passwordFocused ? c.primary : c.border,
          },
        ]}
      >
        <Lock
          size={17}
          color={passwordFocused ? c.primary : c.textMuted}
          strokeWidth={2}
        />
        <TextInput
          ref={passwordRef}
          style={[styles.input, { color: c.textPrimary }]}
          placeholder="Password"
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
          onPress={() => setShowPassword((p) => !p)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          {showPassword ? (
            <EyeOff size={17} color={c.textMuted} strokeWidth={2} />
          ) : (
            <Eye size={17} color={c.textMuted} strokeWidth={2} />
          )}
        </TouchableOpacity>
      </Pressable>

      {/* Error */}
      {!!error && (
        <View
          style={[
            styles.errorBox,
            { backgroundColor: isDark ? "rgba(239,68,68,0.12)" : "rgba(239,68,68,0.08)" },
          ]}
        >
          <AlertCircle size={14} color="#EF4444" strokeWidth={2} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Forgot */}
      <TouchableOpacity style={styles.forgotRow} activeOpacity={0.7}>
        <Text style={[styles.forgotText, { color: c.primary }]}>
          Forgot password?
        </Text>
      </TouchableOpacity>

      {/* Sign-in button */}
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={handleLogin}
        disabled={isLoading}
        style={styles.btnWrap}
      >
        <LinearGradient
          colors={isLoading ? ["#9CA3AF", "#9CA3AF"] : ["#F97316", "#F59E0B"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.btn}
        >
          {isLoading ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.btnText}>Sign In</Text>
          )}
        </LinearGradient>
      </TouchableOpacity>

      {/* Footer note */}
      <View style={styles.footerRow}>
        <View style={[styles.footerLine, { backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)" }]} />
        <Shield size={12} color={isDark ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.2)"} />
        <Text style={[styles.footerText, { color: isDark ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.3)" }]}>
          Secured portal
        </Text>
        <View style={[styles.footerLine, { backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)" }]} />
      </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#080A14",
  },
  brandRow: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 28,
    zIndex: 10,
  },
  logoCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "rgba(249,115,22,0.15)",
    borderWidth: 1,
    borderColor: "rgba(249,115,22,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandName: {
    color: "#FFFFFF",
    fontSize: 17,
    fontFamily: "Poppins-Bold",
    lineHeight: 22,
  },
  brandTagline: {
    color: "rgba(255,255,255,0.45)",
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Regular",
    letterSpacing: 0.3,
  },
  kav: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  cardWrap: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 24,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.5,
    shadowRadius: 40,
    elevation: 20,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
  },
  cardInner: {
    paddingHorizontal: 28,
    paddingTop: 32,
    paddingBottom: 28,
  },
  cardHeader: {
    marginBottom: 20,
  },
  welcome: {
    fontSize: 10,
    fontFamily: "SpaceGrotesk-Medium",
    letterSpacing: 2,
    marginBottom: 6,
  },
  title: {
    fontSize: 30,
    fontFamily: "Poppins-Bold",
    lineHeight: 36,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Regular",
    lineHeight: 18,
  },
  accentLine: {
    marginBottom: 24,
    height: 3,
    borderRadius: 2,
    width: 48,
    overflow: "hidden",
  },
  accentGradient: {
    flex: 1,
  },
  inputRow: {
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
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Medium",
    color: "#EF4444",
    lineHeight: 18,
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
  btnWrap: {
    borderRadius: 14,
    marginBottom: 20,
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 8,
    overflow: "hidden",
  },
  btn: {
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  btnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: "Poppins-SemiBold",
    letterSpacing: 0.3,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  footerLine: {
    flex: 1,
    height: 1,
  },
  footerText: {
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Regular",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
});
