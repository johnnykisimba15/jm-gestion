import { type CSSProperties } from "react"

export default function AdminAnnonces() {
  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1>Annonces</h1>

          <p>
            Publiez des informations importantes aux clients.
          </p>
        </div>

        <button style={styles.button}>
          + Nouvelle annonce
        </button>
      </header>

      <section style={styles.formCard}>
        <h2>Créer une annonce</h2>

        <label style={styles.label}>
          Titre
        </label>

        <input
          style={styles.input}
          placeholder="Titre de l'annonce"
        />

        <label style={styles.label}>
          Message
        </label>

        <textarea
          style={styles.textarea}
          placeholder="Contenu de l'annonce..."
        />

        <label style={styles.label}>
          Destinataires
        </label>

        <select style={styles.input}>
          <option>Tous les clients</option>
          <option>Écoles</option>
          <option>Maisons d'hôtes</option>
          <option>Restaurants</option>
          <option>Boutiques</option>
          <option>Pharmacies</option>
        </select>

        <button style={styles.publish}>
          Publier l'annonce
        </button>
      </section>

      <section style={styles.notice}>
        📢 Les annonces publiées pourront ensuite être
        affichées dans l'espace client.
      </section>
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
    padding: "12px 17px",
    borderRadius: 10,
    fontWeight: 800,
    cursor: "pointer",
  },

  formCard: {
    marginTop: 22,
    maxWidth: 760,
    padding: 25,
    borderRadius: 20,
    background: "#fff",
    border: "1px solid #E5E7EB",
  },

  label: {
    display: "block",
    marginTop: 17,
    marginBottom: 7,
    fontWeight: 700,
    fontSize: 13,
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: 13,
    border: "1px solid #D1D5DB",
    borderRadius: 10,
    background: "#fff",
  },

  textarea: {
    width: "100%",
    minHeight: 130,
    boxSizing: "border-box",
    padding: 13,
    border: "1px solid #D1D5DB",
    borderRadius: 10,
    resize: "vertical",
  },

  publish: {
    marginTop: 20,
    padding: "12px 18px",
    border: "none",
    borderRadius: 10,
    background: "#111",
    color: "#fff",
    fontWeight: 800,
    cursor: "pointer",
  },

  notice: {
    maxWidth: 760,
    marginTop: 18,
    padding: 17,
    borderRadius: 14,
    background: "#FEF2F2",
    borderLeft: "5px solid #C62828",
  },
}