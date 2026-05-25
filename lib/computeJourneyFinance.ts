import type { JourneyResponse, JourneyRoundTripResponse } from "@/api/journeys";

export type JourneyFinanceSummary = {
  goJourneyId: string;
  returnJourneyId: string | null;
  journeyTitle: string;
  routeLabel: string;
  goRevenue: number;
  returnRevenue: number | null;
  totalRevenue: number;
  goExpenses: number;
  returnExpenses: number;
  totalExpenses: number;
  netRevenue: number;
  hasReturn: boolean;
};

function sumLegExpenses(leg: JourneyResponse | null | undefined): number {
  return (leg?.expenses ?? []).reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
}

/** Revenue = contracted leg prices; expenses = logged expenses on each leg; net = revenue − expenses. */
export function computeJourneyFinance(
  roundTrip: JourneyRoundTripResponse | null,
  apiLeg: JourneyResponse | null,
): JourneyFinanceSummary | null {
  if (!apiLeg) return null;

  const go =
    roundTrip?.go ??
    (apiLeg.tripType === "GO" ? apiLeg : null);
  const returnLeg =
    roundTrip?.returnLeg ??
    (apiLeg.tripType === "RETURN" ? apiLeg : null);

  if (!go) return null;

  const goRevenue = Number(go.price) || 0;
  const returnRevenue = returnLeg != null ? Number(returnLeg.price) || 0 : null;
  const totalRevenue = goRevenue + (returnRevenue ?? 0);
  const goExpenses = sumLegExpenses(go);
  const returnExpenses = returnLeg != null ? sumLegExpenses(returnLeg) : 0;
  const totalExpenses = goExpenses + returnExpenses;

  return {
    goJourneyId: go.id,
    returnJourneyId: returnLeg?.id ?? null,
    journeyTitle: go.name,
    routeLabel: `${go.fromLocation} → ${go.toLocation}`,
    goRevenue,
    returnRevenue,
    totalRevenue,
    goExpenses,
    returnExpenses,
    totalExpenses,
    netRevenue: totalRevenue - totalExpenses,
    hasReturn: returnLeg != null,
  };
}

/** Compact ID for header chip (keeps start/end when long). */
export function formatCompactJourneyId(id: string, max = 14): string {
  const trimmed = id.trim();
  if (trimmed.length <= max) return trimmed;
  const head = Math.ceil((max - 1) / 2);
  const tail = Math.floor((max - 1) / 2);
  return `${trimmed.slice(0, head)}…${trimmed.slice(-tail)}`;
}
