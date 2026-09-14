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

const menu: MenuItem[] = [
  {
    id: "client-espace",
    label: "Mon espace",
    icon: "👤",
  },
  {
    id: "infos-etablissement",
    label: "Établissement",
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
    id: "nouveautes",
    label: "Nouveautés",
    icon: "✨",
  },
  {
    id: "abonnement",
    label: "Mon abonnement",
    icon: "📦",
  },
  {
    id: "paiements-client",
    label: "Mes paiements",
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

export default function ClientSidebar({
  activePage = "client-espace",
  establishmentName = "Mon établissement",
  activity = "Établissement",
  onNavigate,
  onLogout,
}: ClientSidebarProps) {
  return (
    <aside style={styles.sidebar}>
      <div style={styles.logoArea}>
        <div style={styles.logo}>JM</div>

        <div>
          <strong style={styles.brand}>
            JM GESTION
          </strong>

          <span style={styles.brandSub}>
            ESPACE CLIENT
          </span>
        </div>
      </div>

      <div style={styles.establishment}>
        <div style={styles.establishmentIcon}>🏢</div>

        <div style={styles.establishmentText}>
          <strong>{establishmentName}</strong>
          <span>{activity}</span>
        </div>
      </div>

      <nav style={styles.navigation}>
        {menu.map((item) => {
          const active = activePage === item.id

          return (
            <button
              key={item.id}
              onClick={() => onNavigate?.(item.id)}
              style={{
                ...styles.menuButton,
                ...(active ? styles.menuButtonActive : {}),
              }}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div style={styles.bottom}>
        <button
          style={styles.helpButton}
          onClick={() => onNavigate?.("nouveautes")}
        >
          <span>💡</span>
          <span>Aide & nouveautés</span>
        </button>

        <button
          style={styles.logoutButton}
          onClick={onLogout}
        >
          <span>↪</span>
          <span>Déconnexion</span>
        </button>
      </div>
    </aside>
  )
}

const styles: Record<string, CSSProperties> = {
  sidebar: {
    width: 270,
    minHeight: "100vh",
    position: "sticky",
    top: 0,
    display: "flex",
    flexDirection: "column",
    background:
      "linear-gradient(180deg, #111111 0%, #181818 72%, #271f08 100%)",
    color: WHITE,
    padding: 18,
    boxSizing: "border-box",
  },

  logoArea: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "5px 8px 22px",
  },

  logo: {
    width: 45,
    height: 45,
    borderRadius: 13,
    display: "grid",
    placeItems: "center",
    background: GOLD,
    color: BLACK,
    fontWeight: 950,
    fontSize: 17,
  },

  brand: {
    display: "block",
    fontSize: 16,
  },

  brandSub: {
    display: "block",
    marginTop: 2,
    fontSize: 9,
    color: GOLD,
    fontWeight: 800,
    letterSpacing: 1,
  },

  establishment: {
    display: "flex",
    gap: 10,
    padding: 12,
    marginBottom: 14,
    borderRadius: 14,
    background: "rgba(255,255,255,.07)",
    border: "1px solid rgba(255,255,255,.09)",
  },

  establishmentIcon: {
    fontSize: 22,
  },

  establishmentText: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
    overflow: "hidden",
  },

  navigation: {
    display: "flex",
    flexDirection: "column",
    gap: 5,
    flex: 1,
    overflowY: "auto",
  },

  menuButton: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: 11,
    padding: "11px 12px",
    border: "none",
    borderRadius: 11,
    background: "transparent",
    color: "#D1D5DB",
    textAlign: "left",
    cursor: "pointer",
    fontSize: 13,
  },

  menuButtonActive: {
    background: GOLD,
    color: BLACK,
    fontWeight: 800,
  },

  bottom: {
    borderTop: "1px solid rgba(255,255,255,.1)",
    marginTop: 12,
    paddingTop: 12,
    display: "flex",
    flexDirection: "column",
    gap: 7,
  },

  helpButton: {
    border: "none",
    background: "transparent",
    color: "#D1D5DB",
    padding: 11,
    textAlign: "left",
    cursor: "pointer",
    display: "flex",
    gap: 10,
  },

  logoutButton: {
    border: "none",
    background: RED,
    color: WHITE,
    padding: 11,
    borderRadius: 10,
    cursor: "pointer",
    display: "flex",
    gap: 10,
    fontWeight: 700,
  },
}