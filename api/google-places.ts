import Constants from "expo-constants";
import { Platform } from "react-native";

/**
 * Reads the same key used for native Maps (`app.json` → ios.config.googleMapsApiKey,
 * android.config.googleMaps.apiKey). Override with EXPO_PUBLIC_GOOGLE_MAPS_API_KEY if needed.
 *
 * Enable **Places API** (Place Autocomplete) for this key in Google Cloud Console.
 */
export function getGoogleMapsApiKey(): string {
  const env = typeof process !== "undefined" ? process.env?.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY : undefined;
  if (env?.trim()) return env.trim();

  const ios = Constants.expoConfig?.ios as { config?: { googleMapsApiKey?: string } } | undefined;
  const android = Constants.expoConfig?.android as { config?: { googleMaps?: { apiKey?: string } } } | undefined;

  const iosKey = ios?.config?.googleMapsApiKey;
  const androidKey = android?.config?.googleMaps?.apiKey;

  if (Platform.OS === "ios") {
    return iosKey ?? androidKey ?? "";
  }
  if (Platform.OS === "android") {
    return androidKey ?? iosKey ?? "";
  }
  return iosKey ?? androidKey ?? "";
}

export const GOOGLE_MAPS_API_KEY = getGoogleMapsApiKey();

/** Unified shape for location pickers (replaces former Mapbox place type). */
export type LocationPlace = {
  id: string;
  /** Full formatted line from Google — stored as journey from/to. */
  placeName: string;
  /** Bold row: place or street name. */
  primaryText: string;
  /** Second row: region, city, country (Google `secondary_text`). */
  secondaryText: string | null;
  /** Same as primaryText — kept for callers using `.text`. */
  text: string;
};

type AutocompletePrediction = {
  description: string;
  place_id: string;
  structured_formatting?: {
    main_text: string;
    secondary_text?: string;
  };
};

type AutocompleteJson = {
  predictions?: AutocompletePrediction[];
  status: string;
  error_message?: string;
};

/** Dar es Salaam — bias results toward Tanzania / East Africa. */
const DAR_LAT = -6.7924;
const DAR_LNG = 39.2083;

/**
 * Driving distance between two Place IDs (meters → km).
 * Enable **Distance Matrix API** for the same key used by Places.
 */
export async function getDrivingDistanceKm(
  originPlaceId: string,
  destinationPlaceId: string,
): Promise<number | null> {
  const key = GOOGLE_MAPS_API_KEY;
  const o = originPlaceId?.trim();
  const d = destinationPlaceId?.trim();
  if (!key || !o || !d) return null;
  if (o === d) return 0;

  const params = new URLSearchParams({
    origins: `place_id:${o}`,
    destinations: `place_id:${d}`,
    mode: "driving",
    units: "metric",
    key,
  });

  const url = `https://maps.googleapis.com/maps/api/distancematrix/json?${params.toString()}`;

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      status: string;
      rows?: Array<{ elements?: Array<{ status: string; distance?: { value: number } }> }>;
      error_message?: string;
    };

    if (data.status !== "OK") return null;
    const el = data.rows?.[0]?.elements?.[0];
    if (!el || el.status !== "OK" || el.distance == null) return null;
    return el.distance.value / 1000;
  } catch {
    return null;
  }
}

/**
 * Google Place Autocomplete, restricted to Tanzania, Uganda, Kenya.
 */
export async function searchPlaces(query: string): Promise<LocationPlace[]> {
  const q = query.trim();
  const key = GOOGLE_MAPS_API_KEY;
  if (q.length < 2 || !key) {
    return [];
  }

  const params = new URLSearchParams({
    input: q,
    key,
    components: "country:tz|country:ug|country:ke",
    location: `${DAR_LAT},${DAR_LNG}`,
    radius: "2000000",
    strictbounds: "false",
  });

  const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?${params.toString()}`;

  try {
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = (await res.json()) as AutocompleteJson;

    if (data.status !== "OK" && data.status !== "ZERO_RESULTS") {
      return [];
    }

    const predictions = data.predictions ?? [];
    return predictions.map((p) => {
      const sf = p.structured_formatting;
      const primary =
        sf?.main_text?.trim() ?? p.description.split(",")[0]?.trim() ?? p.description;
      let secondary = sf?.secondary_text?.trim() ?? null;
      if (!secondary && p.description.includes(",")) {
        const parts = p.description.split(",").map((s) => s.trim()).filter(Boolean);
        if (parts.length > 1) {
          secondary = parts.slice(1).join(", ");
        }
      }
      return {
        id: p.place_id,
        placeName: p.description,
        primaryText: primary,
        secondaryText: secondary,
        text: primary,
      };
    });
  } catch {
    return [];
  }
}
