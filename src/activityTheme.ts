export type ActivityTheme = {
  primary: string
  primaryDark: string
  primaryLight: string
  secondary: string
  background: string
  card: string
  text: string
  muted: string
  border: string
  success: string
  danger: string
  warning: string
}

export const activityThemes: Record<string, ActivityTheme> = {
  ecole: {
    primary: "#2563eb",
    primaryDark: "#1d4ed8",
    primaryLight: "#dbeafe",
    secondary: "#0ea5e9",
    background: "#f8fbff",
    card: "#ffffff",
    text: "#0f172a",
    muted: "#64748b",
    border: "#dbeafe",
    success: "#16a34a",
    danger: "#dc2626",
    warning: "#d97706",
  },

  "guest-house": {
    primary: "#7c3aed",
    primaryDark: "#6d28d9",
    primaryLight: "#ede9fe",
    secondary: "#a855f7",
    background: "#faf8ff",
    card: "#ffffff",
    text: "#0f172a",
    muted: "#64748b",
    border: "#e9d5ff",
    success: "#16a34a",
    danger: "#dc2626",
    warning: "#d97706",
  },

  restaurant: {
    primary: "#ea580c",
    primaryDark: "#c2410c",
    primaryLight: "#ffedd5",
    secondary: "#f97316",
    background: "#fffaf5",
    card: "#ffffff",
    text: "#0f172a",
    muted: "#64748b",
    border: "#fed7aa",
    success: "#16a34a",
    danger: "#dc2626",
    warning: "#d97706",
  },

  terrasse: {
    primary: "#16a34a",
    primaryDark: "#15803d",
    primaryLight: "#dcfce7",
    secondary: "#22c55e",
    background: "#f7fff9",
    card: "#ffffff",
    text: "#0f172a",
    muted: "#64748b",
    border: "#bbf7d0",
    success: "#16a34a",
    danger: "#dc2626",
    warning: "#d97706",
  },

  "salle-fete": {
    primary: "#db2777",
    primaryDark: "#be185d",
    primaryLight: "#fce7f3",
    secondary: "#ec4899",
    background: "#fff8fc",
    card: "#ffffff",
    text: "#0f172a",
    muted: "#64748b",
    border: "#fbcfe8",
    success: "#16a34a",
    danger: "#dc2626",
    warning: "#d97706",
  },

  boutique: {
    primary: "#4f46e5",
    primaryDark: "#4338ca",
    primaryLight: "#e0e7ff",
    secondary: "#6366f1",
    background: "#f8f9ff",
    card: "#ffffff",
    text: "#0f172a",
    muted: "#64748b",
    border: "#c7d2fe",
    success: "#16a34a",
    danger: "#dc2626",
    warning: "#d97706",
  },

  quincaillerie: {
    primary: "#475569",
    primaryDark: "#334155",
    primaryLight: "#e2e8f0",
    secondary: "#f59e0b",
    background: "#fafafa",
    card: "#ffffff",
    text: "#0f172a",
    muted: "#64748b",
    border: "#cbd5e1",
    success: "#16a34a",
    danger: "#dc2626",
    warning: "#d97706",
  },

  pharmacie: {
    primary: "#0891b2",
    primaryDark: "#0e7490",
    primaryLight: "#cffafe",
    secondary: "#06b6d4",
    background: "#f5fdff",
    card: "#ffffff",
    text: "#0f172a",
    muted: "#64748b",
    border: "#a5f3fc",
    success: "#16a34a",
    danger: "#dc2626",
    warning: "#d97706",
  },

  salon: {
    primary: "#9333ea",
    primaryDark: "#7e22ce",
    primaryLight: "#f3e8ff",
    secondary: "#c026d3",
    background: "#fdf9ff",
    card: "#ffffff",
    text: "#0f172a",
    muted: "#64748b",
    border: "#e9d5ff",
    success: "#16a34a",
    danger: "#dc2626",
    warning: "#d97706",
  },

  "gestion-stock": {
    primary: "#0f766e",
    primaryDark: "#115e59",
    primaryLight: "#ccfbf1",
    secondary: "#14b8a6",
    background: "#f7fffe",
    card: "#ffffff",
    text: "#0f172a",
    muted: "#64748b",
    border: "#99f6e4",
    success: "#16a34a",
    danger: "#dc2626",
    warning: "#d97706",
  },

  general: {
    primary: "#4f46e5",
    primaryDark: "#4338ca",
    primaryLight: "#e0e7ff",
    secondary: "#6366f1",
    background: "#f8fafc",
    card: "#ffffff",
    text: "#0f172a",
    muted: "#64748b",
    border: "#e2e8f0",
    success: "#16a34a",
    danger: "#dc2626",
    warning: "#d97706",
  },
}

export function normalizeActivity(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

export function getActivityTheme(activity: string): ActivityTheme {
  const value = normalizeActivity(activity)

  if (
    value.includes("ecole") ||
    value.includes("scolaire") ||
    value.includes("enseignement")
  ) {
    return activityThemes.ecole
  }

  if (
    value.includes("guest house") ||
    value.includes("guesthouse") ||
    value.includes("guest-house") ||
    value.includes("maison d'hotes")
  ) {
    return activityThemes["guest-house"]
  }

  if (value.includes("restaurant")) {
    return activityThemes.restaurant
  }

  if (value.includes("terrasse")) {
    return activityThemes.terrasse
  }

  if (
    value.includes("salle de fete") ||
    value.includes("evenement")
  ) {
    return activityThemes["salle-fete"]
  }

  if (value.includes("boutique")) {
    return activityThemes.boutique
  }

  if (value.includes("quincaillerie")) {
    return activityThemes.quincaillerie
  }

  if (value.includes("pharmacie")) {
    return activityThemes.pharmacie
  }

  if (
    value.includes("salon") ||
    value.includes("beaute") ||
    value.includes("coiffure")
  ) {
    return activityThemes.salon
  }

  if (value.includes("stock")) {
    return activityThemes["gestion-stock"]
  }

  return activityThemes.general
}