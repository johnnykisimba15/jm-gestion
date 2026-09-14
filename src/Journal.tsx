import { useEffect, useState } from "react"
import { supabase } from "./lib/supabaseClient"

type Props = {
  establishmentId: string
  onBack: () => void
}

type Activite = {
  id: string
  module: string
  action: string
  description: string
  created_at: string
  utilisateur_id: string | null
}

export default function Journal({
  establishmentId,
  onBack,
}: Props) {
  const [activites, setActivites] =
    useState<Activite[]>([])

  const [search, setSearch] = useState("")

  useEffect(() => {
    charger()
  }, [establishmentId])

  async function charger() {
    const { data, error } = await supabase
      .from("journal_activites")
      .select("*")
      .eq("etablissement_id", establishmentId)
      .order("created_at", {
        ascending: false,
      })

    if (error) {
      alert(error.message)
      return
    }

    setActivites(data || [])
  }

  const filtres = activites.filter((a) => {
    const q = search.toLowerCase()

    return (
      a.module.toLowerCase().includes(q) ||
      a.action.toLowerCase().includes(q) ||
      a.description.toLowerCase().includes(q)
    )
  })

  return (
    <div style={pageStyle}>
      <header style={headerStyle}>
        <div>
          <h1>📝 Journal des activités</h1>
          <p>Qui a fait quoi et quand</p>
        </div>

        <button
          onClick={onBack}
          style={secondaryButton}
        >
          ← Retour
        </button>
      </header>

      <main style={mainStyle}>
        <div style={toolbar}>
          <input
            value={search}
            onChange={(e) =>
              setSearch(e.target.value)
            }
            placeholder="🔎 Rechercher une activité..."
            style={inputStyle}
          />

          <button
            onClick={charger}
            style={secondaryButton}
          >
            Actualiser
          </button>
        </div>

        <div style={card}>
          {filtres.length === 0 ? (
            <p style={{ padding: 20 }}>
              Aucune activité enregistrée.
            </p>
          ) : (
            filtres.map((a) => (
              <div
                key={a.id}
                style={activity}
              >
                <div style={{ fontSize: 28 }}>
                  📝
                </div>

                <div>
                  <strong>
                    {a.action}
                  </strong>

                  <div>
                    {a.description}
                  </div>

                  <small
                    style={{
                      color: "#64748b",
                    }}
                  >
                    Module : {a.module} —{" "}
                    {new Date(
                      a.created_at
                    ).toLocaleString("fr-FR")}
                  </small>
                </div>
              </div>
            ))
          )}
        </div>
      </main>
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
  maxWidth: 1100,
  margin: "auto",
  padding: 30,
}

const toolbar: React.CSSProperties = {
  display: "flex",
  gap: 10,
  marginBottom: 20,
}

const inputStyle: React.CSSProperties = {
  flex: 1,
  padding: 13,
  border: "1px solid #cbd5e1",
  borderRadius: 8,
}

const card: React.CSSProperties = {
  background: "#fff",
  borderRadius: 12,
}

const activity: React.CSSProperties = {
  display: "flex",
  gap: 15,
  padding: 18,
  borderBottom: "1px solid #e5e7eb",
}

const secondaryButton: React.CSSProperties = {
  border: "1px solid #cbd5e1",
  background: "#fff",
  padding: "10px 15px",
  borderRadius: 8,
  cursor: "pointer",
}