import { GOOGLE_MAPS_API_KEY, searchPlaces, type LocationPlace } from "@/api/google-places";
import { useTheme } from "@/context/ThemeContext";
import { MapPin, Search, X } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Props = {
  visible: boolean;
  title: string;
  onClose: () => void;
  onSelect: (place: LocationPlace) => void;
};

export default function LocationSearchModal({ visible, title, onClose, onSelect }: Props) {
  const { colors, isDark } = useTheme();
  const c = colors;
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LocationPlace[]>([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible) {
      setQuery("");
      setResults([]);
      setLoading(false);
    }
  }, [visible]);

  const runSearch = useCallback(async (q: string) => {
    const t = q.trim();
    if (t.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    if (!GOOGLE_MAPS_API_KEY) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await searchPlaces(t);
      setResults(list);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      runSearch(query);
    }, 320);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, visible, runSearch]);

  const noToken = !GOOGLE_MAPS_API_KEY;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            {
              paddingTop: Math.max(insets.top, 12) + 8,
              paddingBottom: Math.max(insets.bottom, 16),
              backgroundColor: isDark ? c.surface : "#FFFFFF",
              borderColor: c.border,
            },
          ]}
          onPress={() => undefined}
        >
          <View style={[styles.handle, { backgroundColor: c.border }]} />

          <View style={styles.sheetHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.sheetTitle, { color: c.textPrimary }]}>{title}</Text>
              <Text style={[styles.sheetSub, { color: c.textSecondary }]}>
                Search Tanzania, Uganda & Kenya — powered by Google Places
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={[styles.closeCircle, { backgroundColor: c.surfaceMuted }]} hitSlop={12}>
              <X size={20} color={c.textPrimary} strokeWidth={2} />
            </TouchableOpacity>
          </View>

          <View style={[styles.searchBar, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
            <Search size={18} color={c.primary} strokeWidth={2.2} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Type a location…"
              placeholderTextColor={c.textMuted}
              autoFocus
              style={[styles.searchInput, { color: c.textPrimary }]}
              returnKeyType="search"
            />
          </View>

          {noToken ? (
            <View style={[styles.hintBox, { borderColor: c.danger + "40", backgroundColor: c.danger + "10" }]}>
              <Text style={[styles.hintText, { color: c.textSecondary }]}>
                Add your Maps API key to <Text style={{ fontFamily: "SpaceGrotesk-SemiBold", color: c.danger }}>app.json</Text>{" "}
                (ios.config.googleMapsApiKey / android.config.googleMaps.apiKey) and enable{" "}
                <Text style={{ fontFamily: "SpaceGrotesk-SemiBold", color: c.textSecondary }}>Places API</Text> for that key.
              </Text>
            </View>
          ) : null}

          <View style={styles.listRegion}>
            {loading ? (
              <View style={styles.centerPadFill}>
                <ActivityIndicator color={c.primary} />
                <Text style={[styles.muted, { color: c.textMuted }]}>Searching…</Text>
              </View>
            ) : (
              <FlatList
                data={results}
                keyExtractor={(item) => item.id}
                keyboardShouldPersistTaps="handled"
                style={styles.list}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                  query.trim().length >= 2 && !loading && !noToken ? (
                    <Text style={[styles.muted, { color: c.textMuted, textAlign: "center", paddingVertical: 24 }]}>
                      No places found. Try another spelling.
                    </Text>
                  ) : query.trim().length < 2 ? (
                    <Text style={[styles.muted, { color: c.textMuted, textAlign: "center", paddingVertical: 24 }]}>
                      Enter at least 2 characters
                    </Text>
                  ) : null
                }
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={[styles.resultRow, { borderColor: c.border, backgroundColor: isDark ? c.background : "#F8FAFC" }]}
                    activeOpacity={0.85}
                    onPress={() => {
                      onSelect(item);
                      onClose();
                    }}
                  >
                    <View style={[styles.pinIcon, { backgroundColor: c.primary + "18" }]}>
                      <MapPin size={18} color={c.primary} strokeWidth={2} />
                    </View>
                  <View style={styles.resultTextCol}>
                    <Text style={[styles.resultPrimary, { color: c.textPrimary }]} numberOfLines={2}>
                      {item.primaryText}
                    </Text>
                    {item.secondaryText ? (
                      <Text style={[styles.resultSecondary, { color: c.textMuted }]} numberOfLines={2}>
                        {item.secondaryText}
                      </Text>
                    ) : null}
                  </View>
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    height: "80%",
    width: "100%",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 18,
    flexDirection: "column",
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: 14,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 14,
  },
  sheetTitle: {
    fontSize: 19,
    fontFamily: "Poppins-SemiBold",
  },
  sheetSub: {
    fontSize: 12,
    marginTop: 4,
    fontFamily: "SpaceGrotesk-Regular",
    lineHeight: 17,
  },
  closeCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "SpaceGrotesk-Regular",
    paddingVertical: 0,
  },
  hintBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  hintText: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: "SpaceGrotesk-Regular",
  },
  listRegion: {
    flex: 1,
    minHeight: 0,
  },
  centerPadFill: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 28,
  },
  muted: {
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Regular",
  },
  list: { flex: 1 },
  listContent: { flexGrow: 1, paddingBottom: 12, gap: 8 },
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  pinIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  resultTextCol: {
    flex: 1,
    gap: 4,
  },
  resultPrimary: {
    fontSize: 15,
    fontFamily: "Poppins-SemiBold",
    lineHeight: 21,
  },
  resultSecondary: {
    fontSize: 12,
    fontFamily: "SpaceGrotesk-Regular",
    lineHeight: 17,
  },
});
