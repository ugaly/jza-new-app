import type { JourneyListVm } from "@/api/journeys";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Excel opens HTML tables; thick borders + padding read as a clear grid */
const TABLE = "border-collapse:collapse;border:2px solid #000000;width:100%;";
const TH = "border:2px solid #000000;padding:14px 18px;min-height:28px;vertical-align:middle;font-size:14px;font-weight:700;background-color:#E5E7EB;";
const TD = "border:2px solid #000000;padding:14px 18px;min-height:32px;vertical-align:top;font-size:14px;";

type TFn = (key: string) => string;

/**
 * Build an HTML document that Microsoft Excel and similar tools open as a sheet.
 * Web-only download should call {@link downloadJourneysExcelWeb}.
 */
export function buildJourneysExcelHtml(
  journeys: JourneyListVm[],
  trailerByVehicleId: Record<string, string>,
  t: TFn,
): string {
  const col = (k: string) => escapeHtml(t(k));

  const head = `<tr>
    <th style="${TH}">${col("journeys.excel.col_journey_id")}</th>
    <th style="${TH}">${col("journeys.excel.col_name")}</th>
    <th style="${TH}">${col("journeys.excel.col_from")}</th>
    <th style="${TH}">${col("journeys.excel.col_to")}</th>
    <th style="${TH}">${col("journeys.excel.col_status")}</th>
    <th style="${TH}">${col("journeys.excel.col_trip_type")}</th>
    <th style="${TH}">${col("journeys.excel.col_date")}</th>
    <th style="${TH}">${col("journeys.excel.col_driver")}</th>
    <th style="${TH}">${col("journeys.excel.col_horse")}</th>
    <th style="${TH}">${col("journeys.excel.col_trailer")}</th>
    <th style="${TH}">${col("journeys.excel.col_price")}</th>
    <th style="${TH}">${col("journeys.excel.col_return_fare")}</th>
    <th style="${TH}">${col("journeys.excel.col_km")}</th>
    <th style="${TH}">${col("journeys.excel.col_load")}</th>
    <th style="${TH}">${col("journeys.excel.col_litres")}</th>
    <th style="${TH}">${col("journeys.excel.col_notes")}</th>
  </tr>`;

  const statusLabel = (j: JourneyListVm) => t(`journeys.status.${j.status}`);
  const tripLabel = (j: JourneyListVm) => t(j.tripType === "return" ? "journeys.excel.trip_return" : "journeys.excel.trip_go");
  const trailer = (j: JourneyListVm) => trailerByVehicleId[j.vehicleId] ?? j.trailerNumber;
  /** Linked return-journey fare shown on GO rows when a return leg exists */
  const linkedReturnFare = (j: JourneyListVm) => (j.tripType === "go" ? j.returnTripFare ?? "—" : "—");

  const rows = journeys
    .map((j) => {
      const idCell = `<td style="${TD}mso-number-format:'\\@';">${escapeHtml(j.id)}</td>`;
      return `<tr>
      ${idCell}
      <td style="${TD}">${escapeHtml(j.title)}</td>
      <td style="${TD}">${escapeHtml(j.from)}</td>
      <td style="${TD}">${escapeHtml(j.to)}</td>
      <td style="${TD}">${escapeHtml(statusLabel(j))}</td>
      <td style="${TD}">${escapeHtml(tripLabel(j))}</td>
      <td style="${TD}">${escapeHtml(j.startDate)}</td>
      <td style="${TD}">${escapeHtml(j.driverName)}</td>
      <td style="${TD}">${escapeHtml(j.horseNumber)}</td>
      <td style="${TD}">${escapeHtml(trailer(j))}</td>
      <td style="${TD}">${escapeHtml(j.price)}</td>
      <td style="${TD}">${escapeHtml(linkedReturnFare(j))}</td>
      <td style="${TD}">${escapeHtml(j.estimatedKm)}</td>
      <td style="${TD}">${escapeHtml(j.load)}</td>
      <td style="${TD}">${escapeHtml(j.estimatedLitres)}</td>
      <td style="${TD}">${escapeHtml(j.note || "—")}</td>
    </tr>`;
    })
    .join("");

  return `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
<head>
<meta charset="utf-8">
<!--[if gte mso 9]><xml>
<x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>
<x:Name>${escapeHtml(t("journeys.excel.sheet_name"))}</x:Name>
<x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>
</x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook>
</xml><![endif]-->
</head>
<body>
<table style="${TABLE}">${head}${rows}</table>
</body>
</html>`;
}

export function downloadJourneysExcelWeb(html: string, filename: string): void {
  if (typeof document === "undefined") return;
  const blob = new Blob([`\ufeff${html}`], {
    type: "application/vnd.ms-excel;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".xls") ? filename : `${filename}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
