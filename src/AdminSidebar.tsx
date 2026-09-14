import { type CSSProperties } from "react"

type AdminSidebarProps = {
  activePage?: string
  onNavigate?: (page: string) => void
  onLogout?: () => void
}

const GOLD = "#C9A227"
const RED = "#C62828"

const menu = [
  ["admin-dashboard", "📊", "Tableau de bord"],
  ["admin-clients", "👥", "Clients"],
  ["admin-etablissements", "🏢", "Établissements"],
  ["admin-abonnements", "📦", "Abonnements"],
  ["admin-paiements", "💳", "Paiements"],
  ["admin-succursales", "🏬", "Succursales"],
  ["admin-nouveautes", "✨", "Nouveautés"],
  ["admin-annonces", "📢", "Annonces"],
  ["admin-audit", "🔎", "Audit global"],
  ["admin-versions", "📝", "Versions"],
  ["admin-parametres", "⚙️", "Paramètres"],
] as const

export default function AdminSidebar({
  activePage = "admin-dashboard",
  onNavigate,
  onLogout,
}: AdminSidebarProps) {
  return (
    <aside style={styles.sidebar}>
      <div style={styles.logoArea}>
        <div style={styles.logo}>JM</div>

        <div>
          <strong>JM DIGITAL</strong>
          <span style={styles.small}>
            CONCEPTEUR
          </span>
        </div>
      </div>

      <div style={styles.adminBadge}>
        🔐 SUPER ADMIN
      </div>

      <nav style={styles.nav}>
        {menu.map(([id, icon, label]) => (
          <button
            key={id}
            onClick={() => onNavigate?.(id)}
            style={{
              ...styles.button,
              ...(activePage === id
                ? styles.active
                : {}),
            }}
          >
            <span>{icon}</span>
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div style={styles.footer}>
        <button
          style={styles.siteButton}
          onClick={() => onNavigate?.("client-espace")}
        >
          ↗ Voir espace client
        </button>

        <button
          style={styles.logout}
          onClick={onLogout}
        >
          ↪ Déconnexion
        </button>
      </div>
    </aside>
  )
}

const styles: Record<string, CSSProperties> = {
  sidebar: {
    width: 270,
    minHeight: "100vh",
    boxSizing: "border-box",
    padding: 18,
    display: "flex",
    flexDirection: "column",
    background:
      "linear-gradient(180deg,#0D0D0D,#181818,#2b2105)",
    color: "#fff",
  },

  logoArea: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "5px 7px 18px",
  },

  logo: {
    width: 45,
    height: 45,
    borderRadius: 13,
    display: "grid",
    placeItems: "center",
    background: GOLD,
    color: "#111",
    fontWeight: 950,
  },

  small: {
    display: "block",
    color: GOLD,
    fontSize: 9,
    marginTop: 3,
    fontWeight: 900,
    letterSpacing: 1,
  },

  adminBadge: {
    padding: 11,
    borderRadius: 11,
    background: "rgba(198,40,40,.16)",
    color: "#FFB4B4",
    fontSize: 11,
    fontWeight: 800,
    marginBottom: 13,
  },

  nav: {
    display: "flex",
    flexDirection: "column",
    gap: 5,
    flex: 1,
    overflowY: "auto",
  },

  button: {
    border: "none",
    background: "transparent",
    color: "#D1D5DB",
    borderRadius: 10,
    padding: "11px 12px",
    display: "flex",
    alignItems: "center",
    gap: 11,
    textAlign: "left",
    cursor: "pointer",
    fontSize: 13,
  },

  active: {
    background: GOLD,
    color: "#111",
    fontWeight: 800,
  },

  footer: {
    borderTop: "1px solid rgba(255,255,255,.1)",
    paddingTop: 12,
    display: "flex",
    flexDirection: "column",
    gap: 7,
  },

  siteButton: {
    border: "none",
    background: "transparent",
    color: "#D1D5DB",
    padding: 10,
    textAlign: "left",
    cursor: "pointer",
  },

  logout: {
    border: "none",
    borderRadius: 10,
    background: RED,
    color: "#fff",
    padding: 11,
    cursor: "pointer",
    fontWeight: 800,
  },
}