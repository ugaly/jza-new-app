import type { ApiUser } from "./auth";
import apiClient from "./client";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PaginatedDrivers {
  totalCount: number;
  page: number;
  size: number;
  totalPages: number;
  items: ApiUser[];
}

export type DriversResult =
  | { success: true; data: PaginatedDrivers }
  | { success: false; error: string };

export type AllDriversResult = { success: true; items: ApiUser[] } | { success: false; error: string };

/** Filter by user active/inactive/deleted state. Omitting or passing "all" returns everything. */
export type DriverStatusFilter = "all" | "active" | "inactive" | "deleted";

/** Filter by vehicle assignment. "assigned" = has active assignment, "unassigned" = no assignment. */
export type DriverAssignedFilter = "all" | "assigned" | "unassigned";

export interface DriverFilters {
  search?: string;
  status?: DriverStatusFilter;
  assigned?: DriverAssignedFilter;
  /**
   * Active journey = status ∈ DRAFT, SCHEDULED, IN_PROGRESS.
   * `true` — only drivers with at least one active journey.
   * `false` — only drivers with no active journey.
   * Omit — no filter.
   */
  activeJourney?: boolean;
}

// ─── API call ─────────────────────────────────────────────────────────────────

/**
 * GET /users/company/{companyId}/drivers
 *
 * Examples:
 *   ?page=0&size=15
 *   ?page=0&size=15&status=active
 *   ?page=0&size=15&status=inactive&assigned=false
 *   ?page=0&size=15&status=deleted
 *   ?page=0&size=15&status=active&assigned=true
 */
export async function getCompanyDrivers(
  companyId: string,
  page = 0,
  size = 15,
  filters: DriverFilters = {},
): Promise<DriversResult> {
  try {
    const params: Record<string, unknown> = { page, size };

    if (filters.search?.trim())
      params.search = filters.search.trim();

    if (filters.status && filters.status !== "all")
      params.status = filters.status;

    if (filters.assigned && filters.assigned !== "all")
      params.assigned = filters.assigned === "assigned"; // true | false

    if (filters.activeJourney !== undefined) params.activeJourney = filters.activeJourney;

    const { data } = await apiClient.get<PaginatedDrivers>(
      `/users/company/${companyId}/drivers`,
      { params },
    );
    return { success: true, data };
  } catch (err) {
    const { isAxiosError } = await import("axios");
    if (isAxiosError(err)) {
      if (!err.response) return { success: false, error: "Network error. Check your connection." };
      const msg = err.response.data?.error ?? err.response.data?.message;
      return { success: false, error: msg ?? "Failed to load drivers." };
    }
    return { success: false, error: "Unexpected error." };
  }
}

/**
 * Fetches every page of GET /users/company/{companyId}/drivers for the given filters.
 * Use for directory-sized lists (e.g. “drivers free for a new journey”).
 */
export async function getAllCompanyDrivers(
  companyId: string,
  filters: DriverFilters = {},
  pageSize = 100,
): Promise<AllDriversResult> {
  const all: ApiUser[] = [];
  let page = 0;
  let totalPages = 1;

  while (page < totalPages) {
    const res = await getCompanyDrivers(companyId, page, pageSize, filters);
    if (!res.success) return { success: false, error: res.error };
    all.push(...res.data.items);
    totalPages = res.data.totalPages;
    page += 1;
  }

  return { success: true, items: all };
}
