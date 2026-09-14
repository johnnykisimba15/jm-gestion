import { useState, type CSSProperties } from "react"

type Client = {
  id: number
  nom: string
  activite: string
  ville: string
  statut: string
}

const clients: Client[] = [
  {
    id: 1,
    nom: "Exemple établissement",
    activite: "École",
    ville: "Likasi",
    statut: "Actif",
  },
]

export default function AdminClients() {
  const [search, setSearch] = useState("")

  const filtered = clients.filter((client) =>
    `${client.nom} ${client.activite} ${client.ville}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  )

  return (
    <div style={styles.page}>
      <Header
        title="Clients"
        description="Gérez les clients de JM GESTION."
      />

      <div style={styles.toolbar}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher un client..."
          style={styles.input}
        />

        <button style={styles.button}>
          + Nouveau client
        </button>
      </div>

      <div style={styles.tableCard}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Client</th>
              <th style={styles.th}>Activité</th>
              <th style={styles.th}>Ville</th>
              <th style={styles.th}>Statut</th>
              <th style={styles.th}>Action</th>
            </tr>
          </thead>

          <tbody>
            {filtered.map((client) => (
              <tr key={client.id}>
                <td style={styles.td}>
                  <strong>{client.nom}</strong>
                </td>

                <td style={styles.td}>
                  {client.activite}
                </td>

                <td style={styles.td}>
                  {client.ville}
                </td>

                <td style={styles.td}>
                  <Status text={client.statut} />
                </td>

                <td style={styles.td}>
                  <button style={styles.smallButton}>
                    Voir
                  </button>
                </td>
              </tr>
            ))}

            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} style={styles.empty}>
                  Aucun client trouvé.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Header({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <header style={styles.header}>
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </header>
  )
}

function Status({ text }: { text: string }) {
  return (
    <span style={styles.status}>
      ● {text}
    </span>
  )
}

const styles: Record<string, CSSProperties> = {
  page: {
    padding: 25,
    minHeight: "100%",
    background: "#F7F8FA",
  },

  header: {
    marginBottom: 22,
  },

  toolbar: {
    display: "flex",
    gap: 12,
    marginBottom: 18,
  },

  input: {
    flex: 1,
    maxWidth: 500,
    padding: 13,
    border: "1px solid #D1D5DB",
    borderRadius: 11,
    outline: "none",
  },

  button: {
    background: "#C9A227",
    color: "#111",
    border: "none",
    borderRadius: 11,
    padding: "0 18px",
    fontWeight: 800,
    cursor: "pointer",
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
    fontSize: 12,
  },

  td: {
    padding: 15,
    borderBottom: "1px solid #E5E7EB",
    fontSize: 13,
  },

  status: {
    color: "#16803C",
    fontWeight: 700,
  },

  smallButton: {
    padding: "7px 12px",
    borderRadius: 8,
    border: "1px solid #C9A227",
    background: "#FBF6E6",
    cursor: "pointer",
  },

  empty: {
    textAlign: "center",
    padding: 30,
    color: "#6B7280",
  },
}