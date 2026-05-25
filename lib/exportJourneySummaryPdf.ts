import { formatMoney } from "@/api/journeys";
import type { JourneyFinanceSummary } from "@/lib/computeJourneyFinance";
import { LOGIN_LOGO_BASE64 } from "@/lib/loginLogoBase64";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

const NAVY = "#243B55";
const ORANGE = "#E8651A";
const BLUE = "#2563EB";
const EXPENSE_TEAL = "#14B8A6";
const INK = "#0F172A";
const MUTED = "#94A3B8";
const LINE = "#E8EDF3";

type TFn = (key: string) => string;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getLogoDataUri(): string {
  return `data:image/png;base64,${LOGIN_LOGO_BASE64}`;
}

/** Large route line like train ticket codes (e.g. Dar es Salaam - Mwanza) */
function formatRouteHeadline(routeLabel: string): string {
  const parts = routeLabel.split(/→|->|—/).map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]} — ${parts[1]}`;
  return routeLabel.trim();
}

function gridRow(cells: { label: string; value: string; align?: string; valueClass?: string }[]): string {
  return `<div class="grid-row">${cells
    .map((cell) => {
      const vc = cell.valueClass ? ` ${cell.valueClass}` : "";
      return `<div class="grid-cell" style="text-align:${cell.align ?? "left"};">
        <div class="lbl">${cell.label}</div>
        <div class="val${vc}">${cell.value}</div>
      </div>`;
    })
    .join("")}</div>`;
}

export function buildJourneySummaryPdfHtml(summary: JourneyFinanceSummary, t: TFn): string {
  const col = (k: string) => escapeHtml(t(k));
  const logoSrc = escapeHtml(getLogoDataUri());
  const routeHeadline = escapeHtml(formatRouteHeadline(summary.routeLabel));
  const journeyName = escapeHtml(summary.journeyTitle);
  const generated = escapeHtml(new Date().toLocaleString());
  const netColor = summary.netRevenue >= 0 ? "#16A34A" : "#DC2626";

  const goReturnRow = summary.hasReturn
    ? gridRow([
        { label: col("journey_details.finance_summary.go_trip"), value: escapeHtml(formatMoney(summary.goRevenue)) },
        {
          label: col("journey_details.finance_summary.return_trip"),
          value: escapeHtml(formatMoney(summary.returnRevenue ?? 0)),
          align: "right",
        },
      ])
    : "";

  const expenseSplit = summary.hasReturn
    ? gridRow([
        { label: col("journey_details.finance_summary.expense_go"), value: escapeHtml(formatMoney(summary.goExpenses)) },
        {
          label: col("journey_details.finance_summary.expense_return"),
          value: escapeHtml(formatMoney(summary.returnExpenses)),
          align: "right",
        },
      ])
    : "";

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @page {
    size: A4 portrait;
    margin: 8mm;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%;
    height: 100%;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
    background: ${NAVY};
    color: ${INK};
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .page {
    width: 100%;
    min-height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 6mm 5mm 8mm;
  }
  .shell {
    width: 100%;
    max-width: 186mm;
  }
  .ticket {
    width: 100%;
    background: #FFFFFF;
    border-radius: 8px;
    overflow: hidden;
    box-shadow: 0 8px 28px rgba(0,0,0,0.22);
  }
  .stripes { display: flex; height: 6px; }
  .stripes span:first-child { flex: 1; background: ${ORANGE}; }
  .stripes span:last-child { flex: 1; background: ${BLUE}; }
  .logo-zone {
    text-align: center;
    padding: 16px 20px 6px;
  }
  .logo-wrap {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 56px;
    height: 56px;
  }
  .logo-img {
    max-width: 56px;
    max-height: 56px;
    width: auto;
    height: auto;
    transform: rotate(-90deg);
    object-fit: contain;
  }
  .hero {
    text-align: center;
    padding: 6px 20px 14px;
    border-bottom: 1.5px solid ${LINE};
  }
  .lbl {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    color: #64748B;
    margin-bottom: 5px;
  }
  .journey-name {
    font-size: 20px;
    font-weight: 800;
    color: ${INK};
    line-height: 1.25;
    word-wrap: break-word;
  }
  .grid-row {
    display: flex;
    border-bottom: 1.5px solid ${LINE};
  }
  .grid-cell {
    flex: 1;
    padding: 12px 16px;
    min-width: 0;
  }
  .grid-cell + .grid-cell { border-left: 1.5px solid ${LINE}; }
  .val {
    font-size: 17px;
    font-weight: 800;
    color: ${INK};
    line-height: 1.2;
    word-wrap: break-word;
  }
  .val.teal { color: ${EXPENSE_TEAL}; }
  .route-block {
    text-align: center;
    padding: 16px 14px 14px;
    border-bottom: 1.5px solid ${LINE};
  }
  .route-lbl {
    font-size: 10px;
    letter-spacing: 1.1px;
    color: #64748B;
    text-transform: uppercase;
    margin-bottom: 6px;
    font-weight: 700;
  }
  .route-big {
    font-size: 24px;
    font-weight: 800;
    color: ${ORANGE};
    line-height: 1.2;
    word-wrap: break-word;
  }
  .stub {
    position: relative;
    padding: 14px 18px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }
  .stub::before {
    content: '';
    position: absolute;
    left: 24px;
    right: 24px;
    top: 0;
    border-top: 2px dashed ${LINE};
  }
  .notch {
    position: absolute;
    width: 20px;
    height: 20px;
    background: ${NAVY};
    border-radius: 50%;
    top: -10px;
  }
  .notch-l { left: -10px; }
  .notch-r { right: -10px; }
  .summary-lbl {
    font-size: 10px;
    letter-spacing: 1px;
    color: #64748B;
    text-transform: uppercase;
    font-weight: 700;
  }
  .summary-net {
    font-size: 22px;
    font-weight: 800;
    color: ${netColor};
    margin-top: 4px;
    line-height: 1.1;
  }
  .badge {
    border: 2.5px solid #22C55E;
    color: #16A34A;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 1px;
    padding: 10px 16px;
    border-radius: 4px;
    background: #F0FDF4;
    flex-shrink: 0;
  }
  .footer {
    text-align: center;
    font-size: 10px;
    color: rgba(255,255,255,0.55);
    margin-top: 10px;
    font-weight: 500;
  }
</style>
</head>
<body>
  <div class="page">
  <div class="shell">
    <div class="ticket">
      <div class="stripes"><span></span><span></span></div>
      <div class="logo-zone">
        <div class="logo-wrap">
          <img src="${logoSrc}" alt="Logo" class="logo-img" />
        </div>
      </div>
      <div class="hero">
        <div class="lbl">${col("journey_details.finance_summary.title")}</div>
        <div class="journey-name">${journeyName}</div>
      </div>
      ${gridRow([
        { label: col("journey_details.finance_summary.total_revenue"), value: escapeHtml(formatMoney(summary.totalRevenue)) },
        {
          label: col("journey_details.finance_summary.total_expenses"),
          value: escapeHtml(formatMoney(summary.totalExpenses)),
          align: "right",
          valueClass: "teal",
        },
      ])}
      ${goReturnRow}
      ${expenseSplit}
      <div class="route-block">
        <div class="route-lbl">${col("journeys.from")} — ${col("journeys.to")}</div>
        <div class="route-big">${routeHeadline}</div>
      </div>
      <div class="stub">
        <div class="notch notch-l"></div>
        <div class="notch notch-r"></div>
        <div>
          <div class="summary-lbl">${col("journey_details.finance_summary.net")}</div>
          <div class="summary-net">${escapeHtml(formatMoney(summary.netRevenue))}</div>
        </div>
        <div class="badge">${col("journey_details.finance_summary.pdf_badge")}</div>
      </div>
    </div>
    <p class="footer">${generated}</p>
  </div>
  </div>
</body>
</html>`;
}

/** A4 size in PDF points (72 dpi) — keeps share output one readable page */
const PDF_A4_WIDTH = 595;
const PDF_A4_HEIGHT = 842;

export async function shareJourneySummaryPdf(summary: JourneyFinanceSummary, t: TFn): Promise<void> {
  const html = buildJourneySummaryPdfHtml(summary, t);

  if (Platform.OS === "web") {
    if (typeof window !== "undefined") {
      const w = window.open("", "_blank");
      if (w) {
        w.document.write(html);
        w.document.close();
        w.focus();
        w.print();
      }
    }
    return;
  }

  const { uri } = await Print.printToFileAsync({
    html,
    base64: false,
    width: PDF_A4_WIDTH,
    height: PDF_A4_HEIGHT,
    margins: { top: 24, bottom: 24, left: 20, right: 20 },
  });
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: "application/pdf",
      UTI: "com.adobe.pdf",
      dialogTitle: t("journey_details.finance_summary.share_pdf"),
    });
  } else {
    await Print.printAsync({ uri });
  }
}
