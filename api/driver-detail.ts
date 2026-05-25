import axios from "axios";
import type { FileEntry } from "./register-driver";
import apiClient from "./client";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DriverDocumentFileRef {
  id: string;
  url: string;
}

export interface DriverDocument {
  id: string;
  driverDetailsId?: string;
  name: string;
  /** Preferred: each file has id (for DELETE document-file) and url */
  files?: DriverDocumentFileRef[];
  /** Legacy API shape */
  fileUrls?: string[];
}

/** Normalized entries for UI (legacy `fileUrls` has no per-file id). */
export function normalizeDriverDocumentFiles(doc: DriverDocument): Array<{ id?: string; url: string }> {
  if (Array.isArray(doc.files) && doc.files.length > 0) {
    return doc.files.map((f) => ({ id: f.id, url: f.url }));
  }
  return (doc.fileUrls ?? []).map((url) => ({ url }));
}

export interface VehicleDocument {
  id: string;
  name: string;
  fileUrls: string[];
}

export interface HorseDetail {
  id: string;
  plateNumber: string | null;
  model: string;
  description: string;
  active: boolean;
  documents: VehicleDocument[];
}

export interface TrailerDetail {
  id: string;
  plateNumber: string | null;
  model: string;
  description: string;
  active: boolean;
  documents: VehicleDocument[];
}

export interface FullVehicle {
  id: string;
  code: string;
  type: "NORMAL" | "HEAVY" | string;
  plateNumber: string | null;
  model: string;
  description: string;
  active: boolean;
  horse: HorseDetail | null;
  trailer: TrailerDetail | null;
}

export interface FullAssignment {
  assignmentId: string;
  startAt: string;
  vehicle: FullVehicle;
}

export interface FullDriverDetails {
  id: string;
  licenseNumber: string;
  nationalId: string;
  notes: string;
}

export interface FullDriverProfile {
  userId: string;
  companyId: string;
  companyName: string;
  companyLogoUrl: string | null;
  username: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  avatarUrl: string | null;
  userType: string;
  owner: boolean;
  active: boolean;
  driverDetails: FullDriverDetails | null;
  driverDocuments: DriverDocument[];
  currentAssignment: FullAssignment | null;
}

export type DriverDetailResult =
  | { success: true; data: FullDriverProfile }
  | { success: false; error: string };

// ─── API call ─────────────────────────────────────────────────────────────────

export async function getDriverFullProfile(
  userId: string,
): Promise<DriverDetailResult> {
  try {
    const { data } = await apiClient.get<FullDriverProfile>(
      `/drivers/users/${userId}/full-profile`,
    );
    return { success: true, data };
  } catch (err) {
    if (axios.isAxiosError(err)) {
      if (!err.response) return { success: false, error: "Network error. Check your connection." };
      const msg = err.response.data?.error ?? err.response.data?.message;
      if (err.response.status === 404) return { success: false, error: "Driver not found." };
      return { success: false, error: msg ?? "Failed to load driver profile." };
    }
    return { success: false, error: "Unexpected error." };
  }
}

// ─── Activate / Deactivate ────────────────────────────────────────────────────

export type ToggleActiveResult =
  | { success: true }
  | { success: false; error: string };

async function toggleDriverActive(
  userId: string,
  action: "activate" | "deactivate",
): Promise<ToggleActiveResult> {
  try {
    await apiClient.post(`/users/${userId}/${action}`);
    return { success: true };
  } catch (err) {
    if (axios.isAxiosError(err)) {
      if (!err.response) return { success: false, error: "Network error. Check your connection." };
      const msg: string =
        err.response.data?.error ??
        err.response.data?.message ??
        `Failed to ${action} driver.`;
      return { success: false, error: msg };
    }
    return { success: false, error: "Unexpected error." };
  }
}

export const activateDriver   = (userId: string) => toggleDriverActive(userId, "activate");
export const deactivateDriver = (userId: string) => toggleDriverActive(userId, "deactivate");

// ─── Soft-delete ──────────────────────────────────────────────────────────────

export type DeleteDriverResult =
  | { success: true }
  | { success: false; error: string };

export async function deleteDriver(userId: string): Promise<DeleteDriverResult> {
  try {
    await apiClient.post(`/users/${userId}/delete`);
    return { success: true };
  } catch (err) {
    if (axios.isAxiosError(err)) {
      if (!err.response) return { success: false, error: "Network error. Check your connection." };
      const msg: string =
        err.response.data?.error ??
        err.response.data?.message ??
        "Failed to delete driver.";
      return { success: false, error: msg };
    }
    return { success: false, error: "Unexpected error." };
  }
}

// ─── Driver details (profile row) ─────────────────────────────────────────────

export interface UpsertDriverDetailsPayload {
  userId: string;
  licenseNumber: string;
  nationalId: string;
  notes: string;
}

export type UpsertDriverDetailsResult =
  | { success: true; data?: FullDriverDetails }
  | { success: false; error: string };

/** POST /drivers/details — driver-only profile (separate from User). */
export async function upsertDriverDetails(
  payload: UpsertDriverDetailsPayload,
): Promise<UpsertDriverDetailsResult> {
  try {
    const { data } = await apiClient.post<FullDriverDetails>("/drivers/details", payload);
    return { success: true, data: data ?? undefined };
  } catch (err) {
    if (axios.isAxiosError(err)) {
      if (!err.response) return { success: false, error: "Network error. Check your connection." };
      const msg: string =
        err.response.data?.error ??
        err.response.data?.message ??
        "Failed to save driver details.";
      return { success: false, error: msg };
    }
    return { success: false, error: "Unexpected error." };
  }
}

export type UploadDriverDocumentsResult =
  | { success: true }
  | { success: false; error: string };

/** POST /drivers/documents — multipart upload per document name + files. */
export async function uploadDriverDocuments(params: {
  driverDetailsId: string;
  name: string;
  files: FileEntry[];
}): Promise<UploadDriverDocumentsResult> {
  const name = params.name.trim();
  if (!name) return { success: false, error: "Document name is required." };
  if (!params.files.length) return { success: false, error: "Add at least one file." };
  try {
    const form = new FormData();
    form.append("driverDetailsId", params.driverDetailsId);
    form.append("name", name);
    for (const file of params.files) {
      form.append("files", {
        uri: file.uri,
        name: file.name,
        type: file.mimeType,
      } as unknown as Blob);
    }
    await apiClient.post("/drivers/documents", form, {
      transformRequest: [
        (data: FormData, headers: Record<string, string>) => {
          delete headers["Content-Type"];
          delete headers["content-type"];
          return data;
        },
      ],
    });
    return { success: true };
  } catch (err) {
    if (axios.isAxiosError(err)) {
      if (!err.response) return { success: false, error: "Network error. Check your connection." };
      const msg: string =
        err.response.data?.error ??
        err.response.data?.message ??
        "Failed to upload documents.";
      return { success: false, error: msg };
    }
    return { success: false, error: "Unexpected error." };
  }
}

// ─── PATCH driver profile (multipart) ─────────────────────────────────────────

export interface PatchDriverProfilePayload {
  fullName?: string;
  countryCode?: string;
  phoneNumber?: string;
  email?: string;
  password?: string;
  clearAvatar?: boolean;
  driverDetails?: {
    licenseNumber?: string;
    nationalId?: string;
    notes?: string;
  };
}

export type PatchDriverProfileResult =
  | { success: true }
  | { success: false; error: string };

/** PATCH /drivers/users/{userId}/profile — multipart: payload JSON + optional avatarFile */
export async function patchDriverProfile(
  userId: string,
  payload: PatchDriverProfilePayload,
  avatarFile?: FileEntry | null,
): Promise<PatchDriverProfileResult> {
  try {
    const form = new FormData();
    form.append("payload", JSON.stringify(payload));
    if (avatarFile) {
      form.append("avatarFile", {
        uri: avatarFile.uri,
        name: avatarFile.name,
        type: avatarFile.mimeType,
      } as unknown as Blob);
    }
    await apiClient.patch(`/drivers/users/${userId}/profile`, form, {
      transformRequest: [
        (data: FormData, headers: Record<string, string>) => {
          delete headers["Content-Type"];
          delete headers["content-type"];
          return data;
        },
      ],
    });
    return { success: true };
  } catch (err) {
    if (axios.isAxiosError(err)) {
      if (!err.response) return { success: false, error: "Network error. Check your connection." };
      const msg: string =
        err.response.data?.error ?? err.response.data?.message ?? "Failed to update profile.";
      return { success: false, error: msg };
    }
    return { success: false, error: "Unexpected error." };
  }
}

// ─── Delete driver documents ─────────────────────────────────────────────────

export type DeleteDriverDocResult =
  | { success: true }
  | { success: false; error: string };

/** DELETE /drivers/users/{userId}/documents/{driverDocumentId} */
export async function deleteDriverDocument(
  userId: string,
  driverDocumentId: string,
): Promise<DeleteDriverDocResult> {
  try {
    await apiClient.delete(`/drivers/users/${userId}/documents/${driverDocumentId}`);
    return { success: true };
  } catch (err) {
    if (axios.isAxiosError(err)) {
      if (!err.response) return { success: false, error: "Network error. Check your connection." };
      const msg: string =
        err.response.data?.error ?? err.response.data?.message ?? "Failed to delete document.";
      return { success: false, error: msg };
    }
    return { success: false, error: "Unexpected error." };
  }
}

/** DELETE /drivers/users/{userId}/document-files/{driverDocumentFileId} */
export async function deleteDriverDocumentFile(
  userId: string,
  driverDocumentFileId: string,
): Promise<DeleteDriverDocResult> {
  try {
    await apiClient.delete(`/drivers/users/${userId}/document-files/${driverDocumentFileId}`);
    return { success: true };
  } catch (err) {
    if (axios.isAxiosError(err)) {
      if (!err.response) return { success: false, error: "Network error. Check your connection." };
      const msg: string =
        err.response.data?.error ?? err.response.data?.message ?? "Failed to delete file.";
      return { success: false, error: msg };
    }
    return { success: false, error: "Unexpected error." };
  }
}
