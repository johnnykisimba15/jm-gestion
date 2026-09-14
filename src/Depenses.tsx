import React, { useEffect, useMemo, useState } from "react"
import { supabase } from "./lib/supabaseClient"

type Props = {
  establishmentId: string
  onBack: () => void
}

type Depense = {
  id: string
  etablissement_id: string
  utilisateur_id: string | null
  libelle: string
  categorie: string
  montant: number
  devise: string
  mode_paiement: string
  description: string | null
  date_depense: string
  created_at: string
  updated_at: string
}

const CATEGORIES = [
  "Alimentation",
  "Transport",
  "Électricité",
  "Eau",
  "Loyer",
  "Salaires",
  "Fournitures",
  "Entretien",
  "Réparation",
  "Communication",
  "Internet",
  "Administration",
  "Achat de matériel",
  "Taxes et impôts",
  "Autre",
]

const MODES_PAIEMENT = [
  "Espèces",
  "Mobile Money",
  "Virement bancaire",
  "Carte bancaire",
  "Chèque",
  "Autre",
]

const DEVISES = ["CDF", "USD"]

const emptyForm = {
  libelle: "",
  categorie: "Autre",
  montant: "",
  devise: "CDF",
  mode_paiement: "Espèces",
  description: "",
  date_depense: new Date().toISOString().split("T")[0],
}

function formatMoney(value: number, devise: string) {
  return `${Number(value || 0).toLocaleString("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${devise}`
}

function formatDate(date: string) {
  if (!date) return "—"

  const d = new Date(`${date}T00:00:00`)

  if (Number.isNaN(d.getTime())) return date

  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

export default function Depenses({
  establishmentId,
  onBack,
}: Props) {
  const [depenses, setDepenses] = useState<Depense[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [form, setForm] = useState(emptyForm)

  const [search, setSearch] = useState("")
  const [filterCategorie, setFilterCategorie] = useState("Toutes")
  const [filterDevise, setFilterDevise] = useState("Toutes")
  const [filterMode, setFilterMode] = useState("Tous")

  const [dateDebut, setDateDebut] = useState("")
  const [dateFin, setDateFin] = useState("")

  async function loadDepenses() {
    setLoading(true)
    setError("")

    try {
      const { data, error: fetchError } = await supabase
        .from("depenses")
        .select(
          "id, etablissement_id, utilisateur_id, libelle, categorie, montant, devise, mode_paiement, description, date_depense, created_at, updated_at"
        )
        .eq("etablissement_id", establishmentId)
        .order("date_depense", {
          ascending: false,
        })
        .order("created_at", {
          ascending: false,
        })

      if (fetchError) {
        throw fetchError
      }

      setDepenses(data || [])
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Impossible de charger les dépenses."
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDepenses()
  }, [establishmentId])

  function openAddForm() {
    setEditingId(null)

    setForm({
      ...emptyForm,
      date_depense: new Date()
        .toISOString()
        .split("T")[0],
    })

    setError("")
    setShowForm(true)
  }

  function openEditForm(depense: Depense) {
    setEditingId(depense.id)

    setForm({
      libelle: depense.libelle || "",
      categorie: depense.categorie || "Autre",
      montant: String(depense.montant || ""),
      devise: depense.devise || "CDF",
      mode_paiement:
        depense.mode_paiement || "Espèces",
      description: depense.description || "",
      date_depense:
        depense.date_depense ||
        new Date().toISOString().split("T")[0],
    })

    setError("")
    setShowForm(true)
  }

  function closeForm() {
    setShowForm(false)
    setEditingId(null)
    setForm(emptyForm)
  }

  function updateForm(
    field: keyof typeof emptyForm,
    value: string
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }))
  }

  async function getCurrentUserId() {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError) {
      throw userError
    }

    return user?.id || null
  }

  async function handleSubmit(
    event: React.FormEvent
  ) {
    event.preventDefault()

    setError("")

    const libelle = form.libelle.trim()
    const montant = Number(form.montant)

    if (!libelle) {
      setError(
        "Veuillez saisir le libellé de la dépense."
      )
      return
    }

    if (!form.categorie) {
      setError(
        "Veuillez sélectionner une catégorie."
      )
      return
    }

    if (!Number.isFinite(montant) || montant <= 0) {
      setError(
        "Le montant doit être supérieur à zéro."
      )
      return
    }

    if (!form.date_depense) {
      setError(
        "Veuillez sélectionner la date de la dépense."
      )
      return
    }

    setSaving(true)

    try {
      const utilisateurId =
        await getCurrentUserId()

      if (!utilisateurId) {
        throw new Error(
          "Utilisateur non connecté."
        )
      }

      if (editingId) {
        const { error: updateError } =
          await supabase
            .from("depenses")
            .update({
              libelle,
              categorie: form.categorie,
              montant,
              devise: form.devise,
              mode_paiement:
                form.mode_paiement,
              description:
                form.description.trim() || null,
              date_depense:
                form.date_depense,
              updated_at:
                new Date().toISOString(),
            })
            .eq("id", editingId)
            .eq(
              "etablissement_id",
              establishmentId
            )

        if (updateError) {
          throw updateError
        }

        alert(
          "La dépense a été modifiée avec succès."
        )
      } else {
        const { error: insertError } =
          await supabase
            .from("depenses")
            .insert({
              etablissement_id:
                establishmentId,
              utilisateur_id:
                utilisateurId,
              libelle,
              categorie: form.categorie,
              montant,
              devise: form.devise,
              mode_paiement:
                form.mode_paiement,
              description:
                form.description.trim() || null,
              date_depense:
                form.date_depense,
            })

        if (insertError) {
          throw insertError
        }

        alert(
          "La dépense a été enregistrée avec succès."
        )
      }

      closeForm()
      await loadDepenses()
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Une erreur est survenue lors de l'enregistrement."
      )
    } finally {
      setSaving(false)
    }
  }

  async function deleteDepense(depense: Depense) {
    const confirmed = window.confirm(
      `Voulez-vous vraiment supprimer la dépense "${depense.libelle}" ?`
    )

    if (!confirmed) return

    try {
      setError("")

      const { error: deleteError } =
        await supabase
          .from("depenses")
          .delete()
          .eq("id", depense.id)
          .eq(
            "etablissement_id",
            establishmentId
          )

      if (deleteError) {
        throw deleteError
      }

      await loadDepenses()

      alert("Dépense supprimée avec succès.")
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Impossible de supprimer la dépense."
      )
    }
  }

  const filteredDepenses = useMemo(() => {
    const texte = search
      .trim()
      .toLowerCase()

    return depenses.filter((depense) => {
      const matchesSearch =
        !texte ||
        depense.libelle
          .toLowerCase()
          .includes(texte) ||
        depense.categorie
          .toLowerCase()
          .includes(texte) ||
        (depense.description || "")
          .toLowerCase()
          .includes(texte) ||
        depense.mode_paiement
          .toLowerCase()
          .includes(texte)

      const matchesCategorie =
        filterCategorie === "Toutes" ||
        depense.categorie ===
          filterCategorie

      const matchesDevise =
        filterDevise === "Toutes" ||
        depense.devise === filterDevise

      const matchesMode =
        filterMode === "Tous" ||
        depense.mode_paiement === filterMode

      const matchesDateDebut =
        !dateDebut ||
        depense.date_depense >= dateDebut

      const matchesDateFin =
        !dateFin ||
        depense.date_depense <= dateFin

      return (
        matchesSearch &&
        matchesCategorie &&
        matchesDevise &&
        matchesMode &&
        matchesDateDebut &&
        matchesDateFin
      )
    })
  }, [
    depenses,
    search,
    filterCategorie,
    filterDevise,
    filterMode,
    dateDebut,
    dateFin,
  ])

  const statistiques = useMemo(() => {
    const cdf = filteredDepenses
      .filter(
        (depense) => depense.devise === "CDF"
      )
      .reduce(
        (total, depense) =>
          total + Number(depense.montant || 0),
        0
      )

    const usd = filteredDepenses
      .filter(
        (depense) => depense.devise === "USD"
      )
      .reduce(
        (total, depense) =>
          total + Number(depense.montant || 0),
        0
      )

    const categories = new Set(
      filteredDepenses.map(
        (depense) => depense.categorie
      )
    ).size

    return {
      nombre: filteredDepenses.length,
      cdf,
      usd,
      categories,
    }
  }, [filteredDepenses])

  function imprimer() {
    window.print()
  }

  function resetFilters() {
    setSearch("")
    setFilterCategorie("Toutes")
    setFilterDevise("Toutes")
    setFilterMode("Tous")
    setDateDebut("")
    setDateFin("")
  }

  return (
    <div style={styles.page}>
      <style>{`
        @keyframes depensesSpin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }

        @media (max-width: 900px) {
          .depenses-controls-grid {
            grid-template-columns: 1fr 1fr !important;
          }

          .depenses-stats-grid {
            grid-template-columns: 1fr 1fr !important;
          }

          .depenses-form-grid {
            grid-template-columns: 1fr !important;
          }
        }

        @media (max-width: 600px) {
          .depenses-controls-grid,
          .depenses-stats-grid {
            grid-template-columns: 1fr !important;
          }

          .depenses-topbar {
            flex-direction: column !important;
            align-items: stretch !important;
          }

          .depenses-topbar button {
            width: 100% !important;
          }

          .depenses-bulletin-header {
            flex-direction: column !important;
            align-items: flex-start !important;
          }
        }

        @media print {
          body {
            background: white !important;
          }

          .no-print {
            display: none !important;
          }

          .depenses-print-area {
            box-shadow: none !important;
            border: none !important;
            margin: 0 !important;
            max-width: none !important;
          }

          .depenses-print-table {
            font-size: 10px !important;
          }

          @page {
            size: A4 landscape;
            margin: 8mm;
          }
        }
      `}</style>

      <div
        className="no-print depenses-topbar"
        style={styles.topbar}
      >
        <button
          onClick={onBack}
          style={styles.backButton}
        >
          ← Retour
        </button>

        <div style={styles.titleArea}>
          <div style={styles.title}>
            💸 Dépenses
          </div>

          <div style={styles.subtitle}>
            Gestion et suivi des dépenses
          </div>
        </div>

        <div style={styles.topActions}>
          <button
            onClick={imprimer}
            style={styles.secondaryButton}
          >
            🖨️ Imprimer
          </button>

          <button
            onClick={openAddForm}
            style={styles.primaryButton}
          >
            + Nouvelle dépense
          </button>
        </div>
      </div>

      <main
        className="depenses-print-area"
        style={styles.container}
      >
        <div
          className="no-print"
          style={styles.headerCard}
        >
          <div>
            <h1 style={styles.heading}>
              💸 Gestion des dépenses
            </h1>

            <p style={styles.description}>
              Enregistrez, consultez et contrôlez
              toutes les dépenses de votre
              établissement.
            </p>
          </div>

          <button
            onClick={openAddForm}
            style={styles.primaryButton}
          >
            + Ajouter une dépense
          </button>
        </div>

        {error && (
          <div
            className="no-print"
            style={styles.error}
          >
            ⚠️ {error}
          </div>
        )}

        <div
          className="no-print depenses-stats-grid"
          style={styles.statsGrid}
        >
          <div style={styles.statCard}>
            <div style={styles.statIcon}>
              📋
            </div>

            <div>
              <div style={styles.statLabel}>
                Nombre de dépenses
              </div>

              <div style={styles.statValue}>
                {statistiques.nombre}
              </div>
            </div>
          </div>

          <div style={styles.statCard}>
            <div style={styles.statIcon}>
              🇨🇩
            </div>

            <div>
              <div style={styles.statLabel}>
                Total CDF
              </div>

              <div style={styles.statValue}>
                {formatMoney(
                  statistiques.cdf,
                  "CDF"
                )}
              </div>
            </div>
          </div>

          <div style={styles.statCard}>
            <div style={styles.statIcon}>
              💵
            </div>

            <div>
              <div style={styles.statLabel}>
                Total USD
              </div>

              <div style={styles.statValue}>
                {formatMoney(
                  statistiques.usd,
                  "USD"
                )}
              </div>
            </div>
          </div>

          <div style={styles.statCard}>
            <div style={styles.statIcon}>
              🏷️
            </div>

            <div>
              <div style={styles.statLabel}>
                Catégories utilisées
              </div>

              <div style={styles.statValue}>
                {statistiques.categories}
              </div>
            </div>
          </div>
        </div>

        <div
          className="no-print"
          style={styles.filterCard}
        >
          <div style={styles.filterHeader}>
            <div>
              <h2 style={styles.filterTitle}>
                🔎 Recherche et filtres
              </h2>

              <p style={styles.filterDescription}>
                Affinez la liste des dépenses.
              </p>
            </div>

            <button
              onClick={resetFilters}
              style={styles.resetButton}
            >
              Réinitialiser
            </button>
          </div>

          <div
            className="depenses-controls-grid"
            style={styles.controlsGrid}
          >
            <div style={styles.field}>
              <label style={styles.label}>
                Rechercher
              </label>

              <input
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Libellé, catégorie..."
                style={styles.input}
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Catégorie
              </label>

              <select
                value={filterCategorie}
                onChange={(event) =>
                  setFilterCategorie(
                    event.target.value
                  )
                }
                style={styles.input}
              >
                <option value="Toutes">
                  Toutes les catégories
                </option>

                {CATEGORIES.map((categorie) => (
                  <option
                    key={categorie}
                    value={categorie}
                  >
                    {categorie}
                  </option>
                ))}
              </select>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Devise
              </label>

              <select
                value={filterDevise}
                onChange={(event) =>
                  setFilterDevise(
                    event.target.value
                  )
                }
                style={styles.input}
              >
                <option value="Toutes">
                  Toutes
                </option>

                {DEVISES.map((devise) => (
                  <option
                    key={devise}
                    value={devise}
                  >
                    {devise}
                  </option>
                ))}
              </select>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Mode de paiement
              </label>

              <select
                value={filterMode}
                onChange={(event) =>
                  setFilterMode(
                    event.target.value
                  )
                }
                style={styles.input}
              >
                <option value="Tous">
                  Tous
                </option>

                {MODES_PAIEMENT.map((mode) => (
                  <option
                    key={mode}
                    value={mode}
                  >
                    {mode}
                  </option>
                ))}
              </select>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Date début
              </label>

              <input
                type="date"
                value={dateDebut}
                onChange={(event) =>
                  setDateDebut(
                    event.target.value
                  )
                }
                style={styles.input}
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Date fin
              </label>

              <input
                type="date"
                value={dateFin}
                onChange={(event) =>
                  setDateFin(
                    event.target.value
                  )
                }
                style={styles.input}
              />
            </div>
          </div>
        </div>

        <div style={styles.tableCard}>
          <div style={styles.tableHeader}>
            <div>
              <h2 style={styles.tableTitle}>
                Liste des dépenses
              </h2>

              <div style={styles.tableSubtitle}>
                {filteredDepenses.length} dépense
                {filteredDepenses.length > 1
                  ? "s"
                  : ""}{" "}
                affichée
                {filteredDepenses.length > 1
                  ? "s"
                  : ""}
              </div>
            </div>
          </div>

          {loading ? (
            <div style={styles.loading}>
              <div style={styles.spinner} />
              <p>
                Chargement des dépenses...
              </p>
            </div>
          ) : filteredDepenses.length === 0 ? (
            <div style={styles.empty}>
              <div style={styles.emptyIcon}>
                💸
              </div>

              <h3 style={styles.emptyTitle}>
                Aucune dépense trouvée
              </h3>

              <p style={styles.emptyText}>
                Aucune dépense ne correspond aux
                critères actuels.
              </p>

              <button
                className="no-print"
                onClick={openAddForm}
                style={styles.primaryButton}
              >
                + Ajouter une dépense
              </button>
            </div>
          ) : (
            <div style={styles.tableWrapper}>
              <table
                className="depenses-print-table"
                style={styles.table}
              >
                <thead>
                  <tr>
                    <th style={styles.th}>
                      Date
                    </th>

                    <th style={styles.th}>
                      Libellé
                    </th>

                    <th style={styles.th}>
                      Catégorie
                    </th>

                    <th style={styles.th}>
                      Montant
                    </th>

                    <th style={styles.th}>
                      Paiement
                    </th>

                    <th style={styles.th}>
                      Description
                    </th>

                    <th
                      className="no-print"
                      style={styles.th}
                    >
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredDepenses.map(
                    (depense) => (
                      <tr key={depense.id}>
                        <td style={styles.td}>
                          {formatDate(
                            depense.date_depense
                          )}
                        </td>

                        <td style={styles.td}>
                          <strong>
                            {depense.libelle}
                          </strong>
                        </td>

                        <td style={styles.td}>
                          <span
                            style={
                              styles.categoryBadge
                            }
                          >
                            {depense.categorie}
                          </span>
                        </td>

                        <td
                          style={{
                            ...styles.td,
                            fontWeight: 800,
                            whiteSpace:
                              "nowrap",
                          }}
                        >
                          {formatMoney(
                            Number(
                              depense.montant
                            ),
                            depense.devise
                          )}
                        </td>

                        <td style={styles.td}>
                          {depense.mode_paiement}
                        </td>

                        <td style={styles.td}>
                          {depense.description ||
                            "—"}
                        </td>

                        <td
                          className="no-print"
                          style={styles.actionsCell}
                        >
                          <button
                            onClick={() =>
                              openEditForm(
                                depense
                              )
                            }
                            style={
                              styles.editButton
                            }
                          >
                            ✏️
                          </button>

                          <button
                            onClick={() =>
                              deleteDepense(
                                depense
                              )
                            }
                            style={
                              styles.deleteButton
                            }
                          >
                            🗑️
                          </button>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div style={styles.printFooter}>
          <div>
            <strong>
              Rapport des dépenses
            </strong>
          </div>

          <div>
            Généré le{" "}
            {new Date().toLocaleDateString(
              "fr-FR"
            )}
          </div>
        </div>
      </main>

      {showForm && (
        <div
          className="no-print"
          style={styles.overlay}
          onMouseDown={(event) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              closeForm()
            }
          }}
        >
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <div>
                <h2 style={styles.modalTitle}>
                  {editingId
                    ? "✏️ Modifier la dépense"
                    : "💸 Nouvelle dépense"}
                </h2>

                <p style={styles.modalSubtitle}>
                  Saisissez les informations de la
                  dépense.
                </p>
              </div>

              <button
                onClick={closeForm}
                style={styles.closeButton}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div
                className="depenses-form-grid"
                style={styles.formGrid}
              >
                <div style={styles.fieldFull}>
                  <label style={styles.label}>
                    Libellé de la dépense *
                  </label>

                  <input
                    value={form.libelle}
                    onChange={(event) =>
                      updateForm(
                        "libelle",
                        event.target.value
                      )
                    }
                    placeholder="Ex : Achat de fournitures"
                    style={styles.input}
                    autoFocus
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>
                    Catégorie *
                  </label>

                  <select
                    value={form.categorie}
                    onChange={(event) =>
                      updateForm(
                        "categorie",
                        event.target.value
                      )
                    }
                    style={styles.input}
                  >
                    {CATEGORIES.map(
                      (categorie) => (
                        <option
                          key={categorie}
                          value={categorie}
                        >
                          {categorie}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>
                    Montant *
                  </label>

                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.montant}
                    onChange={(event) =>
                      updateForm(
                        "montant",
                        event.target.value
                      )
                    }
                    placeholder="0.00"
                    style={styles.input}
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>
                    Devise *
                  </label>

                  <select
                    value={form.devise}
                    onChange={(event) =>
                      updateForm(
                        "devise",
                        event.target.value
                      )
                    }
                    style={styles.input}
                  >
                    {DEVISES.map((devise) => (
                      <option
                        key={devise}
                        value={devise}
                      >
                        {devise}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>
                    Mode de paiement *
                  </label>

                  <select
                    value={
                      form.mode_paiement
                    }
                    onChange={(event) =>
                      updateForm(
                        "mode_paiement",
                        event.target.value
                      )
                    }
                    style={styles.input}
                  >
                    {MODES_PAIEMENT.map(
                      (mode) => (
                        <option
                          key={mode}
                          value={mode}
                        >
                          {mode}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>
                    Date de la dépense *
                  </label>

                  <input
                    type="date"
                    value={
                      form.date_depense
                    }
                    onChange={(event) =>
                      updateForm(
                        "date_depense",
                        event.target.value
                      )
                    }
                    style={styles.input}
                  />
                </div>

                <div style={styles.fieldFull}>
                  <label style={styles.label}>
                    Description
                  </label>

                  <textarea
                    value={
                      form.description
                    }
                    onChange={(event) =>
                      updateForm(
                        "description",
                        event.target.value
                      )
                    }
                    placeholder="Détails ou informations complémentaires..."
                    style={
                      styles.textarea
                    }
                    rows={4}
                  />
                </div>
              </div>

              <div style={styles.modalFooter}>
                <button
                  type="button"
                  onClick={closeForm}
                  style={
                    styles.cancelButton
                  }
                  disabled={saving}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  style={styles.primaryButton}
                  disabled={saving}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                    ? "💾 Enregistrer les modifications"
                    : "💾 Enregistrer la dépense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

const styles: Record<
  string,
  React.CSSProperties
> = {
  page: {
    minHeight: "100vh",
    background: "#f4f6f9",
    color: "#172033",
    fontFamily:
      "Arial, Helvetica, sans-serif",
  },

  topbar: {
    minHeight: "70px",
    padding: "12px 24px",
    background: "#ffffff",
    borderBottom:
      "1px solid #e5e7eb",
    display: "flex",
    alignItems: "center",
    gap: "20px",
    position: "sticky",
    top: 0,
    zIndex: 30,
  },

  backButton: {
    border: "none",
    background: "#f3f4f6",
    color: "#172033",
    padding: "11px 16px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 700,
  },

  titleArea: {
    flex: 1,
  },

  title: {
    fontSize: "20px",
    fontWeight: 900,
  },

  subtitle: {
    marginTop: "3px",
    color: "#667085",
    fontSize: "12px",
  },

  topActions: {
    display: "flex",
    gap: "10px",
  },

  container: {
    width: "100%",
    maxWidth: "1400px",
    margin: "0 auto",
    padding: "25px",
    boxSizing: "border-box",
  },

  headerCard: {
    background: "#ffffff",
    borderRadius: "18px",
    padding: "25px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "20px",
    boxShadow:
      "0 8px 30px rgba(0,0,0,0.05)",
  },

  heading: {
    margin: 0,
    fontSize: "30px",
    fontWeight: 900,
  },

  description: {
    margin: "8px 0 0",
    color: "#667085",
  },

  primaryButton: {
    border: "none",
    background: "#172033",
    color: "#ffffff",
    padding: "12px 18px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  secondaryButton: {
    border:
      "1px solid #d0d5dd",
    background: "#ffffff",
    color: "#172033",
    padding: "11px 16px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 700,
  },

  error: {
    marginTop: "18px",
    padding: "14px 16px",
    borderRadius: "10px",
    background: "#fff1f2",
    border:
      "1px solid #fecdd3",
    color: "#be123c",
    fontWeight: 600,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(4, minmax(0, 1fr))",
    gap: "15px",
    marginTop: "20px",
  },

  statCard: {
    background: "#ffffff",
    borderRadius: "15px",
    padding: "18px",
    display: "flex",
    alignItems: "center",
    gap: "14px",
    boxShadow:
      "0 6px 25px rgba(0,0,0,0.04)",
    border:
      "1px solid #edf0f3",
  },

  statIcon: {
    width: "44px",
    height: "44px",
    borderRadius: "12px",
    background: "#f3f4f6",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "21px",
  },

  statLabel: {
    fontSize: "12px",
    color: "#667085",
    fontWeight: 600,
  },

  statValue: {
    marginTop: "4px",
    fontSize: "18px",
    fontWeight: 900,
  },

  filterCard: {
    background: "#ffffff",
    borderRadius: "16px",
    padding: "20px",
    marginTop: "20px",
    boxShadow:
      "0 6px 25px rgba(0,0,0,0.04)",
  },

  filterHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    marginBottom: "18px",
  },

  filterTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: 900,
  },

  filterDescription: {
    margin: "4px 0 0",
    color: "#667085",
    fontSize: "12px",
  },

  resetButton: {
    border:
      "1px solid #d0d5dd",
    background: "#ffffff",
    borderRadius: "9px",
    padding: "9px 13px",
    cursor: "pointer",
    fontWeight: 700,
  },

  controlsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(3, minmax(0, 1fr))",
    gap: "15px",
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  fieldFull: {
    gridColumn: "1 / -1",
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  label: {
    fontSize: "13px",
    fontWeight: 800,
    color: "#344054",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "11px 12px",
    border:
      "1px solid #d0d5dd",
    borderRadius: "9px",
    background: "#ffffff",
    color: "#172033",
    outline: "none",
    fontSize: "14px",
  },

  textarea: {
    width: "100%",
    boxSizing: "border-box",
    padding: "11px 12px",
    border:
      "1px solid #d0d5dd",
    borderRadius: "9px",
    background: "#ffffff",
    color: "#172033",
    outline: "none",
    fontSize: "14px",
    resize: "vertical",
    fontFamily:
      "Arial, Helvetica, sans-serif",
  },

  tableCard: {
    background: "#ffffff",
    borderRadius: "16px",
    marginTop: "20px",
    overflow: "hidden",
    boxShadow:
      "0 6px 25px rgba(0,0,0,0.04)",
  },

  tableHeader: {
    padding: "20px",
    borderBottom:
      "1px solid #edf0f3",
  },

  tableTitle: {
    margin: 0,
    fontSize: "19px",
    fontWeight: 900,
  },

  tableSubtitle: {
    marginTop: "5px",
    color: "#667085",
    fontSize: "12px",
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: "13px",
  },

  th: {
    background: "#172033",
    color: "#ffffff",
    padding: "13px 11px",
    textAlign: "left",
    whiteSpace: "nowrap",
    border:
      "1px solid #263149",
  },

  td: {
    padding: "12px 11px",
    borderBottom:
      "1px solid #e5e7eb",
    verticalAlign: "middle",
  },

  categoryBadge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: "20px",
    background: "#f3f4f6",
    color: "#344054",
    fontSize: "11px",
    fontWeight: 700,
  },

  actionsCell: {
    padding: "10px",
    borderBottom:
      "1px solid #e5e7eb",
    whiteSpace: "nowrap",
  },

  editButton: {
    border: "none",
    background: "#eff6ff",
    padding: "8px 10px",
    borderRadius: "8px",
    cursor: "pointer",
    marginRight: "6px",
  },

  deleteButton: {
    border: "none",
    background: "#fff1f2",
    padding: "8px 10px",
    borderRadius: "8px",
    cursor: "pointer",
  },

  loading: {
    padding: "60px 20px",
    textAlign: "center",
    color: "#667085",
  },

  spinner: {
    width: "35px",
    height: "35px",
    border:
      "4px solid #e5e7eb",
    borderTop:
      "4px solid #172033",
    borderRadius: "50%",
    margin: "0 auto 15px",
    animation:
      "depensesSpin 0.8s linear infinite",
  },

  empty: {
    padding: "60px 20px",
    textAlign: "center",
  },

  emptyIcon: {
    fontSize: "50px",
  },

  emptyTitle: {
    margin: "12px 0 5px",
    fontSize: "20px",
  },

  emptyText: {
    color: "#667085",
    marginBottom: "20px",
  },

  printFooter: {
    display: "flex",
    justifyContent: "space-between",
    marginTop: "20px",
    padding: "12px 4px",
    color: "#667085",
    fontSize: "10px",
  },

  overlay: {
    position: "fixed",
    inset: 0,
    background:
      "rgba(15,23,42,0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    zIndex: 100,
    overflowY: "auto",
  },

  modal: {
    width: "100%",
    maxWidth: "720px",
    background: "#ffffff",
    borderRadius: "18px",
    boxShadow:
      "0 25px 70px rgba(0,0,0,0.25)",
    overflow: "hidden",
  },

  modalHeader: {
    padding: "20px 22px",
    borderBottom:
      "1px solid #e5e7eb",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },

  modalTitle: {
    margin: 0,
    fontSize: "21px",
    fontWeight: 900,
  },

  modalSubtitle: {
    margin: "5px 0 0",
    color: "#667085",
    fontSize: "12px",
  },

  closeButton: {
    border: "none",
    background: "#f3f4f6",
    width: "35px",
    height: "35px",
    borderRadius: "9px",
    fontSize: "24px",
    cursor: "pointer",
    lineHeight: 1,
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "1fr 1fr",
    gap: "16px",
    padding: "22px",
  },

  modalFooter: {
    padding: "16px 22px",
    borderTop:
      "1px solid #e5e7eb",
    display: "flex",
    justifyContent: "flex-end",
    gap: "10px",
  },

  cancelButton: {
    border:
      "1px solid #d0d5dd",
    background: "#ffffff",
    color: "#344054",
    padding: "11px 17px",
    borderRadius: "9px",
    cursor: "pointer",
    fontWeight: 700,
  },
}