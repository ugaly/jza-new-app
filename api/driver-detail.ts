import axios from "axios";
import apiClient from "./client";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DriverDocument {
  id: string;
  driverDetailsId?: string;
  name: string;
  fileUrls: string[];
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
