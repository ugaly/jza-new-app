// ─── API configuration ──────────────────────────────────────────────────────
// Replace BASE_URL with your real server address before building for production.
export const BASE_URL = "http://172.20.10.3:9091"; // ← change me

export const SOCKET_URL = BASE_URL;

// SecureStore key names
export const TOKEN_KEY = "jza_auth_token";
export const USER_KEY  = "jza_auth_user";

/**
 * URL prefixes that require the JWT Bearer token.
 * AuthImage will attach the header automatically for any URI that starts with one of these.
 */
export const IMAGE_URL_PREFIXES: string[] = [BASE_URL, "/media", "/uploads"];

/**
 * Turns a relative server path (e.g. "/uploads/company/logo.png") into a full
 * URL by prepending BASE_URL. Absolute URLs are returned unchanged.
 */
export function resolveUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return BASE_URL + path;
}
