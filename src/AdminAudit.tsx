import { type CSSProperties } from "react"

const activities = [
  {
    date: "—",
    user: "Système",
    action: "Aucune activité enregistrée",
    module: "Plateforme",
    status: "Information",
  },
]

export default function AdminAudit() {
  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1>Audit global</h1>

          <p>
            Consultez les activités importantes de la plateforme.
          </p>
        </div>

        <button style={styles.button}>
          Exporter
        </button>
      </header>

      <div style={styles.filters}>
        <input
          style={styles.input}
          placeholder="Rechercher une activité..."
        />

        <select style={styles.select}>
          <option>Tous les modules</option>
          <option>Clients</option>
          <option>Paiements</option>
          <option>Abonnements</option>
          <option>Établissements</option>
        </select>
      </div>

      <div style={styles.tableCard}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Date</th>
              <th style={styles.th}>Utilisateur</th>
              <th style={styles.th}>Action</th>
              <th style={styles.th}>Module</th>
              <th style={styles.th}>Statut</th>
            </tr>
          </thead>

          <tbody>
            {activities.map((activity, index) => (
              <tr key={index}>
                <td style={styles.td}>
                  {activity.date}
                </td>

                <td style={styles.td}>
                  {activity.user}
                </td>

                <td style={styles.td}>
                  {activity.action}
                </td>

                <td style={styles.td}>
                  {activity.module}
                </td>

                <td style={styles.td}>
                  {activity.status}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },

  button: {
    background: "#111",
    color: "#fff",
    border: "none",
    padding: "12px 17px",
    borderRadius: 10,
    fontWeight: 800,
    cursor: "pointer",
  },

  filters: {
    display: "flex",
    gap: 12,
    margin: "22px 0",
  },

  input: {
    flex: 1,
    padding: 12,
    border: "1px solid #D1D5DB",
    borderRadius: 10,
  },

  select: {
    minWidth: 200,
    padding: 12,
    border: "1px solid #D1D5DB",
    borderRadius: 10,
    background: "#fff",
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
}