import { type CSSProperties } from "react"

export default function AdminSuccursales() {
  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1>Succursales</h1>

          <p>
            Vue globale des succursales des établissements.
          </p>
        </div>

        <button style={styles.button}>
          + Ajouter
        </button>
      </header>

      <div style={styles.cards}>
        <Card icon="🏢" label="Succursales" value="0" />
        <Card icon="🟢" label="Actives" value="0" />
        <Card icon="⏸️" label="Inactives" value="0" />
      </div>

      <div style={styles.empty}>
        <div style={styles.emptyIcon}>🏬</div>

        <h2>Aucune succursale affichée</h2>

        <p>
          Les succursales enregistrées apparaîtront ici.
        </p>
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
    minHeight: "100%",
    background: "#F7F8FA",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },

  button: {
    background: "#C9A227",
    border: "none",
    padding: "12px 18px",
    borderRadius: 10,
    fontWeight: 800,
    cursor: "pointer",
  },

  cards: {
    display: "grid",
    gridTemplateColumns: "repeat(3,1fr)",
    gap: 15,
    margin: "22px 0",
  },

  card: {
    padding: 20,
    background: "#fff",
    borderRadius: 16,
    border: "1px solid #E5E7EB",
    display: "flex",
    alignItems: "center",
    gap: 13,
    fontSize: 25,
  },

  empty: {
    padding: 50,
    textAlign: "center",
    background: "#fff",
    borderRadius: 20,
    border: "1px solid #E5E7EB",
  },

  emptyIcon: {
    fontSize: 50,
  },
}