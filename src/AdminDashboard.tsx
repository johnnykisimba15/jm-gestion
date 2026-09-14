import { type CSSProperties } from "react"

type AdminDashboardProps = {
  onNavigate?: (page: string) => void
}

export default function AdminDashboard({
  onNavigate,
}: AdminDashboardProps) {
  return (
    <div style={styles.page}>
      <header style={styles.hero}>
        <div>
          <span style={styles.badge}>
            JM DIGITAL
          </span>

          <h1 style={styles.title}>
            Tableau de bord concepteur
          </h1>

          <p style={styles.subtitle}>
            Vue globale de la plateforme JM GESTION.
          </p>
        </div>

        <div style={styles.logo}>
          JM
        </div>
      </header>

      <div style={styles.stats}>
        <Stat
          icon="🏢"
          label="Établissements"
          value="0"
        />

        <Stat
          icon="👥"
          label="Utilisateurs"
          value="0"
        />

        <Stat
          icon="💳"
          label="Abonnements actifs"
          value="0"
        />

        <Stat
          icon="💰"
          label="Paiements"
          value="0"
        />

        <Stat
          icon="⏰"
          label="Expirations proches"
          value="0"
          danger
        />
      </div>

      <div style={styles.grid}>
        <section style={styles.card}>
          <h2 style={styles.cardTitle}>
            Administration
          </h2>

          <p style={styles.description}>
            Gérez les principaux éléments de la plateforme.
          </p>

          <div style={styles.actions}>
            <Action
              icon="👥"
              title="Clients"
              onClick={() => onNavigate?.("admin-clients")}
            />

            <Action
              icon="🏢"
              title="Établissements"
              onClick={() =>
                onNavigate?.("admin-etablissements")
              }
            />

            <Action
              icon="📦"
              title="Abonnements"
              onClick={() =>
                onNavigate?.("admin-abonnements")
              }
            />

            <Action
              icon="💳"
              title="Paiements"
              onClick={() =>
                onNavigate?.("admin-paiements")
              }
            />
          </div>
        </section>

        <section style={styles.card}>
          <h2 style={styles.cardTitle}>
            Plateforme
          </h2>

          <p style={styles.description}>
            Administration technique et communication.
          </p>

          <div style={styles.actions}>
            <Action
              icon="✨"
              title="Nouveautés"
              onClick={() =>
                onNavigate?.("admin-nouveautes")
              }
            />

            <Action
              icon="📢"
              title="Annonces"
              onClick={() =>
                onNavigate?.("admin-annonces")
              }
            />

            <Action
              icon="📝"
              title="Versions"
              onClick={() =>
                onNavigate?.("admin-versions")
              }
            />

            <Action
              icon="🔎"
              title="Audit"
              onClick={() => onNavigate?.("admin-audit")}
            />
          </div>
        </section>
      </div>

      <section style={styles.notice}>
        <span style={styles.noticeIcon}>🔐</span>

        <div>
          <strong>
            Espace réservé au concepteur
          </strong>

          <p>
            Cet espace doit être protégé par un rôle
            <strong> super_admin </strong>
            dans Supabase. L'interface seule ne constitue
            pas une protection suffisante.
          </p>
        </div>
      </section>
    </div>
  )
}

function Stat({
  icon,
  label,
  value,
  danger = false,
}: {
  icon: string
  label: string
  value: string
  danger?: boolean
}) {
  return (
    <div style={styles.stat}>
      <span style={styles.statIcon}>{icon}</span>

      <div>
        <span style={styles.statLabel}>
          {label}
        </span>

        <strong
          style={{
            ...styles.statValue,
            color: danger ? "#C62828" : "#111111",
          }}
        >
          {value}
        </strong>
      </div>
    </div>
  )
}

function Action({
  icon,
  title,
  onClick,
}: {
  icon: string
  title: string
  onClick: () => void
}) {
  return (
    <button style={styles.action} onClick={onClick}>
      <span>{icon}</span>
      <strong>{title}</strong>
      <span style={styles.arrow}>›</span>
    </button>
  )
}

const styles: Record<string, CSSProperties> = {
  page: {
    padding: 25,
    minHeight: "100%",
    background:
      "linear-gradient(135deg,#f7f4e9,#f7f8fa,#ffffff)",
  },

  hero: {
    padding: 28,
    borderRadius: 24,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    background:
      "linear-gradient(135deg,#111111,#201b0d,#4a3505)",
    color: "#fff",
    boxShadow: "0 18px 45px rgba(0,0,0,.15)",
  },

  badge: {
    color: "#111",
    background: "#C9A227",
    padding: "6px 12px",
    borderRadius: 999,
    fontWeight: 900,
    fontSize: 11,
  },

  title: {
    margin: "16px 0 7px",
    fontSize: 29,
  },

  subtitle: {
    margin: 0,
    color: "#D1D5DB",
  },

  logo: {
    width: 65,
    height: 65,
    borderRadius: 18,
    background: "#C9A227",
    color: "#111",
    display: "grid",
    placeItems: "center",
    fontWeight: 950,
    fontSize: 22,
  },

  stats: {
    display: "grid",
    gridTemplateColumns: "repeat(5,minmax(0,1fr))",
    gap: 13,
    marginTop: 20,
  },

  stat: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: 18,
    borderRadius: 17,
    background: "#fff",
    border: "1px solid #E5E7EB",
    boxShadow: "0 7px 22px rgba(0,0,0,.05)",
  },

  statIcon: {
    fontSize: 25,
  },

  statLabel: {
    display: "block",
    color: "#6B7280",
    fontSize: 11,
  },

  statValue: {
    display: "block",
    marginTop: 4,
    fontSize: 22,
  },

  grid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 18,
    marginTop: 22,
  },

  card: {
    padding: 22,
    borderRadius: 20,
    background: "#fff",
    border: "1px solid #E5E7EB",
  },

  cardTitle: {
    margin: 0,
  },

  description: {
    margin: "5px 0 17px",
    color: "#6B7280",
  },

  actions: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 10,
  },

  action: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    border: "1px solid #E5E7EB",
    background: "#FAFAFA",
    borderRadius: 12,
    padding: 14,
    cursor: "pointer",
    textAlign: "left",
  },

  arrow: {
    marginLeft: "auto",
    color: "#C9A227",
    fontSize: 22,
  },

  notice: {
    display: "flex",
    gap: 14,
    marginTop: 20,
    padding: 19,
    borderRadius: 17,
    background: "#FEF2F2",
    borderLeft: "5px solid #C62828",
  },

  noticeIcon: {
    fontSize: 24,
  },
}