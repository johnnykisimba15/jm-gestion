
import { type CSSProperties } from "react"

const versions = [
  {
    version: "1.0.0",
    date: "Version actuelle",
    status: "Actuelle",
    changes: "Version initiale de JM GESTION.",
  },
]

const RED = "#8F1D1D"
const RED_DARK = "#5F0F0F"
const RED_LIGHT = "#F4E2E2"

export default function AdminVersions() {
  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <span style={styles.label}>
            ESPACE CONCEPTEUR
          </span>

          <h1 style={styles.title}>
            Versions
          </h1>

          <p style={styles.subtitle}>
            Historique des versions de JM GESTION.
          </p>
        </div>

        <button
          type="button"
          style={styles.button}
          onClick={() => {
            window.alert(
              "La création de nouvelles versions sera disponible prochainement."
            )
          }}
        >
          + Nouvelle version
        </button>
      </header>

      <section style={styles.current}>
        <div style={styles.icon}>
          🚀
        </div>

        <div style={styles.currentContent}>
          <small style={styles.currentLabel}>
            VERSION ACTUELLE
          </small>

          <h2 style={styles.currentTitle}>
            JM GESTION 1.0.0
          </h2>

          <p style={styles.currentDescription}>
            La plateforme est prête à accueillir les
            différents modules de gestion.
          </p>

          <span style={styles.currentBadge}>
            v1.0.0 · Version initiale
          </span>
        </div>
      </section>

      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <h2 style={styles.sectionTitle}>
            Historique des versions
          </h2>

          <span style={styles.count}>
            {versions.length} version
            {versions.length > 1 ? "s" : ""}
          </span>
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
                  <strong style={styles.versionStatus}>
                    {item.status}
                  </strong>

                  <span style={styles.versionDate}>
                    {item.date}
                  </span>
                </div>

                <p style={styles.versionDescription}>
                  {item.changes}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}

const styles: Record<string, CSSProperties> = {
  page: {
    padding: 25,
    minHeight: "100%",
    background: "#F8F8F8",
    color: "#171717",
    boxSizing: "border-box",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 18,
    marginBottom: 24,
  },

  label: {
    display: "inline-block",
    color: RED,
    fontSize: 11,
    fontWeight: 900,
    letterSpacing: 1.2,
    marginBottom: 8,
  },

  title: {
    margin: 0,
    fontSize: 27,
    fontWeight: 900,
    color: "#171717",
  },

  subtitle: {
    margin: "8px 0 0",
    color: "#6B7280",
    fontSize: 14,
  },

  button: {
    background: RED,
    color: "#FFFFFF",
    border: "none",
    padding: "12px 18px",
    borderRadius: 10,
    fontWeight: 800,
    cursor: "pointer",
    fontSize: 13,
  },

  current: {
    padding: 25,
    display: "flex",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: 18,
    borderRadius: 18,
    background:
      `linear-gradient(135deg, ${RED_DARK}, ${RED})`,
    color: "#FFFFFF",
    boxShadow: "0 8px 22px rgba(95,15,15,0.15)",
  },

  icon: {
    width: 58,
    height: 58,
    borderRadius: 15,
    background: "rgba(255,255,255,0.15)",
    display: "grid",
    placeItems: "center",
    fontSize: 30,
    flexShrink: 0,
  },

  currentContent: {
    flex: 1,
    minWidth: 200,
  },

  currentLabel: {
    fontSize: 11,
    fontWeight: 900,
    letterSpacing: 1,
    color: "#FCE7E7",
  },

  currentTitle: {
    margin: "10px 0",
    fontSize: 23,
    fontWeight: 900,
    color: "#FFFFFF",
  },

  currentDescription: {
    margin: 0,
    lineHeight: 1.6,
    fontSize: 14,
    color: "#FFFFFF",
  },

  currentBadge: {
    display: "inline-block",
    marginTop: 16,
    padding: "7px 11px",
    borderRadius: 8,
    background: "rgba(255,255,255,0.15)",
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: 800,
  },

  section: {
    marginTop: 28,
  },

  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 15,
  },

  sectionTitle: {
    margin: 0,
    fontSize: 18,
    fontWeight: 900,
    color: "#171717",
  },

  count: {
    color: RED,
    background: RED_LIGHT,
    padding: "6px 10px",
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 800,
  },

  timeline: {
    display: "flex",
    flexDirection: "column",
    gap: 13,
  },

  versionCard: {
    display: "flex",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: 17,
    padding: 20,
    borderRadius: 15,
    background: "#FFFFFF",
    border: "1px solid #E5E5E5",
    boxShadow: "0 3px 10px rgba(0,0,0,0.03)",
  },

  versionNumber: {
    minWidth: 80,
    height: 40,
    borderRadius: 10,
    background: RED_LIGHT,
    color: RED_DARK,
    display: "grid",
    placeItems: "center",
    fontWeight: 900,
    fontSize: 13,
  },

  versionContent: {
    flex: 1,
    minWidth: 180,
  },

  versionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
  },

  versionStatus: {
    color: RED,
    fontSize: 14,
    fontWeight: 900,
  },

  versionDate: {
    color: "#777777",
    fontSize: 12,
  },

  versionDescription: {
    margin: "12px 0 0",
    color: "#555555",
    fontSize: 13,
    lineHeight: 1.6,
  },
}
