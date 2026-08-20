/** Step 3 – Diners: add people, assign items to them (or share among all). */
import { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { colors, spacing, radius, shadow, formatEUR } from "@/src/theme";
import { useReceipt } from "@/src/ReceiptContext";

export default function DinersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    diners,
    items,
    addDiner,
    removeDiner,
    updateDiner,
    toggleItemDiner,
    shareItemWithAll,
  } = useReceipt();
  const [newName, setNewName] = useState("");

  const canContinue = diners.length > 0 && items.every((it) => it.diner_ids.length > 0);

  const handleAdd = () => {
    if (!newName.trim()) return;
    addDiner(newName.trim());
    setNewName("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} testID="back-button" hitSlop={10}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Comensales</Text>
        <View style={{ width: 26 }} />
      </View>
      <StepPill step={3} label="Asigna cada plato" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={{ padding: spacing.md, paddingBottom: 130 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.addRow}>
            <TextInput
              testID="new-diner-name"
              placeholder="Nombre del comensal"
              value={newName}
              onChangeText={setNewName}
              onSubmitEditing={handleAdd}
              returnKeyType="done"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
            <TouchableOpacity
              testID="add-diner-button"
              style={[styles.addPersonBtn, !newName.trim() && styles.disabled]}
              onPress={handleAdd}
              disabled={!newName.trim()}
            >
              <Ionicons name="person-add" size={18} color={colors.textInverse} />
            </TouchableOpacity>
          </View>

          {diners.length > 0 && (
            <View style={styles.dinersRow}>
              {diners.map((d) => (
                <View key={d.id} style={styles.dinerChipBig} testID={`diner-chip-${d.id}`}>
                  <View style={[styles.dinerAvatar, { backgroundColor: d.color }]}>
                    <Text style={styles.dinerAvatarText}>
                      {d.name.slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.dinerName} numberOfLines={1}>
                    {d.name}
                  </Text>
                  <TouchableOpacity
                    onPress={() => removeDiner(d.id)}
                    testID={`remove-diner-${d.id}`}
                    hitSlop={6}
                  >
                    <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          <Text style={styles.sectionLabel}>Plato → ¿Quién lo pidió?</Text>

          {items.map((it) => {
            const assigned = it.diner_ids;
            return (
              <View key={it.id} style={styles.itemBlock} testID={`assign-item-${it.id}`}>
                <View style={styles.itemHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{it.name}</Text>
                    <Text style={styles.itemSub}>
                      {it.quantity} × {formatEUR(it.unit_price)} = {formatEUR(it.total_price)}
                    </Text>
                  </View>
                  <TouchableOpacity
                    testID={`share-all-${it.id}`}
                    style={styles.shareBtn}
                    onPress={() => {
                      if (diners.length === 0) return;
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      shareItemWithAll(it.id);
                    }}
                  >
                    <Ionicons name="people" size={14} color={colors.accent} />
                    <Text style={styles.shareBtnText}>Compartir con todos</Text>
                  </TouchableOpacity>
                </View>

                {diners.length === 0 ? (
                  <Text style={styles.itemHint}>
                    Añade comensales arriba para asignar este plato.
                  </Text>
                ) : (
                  <View style={styles.assignRow}>
                    {diners.map((d) => {
                      const on = assigned.includes(d.id);
                      return (
                        <TouchableOpacity
                          key={d.id}
                          testID={`assign-${it.id}-${d.id}`}
                          onPress={() => toggleItemDiner(it.id, d.id)}
                          style={[
                            styles.assignChip,
                            on && { backgroundColor: d.color, borderColor: d.color },
                          ]}
                          activeOpacity={0.85}
                        >
                          <Text
                            style={[
                              styles.assignChipText,
                              on && { color: colors.textInverse },
                            ]}
                            numberOfLines={1}
                          >
                            {d.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                {assigned.length > 1 && (
                  <Text style={styles.sharedNote}>
                    Compartido: {formatEUR(it.total_price / assigned.length)} por persona
                  </Text>
                )}
              </View>
            );
          })}
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        {!canContinue && (
          <Text style={styles.warn}>
            {diners.length === 0
              ? "Añade al menos un comensal"
              : "Asigna cada plato a al menos una persona"}
          </Text>
        )}
        <TouchableOpacity
          testID="continue-to-groups-button"
          style={[styles.primaryBtn, !canContinue && styles.disabled]}
          disabled={!canContinue}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push("/groups");
          }}
        >
          <Text style={styles.primaryBtnText}>Continuar a grupos</Text>
          <Ionicons name="arrow-forward" size={18} color={colors.textInverse} />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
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

  addRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 15,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
  },
  addPersonBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  dinersRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: spacing.md,
  },
  dinerChipBig: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingRight: 8,
    paddingLeft: 4,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: colors.border,
    maxWidth: 180,
  },
  dinerAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  dinerAvatarText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  dinerName: { fontSize: 13, fontWeight: "600", color: colors.text, maxWidth: 100 },

  sectionLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.textMuted,
    marginBottom: spacing.sm,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },

  itemBlock: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.lg,
    marginBottom: spacing.sm,
    ...shadow.card,
  },
  itemHead: { flexDirection: "row", alignItems: "flex-start", marginBottom: spacing.sm },
  itemTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
  itemSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  itemHint: { fontSize: 12, color: colors.textMuted, fontStyle: "italic" },
  shareBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  shareBtnText: { color: colors.accent, fontSize: 11, fontWeight: "700" },

  assignRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  assignChip: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  assignChipText: { fontSize: 13, color: colors.text, fontWeight: "600", maxWidth: 120 },
  sharedNote: {
    marginTop: spacing.sm,
    color: colors.accent,
    fontSize: 12,
    fontWeight: "600",
  },

  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: spacing.md,
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  warn: {
    color: colors.textMuted,
    textAlign: "center",
    fontSize: 12,
    marginBottom: spacing.xs,
  },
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
  disabled: { opacity: 0.4 },
});
