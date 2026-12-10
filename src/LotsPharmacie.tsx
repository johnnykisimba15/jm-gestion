import React, { useCallback, useEffect, useMemo, useState } from "react"
import { supabase } from "./lib/supabaseClient"

type Medicament = {
  id: string
  nom: string
  code?: string | null
}

type Lot = {
  id: string
  establishment_id: string
  medicament_id: string
  numero_lot: string
  quantite_initiale: number
  quantite_restante: number
  prix_achat_unitaire: number
  date_fabrication: string | null
  date_peremption: string
  created_at?: string
  pharmacie_medicaments?: {
    nom?: string
    code?: string | null
  } | null
}

type Props = {
  establishmentId: string
}

const today = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00`)
  d.setDate(d.getDate() + days)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

const dateLabel = (value?: string | null) =>
  value ? new Date(`${value}T12:00:00`).toLocaleDateString("fr-FR") : "—"

export default function LotsPharmacie({ establishmentId }: Props) {
  const [medicaments, setMedicaments] = useState<Medicament[]>([])
  const [lots, setLots] = useState<Lot[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState("tous")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [form, setForm] = useState({
    medicament_id: "",
    numero_lot: "",
    quantite_initiale: "",
    quantite_restante: "",
    prix_achat_unitaire: "",
    date_fabrication: "",
    date_peremption: "",
  })

  const loadData = useCallback(async () => {
    if (!establishmentId) {
      setError("Identifiant de l'établissement manquant.")
      setMedicaments([])
      setLots([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError("")

    try {
      const [medResult, lotResult] = await Promise.all([
        supabase
          .from("pharmacie_medicaments")
          .select("id, nom, code")
          .eq("establishment_id", establishmentId)
          .order("nom"),

        supabase
          .from("pharmacie_lots")
          .select(
            "id, establishment_id, medicament_id, numero_lot, quantite_initiale, quantite_restante, prix_achat_unitaire, date_fabrication, date_peremption, created_at, pharmacie_medicaments(nom, code)"
          )
          .eq("establishment_id", establishmentId)
          .order("date_peremption", { ascending: true }),
      ])

      if (medResult.error) {
        throw new Error(
          `Chargement des médicaments impossible : ${medResult.error.message}`
        )
      }

      if (lotResult.error) {
        throw new Error(
          `Chargement des lots impossible : ${lotResult.error.message}`
        )
      }

      setMedicaments((medResult.data ?? []) as Medicament[])
      setLots((lotResult.data ?? []) as unknown as Lot[])
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Une erreur est survenue pendant le chargement."
      )
    } finally {
      setLoading(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const getStatus = (lot: Lot) => {
    if (Number(lot.quantite_restante) <= 0) return "Épuisé"
    if (lot.date_peremption < today()) return "Périmé"
    if (lot.date_peremption <= addDays(today(), 90)) {
      return "Péremption proche"
    }
    return "Valide"
  }

  const filteredLots = useMemo(
    () =>
      lots.filter((lot) => {
        const name =
          lot.pharmacie_medicaments?.nom ??
          medicaments.find((m) => m.id === lot.medicament_id)?.nom ??
          ""

        const term = search.toLowerCase().trim()
        const matchesSearch =
          !term ||
          `${name} ${lot.numero_lot} ${
            lot.pharmacie_medicaments?.code ?? ""
          }`
            .toLowerCase()
            .includes(term)

        const status = getStatus(lot)

        const matchesFilter =
          filter === "tous" ||
          (filter === "perimes" && status === "Périmé") ||
          (filter === "proches" && status === "Péremption proche") ||
          (filter === "faible" &&
            Number(lot.quantite_restante) > 0 &&
            Number(lot.quantite_restante) <= 10) ||
          (filter === "epuises" && status === "Épuisé")

        return matchesSearch && matchesFilter
      }),
    [lots, medicaments, search, filter]
  )

  const counts = useMemo(
    () => ({
      total: lots.length,
      perimes: lots.filter((l) => getStatus(l) === "Périmé").length,
      proches: lots.filter((l) => getStatus(l) === "Péremption proche").length,
      faibles: lots.filter(
        (l) =>
          Number(l.quantite_restante) > 0 &&
          Number(l.quantite_restante) <= 10
      ).length,
    }),
    [lots]
  )

  const resetForm = () => {
    setForm({
      medicament_id: "",
      numero_lot: "",
      quantite_initiale: "",
      quantite_restante: "",
      prix_achat_unitaire: "",
      date_fabrication: "",
      date_peremption: "",
    })
    setEditingId(null)
    setShowForm(false)
  }

  const openNewForm = () => {
    setForm({
      medicament_id: "",
      numero_lot: "",
      quantite_initiale: "",
      quantite_restante: "",
      prix_achat_unitaire: "",
      date_fabrication: "",
      date_peremption: "",
    })
    setEditingId(null)
    setError("")
    setSuccess("")
    setShowForm(true)
  }

  const editLot = (lot: Lot) => {
    setEditingId(lot.id)
    setForm({
      medicament_id: lot.medicament_id,
      numero_lot: lot.numero_lot,
      quantite_initiale: String(lot.quantite_initiale),
      quantite_restante: String(lot.quantite_restante),
      prix_achat_unitaire: String(lot.prix_achat_unitaire),
      date_fabrication: lot.date_fabrication ?? "",
      date_peremption: lot.date_peremption,
    })
    setShowForm(true)
    setError("")
    setSuccess("")
  }

  const saveLot = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")
    setSuccess("")

    const initial = Number(form.quantite_initiale)
    const price = Number(form.prix_achat_unitaire)
    const numeroLot = form.numero_lot.trim()

    if (!establishmentId) {
      setError("Identifiant de l'établissement manquant.")
      return
    }

    if (
      !form.medicament_id ||
      !numeroLot ||
      !form.date_peremption ||
      !Number.isInteger(initial) ||
      initial <= 0 ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      setError(
        "Vérifiez les champs obligatoires. La quantité doit être un entier positif et le prix d'achat ne peut pas être négatif."
      )
      return
    }

    if (
      form.date_fabrication &&
      form.date_fabrication > form.date_peremption
    ) {
      setError(
        "La date de fabrication ne peut pas être postérieure à la date de péremption."
      )
      return
    }

    if (!editingId && form.date_peremption < today()) {
      setError(
        "Impossible d'ajouter un lot déjà périmé. Vérifiez la date de péremption."
      )
      return
    }

    if (form.date_fabrication && form.date_fabrication > today()) {
      setError("La date de fabrication ne peut pas être dans le futur.")
      return
    }

    setSaving(true)

    try {
      if (editingId) {
        // Les quantités, le médicament et le prix restent verrouillés.
        // Seules les informations descriptives et les dates sont modifiables.
        const { error: updateError } = await supabase
          .from("pharmacie_lots")
          .update({
            numero_lot: numeroLot,
            date_fabrication: form.date_fabrication || null,
            date_peremption: form.date_peremption,
          })
          .eq("id", editingId)
          .eq("establishment_id", establishmentId)

        if (updateError) throw updateError

        setSuccess("Lot modifié. Les quantités n'ont pas été changées.")
      } else {
        // La fonction SQL crée le lot, augmente le stock et inscrit
        // le mouvement de stock.
        const { error: rpcError } = await supabase.rpc(
          "pharmacie_enregistrer_lot",
          {
            p_establishment_id: establishmentId,
            p_medicament_id: form.medicament_id,
            p_numero_lot: numeroLot,
            p_date_fabrication: form.date_fabrication || null,
            p_date_peremption: form.date_peremption,
            p_quantite: initial,
            p_prix_achat_unitaire: price,
          }
        )

        if (rpcError) throw rpcError

        setSuccess(
          "Lot ajouté, stock mis à jour et mouvement enregistré."
        )
      }

      resetForm()
      await loadData()
    } catch (err) {
      setError(
        `Enregistrement impossible : ${
          err instanceof Error ? err.message : "erreur inconnue"
        }`
      )
    } finally {
      setSaving(false)
    }
  }

  const deleteLot = async (lot: Lot) => {
    const confirmed = window.confirm(
      `Supprimer le lot ${lot.numero_lot} ? Cette action ne doit être faite que si le lot a été saisi par erreur.`
    )

    if (!confirmed) return

    setError("")
    setSuccess("")
    setDeletingId(lot.id)

    try {
      const { count, error: checkError } = await supabase
        .from("pharmacie_mouvements_stock")
        .select("id", { count: "exact", head: true })
        .eq("lot_id", lot.id)
        .eq("establishment_id", establishmentId)

      if (checkError) throw checkError

      if (
        (count ?? 0) > 0 ||
        Number(lot.quantite_restante) !== Number(lot.quantite_initiale)
      ) {
        throw new Error(
          "Ce lot possède déjà des mouvements ou a été partiellement utilisé. Il ne peut pas être supprimé afin de préserver la traçabilité."
        )
      }

      const { error: deleteError } = await supabase
        .from("pharmacie_lots")
        .delete()
        .eq("id", lot.id)
        .eq("establishment_id", establishmentId)

      if (deleteError) throw deleteError

      setSuccess("Lot supprimé.")
      await loadData()
    } catch (err) {
      setError(
        `Suppression impossible : ${
          err instanceof Error ? err.message : "erreur inconnue"
        }`
      )
    } finally {
      setDeletingId(null)
    }
  }

  const statusStyle = (status: string): React.CSSProperties => ({
    display: "inline-block",
    padding: "4px 9px",
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 700,
    color:
      status === "Périmé"
        ? "#991b1b"
        : status === "Péremption proche"
          ? "#92400e"
          : status === "Épuisé"
            ? "#475569"
            : "#166534",
    background:
      status === "Périmé"
        ? "#fee2e2"
        : status === "Péremption proche"
          ? "#fef3c7"
          : status === "Épuisé"
            ? "#e2e8f0"
            : "#dcfce7",
  })

  const cardStyle: React.CSSProperties = {
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 16,
    background: "#fff",
  }

  const inputStyle: React.CSSProperties = {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    padding: "10px 11px",
    fontSize: 14,
    background: "#fff",
    color: "#111827",
  }

  const buttonStyle: React.CSSProperties = {
    border: 0,
    borderRadius: 8,
    padding: "10px 14px",
    fontWeight: 700,
    cursor: "pointer",
  }

  return (
    <div
      style={{
        color: "#111827",
        display: "grid",
        gap: 18,
        fontFamily: "inherit",
      }}
    >
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div
            style={{
              color: "#b91c1c",
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: 1,
            }}
          >
            PHARMACIE / INVENTAIRE
          </div>
          <h2 style={{ margin: "5px 0", fontSize: 25 }}>
            Lots & péremptions
          </h2>
          <p style={{ margin: 0, color: "#6b7280", fontSize: 14 }}>
            Suivez les lots et repérez les médicaments à retirer ou à
            réapprovisionner.
          </p>
        </div>

        <button
          type="button"
          style={{
            ...buttonStyle,
            background: "#b91c1c",
            color: "#fff",
          }}
          onClick={openNewForm}
        >
          ＋ Nouveau lot
        </button>
      </header>

      {error && (
        <div
          role="alert"
          style={{
            ...cardStyle,
            borderColor: "#fecaca",
            color: "#991b1b",
            background: "#fef2f2",
          }}
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          style={{
            ...cardStyle,
            borderColor: "#bbf7d0",
            color: "#166534",
            background: "#f0fdf4",
          }}
        >
          {success}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))",
          gap: 12,
        }}
      >
        <div style={cardStyle}>
          <div style={{ color: "#6b7280", fontSize: 13 }}>
            Lots enregistrés
          </div>
          <strong style={{ fontSize: 28 }}>{counts.total}</strong>
        </div>

        <div style={{ ...cardStyle, borderColor: "#fecaca" }}>
          <div style={{ color: "#991b1b", fontSize: 13 }}>Lots périmés</div>
          <strong style={{ fontSize: 28, color: "#b91c1c" }}>
            {counts.perimes}
          </strong>
        </div>

        <div style={{ ...cardStyle, borderColor: "#fde68a" }}>
          <div style={{ color: "#92400e", fontSize: 13 }}>
            Péremption sous 90 jours
          </div>
          <strong style={{ fontSize: 28, color: "#b45309" }}>
            {counts.proches}
          </strong>
        </div>

        <div style={cardStyle}>
          <div style={{ color: "#6b7280", fontSize: 13 }}>
            Lots avec quantité ≤ 10
          </div>
          <strong style={{ fontSize: 28 }}>{counts.faibles}</strong>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={saveLot}
          style={{ ...cardStyle, display: "grid", gap: 12 }}
        >
          <h3 style={{ margin: 0 }}>
            {editingId ? "Modifier un lot" : "Enregistrer un nouveau lot"}
          </h3>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
              gap: 12,
            }}
          >
            <label
              style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 700 }}
            >
              Médicament *
              <select
                required
                disabled={Boolean(editingId)}
                style={{
                  ...inputStyle,
                  background: editingId ? "#f3f4f6" : "#fff",
                }}
                value={form.medicament_id}
                onChange={(e) =>
                  setForm((f) => ({ ...f, medicament_id: e.target.value }))
                }
              >
                <option value="">Sélectionner un médicament</option>
                {medicaments.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nom}
                    {m.code ? ` (${m.code})` : ""}
                  </option>
                ))}
              </select>
            </label>

            <label
              style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 700 }}
            >
              Numéro de lot *
              <input
                required
                style={inputStyle}
                value={form.numero_lot}
                onChange={(e) =>
                  setForm((f) => ({ ...f, numero_lot: e.target.value }))
                }
                placeholder="Ex. LOT-2026-001"
              />
            </label>

            <label
              style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 700 }}
            >
              Quantité reçue *
              <input
                required
                type="number"
                min="1"
                step="1"
                disabled={Boolean(editingId)}
                style={{
                  ...inputStyle,
                  background: editingId ? "#f3f4f6" : "#fff",
                }}
                value={form.quantite_initiale}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    quantite_initiale: e.target.value,
                  }))
                }
              />
              {editingId && (
                <small style={{ color: "#6b7280", fontWeight: 400 }}>
                  La quantité est verrouillée en modification pour protéger
                  l'historique.
                </small>
              )}
            </label>

            <label
              style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 700 }}
            >
              Prix d'achat unitaire *
              <input
                required
                type="number"
                min="0"
                step="0.01"
                disabled={Boolean(editingId)}
                style={{
                  ...inputStyle,
                  background: editingId ? "#f3f4f6" : "#fff",
                }}
                value={form.prix_achat_unitaire}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    prix_achat_unitaire: e.target.value,
                  }))
                }
              />
              {editingId && (
                <small style={{ color: "#6b7280", fontWeight: 400 }}>
                  Le prix d'achat est verrouillé en modification.
                </small>
              )}
            </label>

            <label
              style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 700 }}
            >
              Date de fabrication
              <input
                type="date"
                max={today()}
                style={inputStyle}
                value={form.date_fabrication}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    date_fabrication: e.target.value,
                  }))
                }
              />
            </label>

            <label
              style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 700 }}
            >
              Date de péremption *
              <input
                required
                type="date"
                min={form.date_fabrication || today()}
                style={inputStyle}
                value={form.date_peremption}
                onChange={(e) =>
                  setForm((f) => ({ ...f, date_peremption: e.target.value }))
                }
              />
            </label>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              disabled={saving}
              type="submit"
              style={{
                ...buttonStyle,
                background: "#b91c1c",
                color: "#fff",
                opacity: saving ? 0.6 : 1,
              }}
            >
              {saving ? "Enregistrement…" : "Enregistrer le lot"}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={resetForm}
              style={{
                ...buttonStyle,
                background: "#f3f4f6",
                color: "#111827",
              }}
            >
              Annuler
            </button>
          </div>
        </form>
      )}

      <section style={{ ...cardStyle, display: "grid", gap: 12 }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <input
            aria-label="Rechercher un lot"
            style={{ ...inputStyle, flex: "1 1 220px" }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher médicament ou numéro de lot…"
          />

          <select
            aria-label="Filtrer les lots"
            style={{ ...inputStyle, flex: "0 1 220px" }}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="tous">Tous les lots</option>
            <option value="perimes">Périmés</option>
            <option value="proches">Péremption sous 90 jours</option>
            <option value="faible">Quantité faible (≤ 10)</option>
            <option value="epuises">Épuisés</option>
          </select>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            style={{
              ...buttonStyle,
              background: "#f3f4f6",
              color: "#111827",
              opacity: loading ? 0.6 : 1,
            }}
          >
            {loading ? "Actualisation…" : "↻ Actualiser"}
          </button>
        </div>

        {loading ? (
          <p>Chargement des lots…</p>
        ) : filteredLots.length === 0 ? (
          <p style={{ color: "#6b7280", margin: 0 }}>
            Aucun lot ne correspond à cette recherche.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                minWidth: 850,
                fontSize: 13,
              }}
            >
              <thead>
                <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                  {[
                    "Médicament",
                    "N° lot",
                    "Qté initiale",
                    "Qté restante",
                    "Prix achat/unité",
                    "Fabrication",
                    "Péremption",
                    "État",
                    "Actions",
                  ].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: 11,
                        borderBottom: "1px solid #e5e7eb",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {filteredLots.map((lot) => {
                  const name =
                    lot.pharmacie_medicaments?.nom ??
                    medicaments.find((m) => m.id === lot.medicament_id)?.nom ??
                    "Médicament"

                  const status = getStatus(lot)

                  return (
                    <tr
                      key={lot.id}
                      style={{
                        background: status === "Périmé" ? "#fff7f7" : "#fff",
                      }}
                    >
                      <td
                        style={{
                          padding: 11,
                          borderBottom: "1px solid #f3f4f6",
                          fontWeight: 700,
                        }}
                      >
                        {name}
                      </td>

                      <td
                        style={{
                          padding: 11,
                          borderBottom: "1px solid #f3f4f6",
                        }}
                      >
                        {lot.numero_lot}
                      </td>

                      <td
                        style={{
                          padding: 11,
                          borderBottom: "1px solid #f3f4f6",
                        }}
                      >
                        {lot.quantite_initiale}
                      </td>

                      <td
                        style={{
                          padding: 11,
                          borderBottom: "1px solid #f3f4f6",
                          fontWeight: 700,
                        }}
                      >
                        {lot.quantite_restante}
                      </td>

                      <td
                        style={{
                          padding: 11,
                          borderBottom: "1px solid #f3f4f6",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {Number(lot.prix_achat_unitaire).toLocaleString(
                          "fr-FR"
                        )}
                      </td>

                      <td
                        style={{
                          padding: 11,
                          borderBottom: "1px solid #f3f4f6",
                        }}
                      >
                        {dateLabel(lot.date_fabrication)}
                      </td>

                      <td
                        style={{
                          padding: 11,
                          borderBottom: "1px solid #f3f4f6",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {dateLabel(lot.date_peremption)}
                      </td>

                      <td
                        style={{
                          padding: 11,
                          borderBottom: "1px solid #f3f4f6",
                        }}
                      >
                        <span style={statusStyle(status)}>{status}</span>
                      </td>

                      <td
                        style={{
                          padding: 11,
                          borderBottom: "1px solid #f3f4f6",
                          whiteSpace: "nowrap",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => editLot(lot)}
                          style={{
                            ...buttonStyle,
                            padding: "6px 9px",
                            background: "#f3f4f6",
                            color: "#111827",
                            marginRight: 5,
                          }}
                        >
                          Modifier
                        </button>

                        <button
                          type="button"
                          disabled={deletingId === lot.id}
                          onClick={() => void deleteLot(lot)}
                          style={{
                            ...buttonStyle,
                            padding: "6px 9px",
                            background: "#fee2e2",
                            color: "#991b1b",
                            opacity: deletingId === lot.id ? 0.6 : 1,
                          }}
                        >
                          {deletingId === lot.id ? "Suppression…" : "Supprimer"}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <p style={{ color: "#6b7280", fontSize: 12, margin: 0 }}>
          Les alertes sont calculées à l'ouverture et à l'actualisation de la
          page. Un lot périmé n'est pas automatiquement retiré du stock par ce
          composant. Son retrait doit être enregistré par une opération de
          stock traçable.
        </p>
      </section>
    </div>
  )
}
