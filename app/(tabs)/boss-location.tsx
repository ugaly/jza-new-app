import { TruckSVG } from "@/components/TruckSVG";
import { useTheme } from "@/context/ThemeContext";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import {
  ChevronDown,
  ChevronUp,
  Layers,
  Navigation,
  Radio,
  Route,
  Truck,
  User,
  Users,
} from "lucide-react-native";
import { useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  FlatList,
  Linking,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  PanResponder,
  Platform,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { height: SCREEN_H } = Dimensions.get("window");

// Max is 80% — no full-screen takeover
const SNAPS = [0.3, 0.5, 0.75, 0.80];
const SNAP_HEIGHTS = SNAPS.map((s) => SCREEN_H * s);

const MOCK_DRIVERS = [
  {
    id: "DRV-001",
    name: "Juma Mfinanga",
    plate: "HZ-2041",
    horse: "HZ-2041",
    trailer: "TRL-8801",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop&crop=face",
    status: "on_trip" as const,
    journey: "JRNY-24031",
    route: "Dar → Dodoma",
    speed: 72,
    lat: -6.8092,
    lng: 39.1745,
    heading: 270, // heading west toward Dodoma
  },
  {
    id: "DRV-002",
    name: "Neema Mushi",
    plate: "HZ-2079",
    horse: "HZ-2079",
    trailer: "TRL-8802",
    avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&h=200&fit=crop&crop=face",
    status: "online" as const,
    journey: null,
    route: "Arusha Yard",
    speed: 0,
    lat: -3.3869,
    lng: 36.6830,
    heading: 0,
  },
  {
    id: "DRV-003",
    name: "Hassan Mzava",
    plate: "HZ-1933",
    horse: "HZ-1933",
    trailer: "TRL-8803",
    avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&h=200&fit=crop&crop=face",
    status: "on_trip" as const,
    journey: "JRNY-24029",
    route: "Dodoma → Mwanza",
    speed: 85,
    lat: -6.1730,
    lng: 35.7395,
    heading: 315, // heading northwest toward Mwanza
  },
  {
    id: "DRV-004",
    name: "Amina Saleh",
    plate: "HZ-2103",
    horse: "HZ-2103",
    trailer: "TRL-8804",
    avatar: "https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?w=200&h=200&fit=crop&crop=face",
    status: "on_trip" as const,
    journey: "JRNY-24027",
    route: "Moshi → Arusha",
    speed: 60,
    lat: -3.5320,
    lng: 37.0010,
    heading: 225, // heading southwest toward Arusha
  },
  {
    id: "DRV-005",
    name: "Baraka Omari",
    plate: "HZ-1855",
    horse: "HZ-1855",
    trailer: "TRL-8805",
    avatar: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200&h=200&fit=crop&crop=face",
    status: "online" as const,
    journey: null,
    route: "Dar es Salaam",
    speed: 0,
    lat: -6.7924,
    lng: 39.2083,
    heading: 0,
  },
  {
    id: "DRV-006",
    name: "Rehema Kilio",
    plate: "HZ-2211",
    horse: "HZ-2211",
    trailer: "TRL-8806",
    avatar: "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=200&h=200&fit=crop&crop=face",
    status: "on_trip" as const,
    journey: "JRNY-24025",
    route: "Tanga → Dar",
    speed: 78,
    lat: -5.0690,
    lng: 39.0990,
    heading: 180, // heading south toward Dar
  },
];

const CLEAN_MAP_STYLE = [
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "geometry.fill", stylers: [{ color: "#ffffff" }] },
  { featureType: "landscape", stylers: [{ color: "#f2f2f7" }] },
  { featureType: "water", stylers: [{ color: "#c5dff2" }] },
];

const DARK_MAP_STYLE = [
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { elementType: "geometry", stylers: [{ color: "#212121" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#757575" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#2c2c2c" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#000000" }] },
  { featureType: "landscape", stylers: [{ color: "#1a1a1a" }] },
];

const MAP_CENTER = {
  latitude: -5.0,
  longitude: 37.5,
  latitudeDelta: 8.0,
  longitudeDelta: 6.0,
};

type Driver = (typeof MOCK_DRIVERS)[number];

function nearestSnap(val: number): number {
  return SNAP_HEIGHTS.reduce((prev, curr) =>
    Math.abs(curr - val) < Math.abs(prev - val) ? curr : prev
  );
}

export default function BossLocationScreen() {
  const { colors, isDark } = useTheme();
  const c = colors;
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const sheetHeight = useRef(new Animated.Value(SNAP_HEIGHTS[0])).current;
  const lastHeight = useRef(SNAP_HEIGHTS[0]);
  const [snapIndex, setSnapIndex] = useState(0);
  const snapIndexRef = useRef(0); // ref copy so PanResponder can read without closure issues
  const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [satelliteView, setSatelliteView] = useState(false);
  const [detailDriver, setDetailDriver] = useState<Driver | null>(null);

  // FlatList scroll tracking for pull-to-collapse
  const scrollDragStartY = useRef(0);

  const mapRef = useRef<MapView>(null);
  const topPad = insets.top + (Platform.OS === "android" ? (StatusBar.currentHeight ?? 0) : 0);

  const updateSnap = (idx: number) => {
    snapIndexRef.current = idx;
    setSnapIndex(idx);
    Animated.spring(sheetHeight, {
      toValue: SNAP_HEIGHTS[idx],
      useNativeDriver: false,
      tension: 55,
      friction: 9,
    }).start();
    lastHeight.current = SNAP_HEIGHTS[idx];
  };

  // Shared pan logic (used by both handle and full-sheet responders)
  const onGrant = () => {
    lastHeight.current = (sheetHeight as unknown as { _value: number })._value;
  };
  const onMove = (_: unknown, g: { dy: number }) => {
    const next = Math.max(
      SNAP_HEIGHTS[0],
      Math.min(SNAP_HEIGHTS[SNAP_HEIGHTS.length - 1], lastHeight.current - g.dy)
    );
    sheetHeight.setValue(next);
  };
  const onRelease = (_: unknown, g: { dy: number }) => {
    const cur = (sheetHeight as unknown as { _value: number })._value;
    let target: number;
    if (g.dy < -30) {
      const nextUp = SNAP_HEIGHTS.filter((h) => h > cur + 10);
      target = nextUp.length ? nextUp[0] : SNAP_HEIGHTS[SNAP_HEIGHTS.length - 1];
    } else if (g.dy > 30) {
      const nextDown = SNAP_HEIGHTS.filter((h) => h < cur - 10).reverse();
      target = nextDown.length ? nextDown[0] : SNAP_HEIGHTS[0];
    } else {
      target = nearestSnap(cur);
    }
    updateSnap(SNAP_HEIGHTS.indexOf(target));
  };

  // Handle-area PanResponder: always active for snapping
  const handlePan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
      onPanResponderGrant: onGrant,
      onPanResponderMove: onMove,
      onPanResponderRelease: onRelease,
    })
  ).current;

  // Full-sheet PanResponder: only active at 30% (when list isn't scrollable)
  const fullSheetPan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        snapIndexRef.current === 0 && Math.abs(g.dy) > 6,
      onPanResponderGrant: onGrant,
      onPanResponderMove: onMove,
      onPanResponderRelease: onRelease,
    })
  ).current;

  const cycleSnap = (direction: "up" | "down") => {
    const next =
      direction === "up"
        ? Math.min(snapIndexRef.current + 1, SNAP_HEIGHTS.length - 1)
        : Math.max(snapIndexRef.current - 1, 0);
    updateSnap(next);
  };

  const focusDriver = (driver: Driver) => {
    setSelectedDriver(driver);
    setSheetVisible(true);
    mapRef.current?.animateToRegion(
      { latitude: driver.lat, longitude: driver.lng, latitudeDelta: 0.5, longitudeDelta: 0.5 },
      900
    );
    updateSnap(0);
  };

  const getDistanceMeters = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const toRad = (v: number) => (v * Math.PI) / 180;
    const R = 6371000;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const cVal = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * cVal;
  };

  const handleMapLongPress = (latitude: number, longitude: number) => {
    let nearest: Driver | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (const d of MOCK_DRIVERS) {
      const distance = getDistanceMeters(latitude, longitude, d.lat, d.lng);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = d;
      }
    }
    if (nearest && nearestDistance <= 900) {
      setDetailDriver(nearest);
    }
  };

  // Called when FlatList is scrolled to top and user drags down — collapse one level
  const onListScrollBeginDrag = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollDragStartY.current = e.nativeEvent.contentOffset.y;
  };
  const onListScrollEndDrag = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const endY = e.nativeEvent.contentOffset.y;
    // User started AND ended at the very top → downward tug with no scroll → collapse
    if (scrollDragStartY.current <= 4 && endY <= 4 && snapIndexRef.current > 0) {
      updateSnap(Math.max(0, snapIndexRef.current - 1));
    }
  };

  const onTripDrivers = MOCK_DRIVERS.filter((d) => d.status === "on_trip");
  const onlineDrivers = MOCK_DRIVERS.filter((d) => d.status === "online");
  const mapLinkFor = (d: Driver) =>
    `https://www.google.com/maps/search/?api=1&query=${d.lat},${d.lng}`;

  const toggleSheet = () => {
    if (sheetVisible) {
      setSheetVisible(false);
      return;
    }
    setSheetVisible(true);
    updateSnap(0);
  };

  const renderDriver = ({ item, index }: { item: Driver; index: number }) => {
    const isSelected = selectedDriver?.id === item.id;
    const isOnTrip = item.status === "on_trip";
    const isLast = index === MOCK_DRIVERS.length - 1;

    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => focusDriver(item)}
        style={[
          styles.driverRow,
          {
            backgroundColor: isSelected ? c.primary + "0D" : "transparent",
            borderBottomColor: isLast ? "transparent" : c.border,
          },
        ]}
      >
        {/* Round avatar */}
        <View style={styles.avatarWrap}>
          <Image source={{ uri: item.avatar }} style={styles.avatar} contentFit="cover" />
          <View style={[styles.statusDot, { backgroundColor: isOnTrip ? c.primary : "#22C55E" }]} />
        </View>

        {/* Name + route */}
        <View style={styles.driverInfo}>
          <Text style={[styles.driverName, { color: c.textPrimary }]} numberOfLines={1}>
            {item.name}
          </Text>
          <View style={styles.driverMeta}>
            <Text style={[styles.driverPlate, { color: c.textMuted }]}>{item.plate}</Text>
            {item.route ? (
              <>
                <Text style={[styles.metaDot, { color: c.textMuted }]}>·</Text>
                <Route size={10} color={c.primary} strokeWidth={2} />
                <Text style={[styles.routeChipText, { color: c.textSecondary }]} numberOfLines={1}>
                  {item.route}
                </Text>
              </>
            ) : null}
          </View>
          {isOnTrip && (
            <Text style={[styles.speedText, { color: c.textMuted }]}>{item.speed} km/h</Text>
          )}
        </View>

        {/* Right: status + profile button */}
        <View style={styles.driverRight}>
          <View style={[styles.statusBadge, { backgroundColor: isOnTrip ? c.primary + "18" : "#22C55E18" }]}>
            <Text style={[styles.statusText, { color: isOnTrip ? c.primary : "#22C55E" }]}>
              {isOnTrip ? "On Trip" : "Online"}
            </Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() =>
              router.push({
                pathname: "/(tabs)/driver-profile",
                params: { id: item.id, driver: JSON.stringify(item) },
              })
            }
            style={[styles.profileBtn, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}
          >
            <User size={14} color={c.primary} strokeWidth={2} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar translucent barStyle={isDark ? "light-content" : "dark-content"} backgroundColor="transparent" />

      {/* Full-screen map */}
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={StyleSheet.absoluteFill}
        initialRegion={MAP_CENTER}
        mapType={satelliteView ? "satellite" : "standard"}
        showsUserLocation={false}
        showsMyLocationButton={false}
        showsCompass={false}
        onLongPress={(e) => {
          const { latitude, longitude } = e.nativeEvent.coordinate;
          handleMapLongPress(latitude, longitude);
        }}
        customMapStyle={satelliteView ? undefined : isDark ? DARK_MAP_STYLE : CLEAN_MAP_STYLE}
      >
        {MOCK_DRIVERS.map((driver) => (
          <Marker
            key={driver.id}
            coordinate={{ latitude: driver.lat, longitude: driver.lng }}
            anchor={{ x: 0.5, y: 0.5 }}
            onPress={() => focusDriver(driver)}
          >
            <View
              style={[
                styles.mapMarker,
                {
                  backgroundColor:
                    selectedDriver?.id === driver.id
                      ? "#FFFFFF"
                      : driver.status === "on_trip"
                      ? c.primary
                      : "#22C55E",
                  borderColor: selectedDriver?.id === driver.id ? c.primary : "transparent",
                  borderWidth: selectedDriver?.id === driver.id ? 2.5 : 0,
                },
              ]}
            >
              <TruckSVG
                size={20}
                color={selectedDriver?.id === driver.id ? c.primary : "#FFFFFF"}
                heading={driver.heading}
              />
            </View>
          </Marker>
        ))}
      </MapView>

      {/* Top bar */}
      <View style={[styles.topBar, { paddingTop: topPad + 12 }]}>
        <View
          style={[
            styles.topCard,
            { backgroundColor: isDark ? "rgba(20,20,30,0.93)" : "rgba(255,255,255,0.95)", borderColor: c.border },
          ]}
        >
          {/* Driver drawer toggle */}
          <TouchableOpacity onPress={toggleSheet} style={[styles.topIconBtn, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}>
            <Users size={16} color={c.primary} strokeWidth={2.2} />
          </TouchableOpacity>

          <View style={[styles.topDivider, { backgroundColor: c.border }]} />

          <View style={styles.topStatItem}>
            <Truck size={13} color={c.primary} strokeWidth={2} />
            <Text style={[styles.topStatNum, { color: c.textPrimary }]}>{onTripDrivers.length}</Text>
            <Text style={[styles.topStatLabel, { color: c.textMuted }]}>On Trip</Text>
          </View>

          <View style={[styles.topDivider, { backgroundColor: c.border }]} />

          <View style={styles.topStatItem}>
            <Users size={13} color="#22C55E" strokeWidth={2} />
            <Text style={[styles.topStatNum, { color: c.textPrimary }]}>{onlineDrivers.length}</Text>
            <Text style={[styles.topStatLabel, { color: c.textMuted }]}>Idle</Text>
          </View>

          <View style={[styles.topDivider, { backgroundColor: c.border }]} />

          <View style={styles.topStatItem}>
            <Radio size={13} color="#22C55E" strokeWidth={2} />
            <Text style={[styles.topStatLabel, { color: "#22C55E" }]}>Live</Text>
          </View>

          {selectedDriver && (
            <>
              <View style={[styles.topDivider, { backgroundColor: c.border }]} />
              <TouchableOpacity
                onPress={() => {
                  setSelectedDriver(null);
                  mapRef.current?.animateToRegion(MAP_CENTER, 800);
                  updateSnap(0);
                }}
              >
                <Text style={[styles.clearText, { color: c.primary }]}>Reset</Text>
              </TouchableOpacity>
            </>
          )}

          <View style={[styles.topDivider, { backgroundColor: c.border }]} />
          <TouchableOpacity
            onPress={() => setSatelliteView((v) => !v)}
            style={[styles.topIconBtn, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}
          >
            <Layers size={16} color={satelliteView ? c.primary : c.textMuted} strokeWidth={2.2} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Bottom sheet — hidden by default, toggled by floating button */}
      {sheetVisible ? (
        <Animated.View
          {...fullSheetPan.panHandlers}
          style={[
            styles.sheet,
            {
              height: sheetHeight,
              backgroundColor: isDark ? "rgba(14,16,26,0.98)" : "#FFFFFF",
              borderColor: c.border,
            },
          ]}
        >
        {/* Drag handle area — always responds to pan for snapping */}
        <View {...handlePan.panHandlers} style={styles.handleArea}>
          <View style={[styles.handle, { backgroundColor: c.border }]} />

          <View style={styles.sheetHeader}>
            <View>
              <Text style={[styles.sheetTitle, { color: c.textPrimary }]}>Live Fleet</Text>
              <Text style={[styles.sheetSubtitle, { color: c.textMuted }]}>
                {MOCK_DRIVERS.length} drivers · {onTripDrivers.length} on route
              </Text>
            </View>
            <View style={styles.snapControls}>
              <TouchableOpacity
                onPress={() => cycleSnap("up")}
                disabled={snapIndex === SNAP_HEIGHTS.length - 1}
                style={[styles.snapBtn, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}
              >
                <ChevronUp size={16} color={snapIndex < SNAP_HEIGHTS.length - 1 ? c.primary : c.textMuted} strokeWidth={2.5} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => cycleSnap("down")}
                disabled={snapIndex === 0}
                style={[styles.snapBtn, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}
              >
                <ChevronDown size={16} color={snapIndex > 0 ? c.primary : c.textMuted} strokeWidth={2.5} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Snap position dots */}
          <View style={styles.snapDots}>
            {SNAPS.map((snap, i) => (
              <TouchableOpacity
                key={i}
                onPress={() => updateSnap(i)}
                style={[
                  styles.snapDot,
                  {
                    backgroundColor: i === snapIndex ? c.primary : c.border,
                    width: i === snapIndex ? 20 : 6,
                  },
                ]}
              >
                <Text style={[styles.snapLabel, { color: i === snapIndex ? c.primary : c.textMuted }]}>
                  {Math.round(snap * 100)}%
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Stat chips row */}
        <View style={styles.statChips}>
          <View style={[styles.chip, { backgroundColor: c.primary + "14", borderColor: c.primary + "30" }]}>
            <Navigation size={12} color={c.primary} strokeWidth={2} />
            <Text style={[styles.chipText, { color: c.primary }]}>{onTripDrivers.length} On Route</Text>
          </View>
          <View style={[styles.chip, { backgroundColor: "#22C55E14", borderColor: "#22C55E30" }]}>
            <Users size={12} color="#22C55E" strokeWidth={2} />
            <Text style={[styles.chipText, { color: "#22C55E" }]}>{onlineDrivers.length} Idle</Text>
          </View>
          <View style={[styles.chip, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}>
            <Truck size={12} color={c.textMuted} strokeWidth={2} />
            <Text style={[styles.chipText, { color: c.textMuted }]}>{MOCK_DRIVERS.length} Total</Text>
          </View>
        </View>

        {/* Driver list */}
        <FlatList
          data={MOCK_DRIVERS}
          keyExtractor={(item) => item.id}
          renderItem={renderDriver}
          contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 24 }]}
          showsVerticalScrollIndicator={false}
          scrollEnabled={snapIndex >= 1}
          bounces={snapIndex >= 1}
          overScrollMode="never"
          scrollEventThrottle={16}
          onScrollBeginDrag={onListScrollBeginDrag}
          onScrollEndDrag={onListScrollEndDrag}
          ItemSeparatorComponent={null}
          ListHeaderComponent={
            snapIndex >= 1 ? (
              <View style={styles.listPullHint}>
                <ChevronDown size={14} color={c.textMuted} strokeWidth={2} />
                <Text style={[styles.listPullText, { color: c.textMuted }]}>
                  Scroll to top then pull to collapse
                </Text>
              </View>
            ) : null
          }
        />
        </Animated.View>
      ) : null}

      <Modal visible={!!detailDriver} transparent animationType="fade" onRequestClose={() => setDetailDriver(null)}>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.driverModalCard,
              { backgroundColor: isDark ? "rgba(14,16,26,0.98)" : "#FFFFFF", borderColor: c.border },
            ]}
          >
            <Text style={[styles.driverModalTitle, { color: c.textPrimary }]}>
              {detailDriver?.name ?? "Driver"}
            </Text>
            <Text style={[styles.driverModalSub, { color: c.textSecondary }]}>
              Vehicle: {detailDriver?.plate ?? "—"}
            </Text>
            <Text style={[styles.driverModalSub, { color: c.textSecondary }]}>
              Horse: {detailDriver?.horse ?? "—"}
            </Text>
            <Text style={[styles.driverModalSub, { color: c.textSecondary }]}>
              Trailer: {detailDriver?.trailer ?? "—"}
            </Text>
            <Text style={[styles.driverModalSub, { color: c.textSecondary }]}>
              Current location: {detailDriver ? `${detailDriver.lat.toFixed(5)}, ${detailDriver.lng.toFixed(5)}` : "—"}
            </Text>

            <View style={styles.driverModalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                onPress={async () => {
                  if (!detailDriver) return;
                  const link = mapLinkFor(detailDriver);
                  await Linking.openURL(link);
                }}
              >
                <Text style={[styles.modalBtnText, { color: c.primary }]}>Open in Google Maps</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}
                onPress={async () => {
                  if (!detailDriver) return;
                  const link = mapLinkFor(detailDriver);
                  await Share.share({ message: `${detailDriver.name} location: ${link}` });
                }}
              >
                <Text style={[styles.modalBtnText, { color: c.primary }]}>Share location link</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity onPress={() => setDetailDriver(null)} style={[styles.closeDetailBtn, { borderColor: c.border }]}>
              <Text style={[styles.closeDetailBtnText, { color: c.textSecondary }]}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  mapMarker: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },

  topBar: { position: "absolute", top: 0, left: 16, right: 16, zIndex: 10 },
  topCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  topIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  topStatItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  topStatNum: { fontSize: 14, fontFamily: "Poppins-Bold" },
  topStatLabel: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular" },
  topDivider: { width: 1, height: 18 },
  clearText: { fontSize: 12, fontFamily: "SpaceGrotesk-SemiBold" },
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.38)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    zIndex: 20,
  },
  driverModalCard: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  driverModalTitle: { fontSize: 18, fontFamily: "Poppins-SemiBold" },
  driverModalSub: { fontSize: 13, fontFamily: "SpaceGrotesk-Regular" },
  driverModalActions: { gap: 8, marginTop: 8 },
  modalBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBtnText: { fontSize: 13, fontFamily: "SpaceGrotesk-SemiBold" },
  closeDetailBtn: {
    marginTop: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  closeDetailBtnText: { fontSize: 13, fontFamily: "SpaceGrotesk-Medium" },


  sheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 20,
  },
  handleArea: { paddingTop: 10, paddingHorizontal: 20, paddingBottom: 4 },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 14 },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  sheetTitle: { fontSize: 20, fontFamily: "Poppins-SemiBold" },
  sheetSubtitle: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular", marginTop: 2 },
  snapControls: { flexDirection: "row", gap: 8 },
  snapBtn: { width: 34, height: 34, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },

  snapDots: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  snapDot: { height: 6, borderRadius: 3, alignItems: "center" },
  snapLabel: { fontSize: 8, fontFamily: "SpaceGrotesk-Regular", marginTop: 8 },

  statChips: { flexDirection: "row", gap: 8, paddingHorizontal: 20, marginBottom: 14 },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 1, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6 },
  chipText: { fontSize: 11, fontFamily: "SpaceGrotesk-SemiBold" },

  listPullHint: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
    marginBottom: 4,
  },
  listPullText: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular" },
  listContent: { paddingHorizontal: 0 },
  driverRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  avatarWrap: { position: "relative" },
  avatar: { width: 46, height: 46, borderRadius: 23 },  // fully round
  statusDot: {
    position: "absolute",
    bottom: 1,
    right: 1,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  driverInfo: { flex: 1, gap: 2 },
  driverName: { fontSize: 14, fontFamily: "Poppins-SemiBold" },
  driverMeta: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaDot: { fontSize: 11 },
  driverPlate: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular" },
  routeChipRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  routeChipText: { fontSize: 11, fontFamily: "SpaceGrotesk-Regular", flex: 1 },
  driverRight: { alignItems: "flex-end", gap: 6 },
  statusBadge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  statusText: { fontSize: 10, fontFamily: "SpaceGrotesk-SemiBold", textTransform: "uppercase", letterSpacing: 0.5 },
  speedText: { fontSize: 10, fontFamily: "SpaceGrotesk-Regular" },
  profileBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
