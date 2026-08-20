/** Step 5 – Summary: how much each payer (diner or group) owes, share, save. */
import { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Share,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { colors, spacing, radius, shadow, formatEUR } from "@/src/theme";
import { useReceipt, computeSettlement, PayerBreakdown } from "@/src/ReceiptContext";
import { api } from "@/src/api";

export default function SummaryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { items, diners, groups, totals, merchant, currency, resetAll, setTotals } = useReceipt();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const settlement = useMemo(
    () => computeSettlement(items, diners, groups, totals),
    [items, diners, groups, totals],
  );

  const itemsSubtotal = items.reduce((s, it) => s + it.total_price, 0);
  const grandTotal = itemsSubtotal + (totals.tax || 0) + (totals.tip || 0);

  const TIP_OPTIONS = [
    { label: "Sin propina", pct: 0 },
    { label: "5%", pct: 5 },
    { label: "10%", pct: 10 },
    { label: "15%", pct: 15 },
  ];
  const tipFor = (pct: number) => Number(((itemsSubtotal * pct) / 100).toFixed(2));
  const selectedTipPct = TIP_OPTIONS.find(
    (o) => Math.abs((totals.tip || 0) - tipFor(o.pct)) < 0.005,
  )?.pct;

  const applyTip = (pct: number) => {
    Haptics.selectionAsync();
    setTotals({ tip: tipFor(pct) });
    setSaved(false);
  };
  const paidSum = settlement.payers.reduce((s, p) => s + p.total, 0);
  const balanced = Math.abs(paidSum - grandTotal) < 0.02 && settlement.unassignedTotal < 0.01;

  const buildText = () => {
    const lines: string[] = [];
    lines.push(`🧾 ${merchant || "Recibo"} — SplitBill`);
    lines.push(`Total: ${formatEUR(grandTotal)}`);
    lines.push("");
    settlement.payers.forEach((p) => {
      if (p.total <= 0) return;
      const who =
        p.payerType === "group"
          ? `${p.name} (${p.memberNames.join(", ")})`
          : p.name;
      lines.push(`• ${who}: ${formatEUR(p.total)}`);
      p.lines.forEach((l) => {
        lines.push(`   - ${l.itemName}: ${formatEUR(l.share)}`);
      });
      if (p.extras > 0) {
        lines.push(`   + Impuestos/propina: ${formatEUR(p.extras)}`);
      }
    });
    lines.push("");
    lines.push("Calculado con SplitBill 📱");
    return lines.join("\n");
  };

  const share = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await Share.share({ message: buildText() });
    } catch (e) {
      console.warn(e);
    }
  };

  const save = async () => {
    if (saving || saved) return;
    setSaving(true);
    try {
      await api.createReceipt({
        merchant,
        currency,
        items,
        diners,
        groups,
        subtotal: itemsSubtotal,
        tax: totals.tax,
        tip: totals.tip,
        total: grandTotal,
      });
      setSaved(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      console.warn("save failed", e);
    } finally {
      setSaving(false);
    }
  };

  const done = () => {
    resetAll();
    router.replace("/");
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} testID="back-button" hitSlop={10}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Resumen</Text>
        <TouchableOpacity onPress={share} testID="share-button" hitSlop={10}>
          <Ionicons name="share-outline" size={22} color={colors.primary} />
        </TouchableOpacity>
      </View>
      <StepPill step={5} label="Cuánto debe cada uno" />

      <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: 140 }}>
        <View style={styles.totalCard} testID="grand-total-card">
          <Text style={styles.totalLabel}>Total del recibo</Text>
          <Text style={styles.totalValue}>{formatEUR(grandTotal)}</Text>
          <View style={styles.breakdownRow}>
            <BreakdownPill label="Platos" value={formatEUR(itemsSubtotal)} />
            <BreakdownPill label="IVA" value={formatEUR(totals.tax)} />
            <BreakdownPill label="Propina" value={formatEUR(totals.tip)} />
          </View>
        </View>

        <View style={styles.tipCard} testID="tip-card">
          <View style={styles.tipHead}>
            <Ionicons name="cash-outline" size={16} color={colors.accent} />
            <Text style={styles.tipTitle}>Propina rápida</Text>
            <Text style={styles.tipAmount}>{formatEUR(totals.tip || 0)}</Text>
          </View>
          <View style={styles.tipRow}>
            {TIP_OPTIONS.map((o) => {
              const on = selectedTipPct === o.pct;
              return (
                <TouchableOpacity
                  key={o.pct}
                  testID={`tip-option-${o.pct}`}
                  style={[styles.tipBtn, on && styles.tipBtnOn]}
                  onPress={() => applyTip(o.pct)}
                >
                  <Text style={[styles.tipBtnText, on && styles.tipBtnTextOn]}>{o.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {selectedTipPct === undefined && (totals.tip || 0) > 0 && (
            <Text style={styles.tipCustomNote}>Propina del ticket aplicada</Text>
          )}
        </View>

        <View
          style={[styles.balanceBox, balanced ? styles.balanceOk : styles.balanceWarn]}
          testID="balance-status"
        >
          <Ionicons
            name={balanced ? "checkmark-circle" : "warning"}
            size={20}
            color={balanced ? colors.success : colors.danger}
          />
          <Text
            style={[
              styles.balanceText,
              { color: balanced ? colors.success : colors.danger },
            ]}
          >
            {balanced
              ? "Todo cuadra — cada plato asignado, cuentas al céntimo"
              : settlement.unassignedTotal > 0.01
                ? `Quedan ${formatEUR(settlement.unassignedTotal)} sin asignar`
                : `Descuadre: ${formatEUR(Math.abs(paidSum - grandTotal))}`}
          </Text>
        </View>

        <Text style={styles.sectionLabel}>Desglose por persona / grupo</Text>

        {settlement.payers.map((p) => (
          <PayerCard key={p.payerId} payer={p} />
        ))}

        {settlement.extrasPerPayer > 0 && (
          <View style={styles.footnote}>
            <Ionicons name="information-circle-outline" size={14} color={colors.textMuted} />
            <Text style={styles.footnoteText}>
              IVA y propina divididos por partes iguales entre {settlement.payers.filter((p) => p.itemsCost > 0).length} pagadores ({formatEUR(settlement.extrasPerPayer)} c/u).
            </Text>
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        <View style={styles.footerRow}>
          <TouchableOpacity
            testID="save-receipt-button"
            style={[styles.secondaryBtn, (saved || saving) && styles.disabled]}
            onPress={save}
            disabled={saved || saving}
          >
            <Ionicons
              name={saved ? "checkmark" : "bookmark-outline"}
              size={18}
              color={colors.text}
            />
            <Text style={styles.secondaryBtnText}>
              {saved ? "Guardado" : saving ? "Guardando…" : "Guardar"}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="share-summary-button"
            style={[styles.primaryBtn, { flex: 1 }]}
            onPress={share}
          >
            <Ionicons name="share-social" size={18} color={colors.textInverse} />
            <Text style={styles.primaryBtnText}>Compartir</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={done} testID="finish-button" style={styles.doneLink}>
          <Text style={styles.doneLinkText}>Terminar y empezar de nuevo</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function PayerCard({ payer }: { payer: PayerBreakdown }) {
  return (
    <View style={styles.payerCard} testID={`payer-card-${payer.payerId}`}>
      <View style={styles.payerHead}>
        <View style={[styles.payerAvatar, { backgroundColor: payer.color }]}>
          <Ionicons
            name={payer.payerType === "group" ? "people" : "person"}
            size={18}
            color="#fff"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.payerName}>{payer.name}</Text>
          {payer.payerType === "group" && (
            <Text style={styles.payerMembers} numberOfLines={2}>
              {payer.memberNames.join(", ")}
            </Text>
          )}
        </View>
        <Text style={styles.payerTotal}>{formatEUR(payer.total)}</Text>
      </View>

      {payer.lines.length > 0 ? (
        <View style={styles.linesBlock}>
          {payer.lines.map((l, idx) => (
            <View key={idx} style={styles.lineRow}>
              <Text style={styles.lineText} numberOfLines={1}>
                {l.itemName}
              </Text>
              <Text style={styles.lineValue}>{formatEUR(l.share)}</Text>
            </View>
          ))}
          {payer.extras > 0 && (
            <View style={styles.lineRow}>
              <Text style={[styles.lineText, { fontStyle: "italic" }]}>+ IVA/propina</Text>
              <Text style={[styles.lineValue, { fontStyle: "italic" }]}>
                {formatEUR(payer.extras)}
              </Text>
            </View>
          )}
        </View>
      ) : (
        <Text style={styles.emptyPayerText}>Sin platos asignados</Text>
      )}
    </View>
  );
}

function BreakdownPill({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.breakPill}>
      <Text style={styles.breakLabel}>{label}</Text>
      <Text style={styles.breakValue}>{value}</Text>
    </View>
  );
}

function StepPill({ step, label }: { step: number; label: string }) {
  return (
    <View style={styles.stepPill}>
      <View style={styles.stepDot}>
        <Text style={styles.stepDotText}>{step}</Text>
      </View>
      <Text style={styles.stepPillLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  headerTitle: { fontSize: 17, fontWeight: "700", color: colors.text },

  stepPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    marginBottom: spacing.sm,
  },
  stepDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 6,
  },
  stepDotText: { color: colors.textInverse, fontSize: 11, fontWeight: "700" },
  stepPillLabel: { color: colors.primaryLight, fontSize: 12, fontWeight: "600" },

  totalCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...shadow.floating,
  },
  totalLabel: { color: colors.onPrimaryMuted, fontSize: 13 },
  totalValue: {
    color: colors.textInverse,
    fontSize: 36,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    marginTop: 4,
  },
  breakdownRow: { flexDirection: "row", gap: 6, marginTop: spacing.md, flexWrap: "wrap" },
  breakPill: {
    backgroundColor: colors.primaryDark,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    flexDirection: "row",
    gap: 6,
  },
  breakLabel: { color: colors.onPrimaryMuted, fontSize: 11 },
  breakValue: { color: colors.textInverse, fontSize: 11, fontWeight: "700" },

  tipCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginTop: spacing.md,
    ...shadow.card,
  },
  tipHead: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: spacing.sm },
  tipTitle: { flex: 1, fontSize: 13, fontWeight: "700", color: colors.text },
  tipAmount: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.accent,
    fontVariant: ["tabular-nums"],
  },
  tipRow: { flexDirection: "row", gap: spacing.sm },
  tipBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 40,
  },
  tipBtnOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  tipBtnText: { fontSize: 12, fontWeight: "700", color: colors.textMuted },
  tipBtnTextOn: { color: colors.textInverse },
  tipCustomNote: {
    marginTop: spacing.sm,
    fontSize: 11,
    fontStyle: "italic",
    color: colors.textMuted,
  },

  balanceBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: spacing.sm + 2,
    borderRadius: radius.md,
    marginTop: spacing.md,
  },
  balanceOk: { backgroundColor: colors.successSoft },
  balanceWarn: { backgroundColor: colors.dangerSoft },
  balanceText: { fontSize: 13, fontWeight: "600", flex: 1 },

  sectionLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.textMuted,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },

  payerCard: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.lg,
    marginBottom: spacing.sm,
    ...shadow.card,
  },
  payerHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  payerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  payerName: { fontSize: 15, fontWeight: "700", color: colors.text },
  payerMembers: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  payerTotal: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.primary,
    fontVariant: ["tabular-nums"],
  },

  linesBlock: { marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  lineRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  lineText: { color: colors.textMuted, fontSize: 12, flex: 1, marginRight: 8 },
  lineValue: { color: colors.text, fontSize: 12, fontWeight: "600", fontVariant: ["tabular-nums"] },
  emptyPayerText: {
    marginTop: spacing.sm,
    fontSize: 12,
    fontStyle: "italic",
    color: colors.textMuted,
  },

  footnote: {
    flexDirection: "row",
    gap: 6,
    marginTop: spacing.md,
    padding: spacing.sm,
    alignItems: "flex-start",
  },
  footnoteText: { flex: 1, fontSize: 11, color: colors.textMuted, lineHeight: 16 },

  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: spacing.md,
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  footerRow: { flexDirection: "row", gap: spacing.sm },
  primaryBtn: {
    flexDirection: "row",
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryBtnText: { color: colors.textInverse, fontWeight: "700", fontSize: 15 },
  secondaryBtn: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: radius.pill,
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryBtnText: { color: colors.text, fontWeight: "700", fontSize: 14 },
  disabled: { opacity: 0.5 },
  doneLink: { alignItems: "center", padding: spacing.sm },
  doneLinkText: { color: colors.textMuted, fontSize: 13 },
});
