import { useEffect, useState } from "react"
import { supabase } from "./lib/supabaseClient"

type Props = {
  establishmentId: string
  onBack: () => void
}

export default function Rapports({
  establishmentId,
  onBack,
}: Props) {
  const [debut, setDebut] = useState(
    new Date().toISOString().slice(0, 10)
  )

  const [fin, setFin] = useState(
    new Date().toISOString().slice(0, 10)
  )

  const [data, setData] = useState({
    ventesCDF: 0,
    ventesUSD: 0,
    depensesCDF: 0,
    depensesUSD: 0,
    paiementsCDF: 0,
    paiementsUSD: 0,
  })

  const [loading, setLoading] = useState(false)

  async function charger() {
    setLoading(true)

    const debutDate = `${debut}T00:00:00`
    const finDate = `${fin}T23:59:59`

    const { data: ventes, error: ventesError } =
      await supabase
        .from("ventes")
        .select(
          "total, montant_paye, devise, date_vente"
        )
        .eq("etablissement_id", establishmentId)
        .gte("date_vente", debutDate)
        .lte("date_vente", finDate)

    if (ventesError) {
      alert(ventesError.message)
      setLoading(false)
      return
    }

    const { data: depenses, error: depensesError } =
      await supabase
        .from("depenses")
        .select(
          "montant, devise, date_depense"
        )
        .eq("etablissement_id", establishmentId)
        .gte("date_depense", debutDate)
        .lte("date_depense", finDate)

    if (depensesError) {
      alert(depensesError.message)
      setLoading(false)
      return
    }

    let ventesCDF = 0
    let ventesUSD = 0

    let paiementsCDF = 0
    let paiementsUSD = 0

    let depensesCDF = 0
    let depensesUSD = 0

    ;(ventes || []).forEach((v) => {
      if (v.devise === "CDF") {
        ventesCDF += Number(v.total || 0)
        paiementsCDF += Number(
          v.montant_paye || 0
        )
      }

      if (v.devise === "USD") {
        ventesUSD += Number(v.total || 0)
        paiementsUSD += Number(
          v.montant_paye || 0
        )
      }
    })

    ;(depenses || []).forEach((d) => {
      if (d.devise === "CDF") {
        depensesCDF += Number(d.montant || 0)
      }

      if (d.devise === "USD") {
        depensesUSD += Number(d.montant || 0)
      }
    })

    setData({
      ventesCDF,
      ventesUSD,
      depensesCDF,
      depensesUSD,
      paiementsCDF,
      paiementsUSD,
    })

    setLoading(false)
  }

  useEffect(() => {
    charger()
  }, [])

  const beneficeCDF =
    data.ventesCDF - data.depensesCDF

  const beneficeUSD =
    data.ventesUSD - data.depensesUSD

  function imprimer() {
    window.print()
  }

  function money(value: number, devise: string) {
    return `${value.toLocaleString(
      "fr-FR"
    )} ${devise}`
  }

  return (
    <div style={pageStyle}>
      <style>
        {`
          @media print {
            .no-print {
              display: none !important;
            }
          }
        `}
      </style>

      <header style={headerStyle}>
        <div>
          <h1>📊 Rapports</h1>
          <p>Analyse de l'activité</p>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={imprimer}
            className="no-print"
            style={primaryButton}
          >
            🖨️ Imprimer
          </button>

          <button
            onClick={onBack}
            className="no-print"
            style={secondaryButton}
          >
            ← Retour
          </button>
        </div>
      </header>

      <main style={mainStyle}>
        <section
          style={filterCard}
          className="no-print"
        >
          <h3>Période</h3>

          <div style={filters}>
            <div>
              <label>Du</label>
              <input
                type="date"
                value={debut}
                onChange={(e) =>
                  setDebut(e.target.value)
                }
                style={inputStyle}
              />
            </div>

            <div>
              <label>Au</label>
              <input
                type="date"
                value={fin}
                onChange={(e) =>
                  setFin(e.target.value)
                }
                style={inputStyle}
              />
            </div>

            <button
              onClick={charger}
              style={primaryButton}
            >
              Générer
            </button>
          </div>
        </section>

        {loading ? (
          <p>Calcul du rapport...</p>
        ) : (
          <>
            <h2>💰 Ventes</h2>

            <div style={grid}>
              <Card
                title="Ventes CDF"
                value={money(
                  data.ventesCDF,
                  "CDF"
                )}
              />

              <Card
                title="Ventes USD"
                value={money(
                  data.ventesUSD,
                  "USD"
                )}
              />

              <Card
                title="Paiements CDF"
                value={money(
                  data.paiementsCDF,
                  "CDF"
                )}
              />

              <Card
                title="Paiements USD"
                value={money(
                  data.paiementsUSD,
                  "USD"
                )}
              />
            </div>

            <h2>💸 Dépenses</h2>

            <div style={grid}>
              <Card
                title="Dépenses CDF"
                value={money(
                  data.depensesCDF,
                  "CDF"
                )}
              />

              <Card
                title="Dépenses USD"
                value={money(
                  data.depensesUSD,
                  "USD"
                )}
              />
            </div>

            <h2>📈 Bénéfices</h2>

            <div style={grid}>
              <Card
                title="Bénéfice CDF"
                value={money(
                  beneficeCDF,
                  "CDF"
                )}
              />

              <Card
                title="Bénéfice USD"
                value={money(
                  beneficeUSD,
                  "USD"
                )}
              />
            </div>
          </>
        )}
      </main>
    </div>
  )
}

function Card({
  title,
  value,
}: {
  title: string
  value: string
}) {
  return (
    <div style={cardStyle}>
      <div
        style={{
          color: "#64748b",
          marginBottom: 8,
        }}
      >
        {title}
      </div>

      <strong
        style={{
          fontSize: 24,
          color: "#111827",
        }}
      >
        {value}
      </strong>
    </div>
  )
}

const pageStyle: React.CSSProperties = {
  minHeight: "100vh",
  background: "#f8fafc",
  fontFamily: "Arial, sans-serif",
}

const headerStyle: React.CSSProperties = {
  background: "#fff",
  padding: "20px 30px",
  borderBottom: "1px solid #e5e7eb",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
}

const mainStyle: React.CSSProperties = {
  maxWidth: 1200,
  margin: "auto",
  padding: 30,
}

const filterCard: React.CSSProperties = {
  background: "#fff",
  padding: 20,
  borderRadius: 12,
  marginBottom: 30,
}

const filters: React.CSSProperties = {
  display: "flex",
  gap: 15,
  alignItems: "end",
  flexWrap: "wrap",
}

const inputStyle: React.CSSProperties = {
  display: "block",
  padding: 10,
  border: "1px solid #cbd5e1",
  borderRadius: 8,
}

const grid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit,minmax(220px,1fr))",
  gap: 20,
  marginBottom: 30,
}

const cardStyle: React.CSSProperties = {
  background: "#fff",
  padding: 25,
  borderRadius: 14,
  boxShadow: "0 4px 15px rgba(0,0,0,.05)",
}

const primaryButton: React.CSSProperties = {
  border: "none",
  background: "#2563eb",
  color: "#fff",
  padding: "10px 15px",
  borderRadius: 8,
  cursor: "pointer",
  fontWeight: "bold",
}

const secondaryButton: React.CSSProperties = {
  border: "1px solid #cbd5e1",
  background: "#fff",
  padding: "10px 15px",
  borderRadius: 8,
  cursor: "pointer",
}