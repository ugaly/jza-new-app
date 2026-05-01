/**
 * ImagePreviewModal — full-screen image viewer with prev/next navigation.
 *
 * Usage:
 *   const [preview, setPreview] = useState<{ images: string[]; index: number } | null>(null);
 *
 *   // open
 *   setPreview({ images: allImageUris, index: tappedIndex });
 *
 *   // render
 *   <ImagePreviewModal
 *     visible={!!preview}
 *     images={preview?.images ?? []}
 *     initialIndex={preview?.index ?? 0}
 *     onClose={() => setPreview(null)}
 *   />
 */

import AuthImage from "@/components/AuthImage";
import { ChevronLeft, ChevronRight, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { width: SW, height: SH } = Dimensions.get("window");

interface Props {
  visible: boolean;
  images: string[];
  initialIndex?: number;
  onClose: () => void;
}

export default function ImagePreviewModal({
  visible,
  images,
  initialIndex = 0,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState(initialIndex);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.92)).current;

  // Reset index when modal opens with new images
  useEffect(() => {
    if (visible) {
      setCurrent(initialIndex);
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.spring(scaleAnim, { toValue: 1, tension: 80, friction: 10, useNativeDriver: true }),
      ]).start();
    } else {
      fadeAnim.setValue(0);
      scaleAnim.setValue(0.92);
    }
  }, [visible, initialIndex]);

  const goTo = (idx: number) => {
    scaleAnim.setValue(0.94);
    Animated.spring(scaleAnim, { toValue: 1, tension: 100, friction: 9, useNativeDriver: true }).start();
    setCurrent(idx);
  };

  if (!images.length) return null;

  const uri = images[current];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Animated.View style={[s.overlay, { opacity: fadeAnim }]}>
        {/* ── Close button ── */}
        <TouchableOpacity
          onPress={onClose}
          style={[s.closeBtn, { top: insets.top + (Platform.OS === "android" ? 12 : 8) }]}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          activeOpacity={0.8}
        >
          <X size={20} color="#FFF" strokeWidth={2.5} />
        </TouchableOpacity>

        {/* ── Counter ── */}
        {images.length > 1 && (
          <View style={[s.counter, { top: insets.top + (Platform.OS === "android" ? 12 : 8) }]}>
            <Text style={s.counterText}>
              {current + 1} / {images.length}
            </Text>
          </View>
        )}

        {/* ── Image ── */}
        <Animated.View style={[s.imageWrap, { transform: [{ scale: scaleAnim }] }]}>
          <AuthImage
            source={{ uri }}
            style={s.image}
            contentFit="contain"
            transition={180}
          />
        </Animated.View>

        {/* ── Prev / Next buttons ── */}
        {images.length > 1 && (
          <>
            {current > 0 && (
              <TouchableOpacity
                onPress={() => goTo(current - 1)}
                style={[s.navBtn, s.navLeft]}
                activeOpacity={0.8}
              >
                <ChevronLeft size={22} color="#FFF" strokeWidth={2.5} />
              </TouchableOpacity>
            )}
            {current < images.length - 1 && (
              <TouchableOpacity
                onPress={() => goTo(current + 1)}
                style={[s.navBtn, s.navRight]}
                activeOpacity={0.8}
              >
                <ChevronRight size={22} color="#FFF" strokeWidth={2.5} />
              </TouchableOpacity>
            )}
          </>
        )}

        {/* ── Dot indicators ── */}
        {images.length > 1 && (
          <View style={[s.dots, { bottom: insets.bottom + 24 }]}>
            {images.map((_, i) => (
              <TouchableOpacity key={i} onPress={() => goTo(i)} activeOpacity={0.7}>
                <View
                  style={[
                    s.dot,
                    i === current ? s.dotActive : s.dotInactive,
                  ]}
                />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </Animated.View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.94)",
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtn: {
    position: "absolute",
    left: 16,
    zIndex: 10,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 20,
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  counter: {
    position: "absolute",
    alignSelf: "center",
    zIndex: 10,
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  counterText: {
    color: "#FFF",
    fontSize: 13,
    fontFamily: "SpaceGrotesk-Medium",
  },
  imageWrap: {
    width: SW,
    height: SH * 0.75,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  navBtn: {
    position: "absolute",
    top: "50%",
    marginTop: -24,
    zIndex: 10,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 24,
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  navLeft:  { left: 12 },
  navRight: { right: 12 },
  dots: {
    position: "absolute",
    flexDirection: "row",
    gap: 6,
    alignSelf: "center",
  },
  dot: {
    borderRadius: 5,
    height: 7,
  },
  dotActive:   { width: 20, backgroundColor: "#FFF" },
  dotInactive: { width: 7,  backgroundColor: "rgba(255,255,255,0.35)" },
});
