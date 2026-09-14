import { type CSSProperties } from "react"

type ClientDashboardProps = {
  establishmentName?: string
  activity?: string
  responsibleName?: string
  subscriptionStatus?: string
  expirationDate?: string
  onNavigate?: (page: string) => void
}

const GOLD = "#C9A227"
const BLACK = "#111111"
const RED = "#C62828"
const WHITE = "#FFFFFF"
const GRAY = "#6B7280"
const BORDER = "#E5E7EB"

export default function ClientDashboard({
  establishmentName = "Mon établissement",
  activity = "Établissement",
  responsibleName = "Responsable",
  subscriptionStatus = "Actif",
  expirationDate = "Non définie",
  onNavigate,
}: ClientDashboardProps) {
  const go = (page: string) => {
    onNavigate?.(page)
  }

  return (
    <div style={styles.page}>
      <div style={styles.hero}>
        <div>
          <div style={styles.badge}>JM GESTION</div>

          <h1 style={styles.title}>
            Bonjour, {responsibleName} 👋
          </h1>

          <p style={styles.subtitle}>
            Bienvenue dans l'espace de gestion de votre établissement.
          </p>

          <div style={styles.establishment}>
            <strong>{establishmentName}</strong>
            <span>{activity}</span>
          </div>
        </div>

        <div style={styles.subscriptionCard}>
          <span style={styles.subscriptionLabel}>
            ABONNEMENT
          </span>

          <strong style={styles.subscriptionStatus}>
            {subscriptionStatus}
          </strong>

          <span style={styles.subscriptionDate}>
            Expiration : {expirationDate}
          </span>

          <button
            style={styles.goldButton}
            onClick={() => go("abonnement")}
          >
            Gérer mon abonnement
          </button>
        </div>
      </div>

      <section style={styles.statsGrid}>
        <StatCard
          icon="🏢"
          title="Établissement"
          value="1"
          description="Établissement actif"
        />

        <StatCard
          icon="👥"
          title="Utilisateurs"
          value="0"
          description="Utilisateurs enregistrés"
        />

        <StatCard
          icon="🏬"
          title="Succursales"
          value="0"
          description="Succursales actives"
        />

        <StatCard
          icon="💳"
          title="Abonnement"
          value={subscriptionStatus}
          description={`Expiration : ${expirationDate}`}
          danger={subscriptionStatus !== "Actif"}
        />
      </section>

      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              Accès rapides
            </h2>

            <p style={styles.sectionDescription}>
              Retrouvez rapidement les fonctions principales.
            </p>
          </div>
        </div>

        <div style={styles.actionsGrid}>
          <ActionCard
            icon="🏫"
            title="Mon établissement"
            description="Consulter les informations"
            onClick={() => go("infos-etablissement")}
          />

          <ActionCard
            icon="👥"
            title="Utilisateurs"
            description="Gérer les utilisateurs"
            onClick={() => go("users")}
          />

          <ActionCard
            icon="🏢"
            title="Succursales"
            description="Gérer vos succursales"
            onClick={() => go("succursales")}
          />

          <ActionCard
            icon="✨"
            title="Nouveautés"
            description="Découvrir les nouveautés"
            onClick={() => go("nouveautes")}
          />

          <ActionCard
            icon="💳"
            title="Abonnement"
            description="Consulter votre abonnement"
            onClick={() => go("abonnement")}
          />

          <ActionCard
            icon="🧾"
            title="Mes paiements"
            description="Voir les paiements"
            onClick={() => go("paiements-client")}
          />

          <ActionCard
            icon="🔓"
            title="Achat définitif"
            description="Licence permanente"
            onClick={() => go("achat-definitif")}
          />

          <ActionCard
            icon="⚙️"
            title="Paramètres"
            description="Configurer votre espace"
            onClick={() => go("parametres")}
          />
        </div>
      </section>

      <section style={styles.infoCard}>
        <div style={styles.infoIcon}>💡</div>

        <div>
          <h3 style={styles.infoTitle}>
            Votre espace professionnel
          </h3>

          <p style={styles.infoText}>
            JM GESTION centralise la gestion de votre établissement.
            Les fonctionnalités disponibles dépendent de votre activité
            et de vos modules activés.
          </p>
        </div>
      </section>
    </div>
  )
}

function StatCard({
  icon,
  title,
  value,
  description,
  danger = false,
}: {
  icon: string
  title: string
  value: string
  description: string
  danger?: boolean
}) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statIcon}>{icon}</div>

      <div style={styles.statContent}>
        <span style={styles.statTitle}>{title}</span>

        <strong
          style={{
            ...styles.statValue,
            color: danger ? RED : BLACK,
          }}
        >
          {value}
        </strong>

        <span style={styles.statDescription}>
          {description}
        </span>
      </div>
    </div>
  )
}

function ActionCard({
  icon,
  title,
  description,
  onClick,
}: {
  icon: string
  title: string
  description: string
  onClick: () => void
}) {
  return (
    <button style={styles.actionCard} onClick={onClick}>
      <span style={styles.actionIcon}>{icon}</span>

      <span style={styles.actionContent}>
        <strong>{title}</strong>
        <small>{description}</small>
      </span>

      <span style={styles.arrow}>›</span>
    </button>
  )
}

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100%",
    padding: 24,
    background:
      "linear-gradient(135deg, #f7f4ea 0%, #f8f9fb 45%, #fff 100%)",
  },

  hero: {
    display: "flex",
    justifyContent: "space-between",
    gap: 24,
    padding: 28,
    borderRadius: 24,
    background:
      "linear-gradient(135deg, #111111 0%, #252525 65%, #3a2e09 100%)",
    color: WHITE,
    boxShadow: "0 18px 45px rgba(0,0,0,.16)",
  },

  badge: {
    display: "inline-block",
    padding: "6px 12px",
    borderRadius: 999,
    background: GOLD,
    color: BLACK,
    fontWeight: 800,
    fontSize: 12,
  },

  title: {
    margin: "16px 0 8px",
    fontSize: 30,
  },

  subtitle: {
    margin: 0,
    color: "#D1D5DB",
  },

  establishment: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    marginTop: 20,
  },

  subscriptionCard: {
    minWidth: 250,
    padding: 20,
    borderRadius: 18,
    background: "rgba(255,255,255,.08)",
    border: "1px solid rgba(255,255,255,.15)",
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },

  subscriptionLabel: {
    fontSize: 11,
    color: GOLD,
    fontWeight: 800,
  },

  subscriptionStatus: {
    fontSize: 22,
  },

  subscriptionDate: {
    color: "#D1D5DB",
    fontSize: 13,
  },

  goldButton: {
    marginTop: 10,
    padding: "11px 14px",
    border: "none",
    borderRadius: 10,
    background: GOLD,
    color: BLACK,
    fontWeight: 800,
    cursor: "pointer",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0,1fr))",
    gap: 16,
    marginTop: 20,
  },

  statCard: {
    display: "flex",
    gap: 14,
    padding: 20,
    borderRadius: 18,
    background: WHITE,
    border: `1px solid ${BORDER}`,
    boxShadow: "0 8px 25px rgba(0,0,0,.06)",
  },

  statIcon: {
    width: 48,
    height: 48,
    display: "grid",
    placeItems: "center",
    borderRadius: 14,
    background: "#FBF6E6",
    fontSize: 24,
  },

  statContent: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },

  statTitle: {
    color: GRAY,
    fontSize: 12,
    fontWeight: 700,
  },

  statValue: {
    fontSize: 21,
  },

  statDescription: {
    color: GRAY,
    fontSize: 11,
  },

  section: {
    marginTop: 28,
  },

  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    marginBottom: 14,
  },

  sectionTitle: {
    margin: 0,
    fontSize: 21,
  },

  sectionDescription: {
    margin: "5px 0 0",
    color: GRAY,
  },

  actionsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0,1fr))",
    gap: 14,
  },

  actionCard: {
    display: "flex",
    alignItems: "center",
    gap: 13,
    padding: 18,
    borderRadius: 16,
    border: `1px solid ${BORDER}`,
    background: WHITE,
    cursor: "pointer",
    textAlign: "left",
    boxShadow: "0 6px 20px rgba(0,0,0,.05)",
  },

  actionIcon: {
    fontSize: 25,
  },

  actionContent: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    flex: 1,
  },

  arrow: {
    color: GOLD,
    fontSize: 25,
    fontWeight: 900,
  },

  infoCard: {
    display: "flex",
    gap: 16,
    marginTop: 24,
    padding: 20,
    borderRadius: 18,
    background: WHITE,
    borderLeft: `5px solid ${RED}`,
    boxShadow: "0 8px 25px rgba(0,0,0,.06)",
  },

  infoIcon: {
    fontSize: 25,
  },

  infoTitle: {
    margin: "0 0 5px",
  },

  infoText: {
    margin: 0,
    color: GRAY,
    lineHeight: 1.6,
  },
}