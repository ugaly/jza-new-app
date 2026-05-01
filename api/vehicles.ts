import { isAxiosError } from "axios";
import apiClient from "./client";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface VehiclePart {
  id: string;
  partType: "HORSE" | "TRAILER";
  plateNumber: string | null;
  model: string;
  description: string;
  companyId: string;
  active: boolean;
}

export interface VehicleCurrentDriver {
  assignmentId: string;
  driverUserId: string;
  fullName: string;
  username: string;
  phoneNumber: string;
  email: string;
  avatarUrl: string | null;
}

export interface Vehicle {
  id: string;
  companyId: string;
  code: string;
  type: "NORMAL" | "HEAVY";
  plateNumber: string | null;
  model: string;
  description: string;
  active: boolean;
  horse: VehiclePart | null;
  trailer: VehiclePart | null;
  currentDriver: VehicleCurrentDriver | null;
}

export type VehicleStatusFilter   = "all" | "active" | "inactive";
export type VehicleAssignedFilter = "all" | "assigned" | "unassigned";

export type VehiclesResult =
  | { success: true;  data: Vehicle[]   }
  | { success: false; error: string };

export type VehicleMutationResult =
  | { success: true  }
  | { success: false; error: string };

// ─── Create payload ───────────────────────────────────────────────────────────

export interface CreateVehiclePayload {
  companyId:   string;
  type:        "NORMAL" | "HEAVY";
  plateNumber: string | null;
  model:       string;
  description: string;
  // HEAVY only
  horseId?:   string | null;
  trailerId?: string | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function apiError(err: unknown, fallback: string): VehicleMutationResult {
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
 * GET /vehicles/company/{companyId}
 * @param status         "all" | "active" | "inactive"
 * @param assignedDriver true → only assigned, false → only unassigned, undefined → all
 */
export async function getCompanyVehicles(
  companyId: string,
  status?: VehicleStatusFilter,
  assignedDriver?: boolean,
): Promise<VehiclesResult> {
  try {
    const params: Record<string, unknown> = {};
    if (status && status !== "all") params.status = status;
    if (assignedDriver !== undefined) params.assignedDriver = assignedDriver;

    const { data } = await apiClient.get<Vehicle[]>(
      `/vehicles/company/${companyId}`,
      { params },
    );
    return { success: true, data };
  } catch (err) {
    const res = apiError(err, "Failed to load vehicles.");
    return { success: false, error: res.success ? "" : res.error };
  }
}

// ─── Get single vehicle ───────────────────────────────────────────────────────

export type VehicleDetailResult =
  | { success: true;  data: Vehicle  }
  | { success: false; error: string };

/** GET /vehicles/{vehicleId} */
export async function getVehicle(vehicleId: string): Promise<VehicleDetailResult> {
  try {
    const { data } = await apiClient.get<Vehicle>(`/vehicles/${vehicleId}`);
    return { success: true, data };
  } catch (err) {
    const res = apiError(err, "Failed to load vehicle.");
    return { success: false, error: res.success ? "" : res.error };
  }
}

// ─── Create ───────────────────────────────────────────────────────────────────

/** POST /vehicles */
export async function createVehicle(
  payload: CreateVehiclePayload,
): Promise<VehicleMutationResult> {
  try {
    await apiClient.post("/vehicles", payload);
    return { success: true };
  } catch (err) {
    return apiError(err, "Failed to create vehicle.");
  }
}

// ─── Assign driver ─────────────────────────────────────────────────────────────

export interface AssignDriverPayload {
  vehicleId: string;
  driverUserId: string;
}

/** POST /vehicles/assign-driver */
export async function assignDriverToVehicle(
  payload: AssignDriverPayload,
): Promise<VehicleMutationResult> {
  try {
    await apiClient.post("/vehicles/assign-driver", payload);
    return { success: true };
  } catch (err) {
    return apiError(err, "Failed to assign driver.");
  }
}

// ─── Unassign driver ────────────────────────────────────────────────────────────

/** POST /vehicles/{vehicleId}/unassign-driver */
export async function unassignDriverFromVehicle(vehicleId: string): Promise<VehicleMutationResult> {
  try {
    await apiClient.post(`/vehicles/${vehicleId}/unassign-driver`);
    return { success: true };
  } catch (err) {
    return apiError(err, "Failed to unassign driver.");
  }
}

// ─── History types & GETs ─────────────────────────────────────────────────────

export interface VehicleHistoryEntry {
  id: string;
  vehicleId: string;
  eventType: string;
  details: string;
  happenedAt: string;
}

export interface VehicleDriverAssignmentRecord {
  id: string;
  vehicleId: string;
  driverUserId: string;
  driverFullName: string;
  startAt: string;
  endAt: string | null;
  active: boolean;
}

type VehicleHistoryListResult =
  | { success: true; data: VehicleHistoryEntry[] }
  | { success: false; error: string };

type VehicleDriverHistoryListResult =
  | { success: true; data: VehicleDriverAssignmentRecord[] }
  | { success: false; error: string };

function historyListErr(err: unknown, fallback: string): { success: false; error: string } {
  const r = apiError(err, fallback);
  return { success: false, error: r.error };
}

/** GET /vehicles/{vehicleId}/history */
export async function getVehicleHistory(vehicleId: string): Promise<VehicleHistoryListResult> {
  try {
    const { data } = await apiClient.get<VehicleHistoryEntry[]>(
      `/vehicles/${vehicleId}/history`,
    );
    return { success: true, data };
  } catch (err) {
    return historyListErr(err, "Failed to load vehicle history.");
  }
}

/** GET /vehicles/{vehicleId}/driver-history */
export async function getVehicleDriverHistory(
  vehicleId: string,
): Promise<VehicleDriverHistoryListResult> {
  try {
    const { data } = await apiClient.get<VehicleDriverAssignmentRecord[]>(
      `/vehicles/${vehicleId}/driver-history`,
    );
    return { success: true, data };
  } catch (err) {
    return historyListErr(err, "Failed to load driver history for this vehicle.");
  }
}

/** GET /vehicles/drivers/{driverUserId}/assignment-history */
export async function getDriverAssignmentHistory(
  driverUserId: string,
): Promise<VehicleDriverHistoryListResult> {
  try {
    const { data } = await apiClient.get<VehicleDriverAssignmentRecord[]>(
      `/vehicles/drivers/${driverUserId}/assignment-history`,
    );
    return { success: true, data };
  } catch (err) {
    return historyListErr(err, "Failed to load assignment history.");
  }
}
