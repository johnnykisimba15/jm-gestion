import { type CSSProperties } from "react"

const establishments = [
  {
    nom: "Établissement exemple",
    activite: "École",
    ville: "Likasi",
    responsable: "Responsable",
    statut: "Actif",
  },
  {
    nom: "Maison exemple",
    activite: "Maison d'hôtes",
    ville: "Lubumbashi",
    responsable: "Responsable",
    statut: "Actif",
  },
]

export default function AdminEtablissements() {
  return (
    <div style={styles.page}>
      <header>
        <h1>Établissements</h1>
        <p style={styles.description}>
          Vue globale des établissements enregistrés.
        </p>
      </header>

      <div style={styles.cards}>
        <Card icon="🏢" label="Total" value="0" />
        <Card icon="🟢" label="Actifs" value="0" />
        <Card icon="⏸️" label="Suspendus" value="0" />
      </div>

      <div style={styles.tableCard}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Établissement</th>
              <th style={styles.th}>Activité</th>
              <th style={styles.th}>Ville</th>
              <th style={styles.th}>Responsable</th>
              <th style={styles.th}>Statut</th>
            </tr>
          </thead>

          <tbody>
            {establishments.map((item) => (
              <tr key={item.nom}>
                <td style={styles.td}>
                  <strong>{item.nom}</strong>
                </td>
                <td style={styles.td}>
                  {item.activite}
                </td>
                <td style={styles.td}>
                  {item.ville}
                </td>
                <td style={styles.td}>
                  {item.responsable}
                </td>
                <td style={styles.td}>
                  <span style={styles.active}>
                    ● {item.statut}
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
  label,
  value,
}: {
  icon: string
  label: string
  value: string
}) {
  return (
    <div style={styles.card}>
      <span>{icon}</span>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
      </div>
    </div>
  )
}

const styles: Record<string, CSSProperties> = {
  page: {
    padding: 25,
    background: "#F7F8FA",
    minHeight: "100%",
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
    padding: 20,
    borderRadius: 16,
    background: "#fff",
    border: "1px solid #E5E7EB",
    display: "flex",
    gap: 14,
    alignItems: "center",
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

  active: {
    color: "#16803C",
    fontWeight: 700,
  },
}