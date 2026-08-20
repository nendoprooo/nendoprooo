// Theme tokens for SplitBill – a warm, natural palette (sage green + warm stone).
export const colors = {
  bg: "#F7F5F1",
  surface: "#FFFFFF",
  surfaceAlt: "#EFEAE3",
  border: "#E4DED5",
  text: "#1C1C1C",
  textMuted: "#6B6B6B",
  textInverse: "#FFFFFF",
  primary: "#3A5A47", // moss green
  primaryDark: "#2C4636",
  primarySoft: "#DDE7DF",
  accent: "#C88B5B", // terracotta
  danger: "#B34C4C",
  success: "#4A7C59",
  chip1: "#C88B5B",
  chip2: "#3A5A47",
  chip3: "#8AA096",
  chip4: "#B34C4C",
  chip5: "#6B7A99",
  chip6: "#A57F52",
  chip7: "#4E6E5D",
  chip8: "#8C6E63",
};

export const chipColors = [
  colors.chip1,
  colors.chip2,
  colors.chip3,
  colors.chip4,
  colors.chip5,
  colors.chip6,
  colors.chip7,
  colors.chip8,
];

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
};

export const typography = {
  displaySize: 32,
  displayWeight: "700" as const,
  titleSize: 22,
  titleWeight: "700" as const,
  bodySize: 15,
  bodyWeight: "400" as const,
  labelSize: 13,
  labelWeight: "600" as const,
  numeric: {
    fontVariant: ["tabular-nums" as const],
  },
};

export const shadow = {
  card: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  floating: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 6,
  },
};

export function formatEUR(n: number): string {
  if (!isFinite(n)) return "0,00 €";
  return `${n.toFixed(2).replace(".", ",")} €`;
}
