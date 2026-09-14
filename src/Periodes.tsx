import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type PeriodesProps = {
  establishmentId: string
  onBack: () => void
}

type Periode = {
  id: string
  establishment_id: string
  nom: string
  code: string | null
  annee_scolaire: string
  type: "trimestre" | "semestre" | "periode" | "autre"
  date_debut: string
  date_fin: string
  description: string | null
  actif: boolean
  created_at: string
  updated_at: string | null
}

type FormData = {
  nom: string
  code: string
  annee_scolaire: string
  type: Periode["type"]
  date_debut: string
  date_fin: string
  description: string
  actif: boolean
}

// ============================================================
// UTILITAIRES
// ============================================================

function formatDate(value: string): string {
  if (!value) return "—"

  const date = new Date(`${value}T00:00:00`)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

function getTypeLabel(
  type: Periode["type"],
): string {
  switch (type) {
    case "trimestre":
      return "Trimestre"

    case "semestre":
      return "Semestre"

    case "periode":
      return "Période"

    default:
      return "Autre"
  }
}

function getDuree(
  dateDebut: string,
  dateFin: string,
): number | null {
  if (!dateDebut || !dateFin) return null

  const debut = new Date(
    `${dateDebut}T00:00:00`,
  )

  const fin = new Date(
    `${dateFin}T00:00:00`,
  )

  if (
    Number.isNaN(debut.getTime()) ||
    Number.isNaN(fin.getTime())
  ) {
    return null
  }

  const difference =
    fin.getTime() - debut.getTime()

  return Math.ceil(
    difference / (1000 * 60 * 60 * 24),
  ) + 1
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function Periodes({
  establishmentId,
  onBack,
}: PeriodesProps) {
  // ==========================================================
  // DONNÉES
  // ==========================================================

  const [periodes, setPeriodes] =
    useState<Periode[]>([])

  // ==========================================================
  // ÉTATS
  // ==========================================================

  const [loading, setLoading] =
    useState(true)

  const [saving, setSaving] =
    useState(false)

  const [search, setSearch] =
    useState("")

  const [filterAnnee, setFilterAnnee] =
    useState("toutes")

  const [filterType, setFilterType] =
    useState("tous")

  const [filterStatut, setFilterStatut] =
    useState("tous")

  const [showForm, setShowForm] =
    useState(false)

  const [editingId, setEditingId] =
    useState<string | null>(null)

  const [details, setDetails] =
    useState<Periode | null>(null)

  const [message, setMessage] =
    useState("")

  const [error, setError] =
    useState("")

  // ==========================================================
  // FORMULAIRE
  // ==========================================================

  const emptyForm: FormData = {
    nom: "",
    code: "",
    annee_scolaire: "",
    type: "trimestre",
    date_debut: "",
    date_fin: "",
    description: "",
    actif: true,
  }

  const [form, setForm] =
    useState<FormData>(emptyForm)

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  async function loadPeriodes() {
    setLoading(true)
    setError("")

    try {
      const { data, error: fetchError } =
        await supabase
          .from("periodes")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("date_debut", {
            ascending: true,
          })

      if (fetchError) {
        throw fetchError
      }

      setPeriodes(
        (data ?? []) as Periode[],
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les périodes.",
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadPeriodes()
  }, [establishmentId])

  // ==========================================================
  // ANNÉES SCOLAIRES
  // ==========================================================

  const anneesScolaires = useMemo(() => {
    return Array.from(
      new Set(
        periodes
          .map(
            (periode) =>
              periode.annee_scolaire,
          )
          .filter(Boolean),
      ),
    ).sort()
  }, [periodes])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const stats = useMemo(() => {
    const total = periodes.length

    const actives = periodes.filter(
      (periode) => periode.actif,
    ).length

    const inactives =
      total - actives

    const annees = new Set(
      periodes.map(
        (periode) =>
          periode.annee_scolaire,
      ),
    ).size

    const enCours = periodes.filter(
      (periode) => {
        if (
          !periode.date_debut ||
          !periode.date_fin
        ) {
          return false
        }

        const aujourdHui =
          new Date()

        const debut = new Date(
          `${periode.date_debut}T00:00:00`,
        )

        const fin = new Date(
          `${periode.date_fin}T23:59:59`,
        )

        return (
          periode.actif &&
          aujourdHui >= debut &&
          aujourdHui <= fin
        )
      },
    ).length

    return {
      total,
      actives,
      inactives,
      annees,
      enCours,
    }
  }, [periodes])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const filteredPeriodes = useMemo(() => {
    const valeur =
      search.trim().toLowerCase()

    return periodes.filter(
      (periode) => {
        const searchable = [
          periode.nom,
          periode.code ?? "",
          periode.annee_scolaire,
          periode.type,
          periode.description ?? "",
        ]
          .join(" ")
          .toLowerCase()

        const matchSearch =
          !valeur ||
          searchable.includes(valeur)

        const matchAnnee =
          filterAnnee === "toutes" ||
          periode.annee_scolaire ===
            filterAnnee

        const matchType =
          filterType === "tous" ||
          periode.type === filterType

        const matchStatut =
          filterStatut === "tous" ||
          (filterStatut === "actif" &&
            periode.actif) ||
          (filterStatut ===
            "inactif" &&
            !periode.actif)

        return (
          matchSearch &&
          matchAnnee &&
          matchType &&
          matchStatut
        )
      },
    )
  }, [
    periodes,
    search,
    filterAnnee,
    filterType,
    filterStatut,
  ])

  // ==========================================================
  // OUVRIR NOUVELLE PÉRIODE
  // ==========================================================

  function openCreate() {
    setEditingId(null)
    setForm({
      ...emptyForm,
    })
    setMessage("")
    setError("")
    setShowForm(true)
  }

  // ==========================================================
  // MODIFIER
  // ==========================================================

  function openEdit(
    periode: Periode,
  ) {
    setEditingId(periode.id)

    setForm({
      nom: periode.nom,
      code: periode.code ?? "",
      annee_scolaire:
        periode.annee_scolaire,
      type: periode.type,
      date_debut:
        periode.date_debut,
      date_fin:
        periode.date_fin,
      description:
        periode.description ?? "",
      actif: periode.actif,
    })

    setMessage("")
    setError("")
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
  // VALIDATION
  // ==========================================================

  function validateForm(): boolean {
    if (!form.nom.trim()) {
      setError(
        "Veuillez saisir le nom de la période.",
      )
      return false
    }

    if (!form.annee_scolaire.trim()) {
      setError(
        "Veuillez saisir l'année scolaire.",
      )
      return false
    }

    if (!form.date_debut) {
      setError(
        "Veuillez saisir la date de début.",
      )
      return false
    }

    if (!form.date_fin) {
      setError(
        "Veuillez saisir la date de fin.",
      )
      return false
    }

    const debut = new Date(
      `${form.date_debut}T00:00:00`,
    )

    const fin = new Date(
      `${form.date_fin}T00:00:00`,
    )

    if (fin < debut) {
      setError(
        "La date de fin doit être postérieure ou égale à la date de début.",
      )
      return false
    }

    return true
  }

  // ==========================================================
  // VÉRIFICATION CHEVAUCHEMENT
  // ==========================================================

  function hasOverlap(): boolean {
    const debut = new Date(
      `${form.date_debut}T00:00:00`,
    )

    const fin = new Date(
      `${form.date_fin}T23:59:59`,
    )

    return periodes.some(
      (periode) => {
        if (
          editingId &&
          periode.id === editingId
        ) {
          return false
        }

        if (
          periode.annee_scolaire !==
          form.annee_scolaire.trim()
        ) {
          return false
        }

        const periodeDebut =
          new Date(
            `${periode.date_debut}T00:00:00`,
          )

        const periodeFin =
          new Date(
            `${periode.date_fin}T23:59:59`,
          )

        return (
          debut <= periodeFin &&
          fin >= periodeDebut
        )
      },
    )
  }

  // ==========================================================
  // ENREGISTRER
  // ==========================================================

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    setMessage("")
    setError("")

    if (!validateForm()) {
      return
    }

    if (hasOverlap()) {
      setError(
        "Cette période chevauche déjà une autre période de la même année scolaire.",
      )
      return
    }

    setSaving(true)

    try {
      const payload = {
        establishment_id:
          establishmentId,
        nom: form.nom.trim(),
        code:
          form.code.trim() || null,
        annee_scolaire:
          form.annee_scolaire.trim(),
        type: form.type,
        date_debut:
          form.date_debut,
        date_fin:
          form.date_fin,
        description:
          form.description.trim() ||
          null,
        actif: form.actif,
        updated_at:
          new Date().toISOString(),
      }

      if (editingId) {
        const { error: updateError } =
          await supabase
            .from("periodes")
            .update(payload)
            .eq("id", editingId)
            .eq(
              "establishment_id",
              establishmentId,
            )

        if (updateError) {
          throw updateError
        }

        setMessage(
          "Période modifiée avec succès.",
        )
      } else {
        const { error: insertError } =
          await supabase
            .from("periodes")
            .insert(payload)

        if (insertError) {
          throw insertError
        }

        setMessage(
          "Période créée avec succès.",
        )
      }

      await loadPeriodes()
      closeForm()
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer la période.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // SUPPRESSION
  // ==========================================================

  async function handleDelete(
    periode: Periode,
  ) {
    const confirmed =
      window.confirm(
        `Voulez-vous supprimer la période « ${periode.nom} » ?`,
      )

    if (!confirmed) return

    setError("")
    setMessage("")

    try {
      const { error: deleteError } =
        await supabase
          .from("periodes")
          .delete()
          .eq("id", periode.id)
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (deleteError) {
        throw deleteError
      }

      setPeriodes((current) =>
        current.filter(
          (item) =>
            item.id !== periode.id,
        ),
      )

      setMessage(
        "Période supprimée avec succès.",
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer la période.",
      )
    }
  }

  // ==========================================================
  // ACTIVER / DÉSACTIVER
  // ==========================================================

  async function toggleActive(
    periode: Periode,
  ) {
    setError("")
    setMessage("")

    try {
      const nouveauStatut =
        !periode.actif

      const { error: updateError } =
        await supabase
          .from("periodes")
          .update({
            actif: nouveauStatut,
            updated_at:
              new Date().toISOString(),
          })
          .eq("id", periode.id)
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (updateError) {
        throw updateError
      }

      setPeriodes((current) =>
        current.map((item) =>
          item.id === periode.id
            ? {
                ...item,
                actif:
                  nouveauStatut,
              }
            : item,
        ),
      )

      setMessage(
        nouveauStatut
          ? "Période activée."
          : "Période désactivée.",
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de modifier le statut.",
      )
    }
  }

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function imprimer() {
    window.print()
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* ================================================== */}
      {/* HEADER */}
      {/* ================================================== */}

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
            <h1 style={styles.title}>
              📅 Périodes scolaires
            </h1>

            <p style={styles.subtitle}>
              Organisez les trimestres, semestres
              et différentes périodes de l'année
              scolaire.
            </p>
          </div>
        </div>

        <div style={styles.headerActions}>
          <button
            type="button"
            onClick={() =>
              void loadPeriodes()
            }
            style={styles.secondaryButton}
          >
            ↻ Actualiser
          </button>

          <button
            type="button"
            onClick={imprimer}
            style={styles.secondaryButton}
          >
            🖨️ Imprimer
          </button>

          <button
            type="button"
            onClick={openCreate}
            style={styles.primaryButton}
          >
            + Nouvelle période
          </button>
        </div>
      </header>

      {/* ================================================== */}
      {/* MESSAGES */}
      {/* ================================================== */}

      {message && (
        <div style={styles.successMessage}>
          ✓ {message}
        </div>
      )}

      {error && (
        <div style={styles.errorMessage}>
          ⚠️ {error}
        </div>
      )}

      {/* ================================================== */}
      {/* STATISTIQUES */}
      {/* ================================================== */}

      <section style={styles.statsGrid}>
        <StatCard
          icon="📅"
          label="Total périodes"
          value={String(stats.total)}
        />

        <StatCard
          icon="🟢"
          label="Périodes actives"
          value={String(stats.actives)}
        />

        <StatCard
          icon="⚪"
          label="Périodes inactives"
          value={String(stats.inactives)}
        />

        <StatCard
          icon="🏫"
          label="Années scolaires"
          value={String(stats.annees)}
        />

        <StatCard
          icon="⏳"
          label="En cours"
          value={String(stats.enCours)}
        />
      </section>

      {/* ================================================== */}
      {/* FILTRES */}
      {/* ================================================== */}

      <section style={styles.filterCard}>
        <div style={styles.searchWrapper}>
          <span>🔎</span>

          <input
            value={search}
            onChange={(event) =>
              setSearch(
                event.target.value,
              )
            }
            placeholder="Rechercher une période..."
            style={styles.searchInput}
          />
        </div>

        <select
          value={filterAnnee}
          onChange={(event) =>
            setFilterAnnee(
              event.target.value,
            )
          }
          style={styles.select}
        >
          <option value="toutes">
            Toutes les années
          </option>

          {anneesScolaires.map(
            (annee) => (
              <option
                key={annee}
                value={annee}
              >
                {annee}
              </option>
            ),
          )}
        </select>

        <select
          value={filterType}
          onChange={(event) =>
            setFilterType(
              event.target.value,
            )
          }
          style={styles.select}
        >
          <option value="tous">
            Tous les types
          </option>

          <option value="trimestre">
            Trimestres
          </option>

          <option value="semestre">
            Semestres
          </option>

          <option value="periode">
            Périodes
          </option>

          <option value="autre">
            Autres
          </option>
        </select>

        <select
          value={filterStatut}
          onChange={(event) =>
            setFilterStatut(
              event.target.value,
            )
          }
          style={styles.select}
        >
          <option value="tous">
            Tous les statuts
          </option>

          <option value="actif">
            Actives
          </option>

          <option value="inactif">
            Inactives
          </option>
        </select>

        <button
          type="button"
          onClick={() => {
            setSearch("")
            setFilterAnnee("toutes")
            setFilterType("tous")
            setFilterStatut("tous")
          }}
          style={styles.resetButton}
        >
          Réinitialiser
        </button>
      </section>

      {/* ================================================== */}
      {/* TABLEAU */}
      {/* ================================================== */}

      <section style={styles.tableCard}>
        <div style={styles.tableHeader}>
          <div>
            <h2 style={styles.tableTitle}>
              Liste des périodes
            </h2>

            <p style={styles.tableSubtitle}>
              {filteredPeriodes.length} période
              {filteredPeriodes.length >
              1
                ? "s"
                : ""}
            </p>
          </div>
        </div>

        {loading ? (
          <div style={styles.loading}>
            <div style={styles.spinner} />

            Chargement des périodes...
          </div>
        ) : filteredPeriodes.length ===
          0 ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>
              📅
            </div>

            <h3>
              Aucune période trouvée
            </h3>

            <p>
              Commencez par créer une période
              scolaire.
            </p>

            <button
              type="button"
              onClick={openCreate}
              style={styles.primaryButton}
            >
              + Nouvelle période
            </button>
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>
                    Période
                  </th>

                  <th style={styles.th}>
                    Code
                  </th>

                  <th style={styles.th}>
                    Année scolaire
                  </th>

                  <th style={styles.th}>
                    Type
                  </th>

                  <th style={styles.th}>
                    Début
                  </th>

                  <th style={styles.th}>
                    Fin
                  </th>

                  <th style={styles.th}>
                    Durée
                  </th>

                  <th style={styles.th}>
                    Statut
                  </th>

                  <th style={styles.th}>
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredPeriodes.map(
                  (periode) => {
                    const duree =
                      getDuree(
                        periode.date_debut,
                        periode.date_fin,
                      )

                    return (
                      <tr
                        key={periode.id}
                      >
                        <td style={styles.td}>
                          <div
                            style={
                              styles.periodName
                            }
                          >
                            {periode.nom}
                          </div>

                          {periode.description && (
                            <div
                              style={
                                styles.descriptionPreview
                              }
                            >
                              {
                                periode.description
                              }
                            </div>
                          )}
                        </td>

                        <td style={styles.td}>
                          {periode.code ? (
                            <span
                              style={
                                styles.codeBadge
                              }
                            >
                              {
                                periode.code
                              }
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>

                        <td style={styles.td}>
                          {
                            periode.annee_scolaire
                          }
                        </td>

                        <td style={styles.td}>
                          <span
                            style={
                              styles.typeBadge
                            }
                          >
                            {getTypeLabel(
                              periode.type,
                            )}
                          </span>
                        </td>

                        <td style={styles.td}>
                          {formatDate(
                            periode.date_debut,
                          )}
                        </td>

                        <td style={styles.td}>
                          {formatDate(
                            periode.date_fin,
                          )}
                        </td>

                        <td style={styles.td}>
                          {duree
                            ? `${duree} jour${
                                duree > 1
                                  ? "s"
                                  : ""
                              }`
                            : "—"}
                        </td>

                        <td style={styles.td}>
                          <span
                            style={{
                              ...styles.statusBadge,
                              ...(periode.actif
                                ? styles.activeBadge
                                : styles.inactiveBadge),
                            }}
                          >
                            {periode.actif
                              ? "Active"
                              : "Inactive"}
                          </span>
                        </td>

                        <td style={styles.td}>
                          <div
                            style={
                              styles.actionGroup
                            }
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setDetails(
                                  periode,
                                )
                              }
                              style={
                                styles.smallButton
                              }
                              title="Voir"
                            >
                              👁️
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                openEdit(
                                  periode,
                                )
                              }
                              style={
                                styles.smallButton
                              }
                              title="Modifier"
                            >
                              ✏️
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                void toggleActive(
                                  periode,
                                )
                              }
                              style={
                                styles.smallButton
                              }
                              title={
                                periode.actif
                                  ? "Désactiver"
                                  : "Activer"
                              }
                            >
                              {periode.actif
                                ? "⏸️"
                                : "▶️"}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                void handleDelete(
                                  periode,
                                )
                              }
                              style={{
                                ...styles.smallButton,
                                ...styles.deleteButton,
                              }}
                              title="Supprimer"
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  },
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ================================================== */}
      {/* MODALE FORMULAIRE */}
      {/* ================================================== */}

      {showForm && (
        <div style={styles.overlay}>
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <div>
                <h2 style={styles.modalTitle}>
                  {editingId
                    ? "Modifier la période"
                    : "Nouvelle période scolaire"}
                </h2>

                <p
                  style={
                    styles.modalSubtitle
                  }
                >
                  Configurez les informations de
                  la période scolaire.
                </p>
              </div>

              <button
                type="button"
                onClick={closeForm}
                style={styles.closeButton}
              >
                ×
              </button>
            </div>

            <form
              onSubmit={(event) =>
                void handleSubmit(event)
              }
            >
              <div style={styles.modalBody}>
                {/* NOM */}

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Nom de la période *
                  </label>

                  <input
                    value={form.nom}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        nom: event.target.value,
                      }))
                    }
                    placeholder="Ex. Premier trimestre"
                    style={styles.input}
                  />
                </div>

                {/* CODE + TYPE */}

                <div style={styles.formGrid}>
                  <div
                    style={styles.formGroup}
                  >
                    <label
                      style={styles.label}
                    >
                      Code
                    </label>

                    <input
                      value={form.code}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          code: event.target
                            .value
                            .toUpperCase(),
                        }))
                      }
                      placeholder="Ex. T1"
                      style={styles.input}
                    />
                  </div>

                  <div
                    style={styles.formGroup}
                  >
                    <label
                      style={styles.label}
                    >
                      Type *
                    </label>

                    <select
                      value={form.type}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          type: event.target
                            .value as Periode["type"],
                        }))
                      }
                      style={styles.input}
                    >
                      <option value="trimestre">
                        Trimestre
                      </option>

                      <option value="semestre">
                        Semestre
                      </option>

                      <option value="periode">
                        Période
                      </option>

                      <option value="autre">
                        Autre
                      </option>
                    </select>
                  </div>
                </div>

                {/* ANNÉE */}

                <div
                  style={styles.formGroup}
                >
                  <label style={styles.label}>
                    Année scolaire *
                  </label>

                  <input
                    value={
                      form.annee_scolaire
                    }
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        annee_scolaire:
                          event.target.value,
                      }))
                    }
                    placeholder="Ex. 2026-2027"
                    style={styles.input}
                  />

                  <small
                    style={
                      styles.helperText
                    }
                  >
                    Exemple : 2026-2027
                  </small>
                </div>

                {/* DATES */}

                <div style={styles.formGrid}>
                  <div
                    style={styles.formGroup}
                  >
                    <label
                      style={styles.label}
                    >
                      Date de début *
                    </label>

                    <input
                      type="date"
                      value={
                        form.date_debut
                      }
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          date_debut:
                            event.target.value,
                        }))
                      }
                      style={styles.input}
                    />
                  </div>

                  <div
                    style={styles.formGroup}
                  >
                    <label
                      style={styles.label}
                    >
                      Date de fin *
                    </label>

                    <input
                      type="date"
                      value={
                        form.date_fin
                      }
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          date_fin:
                            event.target.value,
                        }))
                      }
                      style={styles.input}
                    />
                  </div>
                </div>

                {/* APERÇU DURÉE */}

                {form.date_debut &&
                  form.date_fin &&
                  getDuree(
                    form.date_debut,
                    form.date_fin,
                  ) !== null && (
                    <div
                      style={
                        styles.durationPreview
                      }
                    >
                      📅 Durée prévue :{" "}
                      <strong>
                        {getDuree(
                          form.date_debut,
                          form.date_fin,
                        )}{" "}
                        jour
                        {getDuree(
                          form.date_debut,
                          form.date_fin,
                        )! > 1
                          ? "s"
                          : ""}
                      </strong>
                    </div>
                  )}

                {/* DESCRIPTION */}

                <div
                  style={styles.formGroup}
                >
                  <label
                    style={styles.label}
                  >
                    Description / observation
                  </label>

                  <textarea
                    value={
                      form.description
                    }
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        description:
                          event.target.value,
                      }))
                    }
                    rows={4}
                    placeholder="Description de cette période..."
                    style={
                      styles.textarea
                    }
                  />
                </div>

                {/* STATUT */}

                <label
                  style={styles.checkboxRow}
                >
                  <input
                    type="checkbox"
                    checked={form.actif}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        actif:
                          event.target.checked,
                      }))
                    }
                  />

                  <span>
                    Période active
                  </span>
                </label>
              </div>

              <div
                style={styles.modalFooter}
              >
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  style={
                    styles.cancelButton
                  }
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  style={
                    styles.primaryButton
                  }
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                      ? "Enregistrer les modifications"
                      : "Créer la période"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================== */}
      {/* MODALE DÉTAILS */}
      {/* ================================================== */}

      {details && (
        <div style={styles.overlay}>
          <div
            style={styles.detailModal}
          >
            <div
              style={styles.modalHeader}
            >
              <div>
                <h2
                  style={
                    styles.modalTitle
                  }
                >
                  📅 {details.nom}
                </h2>

                <p
                  style={
                    styles.modalSubtitle
                  }
                >
                  Détails de la période
                  scolaire
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setDetails(null)
                }
                style={
                  styles.closeButton
                }
              >
                ×
              </button>
            </div>

            <div
              style={styles.detailBody}
            >
              <div
                style={
                  styles.detailGrid
                }
              >
                <DetailItem
                  label="Nom"
                  value={details.nom}
                />

                <DetailItem
                  label="Code"
                  value={
                    details.code ?? "—"
                  }
                />

                <DetailItem
                  label="Type"
                  value={getTypeLabel(
                    details.type,
                  )}
                />

                <DetailItem
                  label="Année scolaire"
                  value={
                    details.annee_scolaire
                  }
                />

                <DetailItem
                  label="Date de début"
                  value={formatDate(
                    details.date_debut,
                  )}
                />

                <DetailItem
                  label="Date de fin"
                  value={formatDate(
                    details.date_fin,
                  )}
                />

                <DetailItem
                  label="Durée"
                  value={
                    getDuree(
                      details.date_debut,
                      details.date_fin,
                    )
                      ? `${getDuree(
                          details.date_debut,
                          details.date_fin,
                        )} jours`
                      : "—"
                  }
                />

                <DetailItem
                  label="Statut"
                  value={
                    details.actif
                      ? "Active"
                      : "Inactive"
                  }
                />
              </div>

              {details.description && (
                <div
                  style={
                    styles.descriptionBox
                  }
                >
                  <h3>
                    Description
                  </h3>

                  <p>
                    {
                      details.description
                    }
                  </p>
                </div>
              )}
            </div>

            <div
              style={styles.modalFooter}
            >
              <button
                type="button"
                onClick={() =>
                  setDetails(null)
                }
                style={
                  styles.cancelButton
                }
              >
                Fermer
              </button>

              <button
                type="button"
                onClick={() => {
                  setDetails(null)
                  openEdit(details)
                }}
                style={
                  styles.primaryButton
                }
              >
                ✏️ Modifier
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================== */}
      {/* STYLE IMPRESSION */}
      {/* ================================================== */}

      <style>
        {`
          @media print {
            body {
              background: white !important;
            }

            button,
            input,
            select,
            textarea {
              display: none !important;
            }

            .no-print {
              display: none !important;
            }
          }

          @media (max-width: 1000px) {
            .periodes-filters {
              grid-template-columns: 1fr 1fr !important;
            }
          }

          @media (max-width: 700px) {
            .periodes-filters {
              grid-template-columns: 1fr !important;
            }
          }
        `}
      </style>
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
}: {
  icon: string
  label: string
  value: string
}) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statIcon}>
        {icon}
      </div>

      <div>
        <div style={styles.statLabel}>
          {label}
        </div>

        <div style={styles.statValue}>
          {value}
        </div>
      </div>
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
      <div style={styles.detailLabel}>
        {label}
      </div>

      <div style={styles.detailValue}>
        {value}
      </div>
    </div>
  )
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#f4f7fb",
    padding: "24px",
    color: "#172033",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    boxSizing: "border-box",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "20px",
    marginBottom: "24px",
    flexWrap: "wrap",
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
  },

  backButton: {
    border: "none",
    background: "#ffffff",
    color: "#334155",
    padding: "10px 14px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 600,
    boxShadow:
      "0 2px 8px rgba(15, 23, 42, 0.06)",
  },

  title: {
    margin: 0,
    fontSize: "28px",
    fontWeight: 800,
    letterSpacing: "-0.5px",
  },

  subtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  headerActions: {
    display: "flex",
    gap: "9px",
    flexWrap: "wrap",
  },

  primaryButton: {
    border: "none",
    background:
      "linear-gradient(135deg, #2563eb, #1d4ed8)",
    color: "#ffffff",
    padding: "11px 16px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 700,
    boxShadow:
      "0 4px 12px rgba(37, 99, 235, 0.2)",
  },

  secondaryButton: {
    border: "1px solid #dbe3ef",
    background: "#ffffff",
    color: "#334155",
    padding: "10px 14px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 600,
  },

  successMessage: {
    background: "#ecfdf5",
    border: "1px solid #a7f3d0",
    color: "#047857",
    padding: "13px 16px",
    borderRadius: "10px",
    marginBottom: "18px",
    fontWeight: 600,
  },

  errorMessage: {
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    padding: "13px 16px",
    borderRadius: "10px",
    marginBottom: "18px",
    fontWeight: 600,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "16px",
    marginBottom: "20px",
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e6ebf2",
    borderRadius: "14px",
    padding: "18px",
    display: "flex",
    alignItems: "center",
    gap: "14px",
    boxShadow:
      "0 3px 12px rgba(15, 23, 42, 0.04)",
  },

  statIcon: {
    width: "46px",
    height: "46px",
    borderRadius: "12px",
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "21px",
  },

  statLabel: {
    color: "#64748b",
    fontSize: "13px",
    marginBottom: "3px",
  },

  statValue: {
    fontSize: "23px",
    fontWeight: 800,
  },

  filterCard: {
    display: "grid",
    gridTemplateColumns:
      "minmax(250px, 1.5fr) repeat(3, minmax(150px, 1fr)) auto",
    gap: "10px",
    alignItems: "center",
    background: "#ffffff",
    border: "1px solid #e6ebf2",
    borderRadius: "14px",
    padding: "16px",
    marginBottom: "16px",
  },

  searchWrapper: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    border: "1px solid #dbe3ef",
    borderRadius: "10px",
    padding: "0 12px",
    background: "#ffffff",
  },

  searchInput: {
    width: "100%",
    border: "none",
    outline: "none",
    padding: "11px 4px",
    fontSize: "14px",
  },

  select: {
    width: "100%",
    border: "1px solid #dbe3ef",
    borderRadius: "10px",
    padding: "11px 12px",
    background: "#ffffff",
    color: "#334155",
    outline: "none",
  },

  resetButton: {
    border: "1px solid #dbe3ef",
    background: "#f8fafc",
    color: "#475569",
    padding: "10px 13px",
    borderRadius: "10px",
    cursor: "pointer",
    whiteSpace: "nowrap",
  },

  tableCard: {
    background: "#ffffff",
    border: "1px solid #e6ebf2",
    borderRadius: "14px",
    overflow: "hidden",
    boxShadow:
      "0 3px 12px rgba(15, 23, 42, 0.04)",
  },

  tableHeader: {
    padding: "18px 20px",
    borderBottom:
      "1px solid #edf1f6",
  },

  tableTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: 800,
  },

  tableSubtitle: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  tableWrapper: {
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "1200px",
  },

  th: {
    textAlign: "left",
    padding: "13px 14px",
    background: "#f8fafc",
    color: "#475569",
    fontSize: "12px",
    fontWeight: 800,
    textTransform: "uppercase",
    letterSpacing: "0.3px",
    borderBottom:
      "1px solid #e5e7eb",
  },

  td: {
    padding: "14px",
    borderBottom:
      "1px solid #edf1f6",
    fontSize: "14px",
    verticalAlign: "middle",
  },

  periodName: {
    fontWeight: 750,
  },

  descriptionPreview: {
    color: "#64748b",
    fontSize: "12px",
    marginTop: "4px",
    maxWidth: "220px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },

  codeBadge: {
    display: "inline-flex",
    padding: "5px 8px",
    background: "#eff6ff",
    color: "#1d4ed8",
    borderRadius: "7px",
    fontWeight: 700,
    fontSize: "12px",
  },

  typeBadge: {
    display: "inline-flex",
    padding: "6px 9px",
    background: "#f1f5f9",
    color: "#475569",
    borderRadius: "999px",
    fontWeight: 700,
    fontSize: "12px",
  },

  statusBadge: {
    display: "inline-flex",
    padding: "6px 9px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: 700,
  },

  activeBadge: {
    background: "#dcfce7",
    color: "#166534",
  },

  inactiveBadge: {
    background: "#f1f5f9",
    color: "#64748b",
  },

  actionGroup: {
    display: "flex",
    gap: "6px",
    flexWrap: "wrap",
  },

  smallButton: {
    width: "34px",
    height: "34px",
    border: "1px solid #dbe3ef",
    borderRadius: "8px",
    background: "#ffffff",
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
  },

  deleteButton: {
    color: "#dc2626",
  },

  loading: {
    minHeight: "280px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "12px",
    color: "#64748b",
  },

  spinner: {
    width: "30px",
    height: "30px",
    borderRadius: "50%",
    border: "3px solid #dbeafe",
    borderTopColor: "#2563eb",
  },

  empty: {
    minHeight: "280px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    color: "#64748b",
    padding: "30px",
  },

  emptyIcon: {
    fontSize: "44px",
    marginBottom: "10px",
  },

  overlay: {
    position: "fixed",
    inset: 0,
    background:
      "rgba(15, 23, 42, 0.58)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    zIndex: 1000,
  },

  modal: {
    width: "min(760px, 100%)",
    maxHeight: "92vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "18px",
    boxShadow:
      "0 25px 80px rgba(15, 23, 42, 0.28)",
  },

  detailModal: {
    width: "min(720px, 100%)",
    maxHeight: "92vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "18px",
    boxShadow:
      "0 25px 80px rgba(15, 23, 42, 0.28)",
  },

  modalHeader: {
    padding: "20px 22px",
    borderBottom:
      "1px solid #edf1f6",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
  },

  modalTitle: {
    margin: 0,
    fontSize: "21px",
    fontWeight: 800,
  },

  modalSubtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  closeButton: {
    width: "36px",
    height: "36px",
    border: "none",
    borderRadius: "9px",
    background: "#f1f5f9",
    color: "#334155",
    fontSize: "24px",
    cursor: "pointer",
  },

  modalBody: {
    padding: "22px",
  },

  formGroup: {
    marginBottom: "17px",
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "16px",
  },

  label: {
    display: "block",
    marginBottom: "7px",
    fontSize: "13px",
    fontWeight: 700,
    color: "#334155",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #dbe3ef",
    borderRadius: "10px",
    padding: "11px 12px",
    fontSize: "14px",
    outline: "none",
    background: "#ffffff",
    color: "#172033",
  },

  textarea: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #dbe3ef",
    borderRadius: "10px",
    padding: "11px 12px",
    fontSize: "14px",
    outline: "none",
    resize: "vertical",
    fontFamily: "inherit",
  },

  helperText: {
    display: "block",
    marginTop: "5px",
    color: "#64748b",
    fontSize: "12px",
  },

  durationPreview: {
    background: "#eff6ff",
    color: "#1e40af",
    padding: "12px 14px",
    borderRadius: "10px",
    marginBottom: "17px",
    fontSize: "13px",
  },

  checkboxRow: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    color: "#334155",
    fontWeight: 600,
    fontSize: "14px",
    cursor: "pointer",
  },

  modalFooter: {
    padding: "16px 22px",
    borderTop:
      "1px solid #edf1f6",
    display: "flex",
    justifyContent: "flex-end",
    gap: "10px",
    flexWrap: "wrap",
  },

  cancelButton: {
    border: "1px solid #dbe3ef",
    background: "#ffffff",
    color: "#475569",
    padding: "10px 16px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 600,
  },

  detailBody: {
    padding: "22px",
  },

  detailGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "12px",
  },

  detailItem: {
    padding: "14px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
  },

  detailLabel: {
    color: "#64748b",
    fontSize: "12px",
    marginBottom: "5px",
  },

  detailValue: {
    color: "#172033",
    fontWeight: 700,
  },

  descriptionBox: {
    marginTop: "16px",
    padding: "15px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
  },
}