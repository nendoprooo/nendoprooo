/**
 * Global receipt state – the whole splitting flow (items -> diners -> groups -> summary)
 * lives here so screens don't need to pass giant objects through router params.
 */
import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { chipColors } from "./theme";

export type Item = {
  id: string;
  name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  diner_ids: string[]; // empty = unassigned, >1 = shared equally
};

export type Diner = {
  id: string;
  name: string;
  color: string;
  group_id?: string | null;
};

export type Group = {
  id: string;
  name: string;
  diner_ids: string[];
};

export type ReceiptTotals = {
  subtotal: number;
  tax: number;
  tip: number;
  total: number;
};

type Ctx = {
  merchant: string | null;
  items: Item[];
  diners: Diner[];
  groups: Group[];
  totals: ReceiptTotals;
  currency: string;

  setMerchant: (m: string | null) => void;
  setCurrency: (c: string) => void;
  setTotals: (t: Partial<ReceiptTotals>) => void;

  loadFromScan: (data: {
    items: { id?: string; name: string; quantity: number; unit_price: number; total_price: number }[];
    subtotal: number;
    tax: number;
    tip: number;
    total: number;
    merchant?: string | null;
    currency?: string;
  }) => void;
  resetAll: () => void;
  loadReceipt: (receipt: {
    items: Item[];
    diners: Diner[];
    groups: Group[];
    subtotal: number;
    tax: number;
    tip: number;
    total: number;
    merchant?: string | null;
    currency?: string;
  }) => void;

  // items
  addItem: (partial?: Partial<Item>) => void;
  updateItem: (id: string, patch: Partial<Item>) => void;
  removeItem: (id: string) => void;
  splitItem: (id: string) => void; // duplicate qty>1 into two rows
  toggleItemDiner: (itemId: string, dinerId: string) => void;
  shareItemWithAll: (itemId: string) => void;

  // diners
  addDiner: (name: string) => void;
  updateDiner: (id: string, patch: Partial<Diner>) => void;
  removeDiner: (id: string) => void;

  // groups
  addGroup: (name: string) => void;
  updateGroup: (id: string, patch: Partial<Group>) => void;
  removeGroup: (id: string) => void;
  toggleGroupMember: (groupId: string, dinerId: string) => void;
};

const ReceiptContext = createContext<Ctx | null>(null);

let counter = 0;
function uid(prefix: string) {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}_${counter}`;
}

export function ReceiptProvider({ children }: { children: React.ReactNode }) {
  const [merchant, setMerchant] = useState<string | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [diners, setDiners] = useState<Diner[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [currency, setCurrency] = useState<string>("EUR");
  const [totals, setTotalsState] = useState<ReceiptTotals>({
    subtotal: 0,
    tax: 0,
    tip: 0,
    total: 0,
  });

  const setTotals = useCallback((t: Partial<ReceiptTotals>) => {
    setTotalsState((prev) => ({ ...prev, ...t }));
  }, []);

  const resetAll = useCallback(() => {
    setMerchant(null);
    setItems([]);
    setDiners([]);
    setGroups([]);
    setTotalsState({ subtotal: 0, tax: 0, tip: 0, total: 0 });
    setCurrency("EUR");
  }, []);

  const loadFromScan: Ctx["loadFromScan"] = useCallback((data) => {
    setMerchant(data.merchant ?? null);
    setCurrency(data.currency ?? "EUR");
    setItems(
      (data.items || []).map((it) => ({
        id: it.id ?? uid("i"),
        name: it.name,
        quantity: it.quantity || 1,
        unit_price: it.unit_price || 0,
        total_price: it.total_price || (it.unit_price || 0) * (it.quantity || 1),
        diner_ids: [],
      })),
    );
    setTotalsState({
      subtotal: data.subtotal || 0,
      tax: data.tax || 0,
      tip: data.tip || 0,
      total: data.total || 0,
    });
    setDiners([]);
    setGroups([]);
  }, []);

  const loadReceipt: Ctx["loadReceipt"] = useCallback((r) => {
    setMerchant(r.merchant ?? null);
    setCurrency(r.currency ?? "EUR");
    setItems(r.items || []);
    setDiners(r.diners || []);
    setGroups(r.groups || []);
    setTotalsState({
      subtotal: r.subtotal || 0,
      tax: r.tax || 0,
      tip: r.tip || 0,
      total: r.total || 0,
    });
  }, []);

  // ----- items
  const addItem: Ctx["addItem"] = useCallback((partial) => {
    setItems((prev) => [
      ...prev,
      {
        id: uid("i"),
        name: partial?.name ?? "Nuevo ítem",
        quantity: partial?.quantity ?? 1,
        unit_price: partial?.unit_price ?? 0,
        total_price: partial?.total_price ?? (partial?.unit_price ?? 0) * (partial?.quantity ?? 1),
        diner_ids: partial?.diner_ids ?? [],
      },
    ]);
  }, []);

  const updateItem: Ctx["updateItem"] = useCallback((id, patch) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const merged = { ...it, ...patch };
        // recompute total if qty/unit changed and total wasn't in patch
        if ((patch.quantity !== undefined || patch.unit_price !== undefined) && patch.total_price === undefined) {
          merged.total_price = Number((merged.quantity * merged.unit_price).toFixed(2));
        }
        return merged;
      }),
    );
  }, []);

  const removeItem: Ctx["removeItem"] = useCallback((id) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  }, []);

  const splitItem: Ctx["splitItem"] = useCallback((id) => {
    setItems((prev) => {
      const idx = prev.findIndex((it) => it.id === id);
      if (idx === -1) return prev;
      const it = prev[idx];
      if (it.quantity <= 1) return prev;
      const one: Item = {
        ...it,
        id: uid("i"),
        quantity: 1,
        total_price: Number(it.unit_price.toFixed(2)),
        diner_ids: [],
      };
      const rest: Item = {
        ...it,
        quantity: it.quantity - 1,
        total_price: Number(((it.quantity - 1) * it.unit_price).toFixed(2)),
      };
      const next = [...prev];
      next[idx] = rest;
      next.splice(idx + 1, 0, one);
      return next;
    });
  }, []);

  const toggleItemDiner: Ctx["toggleItemDiner"] = useCallback((itemId, dinerId) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const has = it.diner_ids.includes(dinerId);
        return {
          ...it,
          diner_ids: has ? it.diner_ids.filter((d) => d !== dinerId) : [...it.diner_ids, dinerId],
        };
      }),
    );
  }, []);

  const shareItemWithAll: Ctx["shareItemWithAll"] = useCallback(
    (itemId) => {
      setItems((prev) =>
        prev.map((it) =>
          it.id === itemId ? { ...it, diner_ids: diners.map((d) => d.id) } : it,
        ),
      );
    },
    [diners],
  );

  // ----- diners
  const addDiner: Ctx["addDiner"] = useCallback((name) => {
    setDiners((prev) => {
      const color = chipColors[prev.length % chipColors.length];
      return [
        ...prev,
        { id: uid("d"), name: name.trim() || `Comensal ${prev.length + 1}`, color, group_id: null },
      ];
    });
  }, []);

  const updateDiner: Ctx["updateDiner"] = useCallback((id, patch) => {
    setDiners((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }, []);

  const removeDiner: Ctx["removeDiner"] = useCallback((id) => {
    setDiners((prev) => prev.filter((d) => d.id !== id));
    setItems((prev) =>
      prev.map((it) => ({ ...it, diner_ids: it.diner_ids.filter((did) => did !== id) })),
    );
    setGroups((prev) =>
      prev.map((g) => ({ ...g, diner_ids: g.diner_ids.filter((did) => did !== id) })),
    );
  }, []);

  // ----- groups
  const addGroup: Ctx["addGroup"] = useCallback((name) => {
    setGroups((prev) => [
      ...prev,
      { id: uid("g"), name: name.trim() || `Grupo ${prev.length + 1}`, diner_ids: [] },
    ]);
  }, []);

  const updateGroup: Ctx["updateGroup"] = useCallback((id, patch) => {
    setGroups((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  }, []);

  const removeGroup: Ctx["removeGroup"] = useCallback((id) => {
    setGroups((prev) => prev.filter((g) => g.id !== id));
    setDiners((prev) => prev.map((d) => (d.group_id === id ? { ...d, group_id: null } : d)));
  }, []);

  const toggleGroupMember: Ctx["toggleGroupMember"] = useCallback((groupId, dinerId) => {
    setGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        const has = g.diner_ids.includes(dinerId);
        return {
          ...g,
          diner_ids: has ? g.diner_ids.filter((d) => d !== dinerId) : [...g.diner_ids, dinerId],
        };
      }),
    );
    // keep diner.group_id in sync (a diner can only belong to one group at a time)
    setDiners((prev) =>
      prev.map((d) => {
        if (d.id !== dinerId) return d;
        return { ...d, group_id: d.group_id === groupId ? null : groupId };
      }),
    );
    // remove diner from other groups
    setGroups((prev) =>
      prev.map((g) => {
        if (g.id === groupId) return g;
        return { ...g, diner_ids: g.diner_ids.filter((d) => d !== dinerId) };
      }),
    );
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      merchant,
      items,
      diners,
      groups,
      totals,
      currency,
      setMerchant,
      setCurrency,
      setTotals,
      loadFromScan,
      loadReceipt,
      resetAll,
      addItem,
      updateItem,
      removeItem,
      splitItem,
      toggleItemDiner,
      shareItemWithAll,
      addDiner,
      updateDiner,
      removeDiner,
      addGroup,
      updateGroup,
      removeGroup,
      toggleGroupMember,
    }),
    [
      merchant,
      items,
      diners,
      groups,
      totals,
      currency,
      setTotals,
      loadFromScan,
      loadReceipt,
      resetAll,
      addItem,
      updateItem,
      removeItem,
      splitItem,
      toggleItemDiner,
      shareItemWithAll,
      addDiner,
      updateDiner,
      removeDiner,
      addGroup,
      updateGroup,
      removeGroup,
    ],
  );

  return <ReceiptContext.Provider value={value}>{children}</ReceiptContext.Provider>;
}

export function useReceipt() {
  const ctx = useContext(ReceiptContext);
  if (!ctx) throw new Error("useReceipt must be used inside ReceiptProvider");
  return ctx;
}

// ----- Settlement calculation -----
export type PayerBreakdown = {
  payerId: string; // group id OR diner id
  payerType: "group" | "diner";
  name: string;
  color: string;
  memberNames: string[];
  itemsCost: number; // items subtotal owed by this payer
  extras: number; // share of tax+tip (split equally across payers)
  total: number;
  lines: { itemName: string; share: number }[];
};

export function computeSettlement(
  items: Item[],
  diners: Diner[],
  groups: Group[],
  totals: ReceiptTotals,
): { payers: PayerBreakdown[]; unassignedTotal: number; extrasPerPayer: number } {
  // Build map: dinerId -> payerKey (group id if in group, else diner id)
  const payerOf = new Map<string, { id: string; type: "group" | "diner" }>();
  diners.forEach((d) => {
    if (d.group_id) payerOf.set(d.id, { id: d.group_id, type: "group" });
    else payerOf.set(d.id, { id: d.id, type: "diner" });
  });

  // Build payer list
  const payerIds: { id: string; type: "group" | "diner" }[] = [];
  groups.forEach((g) => payerIds.push({ id: g.id, type: "group" }));
  diners.forEach((d) => {
    if (!d.group_id) payerIds.push({ id: d.id, type: "diner" });
  });

  const map = new Map<string, PayerBreakdown>();
  payerIds.forEach((p) => {
    let name = "";
    let color = "#3A5A47";
    let memberNames: string[] = [];
    if (p.type === "group") {
      const g = groups.find((gg) => gg.id === p.id)!;
      name = g.name;
      memberNames = diners.filter((d) => d.group_id === g.id).map((d) => d.name);
      color = "#3A5A47";
    } else {
      const d = diners.find((dd) => dd.id === p.id)!;
      name = d.name;
      color = d.color;
      memberNames = [d.name];
    }
    map.set(p.id, {
      payerId: p.id,
      payerType: p.type,
      name,
      color,
      memberNames,
      itemsCost: 0,
      extras: 0,
      total: 0,
      lines: [],
    });
  });

  let unassignedTotal = 0;

  items.forEach((it) => {
    if (!it.diner_ids || it.diner_ids.length === 0) {
      unassignedTotal += it.total_price;
      return;
    }
    // For each assigned diner, split cost equally across those diners
    const share = it.total_price / it.diner_ids.length;
    // Group by payer key
    const perPayer = new Map<string, number>();
    it.diner_ids.forEach((did) => {
      const payer = payerOf.get(did);
      if (!payer) return;
      perPayer.set(payer.id, (perPayer.get(payer.id) || 0) + share);
    });
    perPayer.forEach((amount, payerId) => {
      const p = map.get(payerId);
      if (!p) return;
      p.itemsCost += amount;
      p.lines.push({ itemName: it.name, share: amount });
    });
  });

  const extras = (totals.tax || 0) + (totals.tip || 0);
  const activePayers = Array.from(map.values()).filter((p) => p.itemsCost > 0);
  const extrasPerPayer = activePayers.length > 0 ? extras / activePayers.length : 0;
  activePayers.forEach((p) => {
    p.extras = extrasPerPayer;
    p.total = p.itemsCost + p.extras;
  });

  // Include payers with zero cost but still show them
  map.forEach((p) => {
    if (p.itemsCost === 0) {
      p.extras = 0;
      p.total = 0;
    }
  });

  return {
    payers: Array.from(map.values()).sort((a, b) => b.total - a.total),
    unassignedTotal,
    extrasPerPayer,
  };
}
