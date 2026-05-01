import apiClient from "./client";

// ─── Types ────────────────────────────────────────────────────────────────────

// A document entry the user creates in the form
export interface DocumentEntry {
  id: string;          // local uuid for list keys
  name: string;        // document name (e.g. "Driving License")
  files: FileEntry[];  // attached files
}

export interface FileEntry {
  uri: string;
  name: string;
  mimeType: string;
}

export interface RegisterDriverPayload {
  companyId: string;
  username: string;
  fullName: string;
  countryCode: string;
  phoneNumber: string;
  email: string;
  password: string;
  otp: null;
  vehicleId: string | null;
  avatarFile?: FileEntry | null;  // uploaded as a separate multipart part
  driverDetails: {
    licenseNumber: string;
    nationalId: string;
    notes: string;
  } | null;
  documents: DocumentEntry[];
}

export type RegisterDriverResult =
  | { success: true }
  | { success: false; error: string };

// ─── API call ─────────────────────────────────────────────────────────────────

/**
 * POST /drivers/register  (multipart/form-data)
 *
 * Builds:
 *  - `payload`   — JSON blob with fileIndexes mapped from documents
 *  - `files`     — all files appended in the order they appear across documents
 */
export async function registerDriver(
  payload: RegisterDriverPayload,
): Promise<RegisterDriverResult> {
  try {
    const form = new FormData();

    // ── Build document payload and flatten files into ordered index array ────────
    const allFiles: FileEntry[] = [];
    const payloadDocuments = payload.documents
      .filter((d) => d.name.trim())          // skip docs with no name
      .map((doc) => {
        const startIdx = allFiles.length;
        allFiles.push(...doc.files);
        const fileIndexes = doc.files.map((_, i) => startIdx + i);
        return { name: doc.name.trim(), fileIndexes };
      });

    const jsonPayload = {
      companyId:    payload.companyId,
      username:     payload.username,
      fullName:     payload.fullName,
      countryCode:  payload.countryCode,
      phoneNumber:  payload.phoneNumber,
      email:        payload.email,
      password:     payload.password,
      otp:          null,
      vehicleId:    payload.vehicleId,
      avatarUrl:    null,
      driverDetails: payload.driverDetails,
      documents:    payloadDocuments,
    };

    if (__DEV__) {
      console.log("[registerDriver] payload JSON:", JSON.stringify(jsonPayload, null, 2));
      console.log("[registerDriver] total files:", allFiles.length, allFiles.map(f => f.name));
      console.log("[registerDriver] avatarFile:", payload.avatarFile?.name ?? "none");
    }

    form.append("payload", JSON.stringify(jsonPayload));

    // ── Avatar (separate multipart part) ─────────────────────────────────────────
    if (payload.avatarFile) {
      form.append("avatarFile", {
        uri:  payload.avatarFile.uri,
        name: payload.avatarFile.name,
        type: payload.avatarFile.mimeType,
      } as unknown as Blob);
    }

    // ── Document files (same-key array, order matches fileIndexes) ───────────────
    for (const file of allFiles) {
      if (__DEV__) console.log("[registerDriver] appending file:", file.name, file.mimeType);
      form.append("files", {
        uri:  file.uri,
        name: file.name,
        type: file.mimeType,
      } as unknown as Blob);
    }

    await apiClient.post("/drivers/register", form, {
      // transformRequest runs before axios serialises the body.
      // We delete the global "application/json" Content-Type so React Native's
      // XHR layer can set "multipart/form-data; boundary=..." automatically.
      transformRequest: [
        (data: FormData, headers: Record<string, string>) => {
          delete headers["Content-Type"];
          delete headers["content-type"];
          return data; // pass FormData straight through — do not JSON-stringify
        },
      ],
    });
    return { success: true };
  } catch (err) {
    const { isAxiosError } = await import("axios");
    if (isAxiosError(err)) {
      if (!err.response) return { success: false, error: "Network error. Check your connection." };
      const status = err.response.status;
      const msg: string =
        err.response.data?.error ??
        err.response.data?.message ??
        (status === 409 ? "Username already exists." : "Failed to register driver.");
      return { success: false, error: msg };
    }
    return { success: false, error: "Unexpected error." };
  }
}
