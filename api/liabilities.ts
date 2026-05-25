import { isAxiosError } from "axios";
import apiClient from "./client";
import type { FileEntry } from "./register-driver";

export type LiabilityStatus = "IN_PROGRESS" | "CANCELLED" | "COMPLETED";

export interface LiabilityInstallmentResponse {
  id: string;
  liabilityId: string;
  amount: number;
  paidAt: string;
  description: string | null;
  referenceNumber: string | null;
  documentUrl: string | null;
}

export interface LiabilityResponse {
  id: string;
  companyId: string;
  driverUserId: string;
  driverName: string;
  name: string;
  description: string | null;
  amount: number;
  paidAmount: number;
  remainingAmount: number;
  referenceNumber: string | null;
  documentUrl: string | null;
  status: LiabilityStatus;
  installments: LiabilityInstallmentResponse[];
}

export interface LiabilityCreateRequest {
  driverUserId: string;
  name: string;
  description?: string | null;
  amount: number;
  referenceNumber?: string | null;
}

export interface LiabilityInstallmentCreateRequest {
  amount: number;
  paidAt?: string | null;
  description?: string | null;
  referenceNumber?: string | null;
}

type LiabilityResult<T> = { success: true; data: T } | { success: false; error: string };

function liabilityErrorMessage(err: unknown, fallback: string): string {
  if (!isAxiosError(err)) return fallback;
  if (!err.response) return "Network error. Check your connection.";
  const msg = err.response.data?.error ?? err.response.data?.message;
  return typeof msg === "string" && msg.trim().length > 0 ? msg : fallback;
}

function appendOptionalFile(form: FormData, file?: FileEntry | null) {
  if (!file) return;
  form.append("file", {
    uri: file.uri,
    name: file.name,
    type: file.mimeType ?? "application/octet-stream",
  } as any);
}

export async function createLiability(
  payload: LiabilityCreateRequest,
  file?: FileEntry | null,
): Promise<LiabilityResult<LiabilityResponse>> {
  try {
    const form = new FormData();
    form.append("payload", JSON.stringify(payload));
    appendOptionalFile(form, file);
    const { data } = await apiClient.post<LiabilityResponse>("/liabilities", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return { success: true, data };
  } catch (err) {
    return { success: false, error: liabilityErrorMessage(err, "Failed to create liability.") };
  }
}

export async function createLiabilityInstallment(
  liabilityId: string,
  payload: LiabilityInstallmentCreateRequest,
  file?: FileEntry | null,
): Promise<LiabilityResult<LiabilityInstallmentResponse>> {
  try {
    const form = new FormData();
    form.append("payload", JSON.stringify(payload));
    appendOptionalFile(form, file);
    const { data } = await apiClient.post<LiabilityInstallmentResponse>(
      `/liabilities/${liabilityId}/installments`,
      form,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    return { success: true, data };
  } catch (err) {
    return { success: false, error: liabilityErrorMessage(err, "Failed to add installment.") };
  }
}

export async function updateLiabilityStatus(
  liabilityId: string,
  status: LiabilityStatus,
): Promise<LiabilityResult<LiabilityResponse>> {
  try {
    const { data } = await apiClient.post<LiabilityResponse>(`/liabilities/${liabilityId}/status`, { status });
    return { success: true, data };
  } catch (err) {
    return { success: false, error: liabilityErrorMessage(err, "Failed to update liability status.") };
  }
}

export async function getLiability(liabilityId: string): Promise<LiabilityResult<LiabilityResponse>> {
  try {
    const { data } = await apiClient.get<LiabilityResponse>(`/liabilities/${liabilityId}`);
    return { success: true, data };
  } catch (err) {
    return { success: false, error: liabilityErrorMessage(err, "Failed to load liability.") };
  }
}

export async function getCompanyLiabilities(companyId: string): Promise<LiabilityResult<LiabilityResponse[]>> {
  try {
    const { data } = await apiClient.get<LiabilityResponse[]>(`/liabilities/company/${companyId}`);
    return { success: true, data };
  } catch (err) {
    return { success: false, error: liabilityErrorMessage(err, "Failed to load liabilities.") };
  }
}

export async function getDriverLiabilities(driverUserId: string): Promise<LiabilityResult<LiabilityResponse[]>> {
  try {
    const { data } = await apiClient.get<LiabilityResponse[]>(`/liabilities/drivers/${driverUserId}`);
    return { success: true, data };
  } catch (err) {
    return { success: false, error: liabilityErrorMessage(err, "Failed to load liabilities.") };
  }
}
