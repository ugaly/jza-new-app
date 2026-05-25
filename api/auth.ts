import axios from "axios";

import apiClient from "./client";

// ─── Request / Response types ────────────────────────────────────────────────

export interface LoginPayload {
  username: string;
  password: string;
}

export interface DriverDetails {
  driverDetailsId: string;
  licenseNumber: string;
  nationalId: string;
  notes: string;
}

export interface VehiclePart {
  id: string;
  plateNumber: string | null;
  model: string;
  description: string;
  active: boolean;
}

export interface AssignedVehicle {
  id: string;
  code: string;
  type: string;
  plateNumber: string | null;
  model: string;
  description: string;
  active: boolean;
  horse: VehiclePart | null;
  trailer: VehiclePart | null;
}

export interface DriverAssignment {
  assignmentId: string;
  startAt: string;
  vehicle: AssignedVehicle;
}

/** Summary when the driver has an active journey (login + driver list). */
export interface ActiveJourneySummary {
  journeyId: string;
  rootGoJourneyId: string;
  parentJourneyId: string | null;
  tripType: string;
  journeyStatus: string;
  name: string;
  fromLocation: string;
  toLocation: string;
  journeyDate: string;
  vehicleId: string;
  vehicleCode: string;
}

export interface ApiUser {
  id: string;
  companyId: string;
  companyName: string;
  companyLogoUrl: string | null;
  username: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  avatarUrl: string | null;
  userType: "DRIVER" | "INTERNAL_USER";
  owner: boolean;
  active: boolean;
  driverDetails: DriverDetails | null;
  currentDriverAssignment: DriverAssignment | null;
  /** Present on driver profiles from company driver list / login when backend sends journey state. */
  onActiveJourney?: boolean;
  activeJourney?: ActiveJourneySummary | null;
}

export interface LoginResponse {
  token: string;
  user: ApiUser;
}

export type LoginResult =
  | { success: true; data: LoginResponse }
  | { success: false; error: string };

// ─── API call ────────────────────────────────────────────────────────────────

export async function loginApi(payload: LoginPayload): Promise<LoginResult> {
  try {
    const { data } = await apiClient.post<LoginResponse>(
      "/auth/login",
      payload,
    );
    return { success: true, data };
  } catch (err) {
    if (axios.isAxiosError(err)) {
      // No response → network/timeout
      if (!err.response) {
        return {
          success: false,
          error: "Network error. Check your connection and try again.",
        };
      }

      const status = err.response.status;
      const body = err.response.data as Record<string, unknown> | undefined;

      // Extract server-provided message when available
      const serverMsg =
        typeof body?.error === "string"
          ? body.error
          : typeof body?.message === "string"
            ? body.message
            : null;

      // 401 / 491 (non-standard used by this API) → bad credentials
      if (status === 401 || status === 491) {
        return {
          success: false,
          error: serverMsg ?? "Invalid username or password.",
        };
      }

      // 403 → account inactive / forbidden
      if (status === 403) {
        return {
          success: false,
          error: serverMsg ?? "Your account is not active. Contact support.",
        };
      }

      // JWT issues the server may surface as 400 / 498 / 499
      if (status === 498 || status === 499) {
        return { success: false, error: "Session expired. Please log in again." };
      }

      // 5xx → server fault
      if (status >= 500) {
        return {
          success: false,
          error: "Server error. Please try again later.",
        };
      }

      // Fallback 4xx
      return {
        success: false,
        error: serverMsg ?? "Login failed. Please try again.",
      };
    }

    return { success: false, error: "Unexpected error. Please try again." };
  }
}
