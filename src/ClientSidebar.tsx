import { type CSSProperties } from "react"

type ClientSidebarProps = {
  activePage?: string
  establishmentName?: string
  activity?: string
  onNavigate?: (page: string) => void
  onLogout?: () => void
}

const GOLD = "#C9A227"
const BLACK = "#111111"
const RED = "#C62828"
const WHITE = "#FFFFFF"

type MenuItem = {
  id: string
  label: string
  icon: string
}

// ============================================================
// NORMALISATION
// ============================================================

function normalizeActivity(
  value: string | null | undefined,
): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

// ============================================================
// MENU — GESTION ÉCOLE
// ============================================================

const schoolMenu: MenuItem[] = [
  {
    id: "dashboard-principal",
    label: "Tableau de bord",
    icon: "📊",
  },
  {
    id: "dashboard-direction",
    label: "Direction",
    icon: "🏫",
  },
  {
    id: "assistant-jm",
    label: "Assistant JM GESTION",
    icon: "🤖",
  },
  {
    id: "eleves",
    label: "Élèves",
    icon: "👨‍🎓",
  },
  {
    id: "inscription-eleve",
    label: "Inscriptions",
    icon: "📝",
  },
  {
    id: "listes-eleves",
    label: "Listes des élèves",
    icon: "📋",
  },
  {
    id: "importer-eleves",
    label: "Importer les élèves",
    icon: "📥",
  },
  {
    id: "doublons-eleves",
    label: "Doublons",
    icon: "♻️",
  },
  {
    id: "promotions",
    label: "Promotions",
    icon: "⬆️",
  },
  {
    id: "parents",
    label: "Parents / Tuteurs",
    icon: "👪",
  },
  {
    id: "enseignants",
    label: "Enseignants",
    icon: "👨‍🏫",
  },
  {
    id: "classes",
    label: "Classes",
    icon: "🏫",
  },
  {
    id: "sections",
    label: "Sections",
    icon: "📚",
  },
  {
    id: "options",
    label: "Options",
    icon: "🎓",
  },
  {
    id: "matieres",
    label: "Matières",
    icon: "📖",
  },
  {
    id: "annees-scolaires",
    label: "Années scolaires",
    icon: "📅",
  },
  {
    id: "presences",
    label: "Présences",
    icon: "🕘",
  },
  {
    id: "notes",
    label: "Notes",
    icon: "📝",
  },
  {
    id: "bulletins",
    label: "Bulletins",
    icon: "📄",
  },
  {
    id: "frais-scolaires",
    label: "Frais scolaires",
    icon: "💰",
  },
  {
    id: "paiements-scolaires",
    label: "Paiements scolaires",
    icon: "💳",
  },
  {
    id: "rapports",
    label: "Rapports",
    icon: "📊",
  },
  {
    id: "nouveautes",
    label: "Nouveautés",
    icon: "📢",
  },
]

// ============================================================
// MENU — MAISON D'HÔTES
// ============================================================

const guestHouseMenu: MenuItem[] = [
  {
    id: "dashboard",
    label: "Tableau de bord",
    icon: "📊",
  },
  {
    id: "reservations",
    label: "Réservations",
    icon: "📅",
  },
  {
    id: "clients",
    label: "Clients",
    icon: "👥",
  },
  {
    id: "ventes",
    label: "Ventes",
    icon: "🛒",
  },
  {
    id: "factures",
    label: "Factures",
    icon: "🧾",
  },
  {
    id: "paiements",
    label: "Paiements",
    icon: "💳",
  },
  {
    id: "depenses",
    label: "Dépenses",
    icon: "💸",
  },
  {
    id: "stock",
    label: "Stock",
    icon: "📦",
  },
  {
    id: "rapports",
    label: "Rapports",
    icon: "📊",
  },
  {
    id: "journal",
    label: "Journal",
    icon: "📘",
  },
  {
    id: "nouveautes",
    label: "Nouveautés",
    icon: "✨",
  },
]

// ============================================================
// MENU — RESTAURANT
// ============================================================

const restaurantMenu: MenuItem[] = [
  {
    id: "dashboard",
    label: "Tableau de bord",
    icon: "📊",
  },
  {
    id: "clients",
    label: "Clients",
    icon: "👥",
  },
  {
    id: "ventes",
    label: "Ventes",
    icon: "🛒",
  },
  {
    id: "factures",
    label: "Factures",
    icon: "🧾",
  },
  {
    id: "paiements",
    label: "Paiements",
    icon: "💳",
  },
  {
    id: "depenses",
    label: "Dépenses",
    icon: "💸",
  },
  {
    id: "stock",
    label: "Stock",
    icon: "📦",
  },
  {
    id: "rapports",
    label: "Rapports",
    icon: "📊",
  },
  {
    id: "journal",
    label: "Journal",
    icon: "📘",
  },
  {
    id: "nouveautes",
    label: "Nouveautés",
    icon: "✨",
  },
]

// ============================================================
// MENU — TERRASSE
// ============================================================

const terrasseMenu: MenuItem[] = [
  {
    id: "dashboard",
    label: "Tableau de bord",
    icon: "📊",
  },
  {
    id: "clients",
    label: "Clients",
    icon: "👥",
  },
  {
    id: "ventes",
    label: "Ventes",
    icon: "🛒",
  },
  {
    id: "factures",
    label: "Factures",
    icon: "🧾",
  },
  {
    id: "paiements",
    label: "Paiements",
    icon: "💳",
  },
  {
    id: "depenses",
    label: "Dépenses",
    icon: "💸",
  },
  {
    id: "stock",
    label: "Stock",
    icon: "📦",
  },
  {
    id: "rapports",
    label: "Rapports",
    icon: "📊",
  },
  {
    id: "journal",
    label: "Journal",
    icon: "📘",
  },
  {
    id: "nouveautes",
    label: "Nouveautés",
    icon: "✨",
  },
]

// ============================================================
// MENU — SALLE DE FÊTE
// ============================================================

const salleFeteMenu: MenuItem[] = [
  {
    id: "dashboard",
    label: "Tableau de bord",
    icon: "📊",
  },
  {
    id: "reservations",
    label: "Réservations",
    icon: "📅",
  },
  {
    id: "clients",
    label: "Clients",
    icon: "👥",
  },
  {
    id: "ventes",
    label: "Ventes",
    icon: "🛒",
  },
  {
    id: "factures",
    label: "Factures",
    icon: "🧾",
  },
  {
    id: "paiements",
    label: "Paiements",
    icon: "💳",
  },
  {
    id: "depenses",
    label: "Dépenses",
    icon: "💸",
  },
  {
    id: "stock",
    label: "Stock",
    icon: "📦",
  },
  {
    id: "rapports",
    label: "Rapports",
    icon: "📊",
  },
  {
    id: "journal",
    label: "Journal",
    icon: "📘",
  },
  {
    id: "nouveautes",
    label: "Nouveautés",
    icon: "✨",
  },
]

// ============================================================
// MENU — PHARMACIE
// ============================================================

const pharmacieMenu: MenuItem[] = [
  {
    id: "dashboard",
    label: "Tableau de bord",
    icon: "📊",
  },
  {
    id: "clients",
    label: "Clients / Patients",
    icon: "👥",
  },
  {
    id: "stock",
    label: "Stock médicaments",
    icon: "📦",
  },
  {
    id: "ventes",
    label: "Ventes",
    icon: "🛒",
  },
  {
    id: "factures",
    label: "Factures",
    icon: "🧾",
  },
  {
    id: "paiements",
    label: "Paiements",
    icon: "💳",
  },
  {
    id: "depenses",
    label: "Dépenses",
    icon: "💸",
  },
  {
    id: "rapports",
    label: "Rapports",
    icon: "📊",
  },
  {
    id: "journal",
    label: "Journal",
    icon: "📘",
  },
  {
    id: "nouveautes",
    label: "Nouveautés",
    icon: "✨",
  },
]

// ============================================================
// MENU — QUINCAILLERIE
// ============================================================

const quincaillerieMenu: MenuItem[] = [
  {
    id: "dashboard",
    label: "Tableau de bord",
    icon: "📊",
  },
  {
    id: "clients",
    label: "Clients",
    icon: "👥",
  },
  {
    id: "stock",
    label: "Stock",
    icon: "📦",
  },
  {
    id: "ventes",
    label: "Ventes",
    icon: "🛒",
  },
  {
    id: "factures",
    label: "Factures",
    icon: "🧾",
  },
  {
    id: "paiements",
    label: "Paiements",
    icon: "💳",
  },
  {
    id: "depenses",
    label: "Dépenses",
    icon: "💸",
  },
  {
    id: "rapports",
    label: "Rapports",
    icon: "📊",
  },
  {
    id: "journal",
    label: "Journal",
    icon: "📘",
  },
  {
    id: "nouveautes",
    label: "Nouveautés",
    icon: "✨",
  },
]

// ============================================================
// MENU — BOUTIQUE
// ============================================================

const boutiqueMenu: MenuItem[] = [
  {
    id: "dashboard",
    label: "Tableau de bord",
    icon: "📊",
  },
  {
    id: "clients",
    label: "Clients",
    icon: "👥",
  },
  {
    id: "stock",
    label: "Stock",
    icon: "📦",
  },
  {
    id: "ventes",
    label: "Ventes",
    icon: "🛒",
  },
  {
    id: "factures",
    label: "Factures",
    icon: "🧾",
  },
  {
    id: "paiements",
    label: "Paiements",
    icon: "💳",
  },
  {
    id: "depenses",
    label: "Dépenses",
    icon: "💸",
  },
  {
    id: "rapports",
    label: "Rapports",
    icon: "📊",
  },
  {
    id: "journal",
    label: "Journal",
    icon: "📘",
  },
  {
    id: "nouveautes",
    label: "Nouveautés",
    icon: "✨",
  },
]

// ============================================================
// MENU — SALON
// ============================================================

const salonMenu: MenuItem[] = [
  {
    id: "dashboard",
    label: "Tableau de bord",
    icon: "📊",
  },
  {
    id: "reservations",
    label: "Rendez-vous",
    icon: "📅",
  },
  {
    id: "clients",
    label: "Clients",
    icon: "👥",
  },
  {
    id: "ventes",
    label: "Ventes",
    icon: "🛒",
  },
  {
    id: "paiements",
    label: "Paiements",
    icon: "💳",
  },
  {
    id: "depenses",
    label: "Dépenses",
    icon: "💸",
  },
  {
    id: "stock",
    label: "Stock",
    icon: "📦",
  },
  {
    id: "rapports",
    label: "Rapports",
    icon: "📊",
  },
  {
    id: "journal",
    label: "Journal",
    icon: "📘",
  },
  {
    id: "nouveautes",
    label: "Nouveautés",
    icon: "✨",
  },
]

// ============================================================
// MENU — GESTION DE STOCK
// ============================================================

const stockMenu: MenuItem[] = [
  {
    id: "dashboard",
    label: "Tableau de bord",
    icon: "📊",
  },
  {
    id: "stock",
    label: "Stock",
    icon: "📦",
  },
  {
    id: "ventes",
    label: "Ventes",
    icon: "🛒",
  },
  {
    id: "clients",
    label: "Clients",
    icon: "👥",
  },
  {
    id: "factures",
    label: "Factures",
    icon: "🧾",
  },
  {
    id: "paiements",
    label: "Paiements",
    icon: "💳",
  },
  {
    id: "depenses",
    label: "Dépenses",
    icon: "💸",
  },
  {
    id: "rapports",
    label: "Rapports",
    icon: "📊",
  },
  {
    id: "journal",
    label: "Journal",
    icon: "📘",
  },
  {
    id: "nouveautes",
    label: "Nouveautés",
    icon: "✨",
  },
]

// ============================================================
// MENU — GÉNÉRAL
// ============================================================

const generalMenu: MenuItem[] = [
  {
    id: "dashboard",
    label: "Tableau de bord",
    icon: "📊",
  },
  {
    id: "clients",
    label: "Clients",
    icon: "👥",
  },
  {
    id: "stock",
    label: "Stock",
    icon: "📦",
  },
  {
    id: "ventes",
    label: "Ventes",
    icon: "🛒",
  },
  {
    id: "factures",
    label: "Factures",
    icon: "🧾",
  },
  {
    id: "paiements",
    label: "Paiements",
    icon: "💳",
  },
  {
    id: "depenses",
    label: "Dépenses",
    icon: "💸",
  },
  {
    id: "rapports",
    label: "Rapports",
    icon: "📊",
  },
  {
    id: "journal",
    label: "Journal",
    icon: "📘",
  },
  {
    id: "nouveautes",
    label: "Nouveautés",
    icon: "✨",
  },
]

// ============================================================
// MON ESPACE
// ============================================================

const accountMenu: MenuItem[] = [
  {
    id: "infos-etablissement",
    label: "Mon établissement",
    icon: "🏫",
  },
  {
    id: "succursales",
    label: "Mes succursales",
    icon: "🏢",
  },
  {
    id: "users",
    label: "Utilisateurs",
    icon: "👥",
  },
  {
    id: "roles-permissions",
    label: "Rôles & permissions",
    icon: "🔐",
  },
  {
    id: "dashboard-succursales",
    label: "Dashboard succursales",
    icon: "📊",
  },
  {
    id: "abonnement",
    label: "Mon abonnement",
    icon: "📦",
  },
  {
    id: "paiements-abonnement",
    label: "Payer / renouveler",
    icon: "💳",
  },
  {
    id: "recus",
    label: "Mes paiements & reçus",
    icon: "🧾",
  },
  {
    id: "achat-definitif",
    label: "Achat définitif",
    icon: "🔓",
  },
  {
    id: "parametres",
    label: "Paramètres",
    icon: "⚙️",
  },
]

// ============================================================
// CHOIX DU MENU SELON L'ACTIVITÉ
// ============================================================

function getActivityMenu(
  activity: string,
): MenuItem[] {
  const value =
    normalizeActivity(activity)

  if (
    value.includes("ecole") ||
    value.includes("scolaire") ||
    value.includes("enseignement")
  ) {
    return schoolMenu
  }

  if (
    value.includes("guest") ||
    value.includes("maison") ||
    value.includes("hotel") ||
    value.includes("hebergement")
  ) {
    return guestHouseMenu
  }

  if (
    value.includes("restaurant")
  ) {
    return restaurantMenu
  }

  if (
    value.includes("terrasse")
  ) {
    return terrasseMenu
  }

  if (
    value.includes("salle de fete") ||
    value.includes("salle fete")
  ) {
    return salleFeteMenu
  }

  if (
    value.includes("pharmacie")
  ) {
    return pharmacieMenu
  }

  if (
    value.includes("quincaillerie")
  ) {
    return quincaillerieMenu
  }

  if (
    value.includes("boutique")
  ) {
    return boutiqueMenu
  }

  if (
    value.includes("salon")
  ) {
    return salonMenu
  }

  if (
    value.includes("stock")
  ) {
    return stockMenu
  }

  return generalMenu
}

// ============================================================
// LABEL / ICÔNE ACTIVITÉ
// ============================================================

function getActivityDisplay(
  activity: string,
): {
  label: string
  icon: string
} {
  const value =
    normalizeActivity(activity)

  if (
    value.includes("ecole") ||
    value.includes("scolaire") ||
    value.includes("enseignement")
  ) {
    return {
      label: "Gestion École",
      icon: "🏫",
    }
  }

  if (
    value.includes("guest") ||
    value.includes("maison") ||
    value.includes("hotel") ||
    value.includes("hebergement")
  ) {
    return {
      label: "Maison d'hôtes",
      icon: "🏨",
    }
  }

  if (
    value.includes("restaurant")
  ) {
    return {
      label: "Gestion Restaurant",
      icon: "🍽️",
    }
  }

  if (
    value.includes("terrasse")
  ) {
    return {
      label: "Gestion Terrasse",
      icon: "🍻",
    }
  }

  if (
    value.includes("salle de fete") ||
    value.includes("salle fete")
  ) {
    return {
      label: "Gestion Salle de fête",
      icon: "🎉",
    }
  }

  if (
    value.includes("pharmacie")
  ) {
    return {
      label: "Gestion Pharmacie",
      icon: "💊",
    }
  }

  if (
    value.includes("quincaillerie")
  ) {
    return {
      label: "Gestion Quincaillerie",
      icon: "🔧",
    }
  }

  if (
    value.includes("boutique")
  ) {
    return {
      label: "Gestion Boutique",
      icon: "🛍️",
    }
  }

  if (
    value.includes("salon")
  ) {
    return {
      label: "Gestion Salon",
      icon: "💇",
    }
  }

  if (
    value.includes("stock")
  ) {
    return {
      label: "Gestion de stock",
      icon: "📦",
    }
  }

  return {
    label: "Gestion professionnelle",
    icon: "📊",
  }
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function ClientSidebar({
  activePage = "dashboard",
  establishmentName = "Mon établissement",
  activity = "Établissement",
  onNavigate,
  onLogout,
}: ClientSidebarProps) {
  const activityMenu =
    getActivityMenu(activity)

  const activityDisplay =
    getActivityDisplay(activity)

  const handleNavigate = (
    page: string,
  ) => {
    onNavigate?.(page)
  }

  return (
    <aside
      style={styles.sidebar}
      className="jm-client-sidebar"
    >
      {/* =====================================================
          LOGO
          ===================================================== */}

      <div style={styles.logoArea}>
        <div style={styles.logo}>
          JM
        </div>

        <div>
          <strong style={styles.brand}>
            JM GESTION
          </strong>

          <span style={styles.brandSub}>
            ESPACE CLIENT
          </span>
        </div>
      </div>

      {/* =====================================================
          ÉTABLISSEMENT
          ===================================================== */}

      <div style={styles.establishment}>
        <div
          style={
            styles.establishmentIcon
          }
        >
          {activityDisplay.icon}
        </div>

        <div
          style={
            styles.establishmentText
          }
        >
          <strong
            style={
              styles.establishmentName
            }
            title={establishmentName}
          >
            {establishmentName}
          </strong>

          <span
            style={
              styles.establishmentActivity
            }
          >
            {activityDisplay.label}
          </span>
        </div>
      </div>

      {/* =====================================================
          GESTION DE L'ACTIVITÉ
          ===================================================== */}

      <div style={styles.sectionTitle}>
        GESTION
      </div>

      <nav
        style={styles.navigation}
        aria-label="Gestion de l'activité"
      >
        {activityMenu.map(
          (item) => {
            const active =
              activePage === item.id

            return (
              <button
                key={item.id}
                type="button"
                aria-current={
                  active
                    ? "page"
                    : undefined
                }
                onClick={() =>
                  handleNavigate(
                    item.id,
                  )
                }
                style={{
                  ...styles.menuButton,
                  ...(active
                    ? styles.menuButtonActive
                    : {}),
                }}
              >
                <span
                  style={
                    styles.menuIcon
                  }
                  aria-hidden="true"
                >
                  {item.icon}
                </span>

                <span>
                  {item.label}
                </span>
              </button>
            )
          },
        )}
      </nav>

      {/* =====================================================
          MON ESPACE
          ===================================================== */}

      <div style={styles.accountSection}>
        <div style={styles.sectionTitle}>
          MON ESPACE
        </div>

        <nav
          style={
            styles.accountNavigation
          }
          aria-label="Mon espace"
        >
          {accountMenu.map(
            (item) => {
              const active =
                activePage === item.id

              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={
                    active
                      ? "page"
                      : undefined
                  }
                  onClick={() =>
                    handleNavigate(
                      item.id,
                    )
                  }
                  style={{
                    ...styles.menuButton,
                    ...styles.accountButton,
                    ...(active
                      ? styles.menuButtonActive
                      : {}),
                  }}
                >
                  <span
                    style={
                      styles.menuIcon
                    }
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>

                  <span>
                    {item.label}
                  </span>
                </button>
              )
            },
          )}
        </nav>
      </div>

      {/* =====================================================
          BAS
          ===================================================== */}

      <div style={styles.bottom}>
        <button
          type="button"
          style={styles.helpButton}
          onClick={() =>
            handleNavigate(
              "nouveautes",
            )
          }
        >
          <span
            aria-hidden="true"
          >
            💡
          </span>

          <span>
            Aide & nouveautés
          </span>
        </button>

        <button
          type="button"
          style={styles.logoutButton}
          onClick={onLogout}
        >
          <span
            aria-hidden="true"
          >
            ↪
          </span>

          <span>
            Déconnexion
          </span>
        </button>
      </div>
    </aside>
  )
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<
  string,
  CSSProperties
> = {
  sidebar: {
    width: 285,
    minHeight: "100vh",
    height: "100vh",
    position: "sticky",
    top: 0,
    display: "flex",
    flexDirection: "column",
    background:
      "linear-gradient(180deg,#111111 0%,#181818 70%,#241c08 100%)",
    color: WHITE,
    padding: 18,
    boxSizing: "border-box",
    overflowY: "auto",
    overflowX: "hidden",
    scrollbarWidth: "thin",
  },

  logoArea: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding:
      "5px 8px 20px",
    flexShrink: 0,
  },

  logo: {
    width: 45,
    height: 45,
    borderRadius: 13,
    display: "grid",
    placeItems: "center",
    background:
      "linear-gradient(135deg,#C9A227,#A77D08)",
    color: BLACK,
    fontWeight: 950,
    fontSize: 17,
    boxShadow:
      "0 8px 20px rgba(201,162,39,.20)",
    flexShrink: 0,
  },

  brand: {
    display: "block",
    fontSize: 16,
    letterSpacing: ".3px",
  },

  brandSub: {
    display: "block",
    marginTop: 3,
    fontSize: 9,
    color: GOLD,
    fontWeight: 800,
    letterSpacing: 1,
  },

  establishment: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: 12,
    marginBottom: 15,
    borderRadius: 14,
    background:
      "rgba(255,255,255,.07)",
    border:
      "1px solid rgba(255,255,255,.09)",
    flexShrink: 0,
  },

  establishmentIcon: {
    width: 36,
    height: 36,
    flexShrink: 0,
    display: "grid",
    placeItems: "center",
    borderRadius: 10,
    background:
      "rgba(201,162,39,.14)",
    fontSize: 19,
  },

  establishmentText: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    overflow: "hidden",
    minWidth: 0,
  },

  establishmentName: {
    display: "block",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: 13,
  },

  establishmentActivity: {
    display: "block",
    color: "#C9A227",
    fontSize: 10.5,
    fontWeight: 700,
  },

  navigation: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    minHeight: 0,
    paddingRight: 3,
  },

  accountSection: {
    marginTop: 15,
    paddingTop: 13,
    borderTop:
      "1px solid rgba(255,255,255,.10)",
    flexShrink: 0,
  },

  accountNavigation: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },

  sectionTitle: {
    padding:
      "4px 9px 8px",
    color: GOLD,
    fontSize: 9,
    fontWeight: 950,
    letterSpacing: 1.2,
    flexShrink: 0,
  },

  menuButton: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding:
      "10px 11px",
    border: "none",
    borderRadius: 11,
    background:
      "transparent",
    color: "#D1D5DB",
    textAlign: "left",
    cursor: "pointer",
    fontSize: 12.5,
    lineHeight: 1.25,
    transition:
      "background .18s ease, color .18s ease, transform .18s ease",
    flexShrink: 0,
  },

  accountButton: {
    color: "#BFC3CA",
  },

  menuButtonActive: {
    background:
      "linear-gradient(135deg,#C9A227,#B88D18)",
    color: BLACK,
    fontWeight: 850,
    boxShadow:
      "0 7px 18px rgba(201,162,39,.16)",
  },

  menuIcon: {
    width: 24,
    minWidth: 24,
    flexShrink: 0,
    textAlign: "center",
    fontSize: 16,
  },

  bottom: {
    borderTop:
      "1px solid rgba(255,255,255,.1)",
    marginTop: 12,
    paddingTop: 12,
    display: "flex",
    flexDirection: "column",
    gap: 7,
    flexShrink: 0,
  },

  helpButton: {
    border: "none",
    background:
      "transparent",
    color: "#D1D5DB",
    padding: 10,
    borderRadius: 10,
    textAlign: "left",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    gap: 10,
    fontSize: 12.5,
  },

  logoutButton: {
    border: "none",
    background: RED,
    color: WHITE,
    padding: 11,
    borderRadius: 10,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    gap: 10,
    fontWeight: 750,
    fontSize: 12.5,
  },
}