/** Step 2 – Review scanned items: edit, add missing, split duplicates. */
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
import { useReceipt, Item } from "@/src/ReceiptContext";

export default function ItemsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { items, merchant, totals, setTotals, addItem, updateItem, removeItem, splitItem } =
    useReceipt();
  const [showAdd, setShowAdd] = useState(false);

  const goNext = () => {
    if (items.length === 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push("/diners");
  };

  const itemsSubtotal = items.reduce((s, it) => s + it.total_price, 0);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} testID="back-button" hitSlop={10}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={styles.headerTitle}>Platos del recibo</Text>
          {merchant && <Text style={styles.headerSub}>{merchant}</Text>}
        </View>
        <View style={{ width: 26 }} />
      </View>
      <StepPill step={2} label="Revisa los platos" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={{ padding: spacing.md, paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
        >
          {items.length === 0 ? (
            <View style={styles.emptyBox} testID="items-empty">
              <Ionicons name="restaurant-outline" size={40} color={colors.textMuted} />
              <Text style={styles.emptyText}>Sin platos detectados. Añade uno manualmente.</Text>
            </View>
          ) : (
            items.map((it) => (
              <ItemRow
                key={it.id}
                item={it}
                onChange={(patch) => updateItem(it.id, patch)}
                onRemove={() => removeItem(it.id)}
                onSplit={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  splitItem(it.id);
                }}
              />
            ))
          )}

          <TouchableOpacity
            testID="toggle-add-item-button"
            style={styles.addBtn}
            onPress={() => setShowAdd((v) => !v)}
          >
            <Ionicons name={showAdd ? "close" : "add-circle"} size={20} color={colors.primary} />
            <Text style={styles.addBtnText}>
              {showAdd ? "Cancelar" : "Añadir plato que falta"}
            </Text>
          </TouchableOpacity>

          {showAdd && (
            <AddItemForm
              onAdd={(name, qty, unit) => {
                addItem({ name, quantity: qty, unit_price: unit, total_price: qty * unit });
                setShowAdd(false);
              }}
            />
          )}

          <View style={styles.totalsCard}>
            <Text style={styles.totalsTitle}>Totales del recibo</Text>
            <TotalRow
              label="Subtotal platos"
              value={formatEUR(itemsSubtotal)}
              hint="calculado"
            />
            <EditableTotalRow
              testID="tax-input"
              label="IVA / Impuestos"
              value={totals.tax}
              onChange={(v) => setTotals({ tax: v })}
            />
            <EditableTotalRow
              testID="tip-input"
              label="Propina"
              value={totals.tip}
              onChange={(v) => setTotals({ tip: v })}
            />
            <View style={styles.divider} />
            <TotalRow
              label="Total"
              value={formatEUR(itemsSubtotal + totals.tax + totals.tip)}
              bold
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        <TouchableOpacity
          testID="continue-to-diners-button"
          style={[styles.primaryBtn, items.length === 0 && styles.disabled]}
          disabled={items.length === 0}
          onPress={goNext}
        >
          <Text style={styles.primaryBtnText}>Continuar a comensales</Text>
          <Ionicons name="arrow-forward" size={18} color={colors.textInverse} />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function ItemRow({
  item,
  onChange,
  onRemove,
  onSplit,
}: {
  item: Item;
  onChange: (p: Partial<Item>) => void;
  onRemove: () => void;
  onSplit: () => void;
}) {
  return (
    <View style={styles.itemCard} testID={`item-row-${item.id}`}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <TextInput
          testID={`item-name-input-${item.id}`}
          value={item.name}
          onChangeText={(t) => onChange({ name: t })}
          style={styles.itemName}
          placeholder="Nombre del plato"
          placeholderTextColor={colors.textMuted}
        />
        <TouchableOpacity onPress={onRemove} testID={`remove-item-${item.id}`} hitSlop={8}>
          <Ionicons name="trash-outline" size={18} color={colors.danger} />
        </TouchableOpacity>
      </View>

      <View style={styles.itemRow}>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Cantidad</Text>
          <View style={styles.stepper}>
            <TouchableOpacity
              testID={`qty-minus-${item.id}`}
              style={styles.stepBtn}
              onPress={() => item.quantity > 1 && onChange({ quantity: item.quantity - 1 })}
            >
              <Ionicons name="remove" size={16} color={colors.text} />
            </TouchableOpacity>
            <Text style={styles.qtyText}>{item.quantity}</Text>
            <TouchableOpacity
              testID={`qty-plus-${item.id}`}
              style={styles.stepBtn}
              onPress={() => onChange({ quantity: item.quantity + 1 })}
            >
              <Ionicons name="add" size={16} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Precio unit.</Text>
          <TextInput
            testID={`unit-price-input-${item.id}`}
            style={styles.priceInput}
            keyboardType="decimal-pad"
            value={String(item.unit_price)}
            onChangeText={(t) => {
              const n = parseFloat(t.replace(",", ".")) || 0;
              onChange({ unit_price: n });
            }}
          />
        </View>

        <View style={[styles.field, { alignItems: "flex-end" }]}>
          <Text style={styles.fieldLabel}>Total</Text>
          <Text style={styles.totalPrice}>{formatEUR(item.total_price)}</Text>
        </View>
      </View>

      {item.quantity > 1 && (
        <TouchableOpacity
          testID={`split-item-${item.id}`}
          onPress={onSplit}
          style={styles.splitBtn}
        >
          <Ionicons name="git-branch-outline" size={16} color={colors.accent} />
          <Text style={styles.splitText}>Separar 1 unidad (para asignar a otra persona)</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function AddItemForm({ onAdd }: { onAdd: (name: string, qty: number, unit: number) => void }) {
  const [name, setName] = useState("");
  const [qty, setQty] = useState("1");
  const [price, setPrice] = useState("");

  return (
    <View style={styles.addFormCard} testID="add-item-form">
      <TextInput
        testID="new-item-name"
        placeholder="Ej. Croquetas"
        value={name}
        onChangeText={setName}
        style={styles.itemName}
        placeholderTextColor={colors.textMuted}
      />
      <View style={styles.itemRow}>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Cantidad</Text>
          <TextInput
            testID="new-item-qty"
            value={qty}
            onChangeText={setQty}
            keyboardType="number-pad"
            style={styles.priceInput}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Precio unit.</Text>
          <TextInput
            testID="new-item-price"
            value={price}
            onChangeText={setPrice}
            keyboardType="decimal-pad"
            style={styles.priceInput}
            placeholder="0.00"
            placeholderTextColor={colors.textMuted}
          />
        </View>
      </View>
      <TouchableOpacity
        testID="confirm-add-item"
        style={styles.confirmAdd}
        onPress={() => {
          const q = Math.max(1, parseInt(qty) || 1);
          const p = parseFloat(price.replace(",", ".")) || 0;
          if (!name.trim() || p <= 0) return;
          onAdd(name.trim(), q, p);
          setName("");
          setQty("1");
          setPrice("");
        }}
      >
        <Text style={styles.primaryBtnText}>Añadir</Text>
      </TouchableOpacity>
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

function TotalRow({
  label,
  value,
  bold,
  hint,
}: {
  label: string;
  value: string;
  bold?: boolean;
  hint?: string;
}) {
  return (
    <View style={styles.totalRow}>
      <Text style={[styles.totalLabel, bold && { fontWeight: "800", color: colors.text }]}>
        {label}
        {hint && <Text style={styles.totalHint}> ({hint})</Text>}
      </Text>
      <Text style={[styles.totalValue, bold && { fontWeight: "800", color: colors.text }]}>
        {value}
      </Text>
    </View>
  );
}

function EditableTotalRow({
  label,
  value,
  onChange,
  testID,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  testID?: string;
}) {
  return (
    <View style={styles.totalRow}>
      <Text style={styles.totalLabel}>{label}</Text>
      <TextInput
        testID={testID}
        style={styles.editableTotal}
        value={String(value)}
        onChangeText={(t) => onChange(parseFloat(t.replace(",", ".")) || 0)}
        keyboardType="decimal-pad"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  headerTitle: { fontSize: 17, fontWeight: "700", color: colors.text },
  headerSub: { fontSize: 12, color: colors.textMuted },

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

  itemCard: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.lg,
    marginBottom: spacing.sm,
    ...shadow.card,
  },
  itemName: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
    paddingVertical: 4,
  },
  itemRow: { flexDirection: "row", marginTop: spacing.sm, gap: spacing.md, alignItems: "flex-end" },
  field: { flex: 1 },
  fieldLabel: { fontSize: 11, color: colors.textMuted, marginBottom: 4 },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    padding: 2,
    alignSelf: "flex-start",
  },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyText: { paddingHorizontal: 12, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] },
  priceInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 15,
    color: colors.text,
    minWidth: 80,
  },
  totalPrice: { fontSize: 15, fontWeight: "700", color: colors.primary, fontVariant: ["tabular-nums"] },

  splitBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  splitText: { color: colors.accent, fontSize: 12, fontWeight: "600" },

  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primarySoft,
    borderStyle: "dashed",
    marginTop: spacing.sm,
  },
  addBtnText: { color: colors.primary, fontWeight: "700", fontSize: 14 },

  addFormCard: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.lg,
    marginTop: spacing.sm,
    ...shadow.card,
  },
  confirmAdd: {
    backgroundColor: colors.primary,
    paddingVertical: 12,
    borderRadius: radius.pill,
    alignItems: "center",
    marginTop: spacing.md,
  },

  totalsCard: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.lg,
    marginTop: spacing.lg,
    ...shadow.card,
  },
  totalsTitle: { fontSize: 15, fontWeight: "700", color: colors.text, marginBottom: spacing.sm },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
  },
  totalLabel: { color: colors.textMuted, fontSize: 14 },
  totalHint: { fontSize: 11 },
  totalValue: { color: colors.text, fontWeight: "600", fontSize: 14, fontVariant: ["tabular-nums"] },
  editableTotal: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 14,
    color: colors.text,
    minWidth: 90,
    textAlign: "right",
  },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.sm },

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
  emptyText: { color: colors.textMuted, textAlign: "center" },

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
  disabled: { opacity: 0.4 },
});
