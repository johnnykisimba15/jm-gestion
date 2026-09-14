import {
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

type TypesEpreuvesProps = {
  establishmentId: string
  onBack: () => void
}

type TypeEpreuve = {
  id: string
  establishment_id: string
  nom: string
  code: string | null
  categorie: string
  coefficient: number
  bareme: number
  annee_scolaire: string
  description: string | null
  actif: boolean
  created_at: string
  updated_at: string | null
}

type FormData = {
  nom: string
  code: string
  categorie: string
  coefficient: string
  bareme: string
  annee_scolaire: string
  description: string
  actif: boolean
}

// ============================================================
// CATÉGORIES
// ============================================================

const CATEGORIES = [
  "Interrogation",
  "Devoir",
  "Examen",
  "Composition",
  "Contrôle",
  "Oral",
  "Pratique",
  "Travail pratique",
  "Projet",
  "Autre",
]

// ============================================================
// UTILITAIRES
// ============================================================

function formatNumber(
  value: number,
): string {
  return new Intl.NumberFormat(
    "fr-FR",
    {
      maximumFractionDigits: 2,
    },
  ).format(value)
}

function getCategorieIcon(
  categorie: string,
): string {
  switch (categorie) {
    case "Interrogation":
      return "❓"

    case "Devoir":
      return "📝"

    case "Examen":
      return "📋"

    case "Composition":
      return "📚"

    case "Contrôle":
      return "✅"

    case "Oral":
      return "🗣️"

    case "Pratique":
      return "🔧"

    case "Travail pratique":
      return "🛠️"

    case "Projet":
      return "💡"

    default:
      return "📄"
  }
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function TypesEpreuves({
  establishmentId,
  onBack,
}: TypesEpreuvesProps) {
  // ==========================================================
  // DONNÉES
  // ==========================================================

  const [typesEpreuves, setTypesEpreuves] =
    useState<TypeEpreuve[]>([])

  // ==========================================================
  // ÉTATS
  // ==========================================================

  const [loading, setLoading] =
    useState(true)

  const [saving, setSaving] =
    useState(false)

  const [search, setSearch] =
    useState("")

  const [filterCategorie, setFilterCategorie] =
    useState("toutes")

  const [filterAnnee, setFilterAnnee] =
    useState("toutes")

  const [filterStatut, setFilterStatut] =
    useState("tous")

  const [showForm, setShowForm] =
    useState(false)

  const [editingId, setEditingId] =
    useState<string | null>(null)

  const [details, setDetails] =
    useState<TypeEpreuve | null>(null)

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
    categorie: "Interrogation",
    coefficient: "1",
    bareme: "20",
    annee_scolaire: "",
    description: "",
    actif: true,
  }

  const [form, setForm] =
    useState<FormData>(emptyForm)

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  async function loadTypesEpreuves() {
    setLoading(true)
    setError("")

    try {
      const { data, error: fetchError } =
        await supabase
          .from("types_epreuves")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("categorie", {
            ascending: true,
          })
          .order("nom", {
            ascending: true,
          })

      if (fetchError) {
        throw fetchError
      }

      setTypesEpreuves(
        (data ?? []) as TypeEpreuve[],
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les types d'épreuves.",
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadTypesEpreuves()
  }, [establishmentId])

  // ==========================================================
  // ANNÉES SCOLAIRES
  // ==========================================================

  const anneesScolaires = useMemo(() => {
    return Array.from(
      new Set(
        typesEpreuves
          .map(
            (item) =>
              item.annee_scolaire,
          )
          .filter(Boolean),
      ),
    ).sort()
  }, [typesEpreuves])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const stats = useMemo(() => {
    const total =
      typesEpreuves.length

    const actifs =
      typesEpreuves.filter(
        (item) => item.actif,
      ).length

    const inactifs =
      total - actifs

    const categories =
      new Set(
        typesEpreuves.map(
          (item) => item.categorie,
        ),
      ).size

    const coefficientMoyen =
      total > 0
        ? typesEpreuves.reduce(
            (sum, item) =>
              sum +
              Number(
                item.coefficient || 0,
              ),
            0,
          ) / total
        : 0

    const baremeMoyen =
      total > 0
        ? typesEpreuves.reduce(
            (sum, item) =>
              sum +
              Number(
                item.bareme || 0,
              ),
            0,
          ) / total
        : 0

    return {
      total,
      actifs,
      inactifs,
      categories,
      coefficientMoyen,
      baremeMoyen,
    }
  }, [typesEpreuves])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const filteredTypes =
    useMemo(() => {
      const searchValue =
        search.trim().toLowerCase()

      return typesEpreuves.filter(
        (item) => {
          const searchable = [
            item.nom,
            item.code ?? "",
            item.categorie,
            item.annee_scolaire,
            item.description ?? "",
          ]
            .join(" ")
            .toLowerCase()

          const matchSearch =
            !searchValue ||
            searchable.includes(
              searchValue,
            )

          const matchCategorie =
            filterCategorie ===
              "toutes" ||
            item.categorie ===
              filterCategorie

          const matchAnnee =
            filterAnnee === "toutes" ||
            item.annee_scolaire ===
              filterAnnee

          const matchStatut =
            filterStatut === "tous" ||
            (filterStatut === "actif" &&
              item.actif) ||
            (filterStatut ===
              "inactif" &&
              !item.actif)

          return (
            matchSearch &&
            matchCategorie &&
            matchAnnee &&
            matchStatut
          )
        },
      )
    }, [
      typesEpreuves,
      search,
      filterCategorie,
      filterAnnee,
      filterStatut,
    ])

  // ==========================================================
  // NOUVEAU
  // ==========================================================

  function openCreate() {
    setEditingId(null)
    setForm({
      ...emptyForm,
    })
    setError("")
    setMessage("")
    setShowForm(true)
  }

  // ==========================================================
  // MODIFIER
  // ==========================================================

  function openEdit(
    item: TypeEpreuve,
  ) {
    setEditingId(item.id)

    setForm({
      nom: item.nom,
      code: item.code ?? "",
      categorie: item.categorie,
      coefficient: String(
        item.coefficient ?? 1,
      ),
      bareme: String(
        item.bareme ?? 20,
      ),
      annee_scolaire:
        item.annee_scolaire,
      description:
        item.description ?? "",
      actif: item.actif,
    })

    setError("")
    setMessage("")
    setShowForm(true)
  }

  // ==========================================================
  // FERMER FORMULAIRE
  // ==========================================================

  function closeForm() {
    if (saving) return

    setShowForm(false)
    setEditingId(null)
    setForm({
      ...emptyForm,
    })
  }

  // ==========================================================
  // VALIDATION
  // ==========================================================

  function validateForm(): boolean {
    if (!form.nom.trim()) {
      setError(
        "Veuillez saisir le nom du type d'épreuve.",
      )
      return false
    }

    if (!form.categorie) {
      setError(
        "Veuillez sélectionner une catégorie.",
      )
      return false
    }

    if (!form.annee_scolaire.trim()) {
      setError(
        "Veuillez saisir l'année scolaire.",
      )
      return false
    }

    const coefficient =
      Number(form.coefficient)

    if (
      !Number.isFinite(coefficient) ||
      coefficient <= 0
    ) {
      setError(
        "Le coefficient doit être supérieur à 0.",
      )
      return false
    }

    const bareme =
      Number(form.bareme)

    if (
      !Number.isFinite(bareme) ||
      bareme <= 0
    ) {
      setError(
        "Le barème doit être supérieur à 0.",
      )
      return false
    }

    return true
  }

  // ==========================================================
  // DOUBLON
  // ==========================================================

  function hasDuplicate(): boolean {
    const nom =
      form.nom.trim().toLowerCase()

    const code =
      form.code.trim().toLowerCase()

    return typesEpreuves.some(
      (item) => {
        if (
          editingId &&
          item.id === editingId
        ) {
          return false
        }

        const sameName =
          item.nom
            .trim()
            .toLowerCase() ===
            nom &&
          item.annee_scolaire ===
            form.annee_scolaire.trim()

        const sameCode =
          code !== "" &&
          item.code
            ?.trim()
            .toLowerCase() === code &&
          item.annee_scolaire ===
            form.annee_scolaire.trim()

        return sameName || sameCode
      },
    )
  }

  // ==========================================================
  // ENREGISTRER
  // ==========================================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    setError("")
    setMessage("")

    if (!validateForm()) {
      return
    }

    if (hasDuplicate()) {
      setError(
        "Un type d'épreuve avec ce nom ou ce code existe déjà pour cette année scolaire.",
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
        categorie:
          form.categorie,
        coefficient:
          Number(form.coefficient),
        bareme:
          Number(form.bareme),
        annee_scolaire:
          form.annee_scolaire.trim(),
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
            .from("types_epreuves")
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
          "Type d'épreuve modifié avec succès.",
        )
      } else {
        const { error: insertError } =
          await supabase
            .from("types_epreuves")
            .insert(payload)

        if (insertError) {
          throw insertError
        }

        setMessage(
          "Type d'épreuve créé avec succès.",
        )
      }

      await loadTypesEpreuves()
      closeForm()
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer le type d'épreuve.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // SUPPRESSION
  // ==========================================================

  async function handleDelete(
    item: TypeEpreuve,
  ) {
    const confirmed =
      window.confirm(
        `Voulez-vous supprimer « ${item.nom} » ?`,
      )

    if (!confirmed) {
      return
    }

    setError("")
    setMessage("")

    try {
      const { error: deleteError } =
        await supabase
          .from("types_epreuves")
          .delete()
          .eq("id", item.id)
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (deleteError) {
        throw deleteError
      }

      setTypesEpreuves((current) =>
        current.filter(
          (element) =>
            element.id !== item.id,
        ),
      )

      setMessage(
        "Type d'épreuve supprimé avec succès.",
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer le type d'épreuve.",
      )
    }
  }

  // ==========================================================
  // ACTIVER / DÉSACTIVER
  // ==========================================================

  async function toggleActive(
    item: TypeEpreuve,
  ) {
    setError("")
    setMessage("")

    try {
      const nouveauStatut =
        !item.actif

      const { error: updateError } =
        await supabase
          .from("types_epreuves")
          .update({
            actif: nouveauStatut,
            updated_at:
              new Date().toISOString(),
          })
          .eq("id", item.id)
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (updateError) {
        throw updateError
      }

      setTypesEpreuves((current) =>
        current.map((element) =>
          element.id === item.id
            ? {
                ...element,
                actif:
                  nouveauStatut,
              }
            : element,
        ),
      )

      setMessage(
        nouveauStatut
          ? "Type d'épreuve activé."
          : "Type d'épreuve désactivé.",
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
              📝 Types d'épreuves
            </h1>

            <p style={styles.subtitle}>
              Configurez les différents types
              d'évaluations utilisés dans
              l'établissement.
            </p>
          </div>
        </div>

        <div style={styles.headerActions}>
          <button
            type="button"
            onClick={() =>
              void loadTypesEpreuves()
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
            + Nouveau type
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
          icon="📝"
          label="Total types"
          value={String(stats.total)}
        />

        <StatCard
          icon="🟢"
          label="Types actifs"
          value={String(stats.actifs)}
        />

        <StatCard
          icon="⚪"
          label="Types inactifs"
          value={String(stats.inactifs)}
        />

        <StatCard
          icon="📚"
          label="Catégories"
          value={String(
            stats.categories,
          )}
        />

        <StatCard
          icon="🎯"
          label="Coefficient moyen"
          value={formatNumber(
            stats.coefficientMoyen,
          )}
        />

        <StatCard
          icon="📊"
          label="Barème moyen"
          value={formatNumber(
            stats.baremeMoyen,
          )}
        />
      </section>

      {/* ================================================== */}
      {/* FILTRES */}
      {/* ================================================== */}

      <section
        style={{
          ...styles.filterCard,
          ...styles.filterGrid,
        }}
      >
        <div style={styles.searchWrapper}>
          <span>🔎</span>

          <input
            value={search}
            onChange={(event) =>
              setSearch(
                event.target.value,
              )
            }
            placeholder="Rechercher un type d'épreuve..."
            style={styles.searchInput}
          />
        </div>

        <select
          value={filterCategorie}
          onChange={(event) =>
            setFilterCategorie(
              event.target.value,
            )
          }
          style={styles.select}
        >
          <option value="toutes">
            Toutes les catégories
          </option>

          {CATEGORIES.map(
            (categorie) => (
              <option
                key={categorie}
                value={categorie}
              >
                {categorie}
              </option>
            ),
          )}
        </select>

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
            Actifs
          </option>

          <option value="inactif">
            Inactifs
          </option>
        </select>

        <button
          type="button"
          onClick={() => {
            setSearch("")
            setFilterCategorie("toutes")
            setFilterAnnee("toutes")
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
              Liste des types d'épreuves
            </h2>

            <p style={styles.tableSubtitle}>
              {filteredTypes.length} élément
              {filteredTypes.length >
              1
                ? "s"
                : ""}
            </p>
          </div>
        </div>

        {loading ? (
          <div style={styles.loading}>
            <div style={styles.spinner} />

            Chargement des types
            d'épreuves...
          </div>
        ) : filteredTypes.length ===
          0 ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>
              📝
            </div>

            <h3>
              Aucun type d'épreuve
            </h3>

            <p>
              Commencez par créer le premier
              type d'épreuve.
            </p>

            <button
              type="button"
              onClick={openCreate}
              style={styles.primaryButton}
            >
              + Nouveau type
            </button>
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>
                    Type
                  </th>

                  <th style={styles.th}>
                    Code
                  </th>

                  <th style={styles.th}>
                    Catégorie
                  </th>

                  <th style={styles.th}>
                    Coefficient
                  </th>

                  <th style={styles.th}>
                    Barème
                  </th>

                  <th style={styles.th}>
                    Année scolaire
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
                {filteredTypes.map(
                  (item) => (
                    <tr
                      key={item.id}
                    >
                      <td style={styles.td}>
                        <div
                          style={
                            styles.typeName
                          }
                        >
                          {getCategorieIcon(
                            item.categorie,
                          )}{" "}
                          {item.nom}
                        </div>

                        {item.description && (
                          <div
                            style={
                              styles.descriptionPreview
                            }
                          >
                            {
                              item.description
                            }
                          </div>
                        )}
                      </td>

                      <td style={styles.td}>
                        {item.code ? (
                          <span
                            style={
                              styles.codeBadge
                            }
                          >
                            {item.code}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>

                      <td style={styles.td}>
                        <span
                          style={
                            styles.categoryBadge
                          }
                        >
                          {
                            item.categorie
                          }
                        </span>
                      </td>

                      <td style={styles.td}>
                        <strong>
                          ×{" "}
                          {formatNumber(
                            Number(
                              item.coefficient,
                            ),
                          )}
                        </strong>
                      </td>

                      <td style={styles.td}>
                        <span
                          style={
                            styles.baremeBadge
                          }
                        >
                          /{" "}
                          {formatNumber(
                            Number(
                              item.bareme,
                            ),
                          )}
                        </span>
                      </td>

                      <td style={styles.td}>
                        {
                          item.annee_scolaire
                        }
                      </td>

                      <td style={styles.td}>
                        <span
                          style={{
                            ...styles.statusBadge,
                            ...(item.actif
                              ? styles.activeBadge
                              : styles.inactiveBadge),
                          }}
                        >
                          {item.actif
                            ? "Actif"
                            : "Inactif"}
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
                                item,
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
                                item,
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
                                item,
                              )
                            }
                            style={
                              styles.smallButton
                            }
                            title={
                              item.actif
                                ? "Désactiver"
                                : "Activer"
                            }
                          >
                            {item.actif
                              ? "⏸️"
                              : "▶️"}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void handleDelete(
                                item,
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
                  ),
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
            <div
              style={styles.modalHeader}
            >
              <div>
                <h2
                  style={
                    styles.modalTitle
                  }
                >
                  {editingId
                    ? "Modifier le type d'épreuve"
                    : "Nouveau type d'épreuve"}
                </h2>

                <p
                  style={
                    styles.modalSubtitle
                  }
                >
                  Configurez les paramètres de
                  cette épreuve.
                </p>
              </div>

              <button
                type="button"
                onClick={closeForm}
                style={
                  styles.closeButton
                }
              >
                ×
              </button>
            </div>

            <form
              onSubmit={(event) =>
                void handleSubmit(event)
              }
            >
              <div
                style={styles.modalBody}
              >
                {/* NOM */}

                <div
                  style={styles.formGroup}
                >
                  <label
                    style={styles.label}
                  >
                    Nom du type d'épreuve *
                  </label>

                  <input
                    value={form.nom}
                    onChange={(event) =>
                      setForm(
                        (current) => ({
                          ...current,
                          nom: event
                            .target
                            .value,
                        }),
                      )
                    }
                    placeholder="Ex. Interrogation de mathématiques"
                    style={styles.input}
                  />
                </div>

                {/* CODE + CATÉGORIE */}

                <div
                  style={styles.formGrid}
                >
                  <div
                    style={
                      styles.formGroup
                    }
                  >
                    <label
                      style={
                        styles.label
                      }
                    >
                      Code
                    </label>

                    <input
                      value={form.code}
                      onChange={(
                        event,
                      ) =>
                        setForm(
                          (current) => ({
                            ...current,
                            code: event
                              .target
                              .value
                              .toUpperCase(),
                          }),
                        )
                      }
                      placeholder="Ex. INT"
                      style={
                        styles.input
                      }
                    />
                  </div>

                  <div
                    style={
                      styles.formGroup
                    }
                  >
                    <label
                      style={
                        styles.label
                      }
                    >
                      Catégorie *
                    </label>

                    <select
                      value={
                        form.categorie
                      }
                      onChange={(
                        event,
                      ) =>
                        setForm(
                          (current) => ({
                            ...current,
                            categorie:
                              event
                                .target
                                .value,
                          }),
                        )
                      }
                      style={
                        styles.input
                      }
                    >
                      {CATEGORIES.map(
                        (
                          categorie,
                        ) => (
                          <option
                            key={
                              categorie
                            }
                            value={
                              categorie
                            }
                          >
                            {getCategorieIcon(
                              categorie,
                            )}{" "}
                            {categorie}
                          </option>
                        ),
                      )}
                    </select>
                  </div>
                </div>

                {/* COEFFICIENT + BARÈME */}

                <div
                  style={styles.formGrid}
                >
                  <div
                    style={
                      styles.formGroup
                    }
                  >
                    <label
                      style={
                        styles.label
                      }
                    >
                      Coefficient *
                    </label>

                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={
                        form.coefficient
                      }
                      onChange={(
                        event,
                      ) =>
                        setForm(
                          (current) => ({
                            ...current,
                            coefficient:
                              event
                                .target
                                .value,
                          }),
                        )
                      }
                      style={
                        styles.input
                      }
                    />

                    <small
                      style={
                        styles.helperText
                      }
                    >
                      Exemple : 1, 2 ou 3
                    </small>
                  </div>

                  <div
                    style={
                      styles.formGroup
                    }
                  >
                    <label
                      style={
                        styles.label
                      }
                    >
                      Barème *
                    </label>

                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={
                        form.bareme
                      }
                      onChange={(
                        event,
                      ) =>
                        setForm(
                          (current) => ({
                            ...current,
                            bareme:
                              event
                                .target
                                .value,
                          }),
                        )
                      }
                      style={
                        styles.input
                      }
                    />

                    <small
                      style={
                        styles.helperText
                      }
                    >
                      Exemple : 10, 20 ou 100
                    </small>
                  </div>
                </div>

                {/* ANNÉE SCOLAIRE */}

                <div
                  style={
                    styles.formGroup
                  }
                >
                  <label
                    style={styles.label}
                  >
                    Année scolaire *
                  </label>

                  <input
                    value={
                      form.annee_scolaire
                    }
                    onChange={(
                      event,
                    ) =>
                      setForm(
                        (current) => ({
                          ...current,
                          annee_scolaire:
                            event
                              .target
                              .value,
                        }),
                      )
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

                {/* DESCRIPTION */}

                <div
                  style={
                    styles.formGroup
                  }
                >
                  <label
                    style={styles.label}
                  >
                    Description
                  </label>

                  <textarea
                    value={
                      form.description
                    }
                    onChange={(
                      event,
                    ) =>
                      setForm(
                        (current) => ({
                          ...current,
                          description:
                            event
                              .target
                              .value,
                        }),
                      )
                    }
                    rows={4}
                    placeholder="Informations complémentaires..."
                    style={
                      styles.textarea
                    }
                  />
                </div>

                {/* STATUT */}

                <label
                  style={
                    styles.checkboxRow
                  }
                >
                  <input
                    type="checkbox"
                    checked={form.actif}
                    onChange={(
                      event,
                    ) =>
                      setForm(
                        (current) => ({
                          ...current,
                          actif:
                            event
                              .target
                              .checked,
                        }),
                      )
                    }
                  />

                  <span>
                    Type d'épreuve actif
                  </span>
                </label>
              </div>

              <div
                style={
                  styles.modalFooter
                }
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
                      : "Créer le type"}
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
            style={
              styles.detailModal
            }
          >
            <div
              style={
                styles.modalHeader
              }
            >
              <div>
                <h2
                  style={
                    styles.modalTitle
                  }
                >
                  {getCategorieIcon(
                    details.categorie,
                  )}{" "}
                  {details.nom}
                </h2>

                <p
                  style={
                    styles.modalSubtitle
                  }
                >
                  Détails du type d'épreuve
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
              style={
                styles.detailBody
              }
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
                  label="Catégorie"
                  value={
                    details.categorie
                  }
                />

                <DetailItem
                  label="Année scolaire"
                  value={
                    details.annee_scolaire
                  }
                />

                <DetailItem
                  label="Coefficient"
                  value={`× ${formatNumber(
                    Number(
                      details.coefficient,
                    ),
                  )}`}
                />

                <DetailItem
                  label="Barème"
                  value={`/${formatNumber(
                    Number(
                      details.bareme,
                    ),
                  )}`}
                />

                <DetailItem
                  label="Statut"
                  value={
                    details.actif
                      ? "Actif"
                      : "Inactif"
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
              style={
                styles.modalFooter
              }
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
      {/* IMPRESSION */}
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

          @media (max-width: 1100px) {
            .types-epreuves-filters {
              grid-template-columns: 1fr 1fr !important;
            }
          }

          @media (max-width: 700px) {
            .types-epreuves-filters {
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

const styles: Record<
  string,
  CSSProperties
> = {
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
      "repeat(auto-fit, minmax(175px, 1fr))",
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
    flexShrink: 0,
  },

  statLabel: {
    color: "#64748b",
    fontSize: "13px",
    marginBottom: "3px",
  },

  statValue: {
    fontSize: "22px",
    fontWeight: 800,
  },

  filterCard: {
    background: "#ffffff",
    border: "1px solid #e6ebf2",
    borderRadius: "14px",
    padding: "16px",
    marginBottom: "16px",
  },

  filterGrid: {
    display: "grid",
    gridTemplateColumns:
      "minmax(250px, 1.5fr) repeat(3, minmax(150px, 1fr)) auto",
    gap: "10px",
    alignItems: "center",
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
    minWidth: "1050px",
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

  typeName: {
    fontWeight: 750,
    display: "flex",
    alignItems: "center",
    gap: "7px",
  },

  descriptionPreview: {
    color: "#64748b",
    fontSize: "12px",
    marginTop: "4px",
    maxWidth: "230px",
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

  categoryBadge: {
    display: "inline-flex",
    padding: "6px 9px",
    background: "#f1f5f9",
    color: "#475569",
    borderRadius: "999px",
    fontWeight: 700,
    fontSize: "12px",
  },

  baremeBadge: {
    display: "inline-flex",
    padding: "5px 8px",
    background: "#f0fdf4",
    color: "#15803d",
    borderRadius: "7px",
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
    width: "min(700px, 100%)",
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