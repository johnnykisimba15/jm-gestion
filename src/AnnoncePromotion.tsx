import { useEffect, useState } from "react"
import { supabase } from "./lib/supabaseClient"

interface Annonce {
  id: string
  titre: string
  sous_titre: string
  description: string
  prix: string
  livraison: string
  avantages: string[]
  whatsapp: string
  whatsapp_message: string
  bouton_whatsapp: string
  actif: boolean
}

interface Props {
  compact?: boolean
}

export default function AnnoncePromotion({ compact = false }: Props) {
  const [annonce, setAnnonce] = useState<Annonce | null>(null)
  const [loading, setLoading] = useState(true)
  const [fermeeAujourdHui, setFermeeAujourdHui] = useState(false)

  useEffect(() => {
    chargerAnnonce()

    const dateFermeture = localStorage.getItem(
      "jm_gestion_annonce_fermee"
    )

    const aujourdHui = new Date().toISOString().split("T")[0]

    if (dateFermeture === aujourdHui) {
      setFermeeAujourdHui(true)
    } else {
      localStorage.removeItem("jm_gestion_annonce_fermee")
    }
  }, [])

  async function chargerAnnonce() {
    try {
      const { data, error } = await supabase
        .from("annonces")
        .select("*")
        .eq("actif", true)
        .limit(1)
        .maybeSingle()

      if (error) {
        console.error("Erreur annonce :", error)
        return
      }

      if (data) {
        setAnnonce({
          ...data,
          avantages: Array.isArray(data.avantages)
            ? data.avantages
            : [],
        })
      }
    } finally {
      setLoading(false)
    }
  }

  function fermerPourAujourdHui() {
    const aujourdHui = new Date().toISOString().split("T")[0]

    localStorage.setItem(
      "jm_gestion_annonce_fermee",
      aujourdHui
    )

    setFermeeAujourdHui(true)
  }

  function ouvrirWhatsApp() {
    if (!annonce) return

    const numero = annonce.whatsapp.replace(/\D/g, "")

    const message = encodeURIComponent(
      annonce.whatsapp_message
    )

    const url = `https://wa.me/${numero}?text=${message}`

    window.open(url, "_blank", "noopener,noreferrer")
  }

  if (loading || !annonce || !annonce.actif || fermeeAujourdHui) {
    return null
  }

  if (compact) {
    return (
      <div style={styles.compactCard}>
        <div style={styles.compactIcon}>🖨️</div>

        <div style={{ flex: 1 }}>
          <div style={styles.compactTitle}>
            {annonce.titre}
          </div>

          <div style={styles.compactSubtitle}>
            {annonce.sous_titre}
          </div>

          <div style={styles.compactPrice}>
            {annonce.prix}
          </div>
        </div>

        <button
          onClick={ouvrirWhatsApp}
          style={styles.compactButton}
        >
          🟢 WhatsApp
        </button>
      </div>
    )
  }

  return (
    <section style={styles.overlayCard}>
      <div style={styles.topLine} />

      <div style={styles.header}>
        <div style={styles.iconBox}>
          🖨️
        </div>

        <div style={{ flex: 1 }}>
          <div style={styles.badge}>
            OFFRE SPÉCIALE ÉTABLISSEMENTS
          </div>

          <h2 style={styles.title}>
            {annonce.titre}
          </h2>

          <p style={styles.subtitle}>
            {annonce.sous_titre}
          </p>
        </div>
      </div>

      <div style={styles.content}>
        <p style={styles.description}>
          {annonce.description}
        </p>

        <div style={styles.priceBox}>
          <div>
            <div style={styles.priceLabel}>
              Prix promotionnel
            </div>

            <div style={styles.price}>
              {annonce.prix}
            </div>
          </div>

          <div style={styles.delivery}>
            🚚 {annonce.livraison}
          </div>
        </div>

        <h3 style={styles.advantagesTitle}>
          Les avantages
        </h3>

        <div style={styles.advantages}>
          {annonce.avantages.map((avantage, index) => (
            <div
              key={index}
              style={styles.advantage}
            >
              <span style={styles.check}>
                ✓
              </span>

              <span>
                {avantage}
              </span>
            </div>
          ))}
        </div>

        <div style={styles.stock}>
          <span style={styles.stockDot} />
          Stock limité — réservez dès maintenant auprès
          de notre équipe.
        </div>

        <div style={styles.actions}>
          <button
            onClick={ouvrirWhatsApp}
            style={styles.whatsappButton}
          >
            <span style={{ fontSize: 20 }}>
              🟢
            </span>

            {annonce.bouton_whatsapp}
          </button>

          <button
            onClick={fermerPourAujourdHui}
            style={styles.closeButton}
          >
            ❌ Fermer pour aujourd'hui
          </button>
        </div>
      </div>
    </section>
  )
}

const styles: Record<string, React.CSSProperties> = {
  overlayCard: {
    position: "relative",
    overflow: "hidden",
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 22,
    boxShadow: "0 15px 45px rgba(0,0,0,0.10)",
    marginBottom: 24,
  },

  topLine: {
    height: 5,
    background:
      "linear-gradient(90deg, #991b1b, #dc2626, #ef4444)",
  },

  header: {
    display: "flex",
    gap: 18,
    alignItems: "center",
    padding: "24px 26px 12px",
  },

  iconBox: {
    width: 64,
    height: 64,
    borderRadius: 18,
    background: "#fef2f2",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 32,
    flexShrink: 0,
  },

  badge: {
    display: "inline-block",
    fontSize: 11,
    fontWeight: 800,
    color: "#991b1b",
    background: "#fee2e2",
    padding: "6px 10px",
    borderRadius: 999,
    letterSpacing: 0.5,
    marginBottom: 8,
  },

  title: {
    margin: 0,
    fontSize: 23,
    fontWeight: 800,
    color: "#111827",
  },

  subtitle: {
    margin: "7px 0 0",
    color: "#4b5563",
    fontSize: 15,
    lineHeight: 1.5,
  },

  content: {
    padding: "10px 26px 26px",
  },

  description: {
    color: "#374151",
    lineHeight: 1.65,
    margin: "8px 0 18px",
    fontSize: 15,
  },

  priceBox: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 16,
    background: "#f9fafb",
    border: "1px solid #e5e7eb",
    borderRadius: 16,
    padding: "16px 18px",
    marginBottom: 22,
    flexWrap: "wrap",
  },

  priceLabel: {
    fontSize: 12,
    color: "#6b7280",
    marginBottom: 2,
  },

  price: {
    fontSize: 30,
    fontWeight: 900,
    color: "#dc2626",
  },

  delivery: {
    fontSize: 14,
    fontWeight: 700,
    color: "#111827",
    background: "#ffffff",
    padding: "10px 14px",
    borderRadius: 10,
    border: "1px solid #e5e7eb",
  },

  advantagesTitle: {
    margin: "0 0 12px",
    fontSize: 16,
    color: "#111827",
  },

  advantages: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(250px, 1fr))",
    gap: 10,
    marginBottom: 18,
  },

  advantage: {
    display: "flex",
    gap: 9,
    alignItems: "flex-start",
    color: "#374151",
    fontSize: 14,
    lineHeight: 1.45,
  },

  check: {
    width: 20,
    height: 20,
    borderRadius: "50%",
    background: "#dcfce7",
    color: "#15803d",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 900,
    flexShrink: 0,
  },

  stock: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    color: "#991b1b",
    background: "#fff7ed",
    border: "1px solid #fed7aa",
    borderRadius: 12,
    padding: "11px 13px",
    fontSize: 13,
    fontWeight: 700,
    marginBottom: 20,
  },

  stockDot: {
    width: 8,
    height: 8,
    borderRadius: "50%",
    background: "#dc2626",
    flexShrink: 0,
  },

  actions: {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
  },

  whatsappButton: {
    border: "none",
    borderRadius: 12,
    padding: "13px 18px",
    background: "#16a34a",
    color: "#ffffff",
    fontWeight: 800,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    gap: 8,
    fontSize: 14,
  },

  closeButton: {
    border: "1px solid #d1d5db",
    borderRadius: 12,
    padding: "13px 18px",
    background: "#ffffff",
    color: "#374151",
    fontWeight: 700,
    cursor: "pointer",
    fontSize: 14,
  },

  compactCard: {
    display: "flex",
    alignItems: "center",
    gap: 14,
    padding: 15,
    borderRadius: 16,
    background: "#ffffff",
    border: "1px solid #fecaca",
    boxShadow: "0 5px 20px rgba(0,0,0,0.06)",
  },

  compactIcon: {
    width: 45,
    height: 45,
    borderRadius: 12,
    background: "#fef2f2",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 23,
  },

  compactTitle: {
    fontWeight: 800,
    color: "#111827",
    fontSize: 14,
  },

  compactSubtitle: {
    color: "#6b7280",
    fontSize: 12,
    marginTop: 2,
  },

  compactPrice: {
    color: "#dc2626",
    fontWeight: 900,
    fontSize: 15,
    marginTop: 4,
  },

  compactButton: {
    border: "none",
    borderRadius: 10,
    padding: "10px 13px",
    background: "#16a34a",
    color: "#ffffff",
    fontWeight: 800,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },
}