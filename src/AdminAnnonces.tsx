
import { type CSSProperties } from "react"

const RED = "#8F1D1D"
const RED_DARK = "#5F0F0F"
const RED_LIGHT = "#F4E2E2"

export default function AdminAnnonces() {
  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <span style={styles.label}>
            ESPACE CONCEPTEUR
          </span>

          <h1 style={styles.title}>
            Annonces
          </h1>

          <p style={styles.subtitle}>
            Publiez des informations importantes aux clients.
          </p>
        </div>

        <button
          type="button"
          style={styles.button}
          onClick={() => {
            document.getElementById("annonce-titre")?.focus()
          }}
        >
          + Nouvelle annonce
        </button>
      </header>

      <section style={styles.formCard}>
        <div style={styles.formHeader}>
          <div style={styles.formIcon}>
            📢
          </div>

          <div>
            <h2 style={styles.formTitle}>
              Créer une annonce
            </h2>

            <p style={styles.formSubtitle}>
              Préparez un message destiné aux clients de JM GESTION.
            </p>
          </div>
        </div>

        <label
          htmlFor="annonce-titre"
          style={styles.labelField}
        >
          Titre
        </label>

        <input
          id="annonce-titre"
          type="text"
          style={styles.input}
          placeholder="Titre de l'annonce"
        />

        <label
          htmlFor="annonce-message"
          style={styles.labelField}
        >
          Message
        </label>

        <textarea
          id="annonce-message"
          style={styles.textarea}
          placeholder="Contenu de l'annonce..."
        />

        <label
          htmlFor="annonce-destinataires"
          style={styles.labelField}
        >
          Destinataires
        </label>

        <select
          id="annonce-destinataires"
          style={styles.input}
          defaultValue="Tous les clients"
        >
          <option value="Tous les clients">
            Tous les clients
          </option>

          <option value="Écoles">
            Écoles
          </option>

          <option value="Maisons d'hôtes">
            Maisons d'hôtes
          </option>

          <option value="Restaurants">
            Restaurants
          </option>

          <option value="Boutiques">
            Boutiques
          </option>

          <option value="Pharmacies">
            Pharmacies
          </option>
        </select>

        <button
          type="button"
          style={styles.publish}
          onClick={() => {
            window.alert(
              "La publication des annonces sera disponible après la connexion à Supabase."
            )
          }}
        >
          📢 Publier l'annonce
        </button>
      </section>

      <section style={styles.notice}>
        <span style={styles.noticeIcon}>ℹ️</span>

        <p style={styles.noticeText}>
          Les annonces publiées pourront ensuite être
          affichées dans l'espace client.
        </p>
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
    padding: "12px 17px",
    borderRadius: 10,
    fontWeight: 800,
    cursor: "pointer",
    fontSize: 13,
  },

  formCard: {
    maxWidth: 760,
    padding: 25,
    borderRadius: 18,
    background: "#FFFFFF",
    border: "1px solid #E5E5E5",
    boxShadow: "0 5px 18px rgba(0,0,0,0.04)",
    boxSizing: "border-box",
  },

  formHeader: {
    display: "flex",
    alignItems: "center",
    gap: 14,
    paddingBottom: 18,
    borderBottom: `1px solid ${RED_LIGHT}`,
    marginBottom: 8,
  },

  formIcon: {
    width: 48,
    height: 48,
    borderRadius: 13,
    background: RED_LIGHT,
    display: "grid",
    placeItems: "center",
    fontSize: 23,
    flexShrink: 0,
  },

  formTitle: {
    margin: 0,
    fontSize: 19,
    fontWeight: 900,
    color: RED_DARK,
  },

  formSubtitle: {
    margin: "5px 0 0",
    fontSize: 12,
    color: "#777777",
    lineHeight: 1.5,
  },

  labelField: {
    display: "block",
    marginTop: 19,
    marginBottom: 8,
    fontWeight: 800,
    fontSize: 13,
    color: "#333333",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "13px 14px",
    border: "1px solid #D1D5DB",
    borderRadius: 10,
    background: "#FFFFFF",
    color: "#171717",
    fontSize: 14,
    outlineColor: RED,
  },

  textarea: {
    width: "100%",
    minHeight: 130,
    boxSizing: "border-box",
    padding: 14,
    border: "1px solid #D1D5DB",
    borderRadius: 10,
    resize: "vertical",
    background: "#FFFFFF",
    color: "#171717",
    fontSize: 14,
    fontFamily: "inherit",
    outlineColor: RED,
  },

  publish: {
    width: "100%",
    marginTop: 23,
    padding: "14px 18px",
    border: "none",
    borderRadius: 10,
    background: RED,
    color: "#FFFFFF",
    fontWeight: 900,
    fontSize: 14,
    cursor: "pointer",
  },

  notice: {
    maxWidth: 760,
    marginTop: 18,
    padding: 16,
    borderRadius: 12,
    background: RED_LIGHT,
    borderLeft: `5px solid ${RED}`,
    display: "flex",
    alignItems: "center",
    gap: 12,
    boxSizing: "border-box",
  },

  noticeIcon: {
    fontSize: 20,
    flexShrink: 0,
  },

  noticeText: {
    margin: 0,
    color: RED_DARK,
    fontSize: 13,
    lineHeight: 1.6,
    fontWeight: 600,
  },
}
