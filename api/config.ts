// ─── API configuration ──────────────────────────────────────────────────────
// Replace BASE_URL with your real server address before building for production.
export const BASE_URL = "http://62.171.158.147:9091"; // ← change me
// export const BASE_URL = "http://10.171.134.185:9091"; // ← change me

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

const base = () => BASE_URL.replace(/\/$/, "");

/**
 * Full-profile driver documents may return `files[].url` as http(s), `/media/...`, or legacy filesystem paths.
 * Maps common cases so AuthImage / WebView receive a fetchable URL.
 */
export function resolveDriverDocumentFileUrl(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const t = raw.trim();
  if (t.startsWith("http://") || t.startsWith("https://")) return t;
  if (t.startsWith("/media/") || t.startsWith("/uploads/")) return base() + t;
  if (t.startsWith("/") && !t.startsWith("/var")) return base() + t;
  if (t.startsWith("/var/") || t.includes(":\\")) {
    const name = t.split(/[/\\]/).pop();
    if (name && /\.[a-z0-9]{2,4}$/i.test(name)) return `${base()}/media/driver/${encodeURIComponent(name)}`;
  }
  return base() + (t.startsWith("/") ? t : `/${t}`);
}
