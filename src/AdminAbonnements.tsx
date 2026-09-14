import { type CSSProperties } from "react"

const subscriptions = [
  {
    client: "Client exemple",
    plan: "Professionnel",
    debut: "—",
    expiration: "—",
    statut: "Actif",
  },
]

export default function AdminAbonnements() {
  return (
    <div style={styles.page}>
      <h1>Abonnements</h1>

      <p style={styles.description}>
        Gestion des abonnements des clients JM GESTION.
      </p>

      <div style={styles.cards}>
        <Card icon="🟢" title="Actifs" value="0" />
        <Card icon="⏰" title="Expirent bientôt" value="0" />
        <Card icon="🔴" title="Expirés" value="0" />
      </div>

      <div style={styles.tableCard}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Client</th>
              <th style={styles.th}>Plan</th>
              <th style={styles.th}>Début</th>
              <th style={styles.th}>Expiration</th>
              <th style={styles.th}>Statut</th>
            </tr>
          </thead>

          <tbody>
            {subscriptions.map((item) => (
              <tr key={item.client}>
                <td style={styles.td}>{item.client}</td>
                <td style={styles.td}>{item.plan}</td>
                <td style={styles.td}>{item.debut}</td>
                <td style={styles.td}>{item.expiration}</td>
                <td style={styles.td}>
                  <span style={styles.status}>
                    {item.statut}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Card({
  icon,
  title,
  value,
}: {
  icon: string
  title: string
  value: string
}) {
  return (
    <div style={styles.card}>
      <span>{icon}</span>
      <div>
        <small>{title}</small>
        <strong>{value}</strong>
      </div>
    </div>
  )
}

const styles: Record<string, CSSProperties> = {
  page: {
    padding: 25,
    minHeight: "100%",
    background: "#F7F8FA",
  },

  description: {
    color: "#6B7280",
  },

  cards: {
    display: "grid",
    gridTemplateColumns: "repeat(3,1fr)",
    gap: 15,
    margin: "22px 0",
  },

  card: {
    background: "#fff",
    border: "1px solid #E5E7EB",
    borderRadius: 16,
    padding: 20,
    display: "flex",
    gap: 14,
    alignItems: "center",
    fontSize: 24,
  },

  tableCard: {
    overflow: "auto",
    background: "#fff",
    borderRadius: 17,
    border: "1px solid #E5E7EB",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
  },

  th: {
    padding: 14,
    background: "#111",
    color: "#fff",
    textAlign: "left",
  },

  td: {
    padding: 14,
    borderBottom: "1px solid #E5E7EB",
  },

  status: {
    color: "#16803C",
    fontWeight: 700,
  },
}