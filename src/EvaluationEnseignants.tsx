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

type EvaluationEnseignantsProps = {
  establishmentId: string
  onBack: () => void
}

type Enseignant = {
  id: string
  nom: string
  postnom: string | null
  prenom: string | null
  matricule: string | null
  specialite: string | null
  actif: boolean | null
}

type EvaluationEnseignant = {
  id: string
  establishment_id: string
  enseignant_id: string
  periode: string
  date_evaluation: string
  qualite_enseignement: number
  ponctualite: number
  preparation_cours: number
  assiduite: number
  comportement: number
  participation: number
  commentaire: string | null
  recommandation: string | null
  statut: "brouillon" | "validee"
  created_at: string
  updated_at: string | null
}

type FormData = {
  enseignant_id: string
  periode: string
  date_evaluation: string
  qualite_enseignement: string
  ponctualite: string
  preparation_cours: string
  assiduite: string
  comportement: string
  participation: string
  commentaire: string
  recommandation: string
  statut: "brouillon" | "validee"
}

// ============================================================
// UTILITAIRES
// ============================================================

function nomEnseignant(
  enseignant: Enseignant,
): string {
  return [
    enseignant.nom,
    enseignant.postnom,
    enseignant.prenom,
  ]
    .filter(Boolean)
    .join(" ")
}

function formatDate(value: string): string {
  if (!value) return "—"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

function getMoyenne(
  evaluation: EvaluationEnseignant,
): number {
  const valeurs = [
    evaluation.qualite_enseignement,
    evaluation.ponctualite,
    evaluation.preparation_cours,
    evaluation.assiduite,
    evaluation.comportement,
    evaluation.participation,
  ]

  const total = valeurs.reduce(
    (sum, value) => sum + Number(value || 0),
    0,
  )

  return total / valeurs.length
}

function getMention(moyenne: number): string {
  if (moyenne >= 4.5) return "Excellent"
  if (moyenne >= 3.5) return "Très bien"
  if (moyenne >= 2.5) return "Satisfaisant"
  if (moyenne >= 1.5) return "À améliorer"
  return "Insuffisant"
}

function getMentionStyle(
  moyenne: number,
): CSSProperties {
  if (moyenne >= 3.5) {
    return styles.mentionGood
  }

  if (moyenne >= 2.5) {
    return styles.mentionMedium
  }

  return styles.mentionLow
}

// ============================================================
// COMPOSANT
// ============================================================

export default function EvaluationEnseignants({
  establishmentId,
  onBack,
}: EvaluationEnseignantsProps) {
  // ==========================================================
  // DONNÉES
  // ==========================================================

  const [enseignants, setEnseignants] = useState<
    Enseignant[]
  >([])

  const [evaluations, setEvaluations] = useState<
    EvaluationEnseignant[]
  >([])

  // ==========================================================
  // ÉTATS
  // ==========================================================

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [search, setSearch] = useState("")
  const [filterPeriode, setFilterPeriode] =
    useState("toutes")
  const [filterStatut, setFilterStatut] =
    useState("tous")

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] =
    useState<string | null>(null)

  const [details, setDetails] =
    useState<EvaluationEnseignant | null>(null)

  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  // ==========================================================
  // FORMULAIRE VIDE
  // ==========================================================

  const emptyForm: FormData = {
    enseignant_id: "",
    periode: "",
    date_evaluation: new Date()
      .toISOString()
      .slice(0, 10),
    qualite_enseignement: "3",
    ponctualite: "3",
    preparation_cours: "3",
    assiduite: "3",
    comportement: "3",
    participation: "3",
    commentaire: "",
    recommandation: "",
    statut: "brouillon",
  }

  const [form, setForm] =
    useState<FormData>(emptyForm)

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  async function loadData() {
    setLoading(true)
    setError("")

    try {
      const [
        enseignantsResult,
        evaluationsResult,
      ] = await Promise.all([
        supabase
          .from("enseignants")
          .select(
            "id, nom, postnom, prenom, matricule, specialite, actif",
          )
          .eq("establishment_id", establishmentId)
          .order("nom"),

        supabase
          .from("evaluation_enseignants")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("date_evaluation", {
            ascending: false,
          }),
      ])

      if (enseignantsResult.error) {
        throw enseignantsResult.error
      }

      if (evaluationsResult.error) {
        throw evaluationsResult.error
      }

      setEnseignants(
        (enseignantsResult.data ??
          []) as Enseignant[],
      )

      setEvaluations(
        (evaluationsResult.data ??
          []) as EvaluationEnseignant[],
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les évaluations.",
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [establishmentId])

  // ==========================================================
  // MAP
  // ==========================================================

  const enseignantsMap = useMemo(() => {
    return new Map(
      enseignants.map((enseignant) => [
        enseignant.id,
        nomEnseignant(enseignant),
      ]),
    )
  }, [enseignants])

  // ==========================================================
  // PÉRIODES DISPONIBLES
  // ==========================================================

  const periodes = useMemo(() => {
    return Array.from(
      new Set(
        evaluations
          .map((evaluation) => evaluation.periode)
          .filter(Boolean),
      ),
    )
  }, [evaluations])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const stats = useMemo(() => {
    const total = evaluations.length

    const validees = evaluations.filter(
      (evaluation) =>
        evaluation.statut === "validee",
    ).length

    const brouillons = evaluations.filter(
      (evaluation) =>
        evaluation.statut === "brouillon",
    ).length

    const moyenne =
      total > 0
        ? evaluations.reduce(
            (sum, evaluation) =>
              sum + getMoyenne(evaluation),
            0,
          ) / total
        : 0

    const excellents = evaluations.filter(
      (evaluation) =>
        getMoyenne(evaluation) >= 4.5,
    ).length

    return {
      total,
      validees,
      brouillons,
      moyenne,
      excellents,
    }
  }, [evaluations])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const filteredEvaluations = useMemo(() => {
    const value = search
      .trim()
      .toLowerCase()

    return evaluations.filter((evaluation) => {
      const enseignant =
        enseignantsMap.get(
          evaluation.enseignant_id,
        ) ?? ""

      const searchable = [
        enseignant,
        evaluation.periode,
        evaluation.commentaire ?? "",
        evaluation.recommandation ?? "",
      ]
        .join(" ")
        .toLowerCase()

      const matchesSearch =
        !value ||
        searchable.includes(value)

      const matchesPeriode =
        filterPeriode === "toutes" ||
        evaluation.periode === filterPeriode

      const matchesStatut =
        filterStatut === "tous" ||
        evaluation.statut === filterStatut

      return (
        matchesSearch &&
        matchesPeriode &&
        matchesStatut
      )
    })
  }, [
    evaluations,
    search,
    filterPeriode,
    filterStatut,
    enseignantsMap,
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
        .slice(0, 10),
    })
    setMessage("")
    setError("")
    setShowForm(true)
  }

  // ==========================================================
  // MODIFIER
  // ==========================================================

  function openEdit(
    evaluation: EvaluationEnseignant,
  ) {
    setEditingId(evaluation.id)

    setForm({
      enseignant_id:
        evaluation.enseignant_id,
      periode: evaluation.periode,
      date_evaluation:
        evaluation.date_evaluation,
      qualite_enseignement: String(
        evaluation.qualite_enseignement,
      ),
      ponctualite: String(
        evaluation.ponctualite,
      ),
      preparation_cours: String(
        evaluation.preparation_cours,
      ),
      assiduite: String(
        evaluation.assiduite,
      ),
      comportement: String(
        evaluation.comportement,
      ),
      participation: String(
        evaluation.participation,
      ),
      commentaire:
        evaluation.commentaire ?? "",
      recommandation:
        evaluation.recommandation ?? "",
      statut: evaluation.statut,
    })

    setMessage("")
    setError("")
    setShowForm(true)
  }

  // ==========================================================
  // FERMER
  // ==========================================================

  function closeForm() {
    if (saving) return

    setShowForm(false)
    setEditingId(null)
    setForm(emptyForm)
  }

  // ==========================================================
  // VALIDATION DES NOTES
  // ==========================================================

  function validateScore(
    value: string,
  ): number | null {
    const number = Number(value)

    if (
      !Number.isFinite(number) ||
      number < 1 ||
      number > 5
    ) {
      return null
    }

    return number
  }

  // ==========================================================
  // SAUVEGARDE
  // ==========================================================

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    setError("")
    setMessage("")

    if (!form.enseignant_id) {
      setError(
        "Veuillez sélectionner un enseignant.",
      )
      return
    }

    if (!form.periode.trim()) {
      setError(
        "Veuillez indiquer la période d'évaluation.",
      )
      return
    }

    const qualite =
      validateScore(
        form.qualite_enseignement,
      )

    const ponctualite =
      validateScore(form.ponctualite)

    const preparation =
      validateScore(
        form.preparation_cours,
      )

    const assiduite =
      validateScore(form.assiduite)

    const comportement =
      validateScore(form.comportement)

    const participation =
      validateScore(form.participation)

    if (
      qualite === null ||
      ponctualite === null ||
      preparation === null ||
      assiduite === null ||
      comportement === null ||
      participation === null
    ) {
      setError(
        "Toutes les notes doivent être comprises entre 1 et 5.",
      )
      return
    }

    setSaving(true)

    try {
      const payload = {
        establishment_id:
          establishmentId,
        enseignant_id:
          form.enseignant_id,
        periode:
          form.periode.trim(),
        date_evaluation:
          form.date_evaluation,
        qualite_enseignement:
          qualite,
        ponctualite,
        preparation_cours:
          preparation,
        assiduite,
        comportement,
        participation,
        commentaire:
          form.commentaire.trim() ||
          null,
        recommandation:
          form.recommandation.trim() ||
          null,
        statut: form.statut,
        updated_at:
          new Date().toISOString(),
      }

      if (editingId) {
        const { error: updateError } =
          await supabase
            .from("evaluation_enseignants")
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
            .from("evaluation_enseignants")
            .insert(payload)

        if (insertError) {
          throw insertError
        }

        setMessage(
          "Évaluation enregistrée avec succès.",
        )
      }

      await loadData()
      closeForm()
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer l'évaluation.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // SUPPRESSION
  // ==========================================================

  async function handleDelete(
    evaluation: EvaluationEnseignant,
  ) {
    const nom =
      enseignantsMap.get(
        evaluation.enseignant_id,
      ) ?? "cet enseignant"

    const confirmed = window.confirm(
      `Voulez-vous supprimer l'évaluation de ${nom} ?`,
    )

    if (!confirmed) return

    setError("")
    setMessage("")

    try {
      const { error: deleteError } =
        await supabase
          .from("evaluation_enseignants")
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
          (item) =>
            item.id !== evaluation.id,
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
  // VALIDER / BROUILLON
  // ==========================================================

  async function changerStatut(
    evaluation: EvaluationEnseignant,
    statut: EvaluationEnseignant["statut"],
  ) {
    setError("")
    setMessage("")

    try {
      const { error: updateError } =
        await supabase
          .from("evaluation_enseignants")
          .update({
            statut,
            updated_at:
              new Date().toISOString(),
          })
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
            ? {
                ...item,
                statut,
              }
            : item,
        ),
      )

      setMessage(
        statut === "validee"
          ? "Évaluation validée."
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
              👨‍🏫 Évaluation des enseignants
            </h1>

            <p style={styles.subtitle}>
              Évaluez les performances pédagogiques
              et professionnelles de votre personnel
              enseignant.
            </p>
          </div>
        </div>

        <div style={styles.headerActions}>
          <button
            type="button"
            onClick={() =>
              void loadData()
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
          <div style={styles.statIcon}>
            📋
          </div>

          <div>
            <div style={styles.statLabel}>
              Évaluations
            </div>

            <div style={styles.statValue}>
              {stats.total}
            </div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div
            style={{
              ...styles.statIcon,
              background: "#ecfdf5",
            }}
          >
            ✓
          </div>

          <div>
            <div style={styles.statLabel}>
              Validées
            </div>

            <div style={styles.statValue}>
              {stats.validees}
            </div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div
            style={{
              ...styles.statIcon,
              background: "#fff7ed",
            }}
          >
            📝
          </div>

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
          <div
            style={{
              ...styles.statIcon,
              background: "#eff6ff",
            }}
          >
            ⭐
          </div>

          <div>
            <div style={styles.statLabel}>
              Moyenne générale
            </div>

            <div style={styles.statValue}>
              {stats.moyenne.toFixed(2)}/5
            </div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div
            style={{
              ...styles.statIcon,
              background: "#fefce8",
            }}
          >
            🏆
          </div>

          <div>
            <div style={styles.statLabel}>
              Excellentes
            </div>

            <div style={styles.statValue}>
              {stats.excellents}
            </div>
          </div>
        </div>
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
              setSearch(event.target.value)
            }
            placeholder="Rechercher un enseignant..."
            style={styles.searchInput}
          />
        </div>

        <select
          value={filterPeriode}
          onChange={(event) =>
            setFilterPeriode(
              event.target.value,
            )
          }
          style={styles.select}
        >
          <option value="toutes">
            Toutes les périodes
          </option>

          {periodes.map((periode) => (
            <option
              key={periode}
              value={periode}
            >
              {periode}
            </option>
          ))}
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

          <option value="brouillon">
            Brouillons
          </option>

          <option value="validee">
            Validées
          </option>
        </select>

        <button
          type="button"
          onClick={() => {
            setSearch("")
            setFilterPeriode("toutes")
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
              👨‍🏫
            </div>

            <h3>
              Aucune évaluation trouvée
            </h3>

            <p>
              Commencez par créer une évaluation
              pour un enseignant.
            </p>

            <button
              type="button"
              onClick={openCreate}
              style={styles.primaryButton}
            >
              + Nouvelle évaluation
            </button>
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>
                    Enseignant
                  </th>

                  <th style={styles.th}>
                    Période
                  </th>

                  <th style={styles.th}>
                    Date
                  </th>

                  <th style={styles.th}>
                    Qualité
                  </th>

                  <th style={styles.th}>
                    Assiduité
                  </th>

                  <th style={styles.th}>
                    Ponctualité
                  </th>

                  <th style={styles.th}>
                    Moyenne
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
                  (evaluation) => {
                    const moyenne =
                      getMoyenne(evaluation)

                    return (
                      <tr
                        key={evaluation.id}
                      >
                        <td style={styles.td}>
                          <div
                            style={
                              styles.teacherName
                            }
                          >
                            {enseignantsMap.get(
                              evaluation.enseignant_id,
                            ) ?? "Enseignant inconnu"}
                          </div>
                        </td>

                        <td style={styles.td}>
                          {evaluation.periode}
                        </td>

                        <td style={styles.td}>
                          {formatDate(
                            evaluation.date_evaluation,
                          )}
                        </td>

                        <td style={styles.td}>
                          {evaluation.qualite_enseignement}
                          /5
                        </td>

                        <td style={styles.td}>
                          {evaluation.assiduite}
                          /5
                        </td>

                        <td style={styles.td}>
                          {evaluation.ponctualite}
                          /5
                        </td>

                        <td style={styles.td}>
                          <span
                            style={{
                              ...styles.averageBadge,
                              ...getMentionStyle(
                                moyenne,
                              ),
                            }}
                          >
                            ⭐{" "}
                            {moyenne.toFixed(
                              2,
                            )}
                          </span>
                        </td>

                        <td style={styles.td}>
                          <span
                            style={{
                              ...styles.statusBadge,
                              ...(evaluation.statut ===
                              "validee"
                                ? styles.validatedBadge
                                : styles.draftBadge),
                            }}
                          >
                            {evaluation.statut ===
                            "validee"
                              ? "Validée"
                              : "Brouillon"}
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
                                openEdit(
                                  evaluation,
                                )
                              }
                              style={
                                styles.smallButton
                              }
                              title="Modifier"
                            >
                              ✏️
                            </button>

                            {evaluation.statut ===
                            "brouillon" ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void changerStatut(
                                    evaluation,
                                    "validee",
                                  )
                                }
                                style={
                                  styles.smallButton
                                }
                                title="Valider"
                              >
                                ✓
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  void changerStatut(
                                    evaluation,
                                    "brouillon",
                                  )
                                }
                                style={
                                  styles.smallButton
                                }
                                title="Remettre en brouillon"
                              >
                                ↩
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
                    )
                  },
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ================================================== */}
      {/* FORMULAIRE */}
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

                <p
                  style={
                    styles.modalSubtitle
                  }
                >
                  Évaluez l'enseignant sur une
                  échelle de 1 à 5.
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
                {/* ENSEIGNANT */}

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Enseignant *
                  </label>

                  <select
                    value={
                      form.enseignant_id
                    }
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
                          enseignant.actif !==
                          false,
                      )
                      .map((enseignant) => (
                        <option
                          key={enseignant.id}
                          value={enseignant.id}
                        >
                          {nomEnseignant(
                            enseignant,
                          )}
                          {enseignant.matricule
                            ? ` — ${enseignant.matricule}`
                            : ""}
                        </option>
                      ))}
                  </select>
                </div>

                {/* PÉRIODE / DATE */}

                <div
                  style={styles.formGrid}
                >
                  <div
                    style={styles.formGroup}
                  >
                    <label
                      style={styles.label}
                    >
                      Période *
                    </label>

                    <input
                      value={form.periode}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          periode:
                            event.target
                              .value,
                        }))
                      }
                      placeholder="Ex. 1er trimestre 2026-2027"
                      style={styles.input}
                    />
                  </div>

                  <div
                    style={styles.formGroup}
                  >
                    <label
                      style={styles.label}
                    >
                      Date *
                    </label>

                    <input
                      type="date"
                      value={
                        form.date_evaluation
                      }
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          date_evaluation:
                            event.target
                              .value,
                        }))
                      }
                      style={styles.input}
                    />
                  </div>
                </div>

                {/* CRITÈRES */}

                <div
                  style={styles.criteriaBox}
                >
                  <h3
                    style={
                      styles.criteriaTitle
                    }
                  >
                    📊 Critères d'évaluation
                  </h3>

                  <p
                    style={
                      styles.criteriaDescription
                    }
                  >
                    1 = Insuffisant · 2 =
                    Faible · 3 = Satisfaisant ·
                    4 = Très bien · 5 =
                    Excellent
                  </p>

                  <div
                    style={
                      styles.criteriaGrid
                    }
                  >
                    <ScoreField
                      label="Qualité de l'enseignement"
                      value={
                        form.qualite_enseignement
                      }
                      onChange={(value) =>
                        setForm(
                          (current) => ({
                            ...current,
                            qualite_enseignement:
                              value,
                          }),
                        )
                      }
                    />

                    <ScoreField
                      label="Ponctualité"
                      value={
                        form.ponctualite
                      }
                      onChange={(value) =>
                        setForm(
                          (current) => ({
                            ...current,
                            ponctualite:
                              value,
                          }),
                        )
                      }
                    />

                    <ScoreField
                      label="Préparation des cours"
                      value={
                        form.preparation_cours
                      }
                      onChange={(value) =>
                        setForm(
                          (current) => ({
                            ...current,
                            preparation_cours:
                              value,
                          }),
                        )
                      }
                    />

                    <ScoreField
                      label="Assiduité"
                      value={
                        form.assiduite
                      }
                      onChange={(value) =>
                        setForm(
                          (current) => ({
                            ...current,
                            assiduite:
                              value,
                          }),
                        )
                      }
                    />

                    <ScoreField
                      label="Comportement professionnel"
                      value={
                        form.comportement
                      }
                      onChange={(value) =>
                        setForm(
                          (current) => ({
                            ...current,
                            comportement:
                              value,
                          }),
                        )
                      }
                    />

                    <ScoreField
                      label="Participation"
                      value={
                        form.participation
                      }
                      onChange={(value) =>
                        setForm(
                          (current) => ({
                            ...current,
                            participation:
                              value,
                          }),
                        )
                      }
                    />
                  </div>
                </div>

                {/* COMMENTAIRE */}

                <div
                  style={styles.formGroup}
                >
                  <label
                    style={styles.label}
                  >
                    Commentaire
                  </label>

                  <textarea
                    value={
                      form.commentaire
                    }
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        commentaire:
                          event.target
                            .value,
                      }))
                    }
                    placeholder="Observations sur le travail de l'enseignant..."
                    rows={4}
                    style={
                      styles.textarea
                    }
                  />
                </div>

                {/* RECOMMANDATION */}

                <div
                  style={styles.formGroup}
                >
                  <label
                    style={styles.label}
                  >
                    Recommandation
                  </label>

                  <textarea
                    value={
                      form.recommandation
                    }
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        recommandation:
                          event.target
                            .value,
                      }))
                    }
                    placeholder="Actions ou recommandations pour améliorer les performances..."
                    rows={3}
                    style={
                      styles.textarea
                    }
                  />
                </div>

                {/* STATUT */}

                <div
                  style={styles.formGroup}
                >
                  <label
                    style={styles.label}
                  >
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

                    <option value="validee">
                      Validée
                    </option>
                  </select>
                </div>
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
                      ? "Enregistrer"
                      : "Créer l'évaluation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================== */}
      {/* DÉTAILS */}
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
                  Détail de l'évaluation
                </h2>

                <p
                  style={
                    styles.modalSubtitle
                  }
                >
                  {
                    enseignantsMap.get(
                      details.enseignant_id,
                    )
                  }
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
                  styles.detailTop
                }
              >
                <div>
                  <strong>
                    {details.periode}
                  </strong>

                  <div
                    style={
                      styles.mutedText
                    }
                  >
                    Évalué le{" "}
                    {formatDate(
                      details.date_evaluation,
                    )}
                  </div>
                </div>

                <div
                  style={{
                    ...styles.averageLarge,
                    ...getMentionStyle(
                      getMoyenne(details),
                    ),
                  }}
                >
                  {getMoyenne(
                    details,
                  ).toFixed(2)}
                  /5
                </div>
              </div>

              <div
                style={
                  styles.detailCriteriaGrid
                }
              >
                <DetailScore
                  label="Qualité de l'enseignement"
                  value={
                    details.qualite_enseignement
                  }
                />

                <DetailScore
                  label="Ponctualité"
                  value={
                    details.ponctualite
                  }
                />

                <DetailScore
                  label="Préparation des cours"
                  value={
                    details.preparation_cours
                  }
                />

                <DetailScore
                  label="Assiduité"
                  value={
                    details.assiduite
                  }
                />

                <DetailScore
                  label="Comportement professionnel"
                  value={
                    details.comportement
                  }
                />

                <DetailScore
                  label="Participation"
                  value={
                    details.participation
                  }
                />
              </div>

              <div
                style={
                  styles.mentionBox
                }
              >
                <strong>
                  Appréciation :
                </strong>{" "}
                {getMention(
                  getMoyenne(details),
                )}
              </div>

              {details.commentaire && (
                <div
                  style={
                    styles.detailSection
                  }
                >
                  <h3>
                    Commentaire
                  </h3>

                  <p>
                    {details.commentaire}
                  </p>
                </div>
              )}

              {details.recommandation && (
                <div
                  style={
                    styles.detailSection
                  }
                >
                  <h3>
                    Recommandation
                  </h3>

                  <p>
                    {
                      details.recommandation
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
          }

          @media (max-width: 900px) {
            .evaluation-form-grid {
              grid-template-columns: 1fr !important;
            }
          }
        `}
      </style>
    </div>
  )
}

// ============================================================
// COMPOSANT SCORE
// ============================================================

function ScoreField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div style={styles.scoreField}>
      <label style={styles.label}>
        {label}
      </label>

      <select
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
        style={styles.input}
      >
        <option value="1">
          1 — Insuffisant
        </option>

        <option value="2">
          2 — Faible
        </option>

        <option value="3">
          3 — Satisfaisant
        </option>

        <option value="4">
          4 — Très bien
        </option>

        <option value="5">
          5 — Excellent
        </option>
      </select>
    </div>
  )
}

// ============================================================
// COMPOSANT DÉTAIL SCORE
// ============================================================

function DetailScore({
  label,
  value,
}: {
  label: string
  value: number
}) {
  return (
    <div style={styles.detailScore}>
      <div style={styles.detailScoreLabel}>
        {label}
      </div>

      <div style={styles.detailScoreBottom}>
        <strong>
          {value}/5
        </strong>

        <div
          style={styles.scoreBar}
        >
          <div
            style={{
              ...styles.scoreBarFill,
              width: `${(value / 5) * 100}%`,
            }}
          />
        </div>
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
      "minmax(250px, 1.5fr) repeat(2, minmax(170px, 1fr)) auto",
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

  teacherName: {
    fontWeight: 750,
  },

  averageBadge: {
    display: "inline-flex",
    alignItems: "center",
    padding: "6px 9px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: 800,
  },

  mentionGood: {
    background: "#dcfce7",
    color: "#166534",
  },

  mentionMedium: {
    background: "#fef3c7",
    color: "#92400e",
  },

  mentionLow: {
    background: "#fee2e2",
    color: "#991b1b",
  },

  statusBadge: {
    display: "inline-flex",
    padding: "6px 9px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: 700,
  },

  validatedBadge: {
    background: "#dcfce7",
    color: "#166534",
  },

  draftBadge: {
    background: "#fef3c7",
    color: "#92400e",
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

  criteriaBox: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "14px",
    padding: "18px",
    marginBottom: "18px",
  },

  criteriaTitle: {
    margin: 0,
    fontSize: "16px",
  },

  criteriaDescription: {
    color: "#64748b",
    fontSize: "12px",
    margin: "5px 0 16px",
  },

  criteriaGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "14px",
  },

  scoreField: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
    padding: "12px",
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

  detailTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "20px",
    marginBottom: "20px",
  },

  averageLarge: {
    fontSize: "24px",
    fontWeight: 800,
    padding: "10px 14px",
    borderRadius: "12px",
  },

  detailCriteriaGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "12px",
  },

  detailScore: {
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    padding: "13px",
  },

  detailScoreLabel: {
    color: "#64748b",
    fontSize: "12px",
    marginBottom: "8px",
  },

  detailScoreBottom: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },

  scoreBar: {
    flex: 1,
    height: "7px",
    background: "#e2e8f0",
    borderRadius: "999px",
    overflow: "hidden",
  },

  scoreBarFill: {
    height: "100%",
    background: "#2563eb",
    borderRadius: "999px",
  },

  mentionBox: {
    marginTop: "18px",
    padding: "14px",
    background: "#eff6ff",
    color: "#1e3a8a",
    borderRadius: "10px",
  },

  detailSection: {
    marginTop: "18px",
    padding: "15px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
  },

  mutedText: {
    color: "#64748b",
    fontSize: "12px",
    marginTop: "4px",
  },
}