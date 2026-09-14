import { type CSSProperties } from "react"

const news = [
  {
    title: "Bienvenue sur JM GESTION",
    description:
      "La plateforme centralise désormais les outils de gestion.",
    date: "Publication récente",
    version: "Version actuelle",
  },
]

export default function AdminNouveautes() {
  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1>Nouveautés</h1>

          <p>
            Gérez les nouveautés présentées aux clients.
          </p>
        </div>

        <button style={styles.button}>
          + Nouvelle nouveauté
        </button>
      </header>

      <div style={styles.grid}>
        {news.map((item) => (
          <article
            key={item.title}
            style={styles.card}
          >
            <div style={styles.icon}>✨</div>

            <div style={styles.content}>
              <span style={styles.version}>
                {item.version}
              </span>

              <h2>{item.title}</h2>

              <p>{item.description}</p>

              <small>{item.date}</small>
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
    gap: 15,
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

  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(2,1fr)",
    gap: 17,
    marginTop: 22,
  },

  card: {
    display: "flex",
    gap: 17,
    padding: 22,
    borderRadius: 19,
    background: "#fff",
    border: "1px solid #E5E7EB",
    boxShadow: "0 7px 20px rgba(0,0,0,.04)",
  },

  icon: {
    width: 52,
    height: 52,
    borderRadius: 15,
    background: "#FBF6E6",
    display: "grid",
    placeItems: "center",
    fontSize: 27,
  },

  content: {
    flex: 1,
  },

  version: {
    fontSize: 10,
    color: "#C9A227",
    fontWeight: 900,
  },
}