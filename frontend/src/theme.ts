// Theme tokens for SplitBill – elegant dark theme (deep charcoal green + warm terracotta).
export const colors = {
  bg: "#101311",
  surface: "#1A1E1B",
  surfaceAlt: "#242923",
  border: "#2E342F",
  text: "#EDEEEA",
  textMuted: "#98A198",
  textInverse: "#FFFFFF",
  primary: "#4E7A5E", // moss green (dark-mode tuned)
  primaryDark: "#2C4636",
  primarySoft: "#233227",
  primaryLight: "#9FC3AB", // text/icons on dark green soft backgrounds
  onPrimaryMuted: "#C9D8CC", // muted text on primary/primaryDark surfaces
  accent: "#D89A6A", // terracotta
  accentSoft: "#33291F",
  danger: "#E07A7A",
  dangerSoft: "#3A2424",
  success: "#7FB08C",
  successSoft: "#1F2F24",
  chip1: "#D89A6A",
  chip2: "#6FA97F",
  chip3: "#8AA096",
  chip4: "#D97B7B",
  chip5: "#8496C0",
  chip6: "#C39A64",
  chip7: "#6E9A82",
  chip8: "#B08D80",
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
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 2,
  },
  floating: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 6,
  },
};

export function formatEUR(n: number): string {
  if (!isFinite(n)) return "0,00 €";
  return `${n.toFixed(2).replace(".", ",")} €`;
}
