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
}

export interface CreateVehiclePartPayload {
  companyId: string;
  partType: VehiclePartType;
  plateNumber: string;
  model: string;
  description: string;
}

export type VehiclePartsResult =
  | { success: true; data: VehiclePart[] }
  | { success: false; error: string };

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
 * GET /vehicles/parts?companyId=...&partType=HORSE|TRAILER
 */
export async function getVehicleParts(
  companyId: string,
  partType?: VehiclePartType,
): Promise<VehiclePartsResult> {
  try {
    const params: Record<string, unknown> = { companyId };
    if (partType) params.partType = partType;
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
