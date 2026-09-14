import { type CSSProperties } from "react"

const versions = [
  {
    version: "1.0.0",
    date: "Version actuelle",
    status: "Actuelle",
    changes: "Version initiale de JM GESTION.",
  },
]

export default function AdminVersions() {
  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1>Versions</h1>

          <p>
            Historique des versions de JM GESTION.
          </p>
        </div>

        <button style={styles.button}>
          + Nouvelle version
        </button>
      </header>

      <div style={styles.current}>
        <div style={styles.icon}>🚀</div>

        <div>
          <small>VERSION ACTUELLE</small>

          <h2>JM GESTION 1.0.0</h2>

          <p>
            La plateforme est prête à accueillir les
            différents modules de gestion.
          </p>
        </div>
      </div>

      <div style={styles.timeline}>
        {versions.map((item) => (
          <article
            key={item.version}
            style={styles.versionCard}
          >
            <div style={styles.versionNumber}>
              v{item.version}
            </div>

            <div style={styles.versionContent}>
              <div style={styles.versionHeader}>
                <strong>{item.status}</strong>
                <span>{item.date}</span>
              </div>

              <p>{item.changes}</p>
            </div>
          </article>
        ))}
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
    color: "#111",
    border: "none",
    padding: "12px 17px",
    borderRadius: 10,
    fontWeight: 800,
    cursor: "pointer",
  },

  current: {
    marginTop: 22,
    padding: 24,
    display: "flex",
    gap: 17,
    borderRadius: 20,
    background:
      "linear-gradient(135deg,#111,#292308)",
    color: "#fff",
  },

  icon: {
    fontSize: 35,
  },

  timeline: {
    marginTop: 20,
    display: "flex",
    flexDirection: "column",
    gap: 13,
  },

  versionCard: {
    display: "flex",
    gap: 17,
    padding: 20,
    borderRadius: 17,
    background: "#fff",
    border: "1px solid #E5E7EB",
  },

  versionNumber: {
    minWidth: 80,
    height: 40,
    borderRadius: 10,
    background: "#FBF6E6",
    color: "#8A6900",
    display: "grid",
    placeItems: "center",
    fontWeight: 900,
  },

  versionContent: {
    flex: 1,
  },

  versionHeader: {
    display: "flex",
    justifyContent: "space-between",
  },
}