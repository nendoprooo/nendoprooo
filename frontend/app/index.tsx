import { useCallback, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, RefreshControl, ActivityIndicator, Image } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { colors, spacing, radius, shadow, formatEUR } from "@/src/theme";
import { api, ApiReceipt } from "@/src/api";
import { useReceipt } from "@/src/ReceiptContext";

export default function Home() {
  const router = useRouter();
  const { resetAll, loadReceipt } = useReceipt();
  const [receipts, setReceipts] = useState<ApiReceipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await api.listReceipts();
      setReceipts(list);
    } catch (e) {
      console.warn("Failed to load history", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const startNew = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    resetAll();
    router.push("/scan");
  };

  const openReceipt = (r: ApiReceipt) => {
    loadReceipt({
      items: r.items || [],
      diners: r.diners || [],
      groups: r.groups || [],
      subtotal: r.subtotal,
      tax: r.tax,
      tip: r.tip,
      total: r.total,
      merchant: r.merchant,
      currency: r.currency,
    });
    router.push("/summary");
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header} testID="home-header">
          <Text style={styles.hello}>Hola 👋</Text>
          <Text style={styles.title}>SplitBill</Text>
          <Text style={styles.subtitle}>
            Escanea el recibo, asigna platos y calcula cuánto debe cada uno.
          </Text>
        </View>

        <TouchableOpacity
          testID="start-new-receipt-button"
          style={styles.hero}
          onPress={startNew}
          activeOpacity={0.9}
        >
          <View style={styles.heroIconWrap}>
            <Ionicons name="camera" size={40} color={colors.textInverse} />
          </View>
          <Text style={styles.heroTitle}>Escanear nuevo recibo</Text>
          <Text style={styles.heroSubtitle}>Toma una foto y la IA extraerá los platos</Text>
        </TouchableOpacity>

        <View style={styles.stepsCard}>
          <Text style={styles.stepsTitle}>Cómo funciona</Text>
          <Step number={1} title="Foto del recibo" desc="Captura o elige de galería" />
          <Step number={2} title="Revisar platos" desc="Añade lo que falte, separa duplicados" />
          <Step number={3} title="Comensales" desc="Asigna a cada persona lo que comió" />
          <Step number={4} title="Grupos" desc="Une a los que pagan juntos" />
          <Step number={5} title="Resumen" desc="Cuánto debe cada uno, listo para compartir" />
        </View>

        <View style={styles.historyHeader}>
          <Text style={styles.historyTitle}>Historial</Text>
          {receipts.length > 0 && <Text style={styles.historyCount}>{receipts.length}</Text>}
        </View>

        {loading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.lg }} />
        ) : receipts.length === 0 ? (
          <View style={styles.emptyBox} testID="history-empty">
            <Ionicons name="receipt-outline" size={40} color={colors.textMuted} />
            <Text style={styles.emptyText}>Aún no hay recibos guardados</Text>
          </View>
        ) : (
          receipts.map((r) => (
            <TouchableOpacity
              key={r.id}
              testID={`history-item-${r.id}`}
              style={styles.receiptCard}
              onPress={() => openReceipt(r)}
              activeOpacity={0.8}
            >
              <View style={styles.receiptIcon}>
                <Ionicons name="restaurant" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.receiptTitle} numberOfLines={1}>
                  {r.merchant || "Recibo"}
                </Text>
                <Text style={styles.receiptDate}>
                  {new Date(r.created_at).toLocaleDateString("es-ES", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                  {" · "}
                  {(r.diners || []).length} comensales
                </Text>
              </View>
              <Text style={styles.receiptTotal}>{formatEUR(r.total)}</Text>
            </TouchableOpacity>
          ))
        )}
        <View style={{ height: spacing.xxl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Step({ number, title, desc }: { number: number; title: string; desc: string }) {
  return (
    <View style={styles.stepRow}>
      <View style={styles.stepBadge}>
        <Text style={styles.stepBadgeText}>{number}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.stepName}>{title}</Text>
        <Text style={styles.stepDesc}>{desc}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: spacing.md, paddingBottom: spacing.xxl },
  header: { paddingTop: spacing.md, paddingBottom: spacing.lg },
  hello: { fontSize: 14, color: colors.textMuted },
  title: { fontSize: 34, fontWeight: "800", color: colors.text, marginTop: 4 },
  subtitle: { fontSize: 14, color: colors.textMuted, marginTop: spacing.xs, lineHeight: 20 },

  hero: {
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    padding: spacing.lg,
    alignItems: "center",
    ...shadow.floating,
  },
  heroIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primaryDark,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  heroTitle: { color: colors.textInverse, fontSize: 20, fontWeight: "700" },
  heroSubtitle: { color: colors.onPrimaryMuted, fontSize: 13, marginTop: 4, textAlign: "center" },

  stepsCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginTop: spacing.lg,
    ...shadow.card,
  },
  stepsTitle: { fontSize: 16, fontWeight: "700", color: colors.text, marginBottom: spacing.sm },
  stepRow: { flexDirection: "row", alignItems: "center", paddingVertical: 8 },
  stepBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  stepBadgeText: { color: colors.primaryLight, fontWeight: "700", fontSize: 13 },
  stepName: { fontSize: 14, fontWeight: "600", color: colors.text },
  stepDesc: { fontSize: 12, color: colors.textMuted, marginTop: 2 },

  historyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  historyTitle: { fontSize: 18, fontWeight: "700", color: colors.text },
  historyCount: {
    backgroundColor: colors.surfaceAlt,
    color: colors.textMuted,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
    fontSize: 12,
    fontWeight: "600",
  },
  emptyBox: {
    alignItems: "center",
    padding: spacing.xl,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: "dashed",
    marginTop: spacing.sm,
  },
  emptyText: { color: colors.textMuted, marginTop: spacing.sm, fontSize: 14 },

  receiptCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    marginBottom: spacing.sm,
    ...shadow.card,
  },
  receiptIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  receiptTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
  receiptDate: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  receiptTotal: { fontSize: 15, fontWeight: "700", color: colors.primary },
});
