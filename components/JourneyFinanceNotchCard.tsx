import { formatMoney } from "@/api/journeys";
import type { JourneyFinanceSummary } from "@/lib/computeJourneyFinance";
import { useTheme } from "@/context/ThemeContext";
import { useI18n } from "@/context/I18nContext";
import { Image } from "expo-image";
import { Share2 } from "lucide-react-native";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

const EXPENSE_TEAL = "#14B8A6";
const ORANGE = "#E8651A";
const TICKET_BLUE = "#2563EB";
const LOGO = require("@/assets/images/login-logo.png");

type Props = {
  summary: JourneyFinanceSummary;
  onSharePdf?: () => void;
  shareBusy?: boolean;
};

function formatRouteHeadline(routeLabel: string): string {
  const parts = routeLabel.split(/→|->|—/).map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]} — ${parts[1]}`;
  return routeLabel.trim();
}

export default function JourneyFinanceNotchCard({ summary, onSharePdf, shareBusy }: Props) {
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const c = colors;

  return (
    <View style={styles.shell}>
      <View style={[styles.ticket, { backgroundColor: isDark ? c.surface : "#FFFFFF", borderColor: c.border }]}>
        <View style={styles.stripes}>
          <View style={[styles.stripe, { backgroundColor: ORANGE }]} />
          <View style={[styles.stripe, { backgroundColor: TICKET_BLUE }]} />
        </View>

        <View style={styles.logoZone}>
          <Image source={LOGO} style={styles.logo} contentFit="contain" />
        </View>

        <View style={[styles.hero, { borderBottomColor: c.border }]}>
          <Text style={[styles.fieldLabel, { color: c.textMuted }]}>{t("journey_details.finance_summary.title")}</Text>
          <Text style={[styles.journeyName, { color: c.textPrimary }]} numberOfLines={2}>
            {summary.journeyTitle}
          </Text>
        </View>

        <View style={[styles.gridRow, { borderBottomColor: c.border }]}>
          <View style={[styles.gridCell, styles.gridCellDivider, { borderRightColor: c.border }]}>
            <Text style={[styles.fieldLabel, { color: c.textMuted }]}>{t("journey_details.finance_summary.total_revenue")}</Text>
            <Text style={[styles.fieldValue, { color: c.textPrimary }]}>{formatMoney(summary.totalRevenue)}</Text>
          </View>
          <View style={styles.gridCell}>
            <Text style={[styles.fieldLabel, { color: EXPENSE_TEAL }]}>{t("journey_details.finance_summary.total_expenses")}</Text>
            <Text style={[styles.fieldValue, { color: EXPENSE_TEAL }]}>{formatMoney(summary.totalExpenses)}</Text>
          </View>
        </View>

        {summary.hasReturn ? (
          <View style={[styles.gridRow, { borderBottomColor: c.border }]}>
            <View style={[styles.gridCell, styles.gridCellDivider, { borderRightColor: c.border }]}>
              <Text style={[styles.fieldLabel, { color: c.textMuted }]}>{t("journey_details.finance_summary.go_trip")}</Text>
              <Text style={[styles.fieldValue, { color: c.textPrimary }]}>{formatMoney(summary.goRevenue)}</Text>
            </View>
            <View style={styles.gridCell}>
              <Text style={[styles.fieldLabel, { color: c.textMuted }]}>{t("journey_details.finance_summary.return_trip")}</Text>
              <Text style={[styles.fieldValue, { color: c.textPrimary }]}>{formatMoney(summary.returnRevenue ?? 0)}</Text>
            </View>
          </View>
        ) : null}

        <View style={[styles.routeBlock, { borderBottomColor: c.border }]}>
          <Text style={[styles.fieldLabel, { color: c.textMuted }]}>
            {t("journeys.from")} — {t("journeys.to")}
          </Text>
          <Text style={styles.routeBig} numberOfLines={2}>
            {formatRouteHeadline(summary.routeLabel)}
          </Text>
        </View>

        <View style={[styles.stub, { borderTopColor: c.border }]}>
          <View>
            <Text style={[styles.fieldLabel, { color: c.textMuted }]}>{t("journey_details.finance_summary.net")}</Text>
            <Text style={[styles.netValue, { color: summary.netRevenue >= 0 ? "#16A34A" : c.danger }]}>
              {formatMoney(summary.netRevenue)}
            </Text>
          </View>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{t("journey_details.finance_summary.pdf_badge")}</Text>
          </View>
        </View>

        {onSharePdf ? (
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={onSharePdf}
            disabled={shareBusy}
            style={[styles.shareBtn, { backgroundColor: c.primary, opacity: shareBusy ? 0.55 : 1 }]}
          >
            <Share2 size={16} color="#FFFFFF" strokeWidth={2.2} />
            <Text style={styles.shareBtnText}>{t("journey_details.finance_summary.share_pdf")}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    marginHorizontal: 20,
  },
  ticket: {
    borderWidth: 1,
    borderRadius: 8,
    overflow: "hidden",
  },
  stripes: {
    flexDirection: "row",
    height: 5,
  },
  stripe: {
    flex: 1,
  },
  logoZone: {
    alignItems: "center",
    paddingTop: 20,
    paddingBottom: 6,
  },
  logo: {
    width: 64,
    height: 64,
    transform: [{ rotate: "-90deg" }],
  },
  hero: {
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  fieldLabel: {
    fontSize: 9,
    fontFamily: "SpaceGrotesk-SemiBold",
    textTransform: "uppercase",
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  journeyName: {
    fontSize: 17,
    fontFamily: "Poppins-SemiBold",
    textAlign: "center",
  },
  gridRow: {
    flexDirection: "row",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  gridCell: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  gridCellDivider: {
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  fieldValue: {
    fontSize: 15,
    fontFamily: "Poppins-SemiBold",
  },
  routeBlock: {
    alignItems: "center",
    paddingVertical: 20,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  routeBig: {
    fontSize: 22,
    fontFamily: "Poppins-SemiBold",
    color: ORANGE,
    textAlign: "center",
    marginTop: 6,
  },
  stub: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderStyle: "dashed",
  },
  netValue: {
    fontSize: 20,
    fontFamily: "Poppins-SemiBold",
    marginTop: 2,
  },
  badge: {
    borderWidth: 2,
    borderColor: "#22C55E",
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#F0FDF4",
  },
  badgeText: {
    fontSize: 10,
    fontFamily: "SpaceGrotesk-SemiBold",
    color: "#16A34A",
    letterSpacing: 1,
  },
  shareBtn: {
    marginHorizontal: 16,
    marginBottom: 16,
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
  },
  shareBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: "Poppins-SemiBold",
  },
});
