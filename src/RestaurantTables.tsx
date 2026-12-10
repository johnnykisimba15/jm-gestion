
import { useCallback, useEffect, useState } from "react"
import { supabase } from "./lib/supabaseClient"

type RestaurantTablesProps = {
  establishmentId: string
  onBack: () => void
}

type TableRestaurant = {
  id: string
  etablissement_id: string
  numero: string
  capacite: number
  statut: "libre" | "occupee" | "reservee" | "indisponible"
  actif: boolean
  created_at: string
}

const RED = "#b91c1c"
const DARK = "#111827"
const BORDER = "#e5e7eb"

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  border: `1px solid ${BORDER}`,
  borderRadius: 8,
  boxSizing: "border-box",
  background: "#fff",
  color: DARK,
  fontSize: 14,
}

const primaryButton: React.CSSProperties = {
  background: RED,
  color: "#fff",
  border: "none",
  borderRadius: 8,
  padding: "10px 14px",
  fontWeight: 600,
  cursor: "pointer",
}

const secondaryButton: React.CSSProperties = {
  background: "#fff",
  color: DARK,
  border: `1px solid ${BORDER}`,
  borderRadius: 8,
  padding: "9px 12px",
  cursor: "pointer",
}

const statutLabel: Record<TableRestaurant["statut"], string> = {
  libre: "Libre",
  occupee: "Occupée",
  reservee: "Réservée",
  indisponible: "Indisponible",
}

const statutColor: Record<
  TableRestaurant["statut"],
  { background: string; color: string }
> = {
  libre: { background: "#dcfce7", color: "#166534" },
  occupee: { background: "#fee2e2", color: "#991b1b" },
  reservee: { background: "#fef3c7", color: "#92400e" },
  indisponible: { background: "#e5e7eb", color: "#374151" },
}

export default function RestaurantTables({
  establishmentId,
  onBack,
}: RestaurantTablesProps) {
  const [tables, setTables] = useState<TableRestaurant[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [recherche, setRecherche] = useState("")
  const [filtreStatut, setFiltreStatut] = useState("tous")
  const [tableId, setTableId] = useState<string | null>(null)
  const [numero, setNumero] = useState("")
  const [capacite, setCapacite] = useState("4")
  const [statut, setStatut] =
    useState<TableRestaurant["statut"]>("libre")
  const [actif, setActif] = useState(true)

  const chargerTables = useCallback(async () => {
    if (!establishmentId) {
      setError("Identifiant de l'établissement manquant.")
      setLoading(false)
      return
    }

    setLoading(true)
    setError("")

    try {
      const { data, error: queryError } = await supabase
        .from("restaurant_tables")
        .select("id, etablissement_id, numero, capacite, statut, actif, created_at")
        .eq("etablissement_id", establishmentId)
        .order("numero", { ascending: true })

      if (queryError) throw queryError
      setTables((data ?? []) as TableRestaurant[])
    } catch (e) {
      console.error("Erreur de chargement des tables :", e)
      setError("Impossible de charger les tables. Vérifie les droits Supabase.")
    } finally {
      setLoading(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void chargerTables()
  }, [chargerTables])

  function reinitialiserFormulaire() {
    setTableId(null)
    setNumero("")
    setCapacite("4")
    setStatut("libre")
    setActif(true)
  }

  function modifierTable(table: TableRestaurant) {
    setTableId(table.id)
    setNumero(table.numero)
    setCapacite(String(table.capacite))
    setStatut(table.statut)
    setActif(table.actif)
    setError("")
    setSuccess("")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  async function enregistrerTable(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError("")
    setSuccess("")

    const numeroNettoye = numero.trim()
    const capaciteNombre = Number(capacite)

    if (!numeroNettoye) {
      setError("Le numéro ou le nom de la table est obligatoire.")
      return
    }

    if (
      capacite.trim() === "" ||
      !Number.isInteger(capaciteNombre) ||
      capaciteNombre < 1
    ) {
      setError("La capacité doit être un nombre entier supérieur à zéro.")
      return
    }

    setSaving(true)

    try {
      const donnees = {
        numero: numeroNettoye,
        capacite: capaciteNombre,
        statut,
        actif,
      }

      const requete = tableId
        ? supabase
            .from("restaurant_tables")
            .update(donnees)
            .eq("id", tableId)
            .eq("etablissement_id", establishmentId)
        : supabase.from("restaurant_tables").insert({
            ...donnees,
            etablissement_id: establishmentId,
          })

      const { error: saveError } = await requete
      if (saveError) throw saveError

      reinitialiserFormulaire()
      setSuccess(
        tableId
          ? "Table modifiée avec succès."
          : "Table ajoutée avec succès."
      )
      await chargerTables()
    } catch (e) {
      console.error("Erreur d'enregistrement de table :", e)
      setError(
        "Impossible d'enregistrer la table. Vérifie les colonnes, les droits et les éventuels doublons."
      )
    } finally {
      setSaving(false)
    }
  }

  async function changerStatut(
    table: TableRestaurant,
    nouveauStatut: TableRestaurant["statut"]
  ) {
    setError("")
    setSuccess("")

    if (
      table.statut === "occupee" &&
      nouveauStatut === "libre"
    ) {
      const confirmer = window.confirm(
        "Confirmer que la table est libérée ? Assure-toi que la commande du client est terminée."
      )
      if (!confirmer) return
    }

    const { error: updateError } = await supabase
      .from("restaurant_tables")
      .update({ statut: nouveauStatut })
      .eq("id", table.id)
      .eq("etablissement_id", establishmentId)

    if (updateError) {
      console.error(updateError)
      setError("Impossible de modifier le statut de cette table.")
      return
    }

    setSuccess(`Table ${table.numero} : ${statutLabel[nouveauStatut].toLowerCase()}.`)
    await chargerTables()
  }

  async function changerActivation(table: TableRestaurant) {
    setError("")
    setSuccess("")

    if (table.statut === "occupee" && table.actif) {
      setError("Une table occupée ne peut pas être désactivée.")
      return
    }

    const { error: updateError } = await supabase
      .from("restaurant_tables")
      .update({ actif: !table.actif })
      .eq("id", table.id)
      .eq("etablissement_id", establishmentId)

    if (updateError) {
      console.error(updateError)
      setError("Impossible de modifier l'activation de cette table.")
      return
    }

    setSuccess(
      table.actif
        ? "Table désactivée."
        : "Table activée."
    )
    await chargerTables()
  }

  const tablesFiltrees = tables.filter((table) => {
    const correspondRecherche = table.numero
      .toLowerCase()
      .includes(recherche.toLowerCase())

    const correspondStatut =
      filtreStatut === "tous" || table.statut === filtreStatut

    return correspondRecherche && correspondStatut
  })

  const compter = (s: TableRestaurant["statut"]) =>
    tables.filter((table) => table.statut === s).length

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f9fafb",
        color: DARK,
        padding: 20,
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div style={{ maxWidth: 1200, margin: "0 auto" }}>
        <header
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            marginBottom: 22,
          }}
        >
          <div>
            <div style={{ color: RED, fontSize: 12, fontWeight: 700 }}>
              JM GESTION · RESTAURANT
            </div>
            <h1 style={{ margin: "6px 0", fontSize: 28 }}>
              Gestion des tables
            </h1>
            <p style={{ margin: 0, color: "#6b7280", fontSize: 14 }}>
              Gérez les tables, leurs capacités et leur disponibilité.
            </p>
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              style={secondaryButton}
              disabled={loading || saving}
              onClick={() => void chargerTables()}
            >
              Actualiser
            </button>
            <button type="button" style={secondaryButton} onClick={onBack}>
              Retour
            </button>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            style={{
              background: "#fef2f2",
              color: "#991b1b",
              border: "1px solid #fecaca",
              borderRadius: 8,
              padding: 12,
              marginBottom: 14,
            }}
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            style={{
              background: "#ecfdf5",
              color: "#065f46",
              border: "1px solid #a7f3d0",
              borderRadius: 8,
              padding: 12,
              marginBottom: 14,
            }}
          >
            {success}
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
            gap: 12,
            marginBottom: 22,
          }}
        >
          {[
            { label: "Total des tables", value: tables.length },
            { label: "Tables libres", value: compter("libre") },
            { label: "Tables occupées", value: compter("occupee") },
            { label: "Tables réservées", value: compter("reservee") },
            { label: "Indisponibles", value: compter("indisponible") },
          ].map((stat) => (
            <div
              key={stat.label}
              style={{
                background: "#fff",
                border: `1px solid ${BORDER}`,
                borderRadius: 12,
                padding: 16,
              }}
            >
              <div style={{ fontSize: 13, color: "#6b7280" }}>
                {stat.label}
              </div>
              <div style={{ fontSize: 25, fontWeight: 700, marginTop: 8 }}>
                {stat.value}
              </div>
            </div>
          ))}
        </div>

        <section
          style={{
            background: "#fff",
            border: `1px solid ${BORDER}`,
            borderRadius: 12,
            padding: 18,
            marginBottom: 22,
          }}
        >
          <h2 style={{ marginTop: 0, fontSize: 19 }}>
            {tableId ? "Modifier une table" : "Ajouter une table"}
          </h2>

          <form
            onSubmit={enregistrerTable}
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 14,
              alignItems: "end",
            }}
          >
            <div>
              <label style={{ display: "block", fontSize: 13, marginBottom: 6 }}>
                Numéro ou nom *
              </label>
              <input
                style={inputStyle}
                value={numero}
                onChange={(e) => setNumero(e.target.value)}
                placeholder="Ex. Table 1, Terrasse A"
                required
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: 13, marginBottom: 6 }}>
                Capacité (personnes) *
              </label>
              <input
                style={inputStyle}
                type="number"
                min="1"
                step="1"
                value={capacite}
                onChange={(e) => setCapacite(e.target.value)}
                required
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: 13, marginBottom: 6 }}>
                Statut
              </label>
              <select
                style={inputStyle}
                value={statut}
                onChange={(e) =>
                  setStatut(e.target.value as TableRestaurant["statut"])
                }
              >
                <option value="libre">Libre</option>
                <option value="occupee">Occupée</option>
                <option value="reservee">Réservée</option>
                <option value="indisponible">Indisponible</option>
              </select>
            </div>

            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}>
              <input
                type="checkbox"
                checked={actif}
                onChange={(e) => setActif(e.target.checked)}
              />
              Table active
            </label>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="submit" style={primaryButton} disabled={saving}>
                {saving ? "Enregistrement..." : tableId ? "Enregistrer" : "Ajouter"}
              </button>
              {tableId && (
                <button
                  type="button"
                  style={secondaryButton}
                  onClick={reinitialiserFormulaire}
                >
                  Annuler
                </button>
              )}
            </div>
          </form>
        </section>

        <section
          style={{
            background: "#fff",
            border: `1px solid ${BORDER}`,
            borderRadius: 12,
            padding: 18,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
              marginBottom: 14,
            }}
          >
            <h2 style={{ margin: 0, fontSize: 19 }}>Liste des tables</h2>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input
                style={{ ...inputStyle, width: 220 }}
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher une table..."
              />
              <select
                style={{ ...inputStyle, width: 180 }}
                value={filtreStatut}
                onChange={(e) => setFiltreStatut(e.target.value)}
              >
                <option value="tous">Tous les statuts</option>
                <option value="libre">Libres</option>
                <option value="occupee">Occupées</option>
                <option value="reservee">Réservées</option>
                <option value="indisponible">Indisponibles</option>
              </select>
            </div>
          </div>

          {loading ? (
            <p>Chargement des tables...</p>
          ) : tablesFiltrees.length === 0 ? (
            <p style={{ color: "#6b7280" }}>
              Aucune table ne correspond à votre recherche.
            </p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  minWidth: 760,
                  fontSize: 14,
                }}
              >
                <thead>
                  <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                    {["Table", "Capacité", "Statut", "Activation", "Changer le statut", "Actions"].map((titre) => (
                      <th
                        key={titre}
                        style={{
                          padding: 12,
                          borderBottom: `1px solid ${BORDER}`,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {titre}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tablesFiltrees.map((table) => (
                    <tr key={table.id}>
                      <td style={{ padding: 12, borderBottom: `1px solid ${BORDER}` }}>
                        <strong>{table.numero}</strong>
                      </td>
                      <td style={{ padding: 12, borderBottom: `1px solid ${BORDER}` }}>
                        {table.capacite} personne(s)
                      </td>
                      <td style={{ padding: 12, borderBottom: `1px solid ${BORDER}` }}>
                        <span
                          style={{
                            display: "inline-block",
                            padding: "4px 9px",
                            borderRadius: 20,
                            fontSize: 12,
                            fontWeight: 600,
                            background: statutColor[table.statut].background,
                            color: statutColor[table.statut].color,
                          }}
                        >
                          {statutLabel[table.statut]}
                        </span>
                      </td>
                      <td style={{ padding: 12, borderBottom: `1px solid ${BORDER}` }}>
                        {table.actif ? "Active" : "Désactivée"}
                      </td>
                      <td style={{ padding: 12, borderBottom: `1px solid ${BORDER}` }}>
                        <select
                          style={{ ...inputStyle, minWidth: 140 }}
                          value={table.statut}
                          onChange={(e) =>
                            void changerStatut(
                              table,
                              e.target.value as TableRestaurant["statut"]
                            )
                          }
                          aria-label={`Statut de ${table.numero}`}
                        >
                          <option value="libre">Libre</option>
                          <option value="occupee">Occupée</option>
                          <option value="reservee">Réservée</option>
                          <option value="indisponible">Indisponible</option>
                        </select>
                      </td>
                      <td style={{ padding: 12, borderBottom: `1px solid ${BORDER}`, whiteSpace: "nowrap" }}>
                        <button
                          type="button"
                          style={secondaryButton}
                          onClick={() => modifierTable(table)}
                        >
                          Modifier
                        </button>{" "}
                        <button
                          type="button"
                          style={secondaryButton}
                          onClick={() => void changerActivation(table)}
                        >
                          {table.actif ? "Désactiver" : "Activer"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
