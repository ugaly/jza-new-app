import { LinearGradient } from "expo-linear-gradient";
import { ArrowRight } from "lucide-react-native";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";

type Props = {
  label: string;
  onPress: () => void;
  loading?: boolean;
  fullWidth?: boolean;
};

export default function GradientButton({ label, onPress, loading = false, fullWidth = true }: Props) {
  return (
    <LinearGradient
      colors={["#F97316", "#EA6C0A"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={[s.wrap, fullWidth ? { width: "100%" } : null]}
    >
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={onPress}
        disabled={loading}
        style={[s.btn, loading ? { opacity: 0.75 } : null]}
      >
        <Text style={s.label}>{label}</Text>
        <View style={s.icon}>
          {loading ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <ArrowRight size={17} color="#FFFFFF" strokeWidth={2.4} />
          )}
        </View>
      </TouchableOpacity>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  wrap: {
    borderRadius: 16,
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 8,
  },
  btn: {
    paddingVertical: 8,
    paddingLeft: 20,
    paddingRight: 8,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 54,
    gap: 12,
  },
  label: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: "Poppins-SemiBold",
    flex: 1,
    textAlign: "center",
  },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
});
