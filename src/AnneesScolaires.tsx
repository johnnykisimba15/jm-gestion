import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type AnneeScolaire = {
  id: string
  establishment_id: string
  nom: string
  date_debut: string | null
  date_fin: string | null
  actif: boolean
  statut: string | null
  description: string | null
  created_at: string
  updated_at: string
}

type AnneesScolairesProps = {
  establishmentId: string
  onBack: () => void
}

type FormData = {
  nom: string
  date_debut: string
  date_fin: string
  statut: string
  description: string
}

// ============================================================
// FORMULAIRE INITIAL
// ============================================================

const emptyForm: FormData = {
  nom: "",
  date_debut: "",
  date_fin: "",
  statut: "Préparation",
  description: "",
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function AnneesScolaires({
  establishmentId,
  onBack,
}: AnneesScolairesProps) {
  const [annees, setAnnees] = useState<AnneeScolaire[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const [search, setSearch] = useState("")

  const [filter, setFilter] = useState<
    "toutes" | "actives" | "inactives"
  >("toutes")

  const [showForm, setShowForm] = useState(false)
  const [showDetails, setShowDetails] = useState(false)

  const [editingId, setEditingId] = useState<string | null>(
    null
  )

  const [selectedAnnee, setSelectedAnnee] =
    useState<AnneeScolaire | null>(null)

  const [form, setForm] = useState<FormData>(emptyForm)

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  const loadAnnees = useCallback(async () => {
    if (!establishmentId) {
      setError(
        "L'identifiant de l'établissement est manquant."
      )
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError("")

      const { data, error: supabaseError } = await supabase
        .from("annees_scolaires")
        .select("*")
        .eq("establishment_id", establishmentId)
        .order("date_debut", {
          ascending: false,
          nullsFirst: false,
        })

      if (supabaseError) {
        throw supabaseError
      }

      setAnnees((data ?? []) as AnneeScolaire[])
    } catch (err) {
      console.error(err)

      setError(
        "Impossible de charger les années scolaires. Vérifiez que la table « annees_scolaires » existe dans Supabase."
      )
    } finally {
      setLoading(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void loadAnnees()
  }, [loadAnnees])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const filteredAnnees = useMemo(() => {
    const query = search.trim().toLowerCase()

    return annees.filter((annee) => {
      const matchesSearch =
        !query ||
        annee.nom.toLowerCase().includes(query) ||
        (annee.statut ?? "")
          .toLowerCase()
          .includes(query) ||
        (annee.description ?? "")
          .toLowerCase()
          .includes(query)

      const matchesFilter =
        filter === "toutes" ||
        (filter === "actives" && annee.actif) ||
        (filter === "inactives" && !annee.actif)

      return matchesSearch && matchesFilter
    })
  }, [annees, search, filter])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const totalAnnees = annees.length

  const activeAnnees = annees.filter(
    (annee) => annee.actif
  ).length

  const inactiveAnnees = annees.filter(
    (annee) => !annee.actif
  ).length

  const preparationAnnees = annees.filter(
    (annee) => annee.statut === "Préparation"
  ).length

  // ==========================================================
  // OUVRIR AJOUT
  // ==========================================================

  function openCreateForm() {
    setEditingId(null)

    setForm({
      ...emptyForm,
    })

    setError("")
    setSuccess("")
    setShowForm(true)
  }

  // ==========================================================
  // OUVRIR MODIFICATION
  // ==========================================================

  function openEditForm(annee: AnneeScolaire) {
    setEditingId(annee.id)

    setForm({
      nom: annee.nom,
      date_debut: annee.date_debut ?? "",
      date_fin: annee.date_fin ?? "",
      statut: annee.statut ?? "Préparation",
      description: annee.description ?? "",
    })

    setError("")
    setSuccess("")
    setShowForm(true)
  }

  // ==========================================================
  // FERMER FORMULAIRE
  // ==========================================================

  function closeForm() {
    if (saving) return

    setShowForm(false)
    setEditingId(null)
    setForm(emptyForm)
  }

  // ==========================================================
  // MODIFICATION CHAMP
  // ==========================================================

  function updateField(
    field: keyof FormData,
    value: string
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  // ==========================================================
  // VALIDATION
  // ==========================================================

  function validateForm() {
    const nom = form.nom.trim()

    if (!nom) {
      return "Le nom de l'année scolaire est obligatoire."
    }

    if (form.date_debut && form.date_fin) {
      if (
        new Date(form.date_fin) <
        new Date(form.date_debut)
      ) {
        return "La date de fin doit être postérieure à la date de début."
      }
    }

    return ""
  }

  // ==========================================================
  // ENREGISTRER
  // ==========================================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    setError("")
    setSuccess("")

    const validationError = validateForm()

    if (validationError) {
      setError(validationError)
      return
    }

    if (!establishmentId) {
      setError(
        "Impossible d'enregistrer : établissement non identifié."
      )
      return
    }

    try {
      setSaving(true)

      const payload = {
        nom: form.nom.trim(),
        date_debut:
          form.date_debut || null,
        date_fin:
          form.date_fin || null,
        statut:
          form.statut.trim() || "Préparation",
        description:
          form.description.trim() || null,
        updated_at: new Date().toISOString(),
      }

      if (editingId) {
        const { error: updateError } =
          await supabase
            .from("annees_scolaires")
            .update(payload)
            .eq("id", editingId)
            .eq(
              "establishment_id",
              establishmentId
            )

        if (updateError) {
          throw updateError
        }

        setSuccess(
          "Année scolaire modifiée avec succès."
        )
      } else {
        const { error: insertError } =
          await supabase
            .from("annees_scolaires")
            .insert({
              establishment_id:
                establishmentId,
              nom: form.nom.trim(),
              date_debut:
                form.date_debut || null,
              date_fin:
                form.date_fin || null,
              statut:
                form.statut.trim() ||
                "Préparation",
              description:
                form.description.trim() ||
                null,
              actif: true,
            })

        if (insertError) {
          throw insertError
        }

        setSuccess(
          "Année scolaire ajoutée avec succès."
        )
      }

      await loadAnnees()

      setForm(emptyForm)
      setEditingId(null)

      setTimeout(() => {
        setShowForm(false)
        setSuccess("")
      }, 700)
    } catch (err) {
      console.error(err)

      setError(
        "Une erreur est survenue pendant l'enregistrement de l'année scolaire."
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // ACTIVER / DÉSACTIVER
  // ==========================================================

  async function toggleAnnee(
    annee: AnneeScolaire
  ) {
    try {
      setError("")
      setSuccess("")

      const { error: updateError } =
        await supabase
          .from("annees_scolaires")
          .update({
            actif: !annee.actif,
            updated_at:
              new Date().toISOString(),
          })
          .eq("id", annee.id)
          .eq(
            "establishment_id",
            establishmentId
          )

      if (updateError) {
        throw updateError
      }

      setAnnees((previous) =>
        previous.map((item) =>
          item.id === annee.id
            ? {
                ...item,
                actif: !item.actif,
              }
            : item
        )
      )

      setSuccess(
        annee.actif
          ? "Année scolaire désactivée."
          : "Année scolaire activée."
      )

      setTimeout(() => {
        setSuccess("")
      }, 1800)
    } catch (err) {
      console.error(err)

      setError(
        "Impossible de modifier le statut de cette année scolaire."
      )
    }
  }

  // ==========================================================
  // SUPPRESSION
  // ==========================================================

  async function deleteAnnee(
    annee: AnneeScolaire
  ) {
    const confirmed = window.confirm(
      `Voulez-vous vraiment supprimer l'année scolaire « ${annee.nom} » ?\n\nCette action est irréversible.`
    )

    if (!confirmed) return

    try {
      setError("")
      setSuccess("")

      const { error: deleteError } =
        await supabase
          .from("annees_scolaires")
          .delete()
          .eq("id", annee.id)
          .eq(
            "establishment_id",
            establishmentId
          )

      if (deleteError) {
        throw deleteError
      }

      setAnnees((previous) =>
        previous.filter(
          (item) => item.id !== annee.id
        )
      )

      if (
        selectedAnnee &&
        selectedAnnee.id === annee.id
      ) {
        setSelectedAnnee(null)
        setShowDetails(false)
      }

      setSuccess(
        "Année scolaire supprimée avec succès."
      )

      setTimeout(() => {
        setSuccess("")
      }, 1800)
    } catch (err) {
      console.error(err)

      setError(
        "Impossible de supprimer cette année scolaire."
      )
    }
  }

  // ==========================================================
  // DÉTAILS
  // ==========================================================

  function openDetails(
    annee: AnneeScolaire
  ) {
    setSelectedAnnee(annee)
    setShowDetails(true)
  }

  // ==========================================================
  // FORMAT DATE
  // ==========================================================

  function formatDate(value: string | null) {
    if (!value) return "Non définie"

    const date = new Date(value)

    if (Number.isNaN(date.getTime())) {
      return "Non définie"
    }

    return new Intl.DateTimeFormat("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(date)
  }

  // ==========================================================
  // STATUT STYLE
  // ==========================================================

  function getStatusStyle(
    statut: string | null
  ): CSSProperties {
    switch (statut) {
      case "En cours":
        return {
          background: "#ecfdf3",
          color: "#067647",
        }

      case "Terminée":
        return {
          background: "#f2f4f7",
          color: "#475467",
        }

      case "Suspendue":
        return {
          background: "#fff4e5",
          color: "#b54708",
        }

      default:
        return {
          background: "#eff4ff",
          color: "#175cd3",
        }
    }
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* =====================================================
          HEADER
      ===================================================== */}

      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <button
            type="button"
            onClick={onBack}
            style={styles.backButton}
          >
            ← Retour
          </button>

          <div>
            <div style={styles.eyebrow}>
              STRUCTURE SCOLAIRE
            </div>

            <h1 style={styles.title}>
              📅 Années scolaires
            </h1>

            <p style={styles.subtitle}>
              Gérez les différentes années
              scolaires de votre établissement.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          style={styles.primaryButton}
        >
          ＋ Nouvelle année
        </button>
      </header>

      {/* =====================================================
          ALERTES
      ===================================================== */}

      {error && (
        <div style={styles.errorAlert}>
          <span style={styles.alertIcon}>
            ⚠️
          </span>

          <div>
            <strong>Attention</strong>
            <div>{error}</div>
          </div>

          <button
            type="button"
            onClick={() => setError("")}
            style={styles.alertClose}
          >
            ×
          </button>
        </div>
      )}

      {success && (
        <div style={styles.successAlert}>
          <span style={styles.alertIcon}>
            ✓
          </span>

          <div>
            <strong>Opération réussie</strong>
            <div>{success}</div>
          </div>

          <button
            type="button"
            onClick={() => setSuccess("")}
            style={styles.alertClose}
          >
            ×
          </button>
        </div>
      )}

      {/* =====================================================
          STATISTIQUES
      ===================================================== */}

      <section style={styles.statsGrid}>
        <StatCard
          icon="📅"
          label="Total"
          value={totalAnnees}
          description="Années scolaires"
        />

        <StatCard
          icon="✅"
          label="Actives"
          value={activeAnnees}
          description="Années disponibles"
        />

        <StatCard
          icon="⏸️"
          label="Inactives"
          value={inactiveAnnees}
          description="Années désactivées"
        />

        <StatCard
          icon="📝"
          label="Préparation"
          value={preparationAnnees}
          description="Années en préparation"
        />
      </section>

      {/* =====================================================
          BARRE OUTILS
      ===================================================== */}

      <section style={styles.toolbar}>
        <div style={styles.searchWrapper}>
          <span style={styles.searchIcon}>
            🔎
          </span>

          <input
            type="text"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Rechercher une année scolaire..."
            style={styles.searchInput}
          />

          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              style={styles.clearSearch}
            >
              ×
            </button>
          )}
        </div>

        <div style={styles.filterGroup}>
          <button
            type="button"
            onClick={() =>
              setFilter("toutes")
            }
            style={{
              ...styles.filterButton,
              ...(filter === "toutes"
                ? styles.filterButtonActive
                : {}),
            }}
          >
            Toutes
          </button>

          <button
            type="button"
            onClick={() =>
              setFilter("actives")
            }
            style={{
              ...styles.filterButton,
              ...(filter === "actives"
                ? styles.filterButtonActive
                : {}),
            }}
          >
            Actives
          </button>

          <button
            type="button"
            onClick={() =>
              setFilter("inactives")
            }
            style={{
              ...styles.filterButton,
              ...(filter === "inactives"
                ? styles.filterButtonActive
                : {}),
            }}
          >
            Inactives
          </button>
        </div>
      </section>

      {/* =====================================================
          LISTE
      ===================================================== */}

      <main style={styles.contentCard}>
        <div style={styles.contentHeader}>
          <div>
            <h2 style={styles.contentTitle}>
              Liste des années scolaires
            </h2>

            <p style={styles.contentSubtitle}>
              {filteredAnnees.length} année
              {filteredAnnees.length > 1
                ? "s"
                : ""}{" "}
              affichée
              {filteredAnnees.length > 1
                ? "s"
                : ""}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              void loadAnnees()
            }
            style={styles.refreshButton}
            disabled={loading}
          >
            ↻ Actualiser
          </button>
        </div>

        {loading ? (
          <div style={styles.loadingBox}>
            <div style={styles.spinner} />

            <strong>
              Chargement des années scolaires...
            </strong>

            <span>
              Veuillez patienter.
            </span>
          </div>
        ) : filteredAnnees.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>
              📅
            </div>

            <h3 style={styles.emptyTitle}>
              Aucune année scolaire
            </h3>

            <p style={styles.emptyText}>
              {search ||
              filter !== "toutes"
                ? "Aucune année ne correspond à vos critères."
                : "Commencez par créer la première année scolaire de votre établissement."}
            </p>

            {!search &&
              filter === "toutes" && (
                <button
                  type="button"
                  onClick={openCreateForm}
                  style={styles.primaryButton}
                >
                  ＋ Créer une année
                </button>
              )}
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>
                    Année scolaire
                  </th>

                  <th style={styles.th}>
                    Début
                  </th>

                  <th style={styles.th}>
                    Fin
                  </th>

                  <th style={styles.th}>
                    Statut
                  </th>

                  <th style={styles.th}>
                    État
                  </th>

                  <th
                    style={{
                      ...styles.th,
                      textAlign: "right",
                    }}
                  >
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredAnnees.map(
                  (annee) => (
                    <tr
                      key={annee.id}
                      style={styles.tr}
                    >
                      <td style={styles.td}>
                        <div
                          style={
                            styles.anneeCell
                          }
                        >
                          <div
                            style={
                              styles.anneeIcon
                            }
                          >
                            📅
                          </div>

                          <div>
                            <strong
                              style={
                                styles.anneeName
                              }
                            >
                              {annee.nom}
                            </strong>

                            {annee.description && (
                              <span
                                style={
                                  styles.descriptionText
                                }
                              >
                                {
                                  annee.description
                                }
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td style={styles.td}>
                        {formatDate(
                          annee.date_debut
                        )}
                      </td>

                      <td style={styles.td}>
                        {formatDate(
                          annee.date_fin
                        )}
                      </td>

                      <td style={styles.td}>
                        <span
                          style={{
                            ...styles.statusBadge,
                            ...getStatusStyle(
                              annee.statut
                            ),
                          }}
                        >
                          {annee.statut ||
                            "Préparation"}
                        </span>
                      </td>

                      <td style={styles.td}>
                        <span
                          style={{
                            ...styles.statusBadge,
                            ...(annee.actif
                              ? styles.statusActive
                              : styles.statusInactive),
                          }}
                        >
                          {annee.actif
                            ? "● Active"
                            : "● Inactive"}
                        </span>
                      </td>

                      <td
                        style={{
                          ...styles.td,
                          textAlign:
                            "right",
                        }}
                      >
                        <div
                          style={
                            styles.actions
                          }
                        >
                          <button
                            type="button"
                            onClick={() =>
                              openDetails(
                                annee
                              )
                            }
                            style={
                              styles.actionButton
                            }
                            title="Voir les détails"
                          >
                            👁️
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              openEditForm(
                                annee
                              )
                            }
                            style={
                              styles.actionButton
                            }
                            title="Modifier"
                          >
                            ✏️
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void toggleAnnee(
                                annee
                              )
                            }
                            style={
                              styles.actionButton
                            }
                            title={
                              annee.actif
                                ? "Désactiver"
                                : "Activer"
                            }
                          >
                            {annee.actif
                              ? "⏸️"
                              : "▶️"}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void deleteAnnee(
                                annee
                              )
                            }
                            style={{
                              ...styles.actionButton,
                              ...styles.deleteAction,
                            }}
                            title="Supprimer"
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* =====================================================
          FORMULAIRE
      ===================================================== */}

      {showForm && (
        <div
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
                <div
                  style={
                    styles.modalEyebrow
                  }
                >
                  {editingId
                    ? "MODIFICATION"
                    : "NOUVELLE ANNÉE"}
                </div>

                <h2
                  style={styles.modalTitle}
                >
                  {editingId
                    ? "Modifier l'année scolaire"
                    : "Créer une année scolaire"}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeForm}
                style={styles.modalClose}
                disabled={saving}
              >
                ×
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              style={styles.form}
            >
              <div
                style={styles.formGrid}
              >
                <FormField
                  label="Nom de l'année scolaire"
                  required
                  value={form.nom}
                  onChange={(value) =>
                    updateField(
                      "nom",
                      value
                    )
                  }
                  placeholder="Ex. 2026-2027"
                />

                <div style={styles.field}>
                  <label
                    style={styles.label}
                  >
                    Statut
                  </label>

                  <select
                    value={form.statut}
                    onChange={(event) =>
                      updateField(
                        "statut",
                        event.target
                          .value
                      )
                    }
                    style={styles.input}
                  >
                    <option value="Préparation">
                      Préparation
                    </option>

                    <option value="En cours">
                      En cours
                    </option>

                    <option value="Terminée">
                      Terminée
                    </option>

                    <option value="Suspendue">
                      Suspendue
                    </option>
                  </select>
                </div>

                <div style={styles.field}>
                  <label
                    style={styles.label}
                  >
                    Date de début
                  </label>

                  <input
                    type="date"
                    value={
                      form.date_debut
                    }
                    onChange={(event) =>
                      updateField(
                        "date_debut",
                        event.target
                          .value
                      )
                    }
                    style={styles.input}
                  />
                </div>

                <div style={styles.field}>
                  <label
                    style={styles.label}
                  >
                    Date de fin
                  </label>

                  <input
                    type="date"
                    value={form.date_fin}
                    onChange={(event) =>
                      updateField(
                        "date_fin",
                        event.target
                          .value
                      )
                    }
                    style={styles.input}
                  />
                </div>
              </div>

              <div style={styles.field}>
                <label
                  style={styles.label}
                >
                  Description
                </label>

                <textarea
                  value={
                    form.description
                  }
                  onChange={(event) =>
                    updateField(
                      "description",
                      event.target.value
                    )
                  }
                  placeholder="Informations complémentaires sur cette année scolaire..."
                  rows={4}
                  style={styles.textarea}
                />
              </div>

              {error && (
                <div
                  style={
                    styles.formError
                  }
                >
                  ⚠️ {error}
                </div>
              )}

              {success && (
                <div
                  style={
                    styles.formSuccess
                  }
                >
                  ✓ {success}
                </div>
              )}

              <div
                style={
                  styles.modalFooter
                }
              >
                <button
                  type="button"
                  onClick={closeForm}
                  style={
                    styles.secondaryButton
                  }
                  disabled={saving}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  style={
                    styles.primaryButton
                  }
                  disabled={saving}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                    ? "💾 Enregistrer les modifications"
                    : "＋ Créer l'année"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================
          DÉTAILS
      ===================================================== */}

      {showDetails &&
        selectedAnnee && (
          <div
            style={styles.overlay}
            onMouseDown={(event) => {
              if (
                event.target ===
                event.currentTarget
              ) {
                setShowDetails(false)
              }
            }}
          >
            <div style={styles.modal}>
              <div
                style={
                  styles.modalHeader
                }
              >
                <div>
                  <div
                    style={
                      styles.modalEyebrow
                    }
                  >
                    DÉTAILS
                  </div>

                  <h2
                    style={
                      styles.modalTitle
                    }
                  >
                    {selectedAnnee.nom}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setShowDetails(false)
                  }
                  style={
                    styles.modalClose
                  }
                >
                  ×
                </button>
              </div>

              <div
                style={
                  styles.detailsGrid
                }
              >
                <DetailItem
                  label="Année scolaire"
                  value={
                    selectedAnnee.nom
                  }
                />

                <DetailItem
                  label="Statut"
                  value={
                    selectedAnnee.statut ||
                    "Préparation"
                  }
                />

                <DetailItem
                  label="Date de début"
                  value={formatDate(
                    selectedAnnee.date_debut
                  )}
                />

                <DetailItem
                  label="Date de fin"
                  value={formatDate(
                    selectedAnnee.date_fin
                  )}
                />

                <DetailItem
                  label="État"
                  value={
                    selectedAnnee.actif
                      ? "Active"
                      : "Inactive"
                  }
                />

                <DetailItem
                  label="Créée le"
                  value={formatDate(
                    selectedAnnee.created_at
                  )}
                />
              </div>

              <div
                style={
                  styles.detailDescription
                }
              >
                <span
                  style={
                    styles.detailLabel
                  }
                >
                  Description
                </span>

                <div
                  style={
                    styles.detailDescriptionBox
                  }
                >
                  {selectedAnnee.description ||
                    "Aucune description disponible."}
                </div>
              </div>

              <div
                style={
                  styles.modalFooter
                }
              >
                <button
                  type="button"
                  onClick={() => {
                    setShowDetails(false)
                    openEditForm(
                      selectedAnnee
                    )
                  }}
                  style={
                    styles.primaryButton
                  }
                >
                  ✏️ Modifier
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setShowDetails(false)
                  }
                  style={
                    styles.secondaryButton
                  }
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        )}
    </div>
  )
}

// ============================================================
// CARTE STATISTIQUE
// ============================================================

function StatCard({
  icon,
  label,
  value,
  description,
}: {
  icon: string
  label: string
  value: number
  description: string
}) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statIcon}>
        {icon}
      </div>

      <div style={styles.statContent}>
        <span style={styles.statLabel}>
          {label}
        </span>

        <strong style={styles.statValue}>
          {value}
        </strong>

        <span
          style={styles.statDescription}
        >
          {description}
        </span>
      </div>
    </div>
  )
}

// ============================================================
// CHAMP
// ============================================================

function FormField({
  label,
  required,
  value,
  onChange,
  placeholder,
}: {
  label: string
  required?: boolean
  value: string
  onChange: (value: string) => void
  placeholder: string
}) {
  return (
    <div style={styles.field}>
      <label style={styles.label}>
        {label}

        {required && (
          <span style={styles.required}>
            {" "}
            *
          </span>
        )}
      </label>

      <input
        type="text"
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
        placeholder={placeholder}
        style={styles.input}
        required={required}
      />
    </div>
  )
}

// ============================================================
// DÉTAIL
// ============================================================

function DetailItem({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div style={styles.detailItem}>
      <span style={styles.detailLabel}>
        {label}
      </span>

      <strong style={styles.detailValue}>
        {value}
      </strong>
    </div>
  )
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<
  string,
  CSSProperties
> = {
  page: {
    minHeight: "100vh",
    background:
      "linear-gradient(180deg, #f5f7fb 0%, #eef2f7 100%)",
    color: "#172033",
    padding: "28px",
    boxSizing: "border-box",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  header: {
    maxWidth: "1400px",
    margin: "0 auto 24px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "20px",
    flexWrap: "wrap",
  },

  headerLeft: {
    display: "flex",
    alignItems: "flex-start",
    gap: "16px",
  },

  backButton: {
    border: "1px solid #dbe2ea",
    background: "#ffffff",
    color: "#344054",
    borderRadius: "10px",
    padding: "10px 14px",
    fontSize: "14px",
    fontWeight: 600,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },

  eyebrow: {
    fontSize: "11px",
    fontWeight: 800,
    letterSpacing: "0.12em",
    color: "#667085",
    marginBottom: "5px",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    lineHeight: 1.2,
    fontWeight: 800,
    color: "#101828",
  },

  subtitle: {
    margin: "7px 0 0",
    color: "#667085",
    fontSize: "14px",
  },

  primaryButton: {
    border: "none",
    background:
      "linear-gradient(135deg, #175cd3, #155eef)",
    color: "#ffffff",
    borderRadius: "10px",
    padding: "12px 17px",
    fontSize: "14px",
    fontWeight: 700,
    cursor: "pointer",
    boxShadow:
      "0 6px 16px rgba(21, 94, 239, 0.18)",
  },

  secondaryButton: {
    border: "1px solid #d0d5dd",
    background: "#ffffff",
    color: "#344054",
    borderRadius: "10px",
    padding: "11px 17px",
    fontSize: "14px",
    fontWeight: 700,
    cursor: "pointer",
  },

  errorAlert: {
    maxWidth: "1400px",
    margin: "0 auto 16px",
    background: "#fff4f4",
    border: "1px solid #fecdca",
    color: "#b42318",
    borderRadius: "12px",
    padding: "13px 15px",
    display: "flex",
    alignItems: "flex-start",
    gap: "10px",
    fontSize: "13px",
  },

  successAlert: {
    maxWidth: "1400px",
    margin: "0 auto 16px",
    background: "#ecfdf3",
    border: "1px solid #abefc6",
    color: "#067647",
    borderRadius: "12px",
    padding: "13px 15px",
    display: "flex",
    alignItems: "flex-start",
    gap: "10px",
    fontSize: "13px",
  },

  alertIcon: {
    fontSize: "18px",
    lineHeight: 1,
  },

  alertClose: {
    marginLeft: "auto",
    border: "none",
    background: "transparent",
    color: "inherit",
    fontSize: "20px",
    cursor: "pointer",
  },

  statsGrid: {
    maxWidth: "1400px",
    margin: "0 auto 20px",
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "16px",
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e4e7ec",
    borderRadius: "16px",
    padding: "18px",
    display: "flex",
    alignItems: "center",
    gap: "15px",
    boxShadow:
      "0 4px 15px rgba(16, 24, 40, 0.04)",
  },

  statIcon: {
    width: "48px",
    height: "48px",
    borderRadius: "12px",
    background: "#eff4ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "23px",
    flexShrink: 0,
  },

  statContent: {
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },

  statLabel: {
    fontSize: "12px",
    color: "#667085",
    fontWeight: 600,
  },

  statValue: {
    fontSize: "25px",
    color: "#101828",
    lineHeight: 1.15,
  },

  statDescription: {
    fontSize: "11px",
    color: "#98a2b3",
  },

  toolbar: {
    maxWidth: "1400px",
    margin: "0 auto 18px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "14px",
    flexWrap: "wrap",
  },

  searchWrapper: {
    position: "relative",
    flex: "1 1 360px",
    maxWidth: "650px",
  },

  searchIcon: {
    position: "absolute",
    left: "14px",
    top: "50%",
    transform: "translateY(-50%)",
    fontSize: "15px",
    pointerEvents: "none",
  },

  searchInput: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #d0d5dd",
    background: "#ffffff",
    borderRadius: "11px",
    padding: "12px 40px",
    fontSize: "14px",
    outline: "none",
    color: "#101828",
  },

  clearSearch: {
    position: "absolute",
    right: "9px",
    top: "50%",
    transform: "translateY(-50%)",
    width: "28px",
    height: "28px",
    border: "none",
    background: "#f2f4f7",
    color: "#667085",
    borderRadius: "50%",
    cursor: "pointer",
    fontSize: "17px",
  },

  filterGroup: {
    display: "flex",
    gap: "7px",
    background: "#ffffff",
    border: "1px solid #e4e7ec",
    borderRadius: "11px",
    padding: "4px",
  },

  filterButton: {
    border: "none",
    background: "transparent",
    color: "#667085",
    borderRadius: "8px",
    padding: "8px 12px",
    fontSize: "13px",
    fontWeight: 600,
    cursor: "pointer",
  },

  filterButtonActive: {
    background: "#eff4ff",
    color: "#175cd3",
  },

  contentCard: {
    maxWidth: "1400px",
    margin: "0 auto",
    background: "#ffffff",
    border: "1px solid #e4e7ec",
    borderRadius: "16px",
    overflow: "hidden",
    boxShadow:
      "0 5px 20px rgba(16, 24, 40, 0.04)",
  },

  contentHeader: {
    padding: "20px 22px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "15px",
    borderBottom: "1px solid #eaecf0",
  },

  contentTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: 750,
    color: "#101828",
  },

  contentSubtitle: {
    margin: "4px 0 0",
    fontSize: "12px",
    color: "#667085",
  },

  refreshButton: {
    border: "1px solid #d0d5dd",
    background: "#ffffff",
    color: "#344054",
    borderRadius: "9px",
    padding: "9px 12px",
    fontSize: "13px",
    fontWeight: 650,
    cursor: "pointer",
  },

  loadingBox: {
    minHeight: "300px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "9px",
    color: "#667085",
    fontSize: "14px",
  },

  spinner: {
    width: "34px",
    height: "34px",
    borderRadius: "50%",
    border: "3px solid #e4e7ec",
    borderTopColor: "#175cd3",
    animation:
      "jmAnneesSpin 0.8s linear infinite",
  },

  emptyState: {
    minHeight: "340px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    padding: "30px",
    textAlign: "center",
  },

  emptyIcon: {
    width: "70px",
    height: "70px",
    borderRadius: "20px",
    background: "#eff4ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "32px",
    marginBottom: "15px",
  },

  emptyTitle: {
    margin: "0 0 7px",
    fontSize: "18px",
    color: "#101828",
  },

  emptyText: {
    maxWidth: "470px",
    margin: "0 0 18px",
    fontSize: "13px",
    color: "#667085",
    lineHeight: 1.6,
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "900px",
  },

  th: {
    background: "#f9fafb",
    color: "#667085",
    fontSize: "11px",
    fontWeight: 800,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    textAlign: "left",
    padding: "12px 16px",
    borderBottom: "1px solid #eaecf0",
    whiteSpace: "nowrap",
  },

  tr: {
    borderBottom: "1px solid #f2f4f7",
  },

  td: {
    padding: "14px 16px",
    fontSize: "13px",
    color: "#344054",
    verticalAlign: "middle",
  },

  anneeCell: {
    display: "flex",
    alignItems: "center",
    gap: "11px",
    minWidth: "220px",
  },

  anneeIcon: {
    width: "38px",
    height: "38px",
    borderRadius: "10px",
    background: "#eff4ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "18px",
    flexShrink: 0,
  },

  anneeName: {
    display: "block",
    color: "#101828",
    fontSize: "14px",
  },

  descriptionText: {
    display: "block",
    maxWidth: "260px",
    marginTop: "3px",
    color: "#98a2b3",
    fontSize: "11px",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },

  statusBadge: {
    display: "inline-flex",
    alignItems: "center",
    padding: "5px 9px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: 750,
  },

  statusActive: {
    background: "#ecfdf3",
    color: "#067647",
  },

  statusInactive: {
    background: "#f2f4f7",
    color: "#667085",
  },

  actions: {
    display: "flex",
    justifyContent: "flex-end",
    gap: "6px",
  },

  actionButton: {
    width: "34px",
    height: "34px",
    border: "1px solid #e4e7ec",
    background: "#ffffff",
    borderRadius: "8px",
    cursor: "pointer",
    fontSize: "14px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  deleteAction: {
    background: "#fff5f5",
    borderColor: "#fee4e2",
  },

  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(16, 24, 40, 0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    zIndex: 1000,
    boxSizing: "border-box",
  },

  modal: {
    width: "100%",
    maxWidth: "680px",
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "18px",
    boxShadow:
      "0 25px 70px rgba(16, 24, 40, 0.22)",
  },

  modalHeader: {
    padding: "21px 23px",
    borderBottom: "1px solid #eaecf0",
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: "15px",
  },

  modalEyebrow: {
    fontSize: "10px",
    fontWeight: 800,
    color: "#667085",
    letterSpacing: "0.1em",
    marginBottom: "5px",
  },

  modalTitle: {
    margin: 0,
    fontSize: "21px",
    color: "#101828",
  },

  modalClose: {
    width: "34px",
    height: "34px",
    border: "none",
    background: "#f2f4f7",
    color: "#667085",
    borderRadius: "9px",
    fontSize: "22px",
    cursor: "pointer",
    lineHeight: 1,
  },

  form: {
    padding: "22px",
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "17px",
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
    marginBottom: "17px",
  },

  label: {
    fontSize: "12px",
    fontWeight: 750,
    color: "#344054",
  },

  required: {
    color: "#d92d20",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #d0d5dd",
    background: "#ffffff",
    color: "#101828",
    borderRadius: "9px",
    padding: "11px 12px",
    fontSize: "13px",
    outline: "none",
  },

  textarea: {
    width: "100%",
    boxSizing: "border-box",
    resize: "vertical",
    minHeight: "100px",
    border: "1px solid #d0d5dd",
    background: "#ffffff",
    color: "#101828",
    borderRadius: "9px",
    padding: "11px 12px",
    fontSize: "13px",
    outline: "none",
    fontFamily: "inherit",
  },

  formError: {
    background: "#fff4f4",
    border: "1px solid #fecdca",
    color: "#b42318",
    borderRadius: "9px",
    padding: "10px 12px",
    fontSize: "12px",
    marginBottom: "15px",
  },

  formSuccess: {
    background: "#ecfdf3",
    border: "1px solid #abefc6",
    color: "#067647",
    borderRadius: "9px",
    padding: "10px 12px",
    fontSize: "12px",
    marginBottom: "15px",
  },

  modalFooter: {
    display: "flex",
    justifyContent: "flex-end",
    gap: "10px",
    paddingTop: "8px",
    flexWrap: "wrap",
  },

  detailsGrid: {
    padding: "22px 22px 5px",
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "12px",
  },

  detailItem: {
    border: "1px solid #eaecf0",
    background: "#f9fafb",
    borderRadius: "10px",
    padding: "12px",
    display: "flex",
    flexDirection: "column",
    gap: "5px",
  },

  detailLabel: {
    fontSize: "10px",
    color: "#667085",
    fontWeight: 800,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
  },

  detailValue: {
    fontSize: "13px",
    color: "#101828",
  },

  detailDescription: {
    padding: "18px 22px",
  },

  detailDescriptionBox: {
    marginTop: "7px",
    border: "1px solid #eaecf0",
    background: "#f9fafb",
    borderRadius: "10px",
    padding: "13px",
    color: "#475467",
    fontSize: "13px",
    lineHeight: 1.6,
    minHeight: "60px",
  },
}

// ============================================================
// ANIMATION
// ============================================================

if (
  typeof document !== "undefined" &&
  !document.getElementById(
    "jm-annees-scolaires-animation"
  )
) {
  const style = document.createElement("style")

  style.id =
    "jm-annees-scolaires-animation"

  style.textContent = `
    @keyframes jmAnneesSpin {
      from {
        transform: rotate(0deg);
      }

      to {
        transform: rotate(360deg);
      }
    }

    @media (max-width: 700px) {
      .jm-annees-mobile {
        grid-template-columns: 1fr !important;
      }
    }
  `

  document.head.appendChild(style)
}