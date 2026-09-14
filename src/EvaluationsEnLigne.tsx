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

type EvaluationsEnLigneProps = {
  establishmentId: string
  onBack: () => void
}

type Enseignant = {
  id: string
  nom: string
  postnom: string | null
  prenom: string | null
  matricule: string | null
  actif: boolean | null
}

type Matiere = {
  id: string
  nom: string
  code: string | null
  coefficient: number | null
  actif: boolean | null
}

type Classe = {
  id: string
  nom: string
  niveau: string | null
  section: string | null
  actif: boolean | null
}

type Evaluation = {
  id: string
  establishment_id: string
  titre: string
  description: string | null
  enseignant_id: string | null
  matiere_id: string | null
  classe_id: string | null
  date_evaluation: string
  duree_minutes: number | null
  nombre_questions: number | null
  bareme: number | null
  statut: "brouillon" | "publiee" | "fermee"
  consigne: string | null
  created_at: string
}

// ============================================================
// FORMULAIRE
// ============================================================

type FormData = {
  titre: string
  description: string
  enseignant_id: string
  matiere_id: string
  classe_id: string
  date_evaluation: string
  duree_minutes: string
  nombre_questions: string
  bareme: string
  statut: "brouillon" | "publiee" | "fermee"
  consigne: string
}

// ============================================================
// UTILITAIRES
// ============================================================

function getNomEnseignant(enseignant: Enseignant): string {
  return [
    enseignant.nom,
    enseignant.postnom,
    enseignant.prenom,
  ]
    .filter(Boolean)
    .join(" ")
}

function getNomClasse(classe: Classe): string {
  return [
    classe.nom,
    classe.niveau,
    classe.section,
  ]
    .filter(Boolean)
    .join(" • ")
}

function formatDate(date: string): string {
  if (!date) return "—"

  const value = new Date(date)

  if (Number.isNaN(value.getTime())) {
    return date
  }

  return value.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

function formatDateTime(date: string): string {
  if (!date) return "—"

  const value = new Date(date)

  if (Number.isNaN(value.getTime())) {
    return date
  }

  return value.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function getStatutLabel(
  statut: Evaluation["statut"],
): string {
  switch (statut) {
    case "publiee":
      return "Publiée"
    case "fermee":
      return "Fermée"
    default:
      return "Brouillon"
  }
}

// ============================================================
// COMPOSANT
// ============================================================

export default function EvaluationsEnLigne({
  establishmentId,
  onBack,
}: EvaluationsEnLigneProps) {
  // ----------------------------------------------------------
  // DONNÉES
  // ----------------------------------------------------------

  const [evaluations, setEvaluations] = useState<Evaluation[]>([])
  const [enseignants, setEnseignants] = useState<Enseignant[]>([])
  const [matieres, setMatieres] = useState<Matiere[]>([])
  const [classes, setClasses] = useState<Classe[]>([])

  // ----------------------------------------------------------
  // ÉTATS
  // ----------------------------------------------------------

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [search, setSearch] = useState("")
  const [filterStatut, setFilterStatut] = useState("tous")
  const [filterMatiere, setFilterMatiere] = useState("toutes")
  const [filterClasse, setFilterClasse] = useState("toutes")

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showDetails, setShowDetails] = useState<Evaluation | null>(
    null,
  )

  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  // ----------------------------------------------------------
  // FORMULAIRE
  // ----------------------------------------------------------

  const emptyForm: FormData = {
    titre: "",
    description: "",
    enseignant_id: "",
    matiere_id: "",
    classe_id: "",
    date_evaluation: "",
    duree_minutes: "60",
    nombre_questions: "20",
    bareme: "20",
    statut: "brouillon",
    consigne: "",
  }

  const [form, setForm] = useState<FormData>(emptyForm)

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  async function loadData() {
    setLoading(true)
    setError("")

    try {
      const [
        evaluationsResult,
        enseignantsResult,
        matieresResult,
        classesResult,
      ] = await Promise.all([
        supabase
          .from("evaluations_en_ligne")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("date_evaluation", {
            ascending: false,
          }),

        supabase
          .from("enseignants")
          .select(
            "id, nom, postnom, prenom, matricule, actif",
          )
          .eq("establishment_id", establishmentId)
          .order("nom"),

        supabase
          .from("matieres")
          .select(
            "id, nom, code, coefficient, actif",
          )
          .eq("establishment_id", establishmentId)
          .order("nom"),

        supabase
          .from("classes")
          .select(
            "id, nom, niveau, section, actif",
          )
          .eq("establishment_id", establishmentId)
          .order("nom"),
      ])

      if (evaluationsResult.error) {
        throw evaluationsResult.error
      }

      if (enseignantsResult.error) {
        throw enseignantsResult.error
      }

      if (matieresResult.error) {
        throw matieresResult.error
      }

      if (classesResult.error) {
        throw classesResult.error
      }

      setEvaluations(
        (evaluationsResult.data ?? []) as Evaluation[],
      )

      setEnseignants(
        (enseignantsResult.data ?? []) as Enseignant[],
      )

      setMatieres(
        (matieresResult.data ?? []) as Matiere[],
      )

      setClasses(
        (classesResult.data ?? []) as Classe[],
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les données.",
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [establishmentId])

  // ==========================================================
  // RELATIONS
  // ==========================================================

  const enseignantsMap = useMemo(() => {
    return new Map(
      enseignants.map((enseignant) => [
        enseignant.id,
        getNomEnseignant(enseignant),
      ]),
    )
  }, [enseignants])

  const matieresMap = useMemo(() => {
    return new Map(
      matieres.map((matiere) => [
        matiere.id,
        matiere.nom,
      ]),
    )
  }, [matieres])

  const classesMap = useMemo(() => {
    return new Map(
      classes.map((classe) => [
        classe.id,
        getNomClasse(classe),
      ]),
    )
  }, [classes])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const stats = useMemo(() => {
    const total = evaluations.length

    const publiees = evaluations.filter(
      (item) => item.statut === "publiee",
    ).length

    const brouillons = evaluations.filter(
      (item) => item.statut === "brouillon",
    ).length

    const fermees = evaluations.filter(
      (item) => item.statut === "fermee",
    ).length

    return {
      total,
      publiees,
      brouillons,
      fermees,
    }
  }, [evaluations])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const filteredEvaluations = useMemo(() => {
    const value = search.trim().toLowerCase()

    return evaluations.filter((evaluation) => {
      const enseignant =
        enseignantsMap.get(
          evaluation.enseignant_id ?? "",
        ) ?? ""

      const matiere =
        matieresMap.get(
          evaluation.matiere_id ?? "",
        ) ?? ""

      const classe =
        classesMap.get(
          evaluation.classe_id ?? "",
        ) ?? ""

      const searchable = [
        evaluation.titre,
        evaluation.description ?? "",
        evaluation.consigne ?? "",
        enseignant,
        matiere,
        classe,
      ]
        .join(" ")
        .toLowerCase()

      const matchesSearch =
        !value || searchable.includes(value)

      const matchesStatut =
        filterStatut === "tous" ||
        evaluation.statut === filterStatut

      const matchesMatiere =
        filterMatiere === "toutes" ||
        evaluation.matiere_id === filterMatiere

      const matchesClasse =
        filterClasse === "toutes" ||
        evaluation.classe_id === filterClasse

      return (
        matchesSearch &&
        matchesStatut &&
        matchesMatiere &&
        matchesClasse
      )
    })
  }, [
    evaluations,
    search,
    filterStatut,
    filterMatiere,
    filterClasse,
    enseignantsMap,
    matieresMap,
    classesMap,
  ])

  // ==========================================================
  // OUVRIR AJOUT
  // ==========================================================

  function openCreate() {
    setEditingId(null)

    setForm({
      ...emptyForm,
      date_evaluation: new Date()
        .toISOString()
        .slice(0, 16),
    })

    setMessage("")
    setError("")
    setShowForm(true)
  }

  // ==========================================================
  // OUVRIR MODIFICATION
  // ==========================================================

  function openEdit(evaluation: Evaluation) {
    setEditingId(evaluation.id)

    setForm({
      titre: evaluation.titre,
      description: evaluation.description ?? "",
      enseignant_id: evaluation.enseignant_id ?? "",
      matiere_id: evaluation.matiere_id ?? "",
      classe_id: evaluation.classe_id ?? "",
      date_evaluation: evaluation.date_evaluation
        ? new Date(evaluation.date_evaluation)
            .toISOString()
            .slice(0, 16)
        : "",
      duree_minutes: String(
        evaluation.duree_minutes ?? 60,
      ),
      nombre_questions: String(
        evaluation.nombre_questions ?? 20,
      ),
      bareme: String(
        evaluation.bareme ?? 20,
      ),
      statut: evaluation.statut,
      consigne: evaluation.consigne ?? "",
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
  // SAUVEGARDE
  // ==========================================================

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    setMessage("")
    setError("")

    if (!form.titre.trim()) {
      setError("Le titre de l'évaluation est obligatoire.")
      return
    }

    if (!form.matiere_id) {
      setError("Veuillez sélectionner une matière.")
      return
    }

    if (!form.classe_id) {
      setError("Veuillez sélectionner une classe.")
      return
    }

    if (!form.enseignant_id) {
      setError("Veuillez sélectionner un enseignant.")
      return
    }

    const duree = Number(form.duree_minutes)
    const questions = Number(form.nombre_questions)
    const bareme = Number(form.bareme)

    if (!Number.isFinite(duree) || duree <= 0) {
      setError("La durée doit être supérieure à 0.")
      return
    }

    if (!Number.isFinite(questions) || questions <= 0) {
      setError(
        "Le nombre de questions doit être supérieur à 0.",
      )
      return
    }

    if (!Number.isFinite(bareme) || bareme <= 0) {
      setError("Le barème doit être supérieur à 0.")
      return
    }

    setSaving(true)

    try {
      const payload = {
        establishment_id: establishmentId,
        titre: form.titre.trim(),
        description:
          form.description.trim() || null,
        enseignant_id:
          form.enseignant_id || null,
        matiere_id:
          form.matiere_id || null,
        classe_id:
          form.classe_id || null,
        date_evaluation:
          form.date_evaluation ||
          new Date().toISOString(),
        duree_minutes: duree,
        nombre_questions: questions,
        bareme: bareme,
        statut: form.statut,
        consigne:
          form.consigne.trim() || null,
      }

      if (editingId) {
        const { error: updateError } =
          await supabase
            .from("evaluations_en_ligne")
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
          "Évaluation modifiée avec succès.",
        )
      } else {
        const { error: insertError } =
          await supabase
            .from("evaluations_en_ligne")
            .insert(payload)

        if (insertError) {
          throw insertError
        }

        setMessage(
          "Évaluation créée avec succès.",
        )
      }

      await loadData()
      closeForm()
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Une erreur est survenue pendant l'enregistrement.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // SUPPRESSION
  // ==========================================================

  async function handleDelete(
    evaluation: Evaluation,
  ) {
    const confirmed = window.confirm(
      `Voulez-vous vraiment supprimer l'évaluation "${evaluation.titre}" ?`,
    )

    if (!confirmed) return

    setError("")
    setMessage("")

    try {
      const { error: deleteError } =
        await supabase
          .from("evaluations_en_ligne")
          .delete()
          .eq("id", evaluation.id)
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (deleteError) {
        throw deleteError
      }

      setEvaluations((current) =>
        current.filter(
          (item) => item.id !== evaluation.id,
        ),
      )

      setMessage(
        "Évaluation supprimée avec succès.",
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer l'évaluation.",
      )
    }
  }

  // ==========================================================
  // PUBLICATION / FERMETURE
  // ==========================================================

  async function changeStatut(
    evaluation: Evaluation,
    statut: Evaluation["statut"],
  ) {
    setError("")
    setMessage("")

    try {
      const { error: updateError } =
        await supabase
          .from("evaluations_en_ligne")
          .update({ statut })
          .eq("id", evaluation.id)
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (updateError) {
        throw updateError
      }

      setEvaluations((current) =>
        current.map((item) =>
          item.id === evaluation.id
            ? { ...item, statut }
            : item,
        ),
      )

      setMessage(
        statut === "publiee"
          ? "Évaluation publiée."
          : statut === "fermee"
            ? "Évaluation fermée."
            : "Évaluation remise en brouillon.",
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

  function printList() {
    window.print()
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* ================================================== */}
      {/* EN-TÊTE */}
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
            <div style={styles.title}>
              📝 Évaluations en ligne
            </div>

            <div style={styles.subtitle}>
              Créez, publiez et gérez les évaluations
              numériques de vos élèves.
            </div>
          </div>
        </div>

        <div style={styles.headerActions}>
          <button
            type="button"
            onClick={() => void loadData()}
            style={styles.secondaryButton}
          >
            ↻ Actualiser
          </button>

          <button
            type="button"
            onClick={printList}
            style={styles.secondaryButton}
          >
            🖨️ Imprimer
          </button>

          <button
            type="button"
            onClick={openCreate}
            style={styles.primaryButton}
          >
            + Nouvelle évaluation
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
        <div style={styles.statCard}>
          <div style={styles.statIcon}>📝</div>
          <div>
            <div style={styles.statLabel}>
              Total
            </div>
            <div style={styles.statValue}>
              {stats.total}
            </div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statIcon}>🚀</div>
          <div>
            <div style={styles.statLabel}>
              Publiées
            </div>
            <div style={styles.statValue}>
              {stats.publiees}
            </div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statIcon}>📋</div>
          <div>
            <div style={styles.statLabel}>
              Brouillons
            </div>
            <div style={styles.statValue}>
              {stats.brouillons}
            </div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statIcon}>🔒</div>
          <div>
            <div style={styles.statLabel}>
              Fermées
            </div>
            <div style={styles.statValue}>
              {stats.fermees}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================== */}
      {/* FILTRES */}
      {/* ================================================== */}

      <section style={styles.filterCard}>
        <div style={styles.searchWrapper}>
          <span style={styles.searchIcon}>
            🔎
          </span>

          <input
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Rechercher une évaluation..."
            style={styles.searchInput}
          />
        </div>

        <select
          value={filterStatut}
          onChange={(event) =>
            setFilterStatut(event.target.value)
          }
          style={styles.select}
        >
          <option value="tous">
            Tous les statuts
          </option>
          <option value="brouillon">
            Brouillons
          </option>
          <option value="publiee">
            Publiées
          </option>
          <option value="fermee">
            Fermées
          </option>
        </select>

        <select
          value={filterMatiere}
          onChange={(event) =>
            setFilterMatiere(event.target.value)
          }
          style={styles.select}
        >
          <option value="toutes">
            Toutes les matières
          </option>

          {matieres.map((matiere) => (
            <option
              key={matiere.id}
              value={matiere.id}
            >
              {matiere.nom}
            </option>
          ))}
        </select>

        <select
          value={filterClasse}
          onChange={(event) =>
            setFilterClasse(event.target.value)
          }
          style={styles.select}
        >
          <option value="toutes">
            Toutes les classes
          </option>

          {classes.map((classe) => (
            <option
              key={classe.id}
              value={classe.id}
            >
              {getNomClasse(classe)}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => {
            setSearch("")
            setFilterStatut("tous")
            setFilterMatiere("toutes")
            setFilterClasse("toutes")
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
              Évaluations
            </h2>

            <p style={styles.tableSubtitle}>
              {filteredEvaluations.length} résultat
              {filteredEvaluations.length > 1
                ? "s"
                : ""}
            </p>
          </div>
        </div>

        {loading ? (
          <div style={styles.loading}>
            <div style={styles.spinner} />
            Chargement des évaluations...
          </div>
        ) : filteredEvaluations.length === 0 ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>
              📝
            </div>

            <h3 style={styles.emptyTitle}>
              Aucune évaluation
            </h3>

            <p style={styles.emptyText}>
              Créez votre première évaluation en
              ligne.
            </p>

            <button
              type="button"
              onClick={openCreate}
              style={styles.primaryButton}
            >
              + Créer une évaluation
            </button>
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>
                    Évaluation
                  </th>

                  <th style={styles.th}>
                    Matière
                  </th>

                  <th style={styles.th}>
                    Classe
                  </th>

                  <th style={styles.th}>
                    Enseignant
                  </th>

                  <th style={styles.th}>
                    Date
                  </th>

                  <th style={styles.th}>
                    Questions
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
                {filteredEvaluations.map(
                  (evaluation) => (
                    <tr key={evaluation.id}>
                      <td style={styles.td}>
                        <div style={styles.evalTitle}>
                          {evaluation.titre}
                        </div>

                        {evaluation.description && (
                          <div
                            style={
                              styles.evalDescription
                            }
                          >
                            {evaluation.description}
                          </div>
                        )}
                      </td>

                      <td style={styles.td}>
                        {evaluation.matiere_id
                          ? matieresMap.get(
                              evaluation.matiere_id,
                            ) ?? "—"
                          : "—"}
                      </td>

                      <td style={styles.td}>
                        {evaluation.classe_id
                          ? classesMap.get(
                              evaluation.classe_id,
                            ) ?? "—"
                          : "—"}
                      </td>

                      <td style={styles.td}>
                        {evaluation.enseignant_id
                          ? enseignantsMap.get(
                              evaluation.enseignant_id,
                            ) ?? "—"
                          : "—"}
                      </td>

                      <td style={styles.td}>
                        {formatDate(
                          evaluation.date_evaluation,
                        )}
                      </td>

                      <td style={styles.td}>
                        <strong>
                          {evaluation.nombre_questions ??
                            0}
                        </strong>
                      </td>

                      <td style={styles.td}>
                        <span
                          style={{
                            ...styles.statusBadge,
                            ...(evaluation.statut ===
                            "publiee"
                              ? styles.statusPublished
                              : evaluation.statut ===
                                  "fermee"
                                ? styles.statusClosed
                                : styles.statusDraft),
                          }}
                        >
                          {getStatutLabel(
                            evaluation.statut,
                          )}
                        </span>
                      </td>

                      <td style={styles.td}>
                        <div style={styles.actionGroup}>
                          <button
                            type="button"
                            onClick={() =>
                              setShowDetails(
                                evaluation,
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
                              openEdit(evaluation)
                            }
                            style={
                              styles.smallButton
                            }
                            title="Modifier"
                          >
                            ✏️
                          </button>

                          {evaluation.statut !==
                            "publiee" && (
                            <button
                              type="button"
                              onClick={() =>
                                void changeStatut(
                                  evaluation,
                                  "publiee",
                                )
                              }
                              style={
                                styles.smallButton
                              }
                              title="Publier"
                            >
                              🚀
                            </button>
                          )}

                          {evaluation.statut ===
                            "publiee" && (
                            <button
                              type="button"
                              onClick={() =>
                                void changeStatut(
                                  evaluation,
                                  "fermee",
                                )
                              }
                              style={
                                styles.smallButton
                              }
                              title="Fermer"
                            >
                              🔒
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              void handleDelete(
                                evaluation,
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
            <div style={styles.modalHeader}>
              <div>
                <h2 style={styles.modalTitle}>
                  {editingId
                    ? "Modifier l'évaluation"
                    : "Nouvelle évaluation"}
                </h2>

                <p style={styles.modalSubtitle}>
                  Configurez les paramètres de
                  l'évaluation.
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
                {/* TITRE */}

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Titre *
                  </label>

                  <input
                    value={form.titre}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        titre:
                          event.target.value,
                      }))
                    }
                    placeholder="Ex. Interrogation de mathématiques"
                    style={styles.input}
                  />
                </div>

                {/* DESCRIPTION */}

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Description
                  </label>

                  <textarea
                    value={form.description}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        description:
                          event.target.value,
                      }))
                    }
                    placeholder="Description de l'évaluation..."
                    style={styles.textarea}
                    rows={3}
                  />
                </div>

                {/* MATIERE / ENSEIGNANT */}

                <div style={styles.formGrid}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>
                      Matière *
                    </label>

                    <select
                      value={form.matiere_id}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          matiere_id:
                            event.target.value,
                        }))
                      }
                      style={styles.input}
                    >
                      <option value="">
                        Sélectionner une matière
                      </option>

                      {matieres
                        .filter(
                          (matiere) =>
                            matiere.actif !== false,
                        )
                        .map((matiere) => (
                          <option
                            key={matiere.id}
                            value={matiere.id}
                          >
                            {matiere.nom}
                            {matiere.code
                              ? ` (${matiere.code})`
                              : ""}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>
                      Enseignant *
                    </label>

                    <select
                      value={form.enseignant_id}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          enseignant_id:
                            event.target.value,
                        }))
                      }
                      style={styles.input}
                    >
                      <option value="">
                        Sélectionner un enseignant
                      </option>

                      {enseignants
                        .filter(
                          (enseignant) =>
                            enseignant.actif !== false,
                        )
                        .map((enseignant) => (
                          <option
                            key={enseignant.id}
                            value={enseignant.id}
                          >
                            {getNomEnseignant(
                              enseignant,
                            )}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                {/* CLASSE / DATE */}

                <div style={styles.formGrid}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>
                      Classe *
                    </label>

                    <select
                      value={form.classe_id}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          classe_id:
                            event.target.value,
                        }))
                      }
                      style={styles.input}
                    >
                      <option value="">
                        Sélectionner une classe
                      </option>

                      {classes
                        .filter(
                          (classe) =>
                            classe.actif !== false,
                        )
                        .map((classe) => (
                          <option
                            key={classe.id}
                            value={classe.id}
                          >
                            {getNomClasse(classe)}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>
                      Date et heure *
                    </label>

                    <input
                      type="datetime-local"
                      value={
                        form.date_evaluation
                      }
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          date_evaluation:
                            event.target.value,
                        }))
                      }
                      style={styles.input}
                    />
                  </div>
                </div>

                {/* DURÉE / QUESTIONS / BARÈME */}

                <div
                  style={{
                    ...styles.formGrid,
                    gridTemplateColumns:
                      "repeat(3, 1fr)",
                  }}
                >
                  <div style={styles.formGroup}>
                    <label style={styles.label}>
                      Durée (minutes)
                    </label>

                    <input
                      type="number"
                      min="1"
                      value={
                        form.duree_minutes
                      }
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          duree_minutes:
                            event.target.value,
                        }))
                      }
                      style={styles.input}
                    />
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>
                      Nombre de questions
                    </label>

                    <input
                      type="number"
                      min="1"
                      value={
                        form.nombre_questions
                      }
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          nombre_questions:
                            event.target.value,
                        }))
                      }
                      style={styles.input}
                    />
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>
                      Barème
                    </label>

                    <input
                      type="number"
                      min="1"
                      step="0.5"
                      value={form.bareme}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          bareme:
                            event.target.value,
                        }))
                      }
                      style={styles.input}
                    />
                  </div>
                </div>

                {/* STATUT */}

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Statut
                  </label>

                  <select
                    value={form.statut}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        statut:
                          event.target
                            .value as FormData["statut"],
                      }))
                    }
                    style={styles.input}
                  >
                    <option value="brouillon">
                      Brouillon
                    </option>

                    <option value="publiee">
                      Publiée
                    </option>

                    <option value="fermee">
                      Fermée
                    </option>
                  </select>
                </div>

                {/* CONSIGNE */}

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Consignes
                  </label>

                  <textarea
                    value={form.consigne}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        consigne:
                          event.target.value,
                      }))
                    }
                    placeholder="Consignes données aux élèves..."
                    style={styles.textarea}
                    rows={4}
                  />
                </div>
              </div>

              {/* FOOTER */}

              <div style={styles.modalFooter}>
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  style={styles.cancelButton}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  style={styles.primaryButton}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                      ? "Enregistrer les modifications"
                      : "Créer l'évaluation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================== */}
      {/* MODALE DÉTAILS */}
      {/* ================================================== */}

      {showDetails && (
        <div style={styles.overlay}>
          <div style={styles.detailModal}>
            <div style={styles.modalHeader}>
              <div>
                <h2 style={styles.modalTitle}>
                  {showDetails.titre}
                </h2>

                <p style={styles.modalSubtitle}>
                  Détails de l'évaluation
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowDetails(null)
                }
                style={styles.closeButton}
              >
                ×
              </button>
            </div>

            <div style={styles.detailBody}>
              <div style={styles.detailStatus}>
                <span
                  style={{
                    ...styles.statusBadge,
                    ...(showDetails.statut ===
                    "publiee"
                      ? styles.statusPublished
                      : showDetails.statut ===
                          "fermee"
                        ? styles.statusClosed
                        : styles.statusDraft),
                  }}
                >
                  {getStatutLabel(
                    showDetails.statut,
                  )}
                </span>
              </div>

              <div style={styles.detailGrid}>
                <div style={styles.detailItem}>
                  <span style={styles.detailLabel}>
                    Matière
                  </span>

                  <strong>
                    {showDetails.matiere_id
                      ? matieresMap.get(
                          showDetails.matiere_id,
                        ) ?? "—"
                      : "—"}
                  </strong>
                </div>

                <div style={styles.detailItem}>
                  <span style={styles.detailLabel}>
                    Classe
                  </span>

                  <strong>
                    {showDetails.classe_id
                      ? classesMap.get(
                          showDetails.classe_id,
                        ) ?? "—"
                      : "—"}
                  </strong>
                </div>

                <div style={styles.detailItem}>
                  <span style={styles.detailLabel}>
                    Enseignant
                  </span>

                  <strong>
                    {showDetails.enseignant_id
                      ? enseignantsMap.get(
                          showDetails.enseignant_id,
                        ) ?? "—"
                      : "—"}
                  </strong>
                </div>

                <div style={styles.detailItem}>
                  <span style={styles.detailLabel}>
                    Date
                  </span>

                  <strong>
                    {formatDateTime(
                      showDetails.date_evaluation,
                    )}
                  </strong>
                </div>

                <div style={styles.detailItem}>
                  <span style={styles.detailLabel}>
                    Durée
                  </span>

                  <strong>
                    {showDetails.duree_minutes ??
                      0}{" "}
                    minutes
                  </strong>
                </div>

                <div style={styles.detailItem}>
                  <span style={styles.detailLabel}>
                    Questions
                  </span>

                  <strong>
                    {showDetails.nombre_questions ??
                      0}
                  </strong>
                </div>

                <div style={styles.detailItem}>
                  <span style={styles.detailLabel}>
                    Barème
                  </span>

                  <strong>
                    {showDetails.bareme ?? 0}
                  </strong>
                </div>

                <div style={styles.detailItem}>
                  <span style={styles.detailLabel}>
                    Créée le
                  </span>

                  <strong>
                    {formatDateTime(
                      showDetails.created_at,
                    )}
                  </strong>
                </div>
              </div>

              {showDetails.description && (
                <div style={styles.detailSection}>
                  <h3>
                    Description
                  </h3>

                  <p>
                    {showDetails.description}
                  </p>
                </div>
              )}

              {showDetails.consigne && (
                <div style={styles.detailSection}>
                  <h3>
                    Consignes
                  </h3>

                  <p>
                    {showDetails.consigne}
                  </p>
                </div>
              )}
            </div>

            <div style={styles.modalFooter}>
              <button
                type="button"
                onClick={() =>
                  setShowDetails(null)
                }
                style={styles.cancelButton}
              >
                Fermer
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowDetails(null)
                  openEdit(showDetails)
                }}
                style={styles.primaryButton}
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

          @media (max-width: 900px) {
            .responsive-grid {
              grid-template-columns: 1fr !important;
            }
          }
        `}
      </style>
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
    alignItems: "center",
    justifyContent: "space-between",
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
    boxShadow: "0 2px 8px rgba(15, 23, 42, 0.06)",
  },

  title: {
    fontSize: "28px",
    fontWeight: 800,
    letterSpacing: "-0.5px",
  },

  subtitle: {
    color: "#64748b",
    marginTop: "4px",
    fontSize: "14px",
  },

  headerActions: {
    display: "flex",
    gap: "10px",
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
      "0 4px 12px rgba(37, 99, 235, 0.22)",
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
      "repeat(auto-fit, minmax(190px, 1fr))",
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
    fontSize: "22px",
  },

  statLabel: {
    color: "#64748b",
    fontSize: "13px",
    marginBottom: "3px",
  },

  statValue: {
    fontSize: "24px",
    fontWeight: 800,
  },

  filterCard: {
    background: "#ffffff",
    border: "1px solid #e6ebf2",
    borderRadius: "14px",
    padding: "16px",
    marginBottom: "20px",
    display: "grid",
    gridTemplateColumns:
      "minmax(220px, 1.5fr) repeat(3, minmax(160px, 1fr)) auto",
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

  searchIcon: {
    fontSize: "16px",
  },

  searchInput: {
    width: "100%",
    border: "none",
    outline: "none",
    padding: "11px 4px",
    fontSize: "14px",
    background: "transparent",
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
    borderBottom: "1px solid #edf1f6",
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
    minWidth: "1100px",
  },

  th: {
    textAlign: "left",
    padding: "13px 14px",
    background: "#f8fafc",
    color: "#475569",
    fontSize: "12px",
    fontWeight: 800,
    textTransform: "uppercase",
    letterSpacing: "0.4px",
    borderBottom: "1px solid #e5e7eb",
  },

  td: {
    padding: "14px",
    borderBottom: "1px solid #edf1f6",
    fontSize: "14px",
    verticalAlign: "middle",
  },

  evalTitle: {
    fontWeight: 750,
    color: "#172033",
  },

  evalDescription: {
    color: "#64748b",
    fontSize: "12px",
    marginTop: "3px",
    maxWidth: "240px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },

  statusBadge: {
    display: "inline-flex",
    alignItems: "center",
    padding: "6px 9px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: 700,
    whiteSpace: "nowrap",
  },

  statusPublished: {
    background: "#dcfce7",
    color: "#166534",
  },

  statusDraft: {
    background: "#fef3c7",
    color: "#92400e",
  },

  statusClosed: {
    background: "#e2e8f0",
    color: "#475569",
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
    minHeight: "260px",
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
    animation: "spin 0.8s linear infinite",
  },

  empty: {
    minHeight: "320px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    padding: "30px",
    textAlign: "center",
  },

  emptyIcon: {
    fontSize: "46px",
    marginBottom: "10px",
  },

  emptyTitle: {
    margin: 0,
    fontSize: "19px",
  },

  emptyText: {
    color: "#64748b",
    margin: "7px 0 18px",
  },

  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(15, 23, 42, 0.58)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    zIndex: 1000,
  },

  modal: {
    width: "min(900px, 100%)",
    maxHeight: "92vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "18px",
    boxShadow:
      "0 25px 80px rgba(15, 23, 42, 0.28)",
  },

  detailModal: {
    width: "min(760px, 100%)",
    maxHeight: "92vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "18px",
    boxShadow:
      "0 25px 80px rgba(15, 23, 42, 0.28)",
  },

  modalHeader: {
    padding: "20px 22px",
    borderBottom: "1px solid #edf1f6",
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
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
    background: "#ffffff",
    color: "#172033",
    resize: "vertical",
    fontFamily: "inherit",
  },

  modalFooter: {
    padding: "16px 22px",
    borderTop: "1px solid #edf1f6",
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

  detailStatus: {
    marginBottom: "20px",
  },

  detailGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "12px",
  },

  detailItem: {
    background: "#f8fafc",
    border: "1px solid #edf1f6",
    borderRadius: "10px",
    padding: "14px",
    display: "flex",
    flexDirection: "column",
    gap: "5px",
  },

  detailLabel: {
    color: "#64748b",
    fontSize: "12px",
    fontWeight: 600,
  },

  detailSection: {
    marginTop: "20px",
    padding: "16px",
    borderRadius: "12px",
    background: "#f8fafc",
    border: "1px solid #edf1f6",
  },
}