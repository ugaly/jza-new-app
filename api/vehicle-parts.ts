import apiClient from "./client";

// ─── Types ────────────────────────────────────────────────────────────────────

export type VehiclePartType = "HORSE" | "TRAILER";

export interface VehiclePart {
  id: string;
  companyId: string;
  partType: VehiclePartType;
  plateNumber: string;
  model: string;
  description: string;
  active: boolean;
  assigned: boolean;
  assignment: VehiclePartAssignment | null;
  documents: VehiclePartDocument[];
}

export interface VehiclePartDocument {
  id: string;
  vehiclePartId: string;
  name: string;
  fileUrls: string[];
}

export interface VehiclePartAssignmentVehicle {
  id: string;
  code: string;
  type: string;
  plateNumber: string | null;
  model: string;
}

export interface VehiclePartAssignmentDriver {
  userId: string;
  fullName: string;
  username: string;
  phoneNumber: string;
  email: string;
}

export interface VehiclePartAssignment {
  assignmentId: string;
  vehicle: VehiclePartAssignmentVehicle;
  driver: VehiclePartAssignmentDriver | null;
}

export interface CreateVehiclePartPayload {
  companyId: string;
  partType: VehiclePartType;
  plateNumber: string;
  model: string;
  description: string;
}

export interface VehiclePartFileEntry {
  uri: string;
  name: string;
  mimeType: string;
}

export interface VehiclePartDocumentEntry {
  id: string;
  name: string;
  files: VehiclePartFileEntry[];
}

export interface RegisterVehiclePartPayload extends CreateVehiclePartPayload {
  documents?: VehiclePartDocumentEntry[];
}

export type VehiclePartsResult =
  | { success: true; data: VehiclePart[] }
  | { success: false; error: string };

export interface GetVehiclePartsFilters {
  partType?: VehiclePartType;
  assigned?: boolean;
}

export type VehiclePartMutationResult =
  | { success: true }
  | { success: false; error: string };

export interface VehiclePartHistoryEntry {
  id: string;
  vehiclePartId: string;
  eventType: string;
  details: string;
  happenedAt: string;
}

export type VehiclePartHistoryResult =
  | { success: true; data: VehiclePartHistoryEntry[] }
  | { success: false; error: string };

// ─── Helpers ──────────────────────────────────────────────────────────────────

function apiError(err: unknown, fallback: string): VehiclePartMutationResult {
  const { isAxiosError } = require("axios");
  if (isAxiosError(err)) {
    if (!err.response) return { success: false, error: "Network error. Check your connection." };
    const msg: string =
      err.response.data?.error ?? err.response.data?.message ?? fallback;
    return { success: false, error: msg };
  }
  return { success: false, error: "Unexpected error." };
}

// ─── List ─────────────────────────────────────────────────────────────────────

/**
 * GET /vehicles/parts?companyId=...&partType=HORSE|TRAILER&assigned=true|false
 */
export async function getVehicleParts(
  companyId: string,
  filters?: GetVehiclePartsFilters | VehiclePartType,
): Promise<VehiclePartsResult> {
  try {
    const params: Record<string, unknown> = { companyId };
    if (typeof filters === "string") {
      params.partType = filters;
    } else if (filters) {
      if (filters.partType) params.partType = filters.partType;
      if (typeof filters.assigned === "boolean") params.assigned = filters.assigned;
    }
    const { data } = await apiClient.get<VehiclePart[]>("/vehicles/parts", { params });
    return { success: true, data };
  } catch (err) {
    const res = apiError(err, "Failed to load vehicle parts.");
    return { success: false, error: res.success ? "" : res.error };
  }
}

// ─── Create ───────────────────────────────────────────────────────────────────

/**
 * POST /vehicles/parts
 */
export async function createVehiclePart(
  payload: CreateVehiclePartPayload,
): Promise<VehiclePartMutationResult> {
  try {
    await apiClient.post("/vehicles/parts", payload);
    return { success: true };
  } catch (err) {
    return apiError(err, "Failed to create vehicle part.");
  }
}

/**
 * POST /vehicles/parts/register (multipart/form-data)
 * multipart parts:
 *  - payload: JSON string
 *  - files: optional files referenced by documents[].fileIndexes
 */
export async function registerVehiclePart(
  payload: RegisterVehiclePartPayload,
): Promise<VehiclePartMutationResult> {
  try {
    const form = new FormData();
    const allFiles: VehiclePartFileEntry[] = [];
    const docs = (payload.documents ?? [])
      .filter((d) => d.name.trim())
      .map((doc) => {
        const start = allFiles.length;
        allFiles.push(...doc.files);
        return {
          name: doc.name.trim(),
          fileIndexes: doc.files.map((_, i) => start + i),
        };
      });

    const jsonPayload = {
      companyId: payload.companyId,
      partType: payload.partType,
      plateNumber: payload.plateNumber,
      model: payload.model,
      description: payload.description,
      documents: docs.length > 0 ? docs : undefined,
    };

    form.append("payload", JSON.stringify(jsonPayload));
    for (const file of allFiles) {
      form.append("files", {
        uri: file.uri,
        name: file.name,
        type: file.mimeType,
      } as unknown as Blob);
    }

    await apiClient.post("/vehicles/parts/register", form, {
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
    return apiError(err, "Failed to register vehicle part.");
  }
}

// ─── Activate ─────────────────────────────────────────────────────────────────

/** POST /vehicles/parts/{vehiclePartId}/activate */
export async function activateVehiclePart(id: string): Promise<VehiclePartMutationResult> {
  try {
    await apiClient.post(`/vehicles/parts/${id}/activate`);
    return { success: true };
  } catch (err) {
    return apiError(err, "Failed to activate vehicle part.");
  }
}

// ─── Deactivate ───────────────────────────────────────────────────────────────

/** POST /vehicles/parts/{vehiclePartId}/deactivate */
export async function deactivateVehiclePart(id: string): Promise<VehiclePartMutationResult> {
  try {
    await apiClient.post(`/vehicles/parts/${id}/deactivate`);
    return { success: true };
  } catch (err) {
    return apiError(err, "Failed to deactivate vehicle part.");
  }
}

/** POST /vehicles/parts/{vehiclePartId}/freeze */
export async function freezeVehiclePart(id: string): Promise<VehiclePartMutationResult> {
  try {
    await apiClient.post(`/vehicles/parts/${id}/freeze`);
    return { success: true };
  } catch (err) {
    return apiError(err, "Failed to freeze vehicle part.");
  }
}

// ─── Soft-delete ──────────────────────────────────────────────────────────────

/** POST /vehicles/parts/{vehiclePartId}/delete */
export async function deleteVehiclePart(id: string): Promise<VehiclePartMutationResult> {
  try {
    await apiClient.post(`/vehicles/parts/${id}/delete`);
    return { success: true };
  } catch (err) {
    return apiError(err, "Failed to delete vehicle part.");
  }
}

// ─── Part history ───────────────────────────────────────────────────────────────

/** GET /vehicles/parts/{vehiclePartId}/history */
export async function getVehiclePartHistory(
  vehiclePartId: string,
): Promise<VehiclePartHistoryResult> {
  try {
    const { data } = await apiClient.get<VehiclePartHistoryEntry[]>(
      `/vehicles/parts/${vehiclePartId}/history`,
    );
    return { success: true, data };
  } catch (err) {
    const res = apiError(err, "Failed to load part history.");
    return { success: false, error: res.success ? "" : res.error };
  }
}
