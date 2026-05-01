import { TruckSVG } from "@/components/TruckSVG";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import * as Location from "expo-location";
import {
  Maximize2,
  Minimize2,
  Navigation,
  Radio,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { height: SCREEN_H } = Dimensions.get("window");

const CLEAN_MAP_STYLE = [
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "poi.park", stylers: [{ visibility: "simplified" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  {
    featureType: "road",
    elementType: "geometry.fill",
    stylers: [{ color: "#ffffff" }],
  },
  {
    featureType: "road.arterial",
    elementType: "geometry.fill",
    stylers: [{ color: "#f5f5f5" }],
  },
  {
    featureType: "landscape",
    stylers: [{ color: "#f2f2f7" }],
  },
  {
    featureType: "water",
    stylers: [{ color: "#c5dff2" }],
  },
];

const DARK_MAP_STYLE = [
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { elementType: "geometry", stylers: [{ color: "#212121" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#212121" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#757575" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#2c2c2c" }] },
  { featureType: "road.arterial", elementType: "geometry", stylers: [{ color: "#373737" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#3c3c3c" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#000000" }] },
  { featureType: "landscape", stylers: [{ color: "#1a1a1a" }] },
];

const INITIAL_REGION = {
  latitude: -6.7924,
  longitude: 39.2083,
  latitudeDelta: 0.04,
  longitudeDelta: 0.04,
};

export default function LocationScreen() {
  const { colors, isDark } = useTheme();
  const { driver } = useAuth();
  const c = colors;
  const insets = useSafeAreaInsets();

  const mapRef = useRef<MapView>(null);
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const pulseOpacity = useRef(new Animated.Value(1)).current;

  // Smooth heading rotation – accumulated so 350°→10° rotates +20° not −340°
  const headingAnim = useRef(new Animated.Value(0)).current;
  const lastHeading = useRef(0); // accumulated degrees (can exceed 360)

  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [locationLabel, setLocationLabel] = useState("Detecting…");
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);

  // Live clock — ticks every second
  const [clock, setClock] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Pulse animation for the truck marker
  useEffect(() => {
    const loop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1, duration: 1400, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 0, duration: 600, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(pulseOpacity, { toValue: 0, duration: 1400, useNativeDriver: true }),
          Animated.timing(pulseOpacity, { toValue: 1, duration: 0, useNativeDriver: true }),
        ]),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim, pulseOpacity]);

  // Request location + watch position
  useEffect(() => {
    let subscription: Location.LocationSubscription | null = null;

    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setPermissionDenied(true);
        return;
      }

      const initial = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setLocation(initial);

      mapRef.current?.animateToRegion(
        {
          latitude: initial.coords.latitude,
          longitude: initial.coords.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        },
        1200
      );

      // Reverse geocode — delayed 2 s to avoid rate-limit collision with other screens
      setTimeout(async () => {
        try {
          const [geo] = await Location.reverseGeocodeAsync({
            latitude: initial.coords.latitude,
            longitude: initial.coords.longitude,
          });
          if (geo) {
            setLocationLabel(
              [geo.street, geo.district ?? geo.city ?? geo.region].filter(Boolean).join(", ")
            );
          }
        } catch {
          // Fallback to raw coords if geocoding is rate-limited
          const lat = initial.coords.latitude.toFixed(4);
          const lng = initial.coords.longitude.toFixed(4);
          setLocationLabel(`${lat}, ${lng}`);
        }
      }, 2000);

      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          distanceInterval: 3,       // update every 3 m of movement
          timeInterval: 1000,        // or every 1 s — whichever comes first
        },
        (loc) => {
          setLocation(loc);

          // Smooth map follow
          mapRef.current?.animateToRegion(
            {
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
              latitudeDelta: 0.008,
              longitudeDelta: 0.008,
            },
            600
          );

          // Smooth heading rotation (handle 360→0 wraparound)
          const raw = loc.coords.heading;
          if (raw !== null && raw >= 0) {
            const prevMod = ((lastHeading.current % 360) + 360) % 360;
            let delta = raw - prevMod;
            if (delta > 180) delta -= 360;
            if (delta < -180) delta += 360;
            const next = lastHeading.current + delta;
            lastHeading.current = next;
            Animated.timing(headingAnim, {
              toValue: next,
              duration: 500,
              useNativeDriver: true,
            }).start();
          }
        }
      );
    })();

    return () => {
      subscription?.remove();
    };
  }, []);

  const recenter = () => {
    if (!location) return;
    mapRef.current?.animateToRegion(
      {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      },
      800
    );
  };

  const pulseScale = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 2.8] });

  const speedKmh = location?.coords.speed
    ? Math.round(location.coords.speed * 3.6)
    : 0;

  const topPad = insets.top + (Platform.OS === "android" ? (StatusBar.currentHeight ?? 0) : 0);

  return (
    <View style={styles.root}>
      <StatusBar
        translucent
        barStyle={isDark ? "light-content" : "dark-content"}
        backgroundColor="transparent"
      />

      {/* Full-screen MapView */}
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={StyleSheet.absoluteFill}
        initialRegion={INITIAL_REGION}
        showsUserLocation={false}
        showsMyLocationButton={false}
        showsCompass={false}
        showsTraffic={false}
        customMapStyle={isDark ? DARK_MAP_STYLE : CLEAN_MAP_STYLE}
      >
        {location && (
          <Marker
            coordinate={{
              latitude: location.coords.latitude,
              longitude: location.coords.longitude,
            }}
            anchor={{ x: 0.5, y: 0.5 }}
          >
            <View style={styles.markerWrap}>
              {/* Pulse ring – stays circular, no rotation */}
              <Animated.View
                style={[
                  styles.markerPulse,
                  {
                    borderColor: c.primary,
                    transform: [{ scale: pulseScale }],
                    opacity: pulseOpacity,
                  },
                ]}
              />
              {/* Truck body – rotates smoothly to match travel heading */}
              <Animated.View
                style={[
                  styles.markerCore,
                  { backgroundColor: c.primary },
                  {
                    transform: [
                      {
                        rotate: headingAnim.interpolate({
                          inputRange: [-3600, 3600],
                          outputRange: ["-3600deg", "3600deg"],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <TruckSVG size={20} color="#FFF" />
              </Animated.View>
            </View>
          </Marker>
        )}
      </MapView>

      {/* Header overlay */}
      {!isFullScreen && (
        <View style={[styles.headerOverlay, { paddingTop: topPad + 12 }]}>
          <View
            style={[
              styles.headerCard,
              {
                backgroundColor: isDark ? "rgba(20,20,30,0.92)" : "rgba(255,255,255,0.94)",
                borderColor: c.border,
              },
            ]}
          >
            <View style={styles.headerLeft}>
              <Text style={[styles.headerTitle, { color: c.textPrimary }]}>Live Tracking</Text>
              <Text style={[styles.headerSub, { color: c.textSecondary }]}>JRNY-24031 · In Transit</Text>
            </View>
            <View style={[styles.liveBadge, { backgroundColor: "#22C55E20", borderColor: "#22C55E40" }]}>
              <Radio size={11} color="#22C55E" strokeWidth={2.5} />
              <Text style={styles.liveText}>LIVE</Text>
            </View>
          </View>
        </View>
      )}

      {/* Float controls (right side) */}
      <View
        style={[
          styles.floatControls,
          {
            top: isFullScreen ? topPad + 16 : topPad + 96,
            right: 16,
          },
        ]}
      >
        {/* Expand / collapse */}
        <TouchableOpacity
          onPress={() => setIsFullScreen(!isFullScreen)}
          style={[
            styles.floatBtn,
            { backgroundColor: isDark ? "rgba(20,20,30,0.92)" : "rgba(255,255,255,0.94)", borderColor: c.border },
          ]}
        >
          {isFullScreen ? (
            <Minimize2 size={18} color={c.textPrimary} strokeWidth={2} />
          ) : (
            <Maximize2 size={18} color={c.textPrimary} strokeWidth={2} />
          )}
        </TouchableOpacity>

        {/* Re-center */}
        <TouchableOpacity
          onPress={recenter}
          style={[
            styles.floatBtn,
            { backgroundColor: isDark ? "rgba(20,20,30,0.92)" : "rgba(255,255,255,0.94)", borderColor: c.border },
          ]}
        >
          <Navigation size={18} color={c.primary} strokeWidth={2} />
        </TouchableOpacity>
      </View>

      {/* Floating Navigation FAB — always visible */}
      {/* <TouchableOpacity
        activeOpacity={0.88}
        style={[
          styles.navFab,
          {
            backgroundColor: c.primary,
            bottom: isFullScreen
              ? insets.bottom + 24
              : insets.bottom + 260,
          },
        ]}
      >
        <Navigation size={20} color="#FFFFFF" strokeWidth={2.5} />
        <Text style={styles.navFabText}>Navigate</Text>
      </TouchableOpacity> */}

      {/* Bottom journey card */}
      {!isFullScreen && (
        <View
          style={[
            styles.bottomCard,
            {
              backgroundColor: isDark ? "rgba(16,18,28,0.97)" : "rgba(255,255,255,0.97)",
              borderColor: c.border,
              paddingBottom: insets.bottom + 16,
            },
          ]}
        >
          {/* Handle bar */}
          <View style={[styles.handle, { backgroundColor: c.border }]} />

          {/* Route summary */}
          <View style={styles.routeBlock}>
            <View style={styles.routeRow}>
              <View style={[styles.routeDot, { backgroundColor: c.primary }]} />
              <View style={styles.routeInfo}>
                <Text style={[styles.routeSmallLabel, { color: c.textMuted }]}>FROM</Text>
                <Text style={[styles.routeValueText, { color: c.textPrimary }]}>Dar es Salaam Depot</Text>
              </View>
            </View>
            <View style={[styles.routeConnector, { backgroundColor: c.border }]} />
            <View style={styles.routeRow}>
              <View style={[styles.routeDot, { backgroundColor: "#22C55E" }]} />
              <View style={styles.routeInfo}>
                <Text style={[styles.routeSmallLabel, { color: c.textMuted }]}>TO</Text>
                <Text style={[styles.routeValueText, { color: c.textPrimary }]}>Dodoma Distribution Hub</Text>
              </View>
            </View>
          </View>

          {/* Stats strip */}
          <View style={[styles.statsStrip, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}>
            <View style={styles.stripItem}>
              <Text style={[styles.stripLabel, { color: c.textMuted }]}>Time</Text>
              <Text style={[styles.stripValue, { color: c.textPrimary }]}>
                {clock.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}
              </Text>
            </View>
            <View style={[styles.stripDivider, { backgroundColor: c.border }]} />
            <View style={styles.stripItem}>
              <Text style={[styles.stripLabel, { color: c.textMuted }]}>Distance</Text>
              <Text style={[styles.stripValue, { color: c.textPrimary }]}>455 km</Text>
            </View>
            <View style={[styles.stripDivider, { backgroundColor: c.border }]} />
            <View style={styles.stripItem}>
              <Text style={[styles.stripLabel, { color: c.textMuted }]}>Speed</Text>
              <Text style={[styles.stripValue, { color: c.textPrimary }]}>{speedKmh} km/h</Text>
            </View>
            <View style={[styles.stripDivider, { backgroundColor: c.border }]} />
            <View style={styles.stripItem}>
              <Text style={[styles.stripLabel, { color: c.textMuted }]}>Load</Text>
              <Text style={[styles.stripValue, { color: c.textPrimary }]}>18 pallets</Text>
            </View>
          </View>

          {/* Location label */}
          <View style={styles.currentLocRow}>
            <View style={[styles.locIconWrap, { backgroundColor: c.primary + "18" }]}>
              <Navigation size={13} color={c.primary} strokeWidth={2.5} />
            </View>
            <Text style={[styles.locText, { color: c.textSecondary }]} numberOfLines={1}>
              {permissionDenied ? "Location permission denied" : locationLabel}
            </Text>
          </View>

        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  // Marker
  markerWrap: { width: 60, height: 60, alignItems: "center", justifyContent: "center" },
  markerPulse: {
    position: "absolute",
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
  },
  markerCore: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 8,
  },

  // Header
  headerOverlay: {
    position: "absolute",
    top: 0,
    left: 16,
    right: 16,
    zIndex: 10,
  },
  headerCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  headerLeft: { gap: 2 },
  headerTitle: { fontSize: 17, fontFamily: "Poppins-SemiBold" },
  headerSub: { fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  liveText: {
    color: "#22C55E",
    fontSize: 11,
    fontFamily: "SpaceGrotesk-Bold",
    letterSpacing: 0.8,
  },

  // Float buttons
  floatControls: {
    position: "absolute",
    zIndex: 10,
    gap: 10,
  },
  floatBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },

  // Bottom card
  bottomCard: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    paddingTop: 10,
    paddingHorizontal: 20,
    gap: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 16,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 4,
  },

  // Route
  routeBlock: { gap: 0 },
  routeRow: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 6 },
  routeDot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  routeConnector: { width: 2, height: 18, marginLeft: 4, marginVertical: 2 },
  routeInfo: { flex: 1 },
  routeSmallLabel: { fontSize: 10, fontFamily: "SpaceGrotesk-Regular", letterSpacing: 0.6, marginBottom: 2 },
  routeValueText: { fontSize: 14, fontFamily: "SpaceGrotesk-SemiBold" },

  // Stats strip
  statsStrip: {
    flexDirection: "row",
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  stripItem: { flex: 1, alignItems: "center", gap: 3 },
  stripLabel: { fontSize: 10, fontFamily: "SpaceGrotesk-Regular" },
  stripValue: { fontSize: 13, fontFamily: "Poppins-SemiBold" },
  stripDivider: { width: 1, marginVertical: 2 },

  // Current location row
  currentLocRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  locIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  locText: { flex: 1, fontSize: 12, fontFamily: "SpaceGrotesk-Regular" },

  // Floating Navigation FAB
  navFab: {
    position: "absolute",
    right: 16,
    zIndex: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 30,
    paddingHorizontal: 18,
    paddingVertical: 13,
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.38,
    shadowRadius: 14,
    elevation: 10,
  },
  navFabText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: "Poppins-SemiBold",
  },
});















// import {
//   ChevronRight,
//   Clock,
//   Crosshair,
//   Layers,
//   MapPin,
//   Navigation,
//   Phone,
//   Radio,
//   Truck,
// } from "lucide-react-native";
// import {
//   ScrollView,
//   StyleSheet,
//   Text,
//   TouchableOpacity,
//   View,
// } from "react-native";
// import { SafeAreaView } from "react-native-safe-area-context";
// import { useAuth } from "@/context/AuthContext";
// import { useTheme } from "@/context/ThemeContext";

// const ROUTE_STEPS = [
//   {
//     id: 1,
//     label: "Warehouse A, Los Angeles, CA",
//     time: "12 Jan, 08:00 AM",
//     done: true,
//   },
//   {
//     id: 2,
//     label: "Checkpoint — Barstow, CA",
//     time: "12 Jan, 11:30 AM",
//     done: true,
//   },
//   {
//     id: 3,
//     label: "In Transit — Arizona State Line",
//     time: "12 Jan, 03:15 PM",
//     done: true,
//   },
//   {
//     id: 4,
//     label: "Current — Near Tucson, AZ",
//     time: "Now",
//     done: false,
//     active: true,
//   },
//   {
//     id: 5,
//     label: "Central Logistics Hub, Dallas, TX",
//     time: "Est. 26 Jan",
//     done: false,
//   },
// ];

// export default function LocationScreen() {
//   const { colors, isDark } = useTheme();
//   const { driver } = useAuth();
//   const c = colors;

//   return (
//     <SafeAreaView
//       style={[styles.safe, { backgroundColor: c.background }]}
//       edges={["top"]}
//     >
//       <ScrollView
//         showsVerticalScrollIndicator={false}
//         contentContainerStyle={{ paddingBottom: 32 }}
//       >
//         {/* Header */}
//         <View style={styles.header}>
//           <View>
//             <Text style={[styles.pageTitle, { color: c.textPrimary }]}>
//               Live Tracking
//             </Text>
//             <Text style={[styles.pageSubtitle, { color: c.textSecondary }]}>
//               ORD-123456789 · In Transit
//             </Text>
//           </View>
//           <View
//             style={[
//               styles.liveChip,
//               { backgroundColor: c.success + "20", borderColor: c.success + "40" },
//             ]}
//           >
//             <Radio size={12} color={c.success} strokeWidth={2.5} />
//             <Text style={[styles.liveText, { color: c.success }]}>LIVE</Text>
//           </View>
//         </View>

//         {/* Map placeholder */}
//         <View
//           style={[
//             styles.mapContainer,
//             { backgroundColor: isDark ? c.surfaceMuted : "#E8EBF5" },
//           ]}
//         >
//           {/* Stylized map grid */}
//           <View style={styles.mapGrid}>
//             {Array.from({ length: 8 }).map((_, i) => (
//               <View
//                 key={i}
//                 style={[
//                   styles.mapGridLine,
//                   { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.05)" },
//                 ]}
//               />
//             ))}
//           </View>
//           <View style={styles.mapGridH}>
//             {Array.from({ length: 6 }).map((_, i) => (
//               <View
//                 key={i}
//                 style={[
//                   styles.mapGridLineH,
//                   { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.05)" },
//                 ]}
//               />
//             ))}
//           </View>

//           {/* Route line */}
//           <View style={styles.routeLine} />

//           {/* Truck marker */}
//           <View style={styles.truckMarker}>
//             <View style={[styles.truckPulse, { borderColor: c.primary }]} />
//             <View style={[styles.truckDot, { backgroundColor: c.primary }]}>
//               <Truck size={14} color="#FFFFFF" strokeWidth={2} />
//             </View>
//           </View>

//           {/* Destination */}
//           <View style={[styles.destMarker, { backgroundColor: c.danger }]}>
//             <MapPin size={14} color="#FFFFFF" strokeWidth={2.5} />
//           </View>

//           {/* Map controls */}
//           <View
//             style={[
//               styles.mapControls,
//               { backgroundColor: isDark ? c.surface : "#FFFFFF" },
//             ]}
//           >
//             <TouchableOpacity style={styles.mapBtn}>
//               <Crosshair size={18} color={c.textSecondary} strokeWidth={1.8} />
//             </TouchableOpacity>
//             <View style={[styles.mapBtnDivider, { backgroundColor: c.border }]} />
//             <TouchableOpacity style={styles.mapBtn}>
//               <Layers size={18} color={c.textSecondary} strokeWidth={1.8} />
//             </TouchableOpacity>
//           </View>

//           {/* Status chip on map */}
//           <View style={[styles.mapStatusChip, { backgroundColor: c.primary }]}>
//             <Text style={styles.mapStatusText}>In Transit</Text>
//           </View>
//         </View>

//         {/* Order detail card */}
//         <View
//           style={[
//             styles.detailCard,
//             { backgroundColor: c.surface, borderColor: c.border },
//           ]}
//         >
//           <Text style={[styles.orderId, { color: c.textPrimary }]}>
//             ORD-123456789
//           </Text>

//           <View style={styles.routeSummary}>
//             <View style={styles.routePoint}>
//               <Text style={[styles.routePointLabel, { color: c.textMuted }]}>
//                 From
//               </Text>
//               <Text style={[styles.routePointValue, { color: c.textPrimary }]}>
//                 Warehouse A
//               </Text>
//               <Text style={[styles.routePointSub, { color: c.textSecondary }]}>
//                 123 Industrial Park, Los Angeles, CA 90001
//               </Text>
//             </View>

//             <View
//               style={[styles.routeDivider, { backgroundColor: c.border }]}
//             />

//             <View style={styles.routePoint}>
//               <Text style={[styles.routePointLabel, { color: c.textMuted }]}>
//                 To
//               </Text>
//               <Text style={[styles.routePointValue, { color: c.textPrimary }]}>
//                 Central Logistics Hub
//               </Text>
//               <Text style={[styles.routePointSub, { color: c.textSecondary }]}>
//                 101 Commerce Drive, Dallas, TX 75201
//               </Text>
//             </View>
//           </View>

//           <View style={styles.metaRow}>
//             <View style={styles.metaItem}>
//               <Clock size={13} color={c.textMuted} strokeWidth={2} />
//               <View>
//                 <Text style={[styles.metaLabel, { color: c.textMuted }]}>
//                   Placed by
//                 </Text>
//                 <Text style={[styles.metaValue, { color: c.textPrimary }]}>
//                   12 Jan, 2025
//                 </Text>
//               </View>
//             </View>
//             <View style={[styles.metaDivider, { backgroundColor: c.border }]} />
//             <View style={styles.metaItem}>
//               <Navigation size={13} color={c.textMuted} strokeWidth={2} />
//               <View>
//                 <Text style={[styles.metaLabel, { color: c.textMuted }]}>
//                   Estimated
//                 </Text>
//                 <Text style={[styles.metaValue, { color: c.textPrimary }]}>
//                   26 Jan, 2025
//                 </Text>
//               </View>
//             </View>
//           </View>

//           {/* Delivery partner */}
//           <View
//             style={[
//               styles.partnerRow,
//               { backgroundColor: isDark ? c.surfaceMuted : "#F4F6FA", borderColor: c.border },
//             ]}
//           >
//             <View
//               style={[
//                 styles.partnerAvatar,
//                 { backgroundColor: c.primary },
//               ]}
//             >
//               <Text style={styles.partnerInitial}>MJ</Text>
//             </View>
//             <View style={{ flex: 1 }}>
//               <Text style={[styles.partnerLabel, { color: c.textMuted }]}>
//                 Delivery Partner
//               </Text>
//               <Text style={[styles.partnerName, { color: c.textPrimary }]}>
//                 {driver?.name ?? "Michael Johnson"}
//               </Text>
//             </View>
//             <TouchableOpacity
//               style={[styles.callBtn, { backgroundColor: c.primary }]}
//             >
//               <Phone size={15} color="#FFFFFF" strokeWidth={2} />
//             </TouchableOpacity>
//           </View>
//         </View>

//         {/* Route timeline */}
//         <View style={styles.section}>
//           <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>
//             Journey Timeline
//           </Text>

//           {ROUTE_STEPS.map((step, idx) => (
//             <View key={step.id} style={styles.timelineItem}>
//               <View style={styles.timelineLeft}>
//                 <View
//                   style={[
//                     styles.timelineDot,
//                     step.active
//                       ? { backgroundColor: c.primary, borderColor: c.primary }
//                       : step.done
//                         ? { backgroundColor: c.success, borderColor: c.success }
//                         : { backgroundColor: "transparent", borderColor: c.border },
//                   ]}
//                 >
//                   {step.active && (
//                     <View style={styles.timelineDotInner} />
//                   )}
//                 </View>
//                 {idx < ROUTE_STEPS.length - 1 && (
//                   <View
//                     style={[
//                       styles.timelineLine,
//                       {
//                         backgroundColor: step.done
//                           ? c.success
//                           : c.border,
//                       },
//                     ]}
//                   />
//                 )}
//               </View>
//               <View style={styles.timelineContent}>
//                 <Text
//                   style={[
//                     styles.timelineLabel,
//                     {
//                       color: step.active
//                         ? c.primary
//                         : step.done
//                           ? c.textPrimary
//                           : c.textMuted,
//                       fontFamily: step.active
//                         ? "SpaceGrotesk-SemiBold"
//                         : "SpaceGrotesk-Regular",
//                     },
//                   ]}
//                 >
//                   {step.label}
//                 </Text>
//                 <Text style={[styles.timelineTime, { color: c.textMuted }]}>
//                   {step.time}
//                 </Text>
//               </View>
//             </View>
//           ))}
//         </View>

//         {/* Live Tracking CTA */}
//         <View style={styles.ctaSection}>
//           <TouchableOpacity
//             style={[styles.ctaButton, { backgroundColor: c.primary }]}
//             activeOpacity={0.88}
//           >
//             <Navigation size={18} color="#FFFFFF" strokeWidth={2.5} />
//             <Text style={styles.ctaText}>Open Navigation</Text>
//             <ChevronRight size={18} color="#FFFFFF" strokeWidth={2.5} />
//           </TouchableOpacity>
//         </View>
//       </ScrollView>
//     </SafeAreaView>
//   );
// }

// const styles = StyleSheet.create({
//   safe: { flex: 1 },
//   header: {
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "space-between",
//     paddingHorizontal: 20,
//     paddingTop: 16,
//     paddingBottom: 16,
//   },
//   pageTitle: {
//     fontSize: 22,
//     fontFamily: "Poppins-SemiBold",
//     marginBottom: 2,
//   },
//   pageSubtitle: {
//     fontSize: 13,
//     fontFamily: "SpaceGrotesk-Regular",
//   },
//   liveChip: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 5,
//     borderWidth: 1,
//     borderRadius: 20,
//     paddingHorizontal: 10,
//     paddingVertical: 5,
//   },
//   liveText: {
//     fontSize: 11,
//     fontFamily: "SpaceGrotesk-Bold",
//     letterSpacing: 0.8,
//   },
//   mapContainer: {
//     marginHorizontal: 20,
//     borderRadius: 20,
//     height: 220,
//     marginBottom: 16,
//     overflow: "hidden",
//     position: "relative",
//   },
//   mapGrid: {
//     ...StyleSheet.absoluteFillObject,
//     flexDirection: "row",
//     justifyContent: "space-around",
//   },
//   mapGridLine: {
//     width: 1,
//     flex: 1,
//     height: "100%",
//     marginHorizontal: 20,
//   },
//   mapGridH: {
//     ...StyleSheet.absoluteFillObject,
//     flexDirection: "column",
//     justifyContent: "space-around",
//   },
//   mapGridLineH: {
//     height: 1,
//     width: "100%",
//     marginVertical: 16,
//   },
//   routeLine: {
//     position: "absolute",
//     left: "20%",
//     right: "25%",
//     top: "45%",
//     height: 3,
//     backgroundColor: "#F97316",
//     borderRadius: 2,
//     opacity: 0.7,
//   },
//   truckMarker: {
//     position: "absolute",
//     left: "52%",
//     top: "38%",
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   truckPulse: {
//     position: "absolute",
//     width: 50,
//     height: 50,
//     borderRadius: 25,
//     borderWidth: 2,
//     opacity: 0.3,
//   },
//   truckDot: {
//     width: 36,
//     height: 36,
//     borderRadius: 18,
//     alignItems: "center",
//     justifyContent: "center",
//     shadowColor: "#F97316",
//     shadowOffset: { width: 0, height: 4 },
//     shadowOpacity: 0.5,
//     shadowRadius: 8,
//     elevation: 6,
//   },
//   destMarker: {
//     position: "absolute",
//     right: "22%",
//     top: "35%",
//     width: 30,
//     height: 30,
//     borderRadius: 15,
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   mapControls: {
//     position: "absolute",
//     right: 12,
//     bottom: 12,
//     borderRadius: 12,
//     overflow: "hidden",
//     shadowColor: "#000",
//     shadowOffset: { width: 0, height: 2 },
//     shadowOpacity: 0.15,
//     shadowRadius: 6,
//     elevation: 4,
//   },
//   mapBtn: {
//     width: 40,
//     height: 40,
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   mapBtnDivider: {
//     height: 1,
//     marginHorizontal: 8,
//   },
//   mapStatusChip: {
//     position: "absolute",
//     top: 12,
//     left: 12,
//     borderRadius: 20,
//     paddingHorizontal: 12,
//     paddingVertical: 5,
//   },
//   mapStatusText: {
//     color: "#FFFFFF",
//     fontSize: 12,
//     fontFamily: "SpaceGrotesk-SemiBold",
//   },
//   detailCard: {
//     marginHorizontal: 20,
//     borderRadius: 20,
//     borderWidth: 1,
//     padding: 18,
//     marginBottom: 20,
//   },
//   orderId: {
//     fontSize: 18,
//     fontFamily: "Poppins-SemiBold",
//     marginBottom: 16,
//   },
//   routeSummary: {
//     marginBottom: 16,
//   },
//   routePoint: {
//     marginBottom: 4,
//   },
//   routePointLabel: {
//     fontSize: 10,
//     fontFamily: "SpaceGrotesk-Regular",
//     textTransform: "uppercase",
//     letterSpacing: 0.6,
//     marginBottom: 2,
//   },
//   routePointValue: {
//     fontSize: 14,
//     fontFamily: "SpaceGrotesk-SemiBold",
//     marginBottom: 1,
//   },
//   routePointSub: {
//     fontSize: 12,
//     fontFamily: "SpaceGrotesk-Regular",
//     marginBottom: 12,
//   },
//   routeDivider: {
//     height: 1,
//     marginBottom: 12,
//   },
//   metaRow: {
//     flexDirection: "row",
//     alignItems: "center",
//     marginBottom: 14,
//     gap: 16,
//   },
//   metaItem: {
//     flexDirection: "row",
//     alignItems: "flex-start",
//     gap: 8,
//     flex: 1,
//   },
//   metaLabel: {
//     fontSize: 10,
//     fontFamily: "SpaceGrotesk-Regular",
//     textTransform: "uppercase",
//     letterSpacing: 0.5,
//   },
//   metaValue: {
//     fontSize: 13,
//     fontFamily: "SpaceGrotesk-Medium",
//   },
//   metaDivider: {
//     width: 1,
//     height: 32,
//   },
//   partnerRow: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 12,
//     borderRadius: 12,
//     borderWidth: 1,
//     padding: 12,
//   },
//   partnerAvatar: {
//     width: 38,
//     height: 38,
//     borderRadius: 12,
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   partnerInitial: {
//     color: "#FFFFFF",
//     fontSize: 14,
//     fontFamily: "Poppins-Bold",
//   },
//   partnerLabel: {
//     fontSize: 10,
//     fontFamily: "SpaceGrotesk-Regular",
//     textTransform: "uppercase",
//     letterSpacing: 0.5,
//   },
//   partnerName: {
//     fontSize: 14,
//     fontFamily: "SpaceGrotesk-SemiBold",
//   },
//   callBtn: {
//     width: 36,
//     height: 36,
//     borderRadius: 10,
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   section: {
//     paddingHorizontal: 20,
//     marginBottom: 20,
//   },
//   sectionTitle: {
//     fontSize: 17,
//     fontFamily: "Poppins-SemiBold",
//     marginBottom: 16,
//   },
//   timelineItem: {
//     flexDirection: "row",
//     gap: 12,
//     minHeight: 60,
//   },
//   timelineLeft: {
//     alignItems: "center",
//     width: 20,
//   },
//   timelineDot: {
//     width: 18,
//     height: 18,
//     borderRadius: 9,
//     borderWidth: 2,
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   timelineDotInner: {
//     width: 6,
//     height: 6,
//     borderRadius: 3,
//     backgroundColor: "#FFFFFF",
//   },
//   timelineLine: {
//     width: 2,
//     flex: 1,
//     marginTop: 4,
//     marginBottom: 4,
//     borderRadius: 1,
//   },
//   timelineContent: {
//     flex: 1,
//     paddingBottom: 16,
//   },
//   timelineLabel: {
//     fontSize: 13,
//     marginBottom: 2,
//   },
//   timelineTime: {
//     fontSize: 11,
//     fontFamily: "SpaceGrotesk-Regular",
//   },
//   ctaSection: {
//     paddingHorizontal: 20,
//     marginBottom: 8,
//   },
//   ctaButton: {
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "center",
//     gap: 10,
//     borderRadius: 16,
//     paddingVertical: 16,
//     shadowColor: "#F97316",
//     shadowOffset: { width: 0, height: 6 },
//     shadowOpacity: 0.35,
//     shadowRadius: 14,
//     elevation: 8,
//   },
//   ctaText: {
//     flex: 1,
//     textAlign: "center",
//     color: "#FFFFFF",
//     fontSize: 16,
//     fontFamily: "Poppins-SemiBold",
//   },
// });
