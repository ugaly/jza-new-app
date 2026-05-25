import { isAxiosError } from "axios";
import apiClient from "./client";
import type { DocumentEntry, FileEntry } from "./register-driver";

// ─── Enums (backend strings) ─────────────────────────────────────────────────

export type JourneyTripTypeApi = "GO" | "RETURN";
export type JourneyStatusApi = "DRAFT" | "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export type JourneyListFilterApi = "ALL" | "CURRENT_MONTH" | "ACTIVE" | "COMPLETED";

// ─── HTTP types ──────────────────────────────────────────────────────────────

export interface JourneyDocumentFileRef {
  id: string;
  url: string;
}

export interface JourneyDocumentResponse {
  id: string;
  journeyId: string;
  name: string;
  files: JourneyDocumentFileRef[];
}

export interface JourneyExpenseResponse {
  id: string;
  journeyId: string;
  occurredOn: JourneyTripTypeApi;
  expenseType: string;
  amount: number;
  description: string | null;
  referenceNumber: string | null;
  files?: JourneyDocumentFileRef[];
}

export interface JourneyFuelFillingResponse {
  id: string;
  journeyId: string;
  occurredOn: JourneyTripTypeApi;
  litres: number;
  placeFilled: string;
  description: string | null;
  referenceNumber: string | null;
  files?: JourneyDocumentFileRef[];
}

export interface JourneyPaymentEntryResponse {
  id: string;
  journeyId: string;
  occurredOn: JourneyTripTypeApi;
  amount: number;
  paidAt: string;
  description: string | null;
  referenceNumber: string | null;
  documentUrl?: string | null;
}

export interface JourneyPaymentSummaryResponse {
  go: JourneyPaymentEntryResponse[];
  return: JourneyPaymentEntryResponse[];
  totalgo: number;
  totalreturn: number;
}

/**
 * Nested on **GO** rows in list/detail: `{}` when no return leg exists; otherwise a light
 * summary of the return row (no `documents` on this nested object).
 */
export interface JourneyReturnLegSummary {
  id: string;
  parentJourneyId: string;
  tripType: "RETURN";
  status: JourneyStatusApi;
  name: string;
  fromLocation: string;
  toLocation: string;
  journeyDate: string;
  arrivalAt: string | null;
  price: number;
  returnPrice: number | null;
  loadDescription: string | null;
  estimatedLitres: number | null;
  estimatedKm: number | null;
  details: string | null;
  vehicleId: string;
  vehicleCode: string;
  assignedDriverUserId: string;
  assignedDriverName: string;
}

export type JourneyReturnLegNested = Record<string, never> | JourneyReturnLegSummary;

export interface JourneyResponse {
  id: string;
  companyId: string;
  parentJourneyId: string | null;
  tripType: JourneyTripTypeApi;
  status: JourneyStatusApi;
  /** Backend key is intentionally misspelled: `is_complited` */
  is_complited?: boolean;
  name: string;
  fromLocation: string;
  toLocation: string;
  journeyDate: string;
  arrivalAt: string | null;
  price: number;
  returnPrice: number | null;
  loadDescription: string | null;
  estimatedLitres: number | null;
  estimatedKm: number | null;
  details: string | null;
  vehicleId: string;
  vehicleCode: string;
  assignedDriverUserId: string;
  assignedDriverName: string;
  documents: JourneyDocumentResponse[];
  expenses?: JourneyExpenseResponse[];
  fuelFillings?: JourneyFuelFillingResponse[];
  journeyPayments?: JourneyPaymentSummaryResponse;
  /** Present only when `tripType === "GO"`: `{}` or return-leg summary (no nested documents). */
  returnLeg?: JourneyReturnLegNested;
}

/** True when the GO row already has a created return leg (nested summary includes `id`). */
export function hasReturnLegSummary(go: JourneyResponse): boolean {
  if (go.tripType !== "GO") return false;
  const rl = go.returnLeg;
  if (!rl || typeof rl !== "object") return false;
  return Object.keys(rl).length > 0 && "id" in rl;
}

export interface SpringPage<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}

export interface JourneyRoundTripResponse {
  go: JourneyResponse;
  returnLeg: JourneyResponse | null;
}

export interface JourneyDashboardSummaryResponse {
  month: string;
  totalJourneys: number;
  activeJourneysAllTime: number;
  activeJourneysThisMonth: number;
  vehicleUsageSummary: string;
  assignedDriversSummary?: string;
  onTimeDeliveryPercentage: number;
  leadActiveRouteSummary: string;
  revenueBeforeExpense: number;
  totalExpense: number;
  revenueAfterExpense: number;
}

export interface VehicleContributionItemResponse {
  vehicleId: string;
  vehicleCode: string;
  routesCount: number;
  revenue: number;
  expense: number;
  netRevenue: number;
}

export interface VehicleContributionSummaryResponse {
  year: number;
  month: number;
  vehicles: VehicleContributionItemResponse[];
}

export interface CreateGoJourneyPayload {
  companyId: string;
  name: string;
  fromLocation: string;
  toLocation: string;
  journeyDate: string;
  arrivalAt?: string | null;
  price: number;
  loadDescription?: string | null;
  estimatedLitres?: number | null;
  estimatedKm?: number | null;
  details?: string | null;
  vehicleId: string;
  assignedDriverUserId: string;
  status?: JourneyStatusApi;
}

function apiErr(err: unknown, fallback: string): string {
  if (isAxiosError(err)) {
    if (!err.response) return "Network error. Check your connection.";
    const msg = err.response.data?.error ?? err.response.data?.message ?? fallback;
    return typeof msg === "string" ? msg : fallback;
  }
  return fallback;
}

export type JourneyResult<T> = { success: true; data: T } | { success: false; error: string };

/** GET /journeys/company/{companyId} — paginated */
export async function getCompanyJourneys(
  companyId: string,
  params: {
    listFilter?: JourneyListFilterApi;
    tripType?: JourneyTripTypeApi;
    vehicleId?: string;
    assignedDriverUserId?: string;
    /** Alias accepted by backend for assigned driver filter. */
    driverId?: string;
    page?: number;
    size?: number;
    sort?: string;
  } = {},
): Promise<JourneyResult<SpringPage<JourneyResponse>>> {
  try {
    const assignedDriverUserId = params.assignedDriverUserId?.trim();
    const driverId = params.driverId?.trim();
    if (assignedDriverUserId && driverId && assignedDriverUserId !== driverId) {
      return {
        success: false,
        error: "assignedDriverUserId and driverId must match when both are provided.",
      };
    }
    const effectiveDriver = assignedDriverUserId || driverId;

    const { data } = await apiClient.get<SpringPage<JourneyResponse>>(`/journeys/company/${companyId}`, {
      params: {
        listFilter: params.listFilter ?? "ALL",
        tripType: params.tripType,
        vehicleId: params.vehicleId,
        assignedDriverUserId: effectiveDriver,
        driverId: effectiveDriver,
        // Force parent journeys only; return rows are fetched via round-trip/detail APIs.
        parentJourneyId: null,
        page: params.page ?? 0,
        size: params.size ?? 20,
        sort: params.sort ?? "journeyDate,desc",
      },
    });
    return { success: true, data };
  } catch (err) {
    return { success: false, error: apiErr(err, "Failed to load journeys.") };
  }
}

/** GET /journeys/{journeyId} */
export async function getJourney(journeyId: string): Promise<JourneyResult<JourneyResponse>> {
  try {
    const { data } = await apiClient.get<JourneyResponse>(`/journeys/${journeyId}`);
    return { success: true, data };
  } catch (err) {
    return { success: false, error: apiErr(err, "Failed to load journey.") };
  }
}

/** GET /journeys/{goJourneyId}/round-trip — go id only */
export async function getJourneyRoundTrip(goJourneyId: string): Promise<JourneyResult<JourneyRoundTripResponse>> {
  try {
    const { data } = await apiClient.get<JourneyRoundTripResponse>(`/journeys/${goJourneyId}/round-trip`);
    return { success: true, data };
  } catch (err) {
    return { success: false, error: apiErr(err, "Failed to load round trip.") };
  }
}

/** GET /journeys/company/{companyId}/dashboard-summary */
export async function getJourneyDashboardSummary(
  companyId: string,
  params: {
    month?: string;
    fromDate?: string;
    toDate?: string;
    vehicleId?: string;
    assignedDriverUserId?: string;
    /** Alias accepted by backend for assigned driver filter. */
    driverId?: string;
  } = {},
): Promise<JourneyResult<JourneyDashboardSummaryResponse>> {
  try {
    const assignedDriverUserId = params.assignedDriverUserId?.trim();
    const driverId = params.driverId?.trim();
    if (assignedDriverUserId && driverId && assignedDriverUserId !== driverId) {
      return {
        success: false,
        error: "assignedDriverUserId and driverId must match when both are provided.",
      };
    }
    const effectiveDriver = assignedDriverUserId || driverId;
    const { data } = await apiClient.get<JourneyDashboardSummaryResponse>(
      `/journeys/company/${companyId}/dashboard-summary`,
      {
        params: {
          month: params.month,
          fromDate: params.fromDate,
          toDate: params.toDate,
          vehicleId: params.vehicleId,
          assignedDriverUserId: effectiveDriver,
          driverId: effectiveDriver,
        },
      },
    );
    return { success: true, data };
  } catch (err) {
    return { success: false, error: apiErr(err, "Failed to load dashboard summary.") };
  }
}

/** GET /journeys/company/{companyId}/vehicle-contribution-summary */
export async function getVehicleContributionSummary(
  companyId: string,
  params: { year?: number; month?: number } = {},
): Promise<JourneyResult<VehicleContributionSummaryResponse>> {
  try {
    const { data } = await apiClient.get<VehicleContributionSummaryResponse>(
      `/journeys/company/${companyId}/vehicle-contribution-summary`,
      {
        params: {
          year: params.year,
          month: params.month,
        },
      },
    );
    return { success: true, data };
  } catch (err) {
    return { success: false, error: apiErr(err, "Failed to load vehicle contribution summary.") };
  }
}

export interface JourneyHistoryResponse {
  id: string;
  journeyId: string;
  fromStatus: JourneyStatusApi;
  toStatus: JourneyStatusApi;
  performedByUserId: string;
  performedByUsername: string;
  performedByClientIp: string | null;
  happenedAt: string;
}

/** POST `/journeys/{journeyId}/status` — returns updated journey */
export async function updateJourneyStatus(
  journeyId: string,
  body: { status: JourneyStatusApi },
): Promise<JourneyResult<JourneyResponse>> {
  try {
    const { data } = await apiClient.post<JourneyResponse>(`/journeys/${journeyId}/status`, body);
    return { success: true, data };
  } catch (err) {
    return { success: false, error: apiErr(err, "Failed to update journey status.") };
  }
}

/** GET `/journeys/{journeyId}/history` — newest first */
export async function getJourneyHistory(journeyId: string): Promise<JourneyResult<JourneyHistoryResponse[]>> {
  try {
    const { data } = await apiClient.get<JourneyHistoryResponse[]>(`/journeys/${journeyId}/history`);
    return { success: true, data };
  } catch (err) {
    return { success: false, error: apiErr(err, "Failed to load journey history.") };
  }
}

/**
 * Return-leg transition rules vs parent **go** journey.
 * Returns an i18n key suffix for `journey_details.status_block.*` or `null` if allowed.
 */
export function getReturnLegStatusBlockReason(
  returnLeg: JourneyResponse,
  parentGo: JourneyResponse,
  target: JourneyStatusApi,
): string | null {
  if (returnLeg.tripType !== "RETURN") return null;
  if (target === "COMPLETED" && parentGo.status !== "COMPLETED") {
    return "return_complete_needs_go_complete";
  }
  if (target === "IN_PROGRESS" && parentGo.status === "IN_PROGRESS") {
    return "return_in_progress_needs_go_not_in_progress";
  }
  return null;
}

/** POST /journeys — create GO leg */
export async function createGoJourney(payload: CreateGoJourneyPayload): Promise<JourneyResult<JourneyResponse>> {
  try {
    const { data } = await apiClient.post<JourneyResponse>("/journeys", payload);
    return { success: true, data };
  } catch (err) {
    return { success: false, error: apiErr(err, "Failed to create journey.") };
  }
}

/** Payload for return leg — same commercial fields as go; `returnPrice` is optional on the return row. */
export type CreateReturnJourneyPayload = CreateGoJourneyPayload & {
  returnPrice?: number | null;
};

/**
 * POST `/journeys/{parentGoJourneyId}/return` — create the return leg under a GO journey.
 * Parent must be the **go** row id.
 */
export async function createReturnJourney(
  parentGoJourneyId: string,
  payload: CreateReturnJourneyPayload,
): Promise<JourneyResult<JourneyResponse>> {
  try {
    const { data } = await apiClient.post<JourneyResponse>(
      `/journeys/${parentGoJourneyId}/return`,
      payload,
    );
    return { success: true, data };
  } catch (err) {
    return { success: false, error: apiErr(err, "Failed to create return journey.") };
  }
}

/** Flat JSON body for `POST .../return` (parent id is only in the URL). */
export type JourneyReturnCreateRequest = CreateReturnJourneyPayload;

/** Multipart payload wrapper — matches backend `JourneyReturnRegisterRequest`. */
export interface JourneyReturnRegisterDocumentEntry {
  name: string;
  fileIndexes: number[];
}

export interface JourneyReturnRegisterPayload {
  journey: CreateReturnJourneyPayload;
  documents: JourneyReturnRegisterDocumentEntry[];
  /** Optional; if sent, must equal `parentGoJourneyId` in the path. */
  parentJourneyId?: string;
}

/**
 * POST `/journeys/{parentGoJourneyId}/return` — multipart/form-data.
 * Parts: `payload` = JSON `{ journey, documents[, parentJourneyId] }`; `files` repeated in index order.
 * If there are no files, delegates to JSON {@link createReturnJourney}.
 */
export async function createReturnJourneyMultipart(
  parentGoJourneyId: string,
  journey: CreateReturnJourneyPayload,
  documentEntries: DocumentEntry[],
): Promise<JourneyResult<JourneyResponse>> {
  const allFiles: FileEntry[] = [];
  const payloadDocuments = documentEntries
    .filter((d) => d.name.trim() && d.files.length > 0)
    .map((doc) => {
      const startIdx = allFiles.length;
      allFiles.push(...doc.files);
      const fileIndexes = doc.files.map((_, i) => startIdx + i);
      return { name: doc.name.trim(), fileIndexes };
    });

  if (allFiles.length === 0) {
    return createReturnJourney(parentGoJourneyId, journey);
  }

  try {
    const form = new FormData();
    const jsonPayload: JourneyReturnRegisterPayload = {
      journey,
      documents: payloadDocuments,
    };
    form.append("payload", JSON.stringify(jsonPayload));
    for (const file of allFiles) {
      form.append("files", {
        uri: file.uri,
        name: file.name,
        type: file.mimeType,
      } as unknown as Blob);
    }

    const { data } = await apiClient.post<JourneyResponse>(`/journeys/${parentGoJourneyId}/return`, form, {
      transformRequest: [
        (data: FormData, headers: Record<string, string>) => {
          delete headers["Content-Type"];
          delete headers["content-type"];
          return data;
        },
      ],
    });
    return { success: true, data };
  } catch (err) {
    return { success: false, error: apiErr(err, "Failed to create return journey.") };
  }
}

/** Multipart payload wrapper — matches backend `JourneyGoRegisterRequest`. */
export interface JourneyGoRegisterDocumentEntry {
  name: string;
  fileIndexes: number[];
}

export interface JourneyGoRegisterPayload {
  journey: CreateGoJourneyPayload;
  documents: JourneyGoRegisterDocumentEntry[];
}

/**
 * POST /journeys — multipart/form-data (same pattern as POST /drivers/register).
 * Parts: `payload` = JSON string `{ journey, documents }`; `files` repeated in index order.
 * If there are no files, delegates to JSON {@link createGoJourney}.
 */
export async function createGoJourneyMultipart(
  journey: CreateGoJourneyPayload,
  documentEntries: DocumentEntry[],
): Promise<JourneyResult<JourneyResponse>> {
  const allFiles: FileEntry[] = [];
  const payloadDocuments = documentEntries
    .filter((d) => d.name.trim() && d.files.length > 0)
    .map((doc) => {
      const startIdx = allFiles.length;
      allFiles.push(...doc.files);
      const fileIndexes = doc.files.map((_, i) => startIdx + i);
      return { name: doc.name.trim(), fileIndexes };
    });

  if (allFiles.length === 0) {
    return createGoJourney(journey);
  }

  try {
    const form = new FormData();
    const jsonPayload: JourneyGoRegisterPayload = {
      journey,
      documents: payloadDocuments,
    };
    form.append("payload", JSON.stringify(jsonPayload));
    for (const file of allFiles) {
      form.append("files", {
        uri: file.uri,
        name: file.name,
        type: file.mimeType,
      } as unknown as Blob);
    }

    const { data } = await apiClient.post<JourneyResponse>("/journeys", form, {
      transformRequest: [
        (data: FormData, headers: Record<string, string>) => {
          delete headers["Content-Type"];
          delete headers["content-type"];
          return data;
        },
      ],
    });
    return { success: true, data };
  } catch (err) {
    return { success: false, error: apiErr(err, "Failed to create journey.") };
  }
}

/** POST /journeys/documents — multipart: journeyId, name, files[] */
export async function uploadJourneyDocuments(params: {
  journeyId: string;
  name: string;
  files: FileEntry[];
}): Promise<JourneyResult<JourneyDocumentResponse>> {
  const name = params.name.trim();
  if (!name) return { success: false, error: "Document name is required." };
  if (!params.files.length) return { success: false, error: "Add at least one file." };
  try {
    const form = new FormData();
    form.append("journeyId", params.journeyId);
    form.append("name", name);
    for (const file of params.files) {
      form.append("files", {
        uri: file.uri,
        name: file.name,
        type: file.mimeType,
      } as unknown as Blob);
    }
    const { data } = await apiClient.post<JourneyDocumentResponse>("/journeys/documents", form, {
      transformRequest: [
        (data: FormData, headers: Record<string, string>) => {
          delete headers["Content-Type"];
          delete headers["content-type"];
          return data;
        },
      ],
    });
    return { success: true, data };
  } catch (err) {
    return { success: false, error: apiErr(err, "Failed to upload documents.") };
  }
}

/** POST /journeys/{journeyId}/expenses — multipart payload + optional files[] */
export async function createJourneyExpense(params: {
  journeyId: string;
  expense: {
    occurredOn: JourneyTripTypeApi;
    expenseType: string;
    amount: number;
    description?: string | null;
    referenceNumber?: string | null;
  };
  files?: FileEntry[];
}): Promise<JourneyResult<JourneyExpenseResponse>> {
  try {
    const form = new FormData();
    form.append("payload", JSON.stringify({ expense: params.expense }));
    for (const file of params.files ?? []) {
      form.append("files", {
        uri: file.uri,
        name: file.name,
        type: file.mimeType,
      } as unknown as Blob);
    }
    const { data } = await apiClient.post<JourneyExpenseResponse>(`/journeys/${params.journeyId}/expenses`, form, {
      transformRequest: [
        (data: FormData, headers: Record<string, string>) => {
          delete headers["Content-Type"];
          delete headers["content-type"];
          return data;
        },
      ],
    });
    return { success: true, data };
  } catch (err) {
    return { success: false, error: apiErr(err, "Failed to create expense.") };
  }
}

/** POST /journeys/{journeyId}/fuel-fillings — multipart payload + optional files[] */
export async function createJourneyFuelFilling(params: {
  journeyId: string;
  fuel: {
    occurredOn: JourneyTripTypeApi;
    litres: number;
    placeFilled: string;
    description?: string | null;
    referenceNumber?: string | null;
  };
  files?: FileEntry[];
}): Promise<JourneyResult<JourneyFuelFillingResponse>> {
  try {
    const form = new FormData();
    form.append("payload", JSON.stringify({ fuel: params.fuel }));
    for (const file of params.files ?? []) {
      form.append("files", {
        uri: file.uri,
        name: file.name,
        type: file.mimeType,
      } as unknown as Blob);
    }
    const { data } = await apiClient.post<JourneyFuelFillingResponse>(`/journeys/${params.journeyId}/fuel-fillings`, form, {
      transformRequest: [
        (data: FormData, headers: Record<string, string>) => {
          delete headers["Content-Type"];
          delete headers["content-type"];
          return data;
        },
      ],
    });
    return { success: true, data };
  } catch (err) {
    return { success: false, error: apiErr(err, "Failed to create fuel filling.") };
  }
}

/** POST /journeys/{journeyId}/payments — multipart payload + optional single file */
export async function createJourneyPaymentInstallment(params: {
  journeyId: string;
  payment: {
    occurredOn: JourneyTripTypeApi;
    amount: number;
    paidAt?: string | null;
    description?: string | null;
    referenceNumber?: string | null;
  };
  file?: FileEntry | null;
}): Promise<JourneyResult<JourneyPaymentEntryResponse>> {
  try {
    const form = new FormData();
    form.append("payload", JSON.stringify({ payment: params.payment }));
    if (params.file) {
      form.append("file", {
        uri: params.file.uri,
        name: params.file.name,
        type: params.file.mimeType,
      } as unknown as Blob);
    }
    const { data } = await apiClient.post<JourneyPaymentEntryResponse>(`/journeys/${params.journeyId}/payments`, form, {
      transformRequest: [
        (data: FormData, headers: Record<string, string>) => {
          delete headers["Content-Type"];
          delete headers["content-type"];
          return data;
        },
      ],
    });
    return { success: true, data };
  } catch (err) {
    return { success: false, error: apiErr(err, "Failed to create payment installment.") };
  }
}

// ─── UI helpers ──────────────────────────────────────────────────────────────

/** List card uses lowercase status + trip type for existing i18n */
export type JourneyListVm = {
  id: string;
  vehicleId: string;
  title: string;
  from: string;
  to: string;
  /** Only `active` | `completed` for current journeys UI badges */
  status: "active" | "completed";
  tripType: "go" | "return";
  startDate: string;
  driverName: string;
  horseNumber: string;
  /** Fallback when trailer plate is not merged from vehicles API */
  trailerNumber: string;
  load: string;
  estimatedKm: string;
  estimatedLitres: string;
  price: string;
  /** Optional extra fee on the row (`returnPrice` in API) — mostly unused */
  returnPrice?: string | null;
  /** GO rows only: formatted main fare of nested return leg when `returnLeg` exists */
  returnTripFare: string | null;
  note: string;
};

export function formatMoney(n: unknown): string {
  if (n == null || n === "") return "—";
  const v = typeof n === "number" ? n : Number(n);
  if (!Number.isFinite(v)) return "—";
  return v.toLocaleString(undefined, { maximumFractionDigits: 0 });
}

/** YYYY-MM-DD from API `journeyDate` (ISO instant or date-only), or null if missing. */
export function normalizeJourneyDateYmd(iso: string | null | undefined): string | null {
  const raw = typeof iso === "string" ? iso.trim() : "";
  if (!raw) return null;
  return raw.includes("T") ? raw.slice(0, 10) : raw;
}

export function journeyDateToListDatePart(iso: string | null | undefined): string {
  return normalizeJourneyDateYmd(iso) ?? "—";
}

export function journeyResponseToListVm(j: JourneyResponse): JourneyListVm {
  const tripType = j.tripType === "RETURN" ? "return" : "go";
  const isCompleted = typeof j.is_complited === "boolean" ? j.is_complited : j.status === "COMPLETED";
  const status = isCompleted ? "completed" : "active";
  const datePart = journeyDateToListDatePart(j.journeyDate);

  let returnTripFare: string | null = null;
  if (tripType === "go" && hasReturnLegSummary(j)) {
    const rl = j.returnLeg as JourneyReturnLegSummary;
    returnTripFare = formatMoney(rl.price);
  }

  return {
    id: j.id,
    vehicleId: j.vehicleId,
    title: j.name,
    from: j.fromLocation,
    to: j.toLocation,
    status,
    tripType,
    startDate: datePart,
    driverName: j.assignedDriverName,
    horseNumber: j.vehicleCode,
    trailerNumber: "—",
    load: j.loadDescription?.trim() || "—",
    estimatedKm: j.estimatedKm != null ? `${j.estimatedKm}` : "—",
    estimatedLitres: j.estimatedLitres != null ? `${j.estimatedLitres}` : "—",
    price: formatMoney(j.price),
    returnPrice: j.returnPrice != null ? formatMoney(j.returnPrice) : null,
    returnTripFare,
    note: j.details?.trim() ?? "",
  };
}
