/** Step 4 – Optional groups: bundle diners that pay together (couple, one pays for another). */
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

import { colors, spacing, radius, shadow } from "@/src/theme";
import { useReceipt } from "@/src/ReceiptContext";

export default function GroupsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { groups, diners, addGroup, removeGroup, updateGroup, toggleGroupMember } = useReceipt();
  const [newName, setNewName] = useState("");

  const addNew = () => {
    if (!newName.trim()) return;
    addGroup(newName.trim());
    setNewName("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} testID="back-button" hitSlop={10}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Grupos</Text>
        <View style={{ width: 26 }} />
      </View>
      <StepPill step={4} label="Une a los que pagan juntos (opcional)" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={{ padding: spacing.md, paddingBottom: 130 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.infoBox}>
            <Ionicons name="information-circle" size={18} color={colors.primary} />
            <Text style={styles.infoText}>
              Crea grupos si dos o más personas pagan juntas (ej. una pareja). Los platos y los
              impuestos de sus miembros se suman en un único total.
            </Text>
          </View>

          <View style={styles.addRow}>
            <TextInput
              testID="new-group-name"
              placeholder="Ej. Ana y Luis"
              value={newName}
              onChangeText={setNewName}
              onSubmitEditing={addNew}
              returnKeyType="done"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
            <TouchableOpacity
              testID="add-group-button"
              style={[styles.addBtn, !newName.trim() && styles.disabled]}
              onPress={addNew}
              disabled={!newName.trim()}
            >
              <Ionicons name="add" size={22} color={colors.textInverse} />
            </TouchableOpacity>
          </View>

          {groups.length === 0 ? (
            <View style={styles.emptyBox} testID="groups-empty">
              <Ionicons name="people-outline" size={38} color={colors.textMuted} />
              <Text style={styles.emptyText}>
                Sin grupos. Cada comensal pagará por separado. Puedes continuar o crear un grupo
                arriba.
              </Text>
            </View>
          ) : (
            groups.map((g) => (
              <View key={g.id} style={styles.groupCard} testID={`group-card-${g.id}`}>
                <View style={styles.groupHead}>
                  <TextInput
                    testID={`group-name-${g.id}`}
                    value={g.name}
                    onChangeText={(t) => updateGroup(g.id, { name: t })}
                    style={styles.groupName}
                  />
                  <TouchableOpacity
                    onPress={() => removeGroup(g.id)}
                    testID={`remove-group-${g.id}`}
                    hitSlop={8}
                  >
                    <Ionicons name="trash-outline" size={18} color={colors.danger} />
                  </TouchableOpacity>
                </View>
                <Text style={styles.groupHint}>
                  Miembros ({g.diner_ids.length}) — toca para añadir o quitar:
                </Text>
                <View style={styles.assignRow}>
                  {diners.map((d) => {
                    const on = g.diner_ids.includes(d.id);
                    const inOtherGroup =
                      d.group_id && d.group_id !== g.id;
                    return (
                      <TouchableOpacity
                        key={d.id}
                        testID={`toggle-member-${g.id}-${d.id}`}
                        onPress={() => toggleGroupMember(g.id, d.id)}
                        disabled={!!inOtherGroup && !on}
                        style={[
                          styles.chip,
                          on && { backgroundColor: d.color, borderColor: d.color },
                          inOtherGroup && !on && { opacity: 0.35 },
                        ]}
                        activeOpacity={0.85}
                      >
                        <View
                          style={[
                            styles.chipDot,
                            { backgroundColor: on ? "#fff" : d.color },
                          ]}
                        />
                        <Text
                          style={[
                            styles.chipText,
                            on && { color: colors.textInverse },
                          ]}
                        >
                          {d.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ))
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        <TouchableOpacity
          testID="continue-to-summary-button"
          style={styles.primaryBtn}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push("/summary");
          }}
        >
          <Text style={styles.primaryBtnText}>Ver resumen</Text>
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

  infoBox: {
    flexDirection: "row",
    gap: 8,
    padding: spacing.md,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
    alignItems: "flex-start",
  },
  infoText: { flex: 1, color: colors.primaryLight, fontSize: 12, lineHeight: 18 },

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
  addBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  disabled: { opacity: 0.4 },

  emptyBox: {
    alignItems: "center",
    padding: spacing.xl,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: "dashed",
    gap: spacing.sm,
  },
  emptyText: { color: colors.textMuted, textAlign: "center", fontSize: 13, lineHeight: 18 },

  groupCard: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.lg,
    marginBottom: spacing.sm,
    ...shadow.card,
  },
  groupHead: { flexDirection: "row", alignItems: "center", marginBottom: spacing.sm },
  groupName: { flex: 1, fontSize: 16, fontWeight: "700", color: colors.text },
  groupHint: { fontSize: 12, color: colors.textMuted, marginBottom: spacing.sm },
  assignRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  chipDot: { width: 10, height: 10, borderRadius: 5 },
  chipText: { fontSize: 13, color: colors.text, fontWeight: "600" },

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
});
