import { type CSSProperties } from "react"

const payments = [
  {
    reference: "—",
    client: "Client exemple",
    montant: "—",
    devise: "CDF",
    date: "—",
    statut: "En attente",
  },
]

export default function AdminPaiements() {
  return (
    <div style={styles.page}>
      <h1>Paiements</h1>

      <p style={styles.description}>
        Suivi global des paiements des clients.
      </p>

      <div style={styles.summary}>
        <Summary
          icon="💰"
          title="Total reçu"
          value="0 CDF"
        />

        <Summary
          icon="⏳"
          title="En attente"
          value="0 CDF"
        />

        <Summary
          icon="❌"
          title="Échecs"
          value="0"
        />
      </div>

      <div style={styles.tableCard}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Référence</th>
              <th style={styles.th}>Client</th>
              <th style={styles.th}>Montant</th>
              <th style={styles.th}>Date</th>
              <th style={styles.th}>Statut</th>
            </tr>
          </thead>

          <tbody>
            {payments.map((payment) => (
              <tr key={payment.reference}>
                <td style={styles.td}>
                  {payment.reference}
                </td>

                <td style={styles.td}>
                  {payment.client}
                </td>

                <td style={styles.td}>
                  {payment.montant} {payment.devise}
                </td>

                <td style={styles.td}>
                  {payment.date}
                </td>

                <td style={styles.td}>
                  <span style={styles.pending}>
                    {payment.statut}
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

function Summary({
  icon,
  title,
  value,
}: {
  icon: string
  title: string
  value: string
}) {
  return (
    <div style={styles.summaryCard}>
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

  summary: {
    display: "grid",
    gridTemplateColumns: "repeat(3,1fr)",
    gap: 15,
    margin: "22px 0",
  },

  summaryCard: {
    padding: 20,
    background: "#fff",
    borderRadius: 16,
    border: "1px solid #E5E7EB",
    display: "flex",
    alignItems: "center",
    gap: 14,
    fontSize: 25,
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

  pending: {
    color: "#B45309",
    fontWeight: 700,
  },
}