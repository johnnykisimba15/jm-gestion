// ============================================================
// COMMUNIQUÉS
// ============================================================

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

type CommuniquesProps = {
  establishmentId: string
  onBack: () => void
}

type Communique = {
  id: string
  establishment_id: string
  titre: string
  contenu: string
  cible: string
  classe_id: string
  statut: string
  date_publication: string | null
  created_at: string
  updated_at: string | null
}

type Classe = {
  id: string
  nom: string
}

// ============================================================
// OUTILS
// ============================================================

function text(value: unknown): string {
  if (
    value === null ||
    value === undefined
  ) {
    return ""
  }

  return String(value)
}

function formatDate(
  value: string | null
): string {
  if (!value) {
    return "—"
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function formatDateShort(
  value: string | null
): string {
  if (!value) {
    return "—"
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return date.toLocaleDateString(
    "fr-FR",
    {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }
  )
}

// ============================================================
// COMPOSANT
// ============================================================

export default function Communiques({
  establishmentId,
  onBack,
}: CommuniquesProps) {
  // ==========================================================
  // DONNÉES
  // ==========================================================

  const [communiques, setCommuniques] =
    useState<Communique[]>([])

  const [classes, setClasses] =
    useState<Classe[]>([])

  const [loading, setLoading] =
    useState(true)

  const [saving, setSaving] =
    useState(false)

  const [error, setError] =
    useState("")

  const [success, setSuccess] =
    useState("")

  // ==========================================================
  // FORMULAIRE
  // ==========================================================

  const [titre, setTitre] =
    useState("")

  const [contenu, setContenu] =
    useState("")

  const [cible, setCible] =
    useState("tous")

  const [classeId, setClasseId] =
    useState("")

  const [statut, setStatut] =
    useState("brouillon")

  const [datePublication, setDatePublication] =
    useState("")

  // ==========================================================
  // ÉDITION
  // ==========================================================

  const [editingId, setEditingId] =
    useState<string | null>(null)

  // ==========================================================
  // RECHERCHE / FILTRES
  // ==========================================================

  const [search, setSearch] =
    useState("")

  const [filterStatus, setFilterStatus] =
    useState("tous")

  const [filterTarget, setFilterTarget] =
    useState("tous")

  // ==========================================================
  // MODALE
  // ==========================================================

  const [selectedCommunique, setSelectedCommunique] =
    useState<Communique | null>(null)

  // ==========================================================
  // ONGLET
  // ==========================================================

  const [activeTab, setActiveTab] =
    useState<
      "nouveau" | "liste"
    >("nouveau")

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  const loadData = useCallback(
    async () => {
      setLoading(true)
      setError("")

      try {
        const [
          communiquesResponse,
          classesResponse,
        ] = await Promise.all([
          supabase
            .from("communiques")
            .select("*")
            .eq(
              "establishment_id",
              establishmentId
            )
            .order(
              "created_at",
              {
                ascending: false,
              }
            ),

          supabase
            .from("classes")
            .select("*")
            .eq(
              "establishment_id",
              establishmentId
            )
            .order(
              "nom",
              {
                ascending: true,
              }
            ),
        ])

        if (
          communiquesResponse.error
        ) {
          throw communiquesResponse.error
        }

        if (
          classesResponse.error
        ) {
          throw classesResponse.error
        }

        const communiqueRows =
          (communiquesResponse.data ??
            []) as Record<
            string,
            unknown
          >[]

        const classeRows =
          (classesResponse.data ??
            []) as Record<
            string,
            unknown
          >[]

        setCommuniques(
          communiqueRows.map(
            (row) => ({
              id: text(row.id),

              establishment_id:
                text(
                  row.establishment_id
                ),

              titre:
                text(
                  row.titre ??
                    row.title ??
                    row.sujet
                ),

              contenu:
                text(
                  row.contenu ??
                    row.message ??
                    row.description
                ),

              cible:
                text(
                  row.cible ??
                    row.destinataire
                ) || "tous",

              classe_id:
                text(
                  row.classe_id
                ),

              statut:
                text(
                  row.statut
                ) || "brouillon",

              date_publication:
                row.date_publication !==
                  null &&
                row.date_publication !==
                  undefined
                  ? text(
                      row.date_publication
                    )
                  : null,

              created_at:
                text(
                  row.created_at
                ),

              updated_at:
                row.updated_at !==
                    null &&
                  row.updated_at !==
                    undefined
                  ? text(
                      row.updated_at
                    )
                  : null,
            })
          )
        )

        setClasses(
          classeRows.map(
            (row) => ({
              id: text(row.id),

              nom:
                text(
                  row.nom ??
                    row.nom_classe ??
                    row.libelle ??
                    row.designation
                ),
            })
          )
        )
      } catch (err) {
        console.error(err)

        setError(
          err instanceof Error
            ? err.message
            : "Impossible de charger les communiqués."
        )
      } finally {
        setLoading(false)
      }
    },
    [establishmentId]
  )

  useEffect(() => {
    void loadData()
  }, [loadData])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const stats = useMemo(() => {
    const total =
      communiques.length

    const publies =
      communiques.filter(
        (item) =>
          item.statut ===
          "publie" ||
          item.statut ===
          "publié"
      ).length

    const brouillons =
      communiques.filter(
        (item) =>
          item.statut ===
          "brouillon"
      ).length

    const programmes =
      communiques.filter(
        (item) =>
          item.statut ===
          "programme" ||
          item.statut ===
          "programmé"
      ).length

    return {
      total,
      publies,
      brouillons,
      programmes,
    }
  }, [communiques])

  // ==========================================================
  // MAP CLASSES
  // ==========================================================

  const classeMap =
    useMemo(() => {
      const map =
        new Map<
          string,
          Classe
        >()

      classes.forEach(
        (classe) => {
          map.set(
            classe.id,
            classe
          )
        }
      )

      return map
    }, [classes])

  // ==========================================================
  // LISTE FILTRÉE
  // ==========================================================

  const filteredCommuniques =
    useMemo(() => {
      const term =
        search
          .trim()
          .toLowerCase()

      return communiques.filter(
        (item) => {
          const matchesSearch =
            !term ||
            item.titre
              .toLowerCase()
              .includes(term) ||
            item.contenu
              .toLowerCase()
              .includes(term)

          const matchesStatus =
            filterStatus ===
              "tous" ||
            item.statut ===
              filterStatus

          const matchesTarget =
            filterTarget ===
              "tous" ||
            item.cible ===
              filterTarget

          return (
            matchesSearch &&
            matchesStatus &&
            matchesTarget
          )
        }
      )
    }, [
      communiques,
      search,
      filterStatus,
      filterTarget,
    ])

  // ==========================================================
  // NOM DE LA CIBLE
  // ==========================================================

  function getTargetLabel(
    item: Communique
  ): string {
    if (
      item.cible ===
      "classe"
    ) {
      const classe =
        classeMap.get(
          item.classe_id
        )

      return classe
        ? `Classe : ${classe.nom}`
        : "Une classe"
    }

    if (
      item.cible ===
      "parents"
    ) {
      return "Tous les parents"
    }

    if (
      item.cible ===
      "eleves"
    ) {
      return "Tous les élèves"
    }

    if (
      item.cible ===
      "enseignants"
    ) {
      return "Enseignants"
    }

    return "Tout l'établissement"
  }

  // ==========================================================
  // STATUT
  // ==========================================================

  function statusLabel(
    value: string
  ): string {
    switch (value) {
      case "publie":
      case "publié":
        return "Publié"

      case "programme":
      case "programmé":
        return "Programmé"

      case "brouillon":
        return "Brouillon"

      default:
        return value ||
          "Inconnu"
    }
  }

  function statusStyle(
    value: string
  ): CSSProperties {
    switch (value) {
      case "publie":
      case "publié":
        return styles.badgeSuccess

      case "programme":
      case "programmé":
        return styles.badgeInfo

      case "brouillon":
        return styles.badgeWarning

      default:
        return styles.badgeNeutral
    }
  }

  // ==========================================================
  // RÉINITIALISATION
  // ==========================================================

  function resetForm() {
    setTitre("")
    setContenu("")
    setCible("tous")
    setClasseId("")
    setStatut("brouillon")
    setDatePublication("")
    setEditingId(null)
  }

  // ==========================================================
  // ENREGISTREMENT
  // ==========================================================

  async function handleSubmit(
    event: FormEvent
  ) {
    event.preventDefault()

    setError("")
    setSuccess("")

    if (!titre.trim()) {
      setError(
        "Veuillez saisir le titre du communiqué."
      )
      return
    }

    if (!contenu.trim()) {
      setError(
        "Veuillez saisir le contenu du communiqué."
      )
      return
    }

    if (
      cible === "classe" &&
      !classeId
    ) {
      setError(
        "Veuillez sélectionner une classe."
      )
      return
    }

    setSaving(true)

    try {
      const payload = {
        establishment_id:
          establishmentId,

        titre:
          titre.trim(),

        contenu:
          contenu.trim(),

        cible,

        classe_id:
          cible === "classe"
            ? classeId
            : null,

        statut,

        date_publication:
          datePublication
            ? new Date(
                datePublication
              ).toISOString()
            : statut ===
                "publie"
              ? new Date().toISOString()
              : null,

        updated_at:
          new Date().toISOString(),
      }

      if (editingId) {
        const {
          error: updateError,
        } = await supabase
          .from("communiques")
          .update(payload)
          .eq(
            "id",
            editingId
          )

        if (updateError) {
          throw updateError
        }

        setSuccess(
          "Communiqué modifié avec succès."
        )
      } else {
        const {
          error: insertError,
        } = await supabase
          .from("communiques")
          .insert(payload)

        if (insertError) {
          throw insertError
        }

        setSuccess(
          statut ===
            "publie"
            ? "Communiqué publié avec succès."
            : "Communiqué enregistré avec succès."
        )
      }

      resetForm()
      await loadData()
      setActiveTab("liste")
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer le communiqué."
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // MODIFIER
  // ==========================================================

  function editCommunique(
    item: Communique
  ) {
    setEditingId(item.id)
    setTitre(item.titre)
    setContenu(item.contenu)
    setCible(item.cible)
    setClasseId(item.classe_id)
    setStatut(item.statut)

    if (
      item.date_publication
    ) {
      const date =
        new Date(
          item.date_publication
        )

      if (
        !Number.isNaN(
          date.getTime()
        )
      ) {
        const year =
          date.getFullYear()

        const month =
          String(
            date.getMonth() + 1
          ).padStart(2, "0")

        const day =
          String(
            date.getDate()
          ).padStart(2, "0")

        const hours =
          String(
            date.getHours()
          ).padStart(2, "0")

        const minutes =
          String(
            date.getMinutes()
          ).padStart(2, "0")

        setDatePublication(
          `${year}-${month}-${day}T${hours}:${minutes}`
        )
      }
    } else {
      setDatePublication("")
    }

    setActiveTab("nouveau")
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    })
  }

  // ==========================================================
  // SUPPRIMER
  // ==========================================================

  async function deleteCommunique(
    item: Communique
  ) {
    const confirmed =
      window.confirm(
        "Voulez-vous vraiment supprimer ce communiqué ?"
      )

    if (!confirmed) {
      return
    }

    setError("")
    setSuccess("")

    try {
      const {
        error: deleteError,
      } = await supabase
        .from("communiques")
        .delete()
        .eq(
          "id",
          item.id
        )

      if (deleteError) {
        throw deleteError
      }

      setSelectedCommunique(
        null
      )

      setSuccess(
        "Communiqué supprimé avec succès."
      )

      await loadData()
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer le communiqué."
      )
    }
  }

  // ==========================================================
  // CHANGER RAPIDEMENT LE STATUT
  // ==========================================================

  async function changeStatus(
    item: Communique,
    newStatus: string
  ) {
    setError("")
    setSuccess("")

    try {
      const updateData: Record<
        string,
        unknown
      > = {
        statut: newStatus,
        updated_at:
          new Date().toISOString(),
      }

      if (
        newStatus ===
          "publie" &&
        !item.date_publication
      ) {
        updateData.date_publication =
          new Date().toISOString()
      }

      const {
        error: updateError,
      } = await supabase
        .from("communiques")
        .update(updateData)
        .eq(
          "id",
          item.id
        )

      if (updateError) {
        throw updateError
      }

      setSuccess(
        newStatus ===
          "publie"
          ? "Communiqué publié."
          : "Statut du communiqué modifié."
      )

      await loadData()
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de modifier le statut."
      )
    }
  }

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function printCommunique(
    item: Communique
  ) {
    setSelectedCommunique(
      item
    )

    setTimeout(() => {
      window.print()
    }, 150)
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>
      <div style={styles.container}>

        {/* ==================================================
            HEADER
        ================================================== */}

        <div style={styles.header}>
          <div>
            <button
              type="button"
              onClick={onBack}
              style={styles.backButton}
            >
              ← Retour
            </button>

            <div style={styles.titleRow}>
              <div style={styles.mainIcon}>
                📢
              </div>

              <div>
                <h1 style={styles.title}>
                  Communiqués
                </h1>

                <p style={styles.subtitle}>
                  Publiez et gérez les
                  informations importantes de
                  l'établissement.
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              void loadData()
            }
            style={styles.refreshButton}
          >
            ↻ Actualiser
          </button>
        </div>

        {/* ==================================================
            ALERTES
        ================================================== */}

        {error && (
          <div style={styles.errorBox}>
            <strong>
              ⚠️ Erreur
            </strong>

            <span>
              {error}
            </span>

            <button
              type="button"
              onClick={() =>
                setError("")
              }
              style={styles.closeAlert}
            >
              ×
            </button>
          </div>
        )}

        {success && (
          <div style={styles.successBox}>
            <strong>
              ✓ Succès
            </strong>

            <span>
              {success}
            </span>

            <button
              type="button"
              onClick={() =>
                setSuccess("")
              }
              style={styles.closeAlert}
            >
              ×
            </button>
          </div>
        )}

        {/* ==================================================
            STATS
        ================================================== */}

        <div
          className="communiques-stats-grid"
          style={styles.statsGrid}
        >
          <div style={styles.statCard}>
            <div style={styles.statIcon}>
              📢
            </div>

            <div>
              <div style={styles.statValue}>
                {stats.total}
              </div>

              <div style={styles.statLabel}>
                Total
              </div>
            </div>
          </div>

          <div style={styles.statCard}>
            <div style={styles.statIcon}>
              🟢
            </div>

            <div>
              <div style={styles.statValue}>
                {stats.publies}
              </div>

              <div style={styles.statLabel}>
                Publiés
              </div>
            </div>
          </div>

          <div style={styles.statCard}>
            <div style={styles.statIcon}>
              📝
            </div>

            <div>
              <div style={styles.statValue}>
                {stats.brouillons}
              </div>

              <div style={styles.statLabel}>
                Brouillons
              </div>
            </div>
          </div>

          <div style={styles.statCard}>
            <div style={styles.statIcon}>
              🕒
            </div>

            <div>
              <div style={styles.statValue}>
                {stats.programmes}
              </div>

              <div style={styles.statLabel}>
                Programmés
              </div>
            </div>
          </div>
        </div>

        {/* ==================================================
            ONGLETS
        ================================================== */}

        <div style={styles.tabs}>
          <button
            type="button"
            onClick={() =>
              setActiveTab("nouveau")
            }
            style={
              activeTab ===
              "nouveau"
                ? styles.tabActive
                : styles.tab
            }
          >
            📢 Nouveau communiqué
          </button>

          <button
            type="button"
            onClick={() =>
              setActiveTab("liste")
            }
            style={
              activeTab ===
              "liste"
                ? styles.tabActive
                : styles.tab
            }
          >
            📋 Liste des communiqués
          </button>
        </div>

        {/* ==================================================
            CHARGEMENT
        ================================================== */}

        {loading ? (
          <div style={styles.loading}>
            <div style={styles.loadingIcon}>
              ⏳
            </div>

            <strong>
              Chargement...
            </strong>
          </div>
        ) : activeTab ===
          "nouveau" ? (
          /* ==================================================
             FORMULAIRE
          ================================================== */
          <div style={styles.formLayout}>

            <form
              onSubmit={
                handleSubmit
              }
              style={styles.card}
            >
              <div style={styles.cardHeader}>
                <div>
                  <h2
                    style={
                      styles.cardTitle
                    }
                  >
                    {editingId
                      ? "Modifier le communiqué"
                      : "Créer un communiqué"}
                  </h2>

                  <p
                    style={
                      styles.cardSubtitle
                    }
                  >
                    Rédigez une information
                    claire et professionnelle.
                  </p>
                </div>

                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      resetForm()
                    }}
                    style={
                      styles.secondaryButton
                    }
                  >
                    Annuler
                  </button>
                )}
              </div>

              {/* TITRE */}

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
                  Titre du communiqué *
                </label>

                <input
                  value={titre}
                  onChange={(event) =>
                    setTitre(
                      event.target.value
                    )
                  }
                  placeholder="Ex. Réunion générale des parents"
                  style={
                    styles.input
                  }
                />
              </div>

              {/* CIBLE */}

              <div
                style={
                  styles.twoColumns
                }
              >
                <div>
                  <label
                    style={
                      styles.label
                    }
                  >
                    Destinataires
                  </label>

                  <select
                    value={cible}
                    onChange={(event) => {
                      setCible(
                        event.target.value
                      )

                      if (
                        event.target.value !==
                        "classe"
                      ) {
                        setClasseId("")
                      }
                    }}
                    style={
                      styles.input
                    }
                  >
                    <option value="tous">
                      🏫 Tout l'établissement
                    </option>

                    <option value="parents">
                      👨‍👩‍👧 Tous les parents
                    </option>

                    <option value="eleves">
                      👨‍🎓 Tous les élèves
                    </option>

                    <option value="enseignants">
                      👨‍🏫 Enseignants
                    </option>

                    <option value="classe">
                      📚 Une classe
                    </option>
                  </select>
                </div>

                {cible ===
                  "classe" && (
                  <div>
                    <label
                      style={
                        styles.label
                      }
                    >
                      Classe *
                    </label>

                    <select
                      value={
                        classeId
                      }
                      onChange={(event) =>
                        setClasseId(
                          event.target.value
                        )
                      }
                      style={
                        styles.input
                      }
                    >
                      <option value="">
                        Sélectionner une classe
                      </option>

                      {classes.map(
                        (
                          classe
                        ) => (
                          <option
                            key={
                              classe.id
                            }
                            value={
                              classe.id
                            }
                          >
                            {
                              classe.nom
                            }
                          </option>
                        )
                      )}
                    </select>
                  </div>
                )}
              </div>

              {/* STATUT / DATE */}

              <div
                style={
                  styles.twoColumns
                }
              >
                <div>
                  <label
                    style={
                      styles.label
                    }
                  >
                    Statut
                  </label>

                  <select
                    value={
                      statut
                    }
                    onChange={(event) =>
                      setStatut(
                        event.target.value
                      )
                    }
                    style={
                      styles.input
                    }
                  >
                    <option value="brouillon">
                      📝 Brouillon
                    </option>

                    <option value="publie">
                      🟢 Publier maintenant
                    </option>

                    <option value="programme">
                      🕒 Programmer
                    </option>
                  </select>
                </div>

                <div>
                  <label
                    style={
                      styles.label
                    }
                  >
                    Date de publication
                  </label>

                  <input
                    type="datetime-local"
                    value={
                      datePublication
                    }
                    onChange={(event) =>
                      setDatePublication(
                        event.target.value
                      )
                    }
                    style={
                      styles.input
                    }
                  />
                </div>
              </div>

              {/* CONTENU */}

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
                  Contenu du communiqué *
                </label>

                <textarea
                  value={
                    contenu
                  }
                  onChange={(event) =>
                    setContenu(
                      event.target.value
                    )
                  }
                  placeholder="Rédigez ici le contenu du communiqué..."
                  rows={13}
                  style={
                    styles.textarea
                  }
                />

                <div
                  style={
                    styles.counter
                  }
                >
                  {
                    contenu.length
                  }{" "}
                  caractères
                </div>
              </div>

              {/* ACTIONS */}

              <div
                style={
                  styles.actionRow
                }
              >
                <button
                  type="button"
                  onClick={
                    resetForm
                  }
                  style={
                    styles.secondaryButton
                  }
                >
                  Effacer
                </button>

                <button
                  type="submit"
                  disabled={
                    saving
                  }
                  style={
                    styles.primaryButton
                  }
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                    ? "💾 Modifier"
                    : statut ===
                      "publie"
                    ? "📢 Publier"
                    : "💾 Enregistrer"}
                </button>
              </div>
            </form>

            {/* ==================================================
                APERÇU
            ================================================== */}

            <div
              style={
                styles.card
              }
            >
              <div
                style={
                  styles.cardHeader
                }
              >
                <div>
                  <h2
                    style={
                      styles.cardTitle
                    }
                  >
                    👁️ Aperçu
                  </h2>

                  <p
                    style={
                      styles.cardSubtitle
                    }
                  >
                    Voici comment votre
                    communiqué sera présenté.
                  </p>
                </div>
              </div>

              <div
                style={
                  styles.preview
                }
              >
                <div
                  style={
                    styles.previewTop
                  }
                >
                  <span
                    style={
                      styles.previewBadge
                    }
                  >
                    📢 COMMUNIQUÉ
                  </span>

                  <span
                    style={
                      statusStyle(
                        statut
                      )
                    }
                  >
                    {
                      statusLabel(
                        statut
                      )
                    }
                  </span>
                </div>

                <h2
                  style={
                    styles.previewTitle
                  }
                >
                  {titre ||
                    "Titre du communiqué"}
                </h2>

                <div
                  style={
                    styles.previewMeta
                  }
                >
                  🎯{" "}
                  {cible ===
                  "classe"
                    ? classeMap.get(
                        classeId
                      )
                        ? `Classe : ${
                            classeMap.get(
                              classeId
                            )?.nom
                          }`
                        : "Une classe"
                    : cible ===
                      "parents"
                    ? "Tous les parents"
                    : cible ===
                      "eleves"
                    ? "Tous les élèves"
                    : cible ===
                      "enseignants"
                    ? "Enseignants"
                    : "Tout l'établissement"}
                </div>

                <div
                  style={
                    styles.previewLine
                  }
                />

                <div
                  style={
                    styles.previewContent
                  }
                >
                  {contenu ||
                    "Le contenu du communiqué apparaîtra ici..."}
                </div>

                <div
                  style={
                    styles.previewFooter
                  }
                >
                  <span>
                    🏫 JM GESTION
                  </span>

                  <span>
                    {datePublication
                      ? formatDate(
                          new Date(
                            datePublication
                          ).toISOString()
                        )
                      : "Date non définie"}
                  </span>
                </div>
              </div>

              <div
                style={
                  styles.infoBox
                }
              >
                <strong>
                  💡 Conseil
                </strong>

                <span>
                  Utilisez un titre court et un
                  contenu clair pour faciliter la
                  lecture par les parents et les
                  élèves.
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* ==================================================
             LISTE
          ================================================== */
          <div
            style={
              styles.card
            }
          >
            <div
              style={
                styles.cardHeader
              }
            >
              <div>
                <h2
                  style={
                    styles.cardTitle
                  }
                >
                  📋 Liste des communiqués
                </h2>

                <p
                  style={
                    styles.cardSubtitle
                  }
                >
                  Consultez, modifiez et gérez
                  vos communications.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setActiveTab(
                    "nouveau"
                  )
                }
                style={
                  styles.primaryButton
                }
              >
                + Nouveau
              </button>
            </div>

            {/* FILTRES */}

            <div
              style={
                styles.filterGrid
              }
            >
              <input
                value={
                  search
                }
                onChange={(event) =>
                  setSearch(
                    event.target.value
                  )
                }
                placeholder="🔎 Rechercher un communiqué..."
                style={
                  styles.input
                }
              />

              <select
                value={
                  filterStatus
                }
                onChange={(event) =>
                  setFilterStatus(
                    event.target.value
                  )
                }
                style={
                  styles.input
                }
              >
                <option value="tous">
                  Tous les statuts
                </option>

                <option value="brouillon">
                  Brouillons
                </option>

                <option value="publie">
                  Publiés
                </option>

                <option value="programme">
                  Programmés
                </option>
              </select>

              <select
                value={
                  filterTarget
                }
                onChange={(event) =>
                  setFilterTarget(
                    event.target.value
                  )
                }
                style={
                  styles.input
                }
              >
                <option value="tous">
                  Toutes les cibles
                </option>

                <option value="parents">
                  Parents
                </option>

                <option value="eleves">
                  Élèves
                </option>

                <option value="enseignants">
                  Enseignants
                </option>

                <option value="classe">
                  Classe
                </option>

                <option value="tous">
                  Établissement
                </option>
              </select>
            </div>

            {/* LISTE */}

            {filteredCommuniques.length ===
            0 ? (
              <div
                style={
                  styles.empty
                }
              >
                <div
                  style={
                    styles.emptyIcon
                  }
                >
                  📢
                </div>

                <h3>
                  Aucun communiqué
                </h3>

                <p>
                  Créez votre premier communiqué
                  pour informer les parents et les
                  élèves.
                </p>

                <button
                  type="button"
                  onClick={() =>
                    setActiveTab(
                      "nouveau"
                    )
                  }
                  style={
                    styles.primaryButton
                  }
                >
                  + Créer un communiqué
                </button>
              </div>
            ) : (
              <div
                style={
                  styles.communiqueList
                }
              >
                {filteredCommuniques.map(
                  (
                    item
                  ) => (
                    <div
                      key={
                        item.id
                      }
                      style={
                        styles.communiqueItem
                      }
                    >
                      <div
                        style={
                          styles.communiqueIcon
                        }
                      >
                        📢
                      </div>

                      <div
                        style={
                          styles.communiqueMain
                        }
                      >
                        <div
                          style={
                            styles.communiqueTitleRow
                          }
                        >
                          <h3
                            style={
                              styles.communiqueTitle
                            }
                          >
                            {
                              item.titre
                            }
                          </h3>

                          <span
                            style={
                              statusStyle(
                                item.statut
                              )
                            }
                          >
                            {
                              statusLabel(
                                item.statut
                              )
                            }
                          </span>
                        </div>

                        <p
                          style={
                            styles.communiqueExcerpt
                          }
                        >
                          {item.contenu
                            .length >
                          170
                            ? `${item.contenu.slice(
                                0,
                                170
                              )}...`
                            : item.contenu}
                        </p>

                        <div
                          style={
                            styles.communiqueMeta
                          }
                        >
                          <span>
                            🎯{" "}
                            {
                              getTargetLabel(
                                item
                              )
                            }
                          </span>

                          <span>
                            📅{" "}
                            {
                              formatDateShort(
                                item.date_publication ||
                                  item.created_at
                              )
                            }
                          </span>
                        </div>
                      </div>

                      <div
                        style={
                          styles.communiqueActions
                        }
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedCommunique(
                              item
                            )
                          }
                          style={
                            styles.iconButton
                          }
                          title="Voir"
                        >
                          👁️
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            editCommunique(
                              item
                            )
                          }
                          style={
                            styles.iconButton
                          }
                          title="Modifier"
                        >
                          ✏️
                        </button>

                        {item.statut !==
                          "publie" &&
                          item.statut !==
                            "publié" && (
                            <button
                              type="button"
                              onClick={() =>
                                void changeStatus(
                                  item,
                                  "publie"
                                )
                              }
                              style={
                                styles.iconButton
                              }
                              title="Publier"
                            >
                              📢
                            </button>
                          )}

                        <button
                          type="button"
                          onClick={() =>
                            printCommunique(
                              item
                            )
                          }
                          style={
                            styles.iconButton
                          }
                          title="Imprimer"
                        >
                          🖨️
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void deleteCommunique(
                              item
                            )
                          }
                          style={
                            styles.deleteButton
                          }
                          title="Supprimer"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        )}

        {/* ==================================================
            MODALE
        ================================================== */}

        {selectedCommunique && (
          <div
            style={
              styles.modalOverlay
            }
            onClick={() =>
              setSelectedCommunique(
                null
              )
            }
          >
            <div
              style={
                styles.modal
              }
              onClick={(event) =>
                event.stopPropagation()
              }
            >
              <div
                style={
                  styles.modalHeader
                }
              >
                <div>
                  <div
                    style={
                      styles.previewBadge
                    }
                  >
                    📢 COMMUNIQUÉ
                  </div>

                  <h2
                    style={
                      styles.modalTitle
                    }
                  >
                    {
                      selectedCommunique.titre
                    }
                  </h2>

                  <p
                    style={
                      styles.modalSubtitle
                    }
                  >
                    {getTargetLabel(
                      selectedCommunique
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setSelectedCommunique(
                      null
                    )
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
                  styles.modalInfo
                }
              >
                <span>
                  <strong>
                    Statut :
                  </strong>{" "}
                  {
                    statusLabel(
                      selectedCommunique.statut
                    )
                  }
                </span>

                <span>
                  <strong>
                    Publication :
                  </strong>{" "}
                  {formatDate(
                    selectedCommunique.date_publication
                  )}
                </span>

                <span>
                  <strong>
                    Créé le :
                  </strong>{" "}
                  {formatDate(
                    selectedCommunique.created_at
                  )}
                </span>
              </div>

              <div
                style={
                  styles.modalContent
                }
              >
                {
                  selectedCommunique.contenu
                }
              </div>

              <div
                style={
                  styles.modalActions
                }
              >
                <button
                  type="button"
                  onClick={() => {
                    editCommunique(
                      selectedCommunique
                    )
                    setSelectedCommunique(
                      null
                    )
                  }}
                  style={
                    styles.secondaryButton
                  }
                >
                  ✏️ Modifier
                </button>

                <button
                  type="button"
                  onClick={() =>
                    printCommunique(
                      selectedCommunique
                    )
                  }
                  style={
                    styles.secondaryButton
                  }
                >
                  🖨️ Imprimer
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void deleteCommunique(
                      selectedCommunique
                    )
                  }
                  style={
                    styles.dangerButton
                  }
                >
                  🗑️ Supprimer
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setSelectedCommunique(
                      null
                    )
                  }
                  style={
                    styles.primaryButton
                  }
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ======================================================
          RESPONSIVE + IMPRESSION
      ====================================================== */}

      <style>
        {`
          @media (max-width: 950px) {
            .communiques-form-layout {
              grid-template-columns: 1fr !important;
            }
          }

          @media (max-width: 700px) {
            .communiques-stats-grid {
              grid-template-columns: repeat(2, 1fr) !important;
            }
          }

          @media print {
            body {
              background: white !important;
            }

            button,
            input,
            select,
            textarea,
            .no-print {
              display: none !important;
            }

            .communiques-print-area {
              display: block !important;
            }

            @page {
              margin: 15mm;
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

const styles: Record<
  string,
  CSSProperties
> = {
  page: {
    minHeight: "100vh",
    background:
      "linear-gradient(135deg, #f4f7fb 0%, #eef3f8 100%)",
    padding: "24px",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    color: "#172033",
  },

  container: {
    width: "100%",
    maxWidth: "1500px",
    margin: "0 auto",
  },

  header: {
    display: "flex",
    justifyContent:
      "space-between",
    alignItems:
      "flex-start",
    gap: "20px",
    marginBottom: "24px",
  },

  backButton: {
    border: "none",
    background:
      "transparent",
    color: "#52627a",
    fontSize: "14px",
    fontWeight: 700,
    cursor: "pointer",
    padding: "4px 0",
    marginBottom: "12px",
  },

  titleRow: {
    display: "flex",
    alignItems:
      "center",
    gap: "14px",
  },

  mainIcon: {
    width: "58px",
    height: "58px",
    borderRadius: "16px",
    display: "flex",
    alignItems:
      "center",
    justifyContent:
      "center",
    background:
      "linear-gradient(135deg, #2563eb, #4f46e5)",
    color: "white",
    fontSize: "27px",
    boxShadow:
      "0 10px 25px rgba(37, 99, 235, 0.22)",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    lineHeight: 1.15,
    fontWeight: 800,
    color: "#111827",
  },

  subtitle: {
    margin:
      "7px 0 0",
    color: "#667085",
    fontSize: "14px",
  },

  refreshButton: {
    border:
      "1px solid #dbe3ef",
    background:
      "white",
    color: "#344054",
    borderRadius: "10px",
    padding:
      "11px 15px",
    fontWeight: 700,
    cursor: "pointer",
    boxShadow:
      "0 3px 10px rgba(16, 24, 40, 0.05)",
  },

  errorBox: {
    position:
      "relative",
    display: "flex",
    alignItems:
      "center",
    gap: "10px",
    padding:
      "13px 42px 13px 15px",
    borderRadius: "12px",
    background:
      "#fff1f2",
    border:
      "1px solid #fecdd3",
    color: "#9f1239",
    marginBottom:
      "16px",
    fontSize: "14px",
  },

  successBox: {
    position:
      "relative",
    display: "flex",
    alignItems:
      "center",
    gap: "10px",
    padding:
      "13px 42px 13px 15px",
    borderRadius: "12px",
    background:
      "#ecfdf3",
    border:
      "1px solid #abefc6",
    color: "#067647",
    marginBottom:
      "16px",
    fontSize: "14px",
  },

  closeAlert: {
    position:
      "absolute",
    right: "12px",
    top: "8px",
    border: "none",
    background:
      "transparent",
    fontSize: "22px",
    cursor: "pointer",
    color: "inherit",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "14px",
    marginBottom:
      "22px",
  },

  statCard: {
    background:
      "white",
    border:
      "1px solid #e4eaf2",
    borderRadius:
      "15px",
    padding:
      "17px",
    display: "flex",
    alignItems:
      "center",
    gap: "13px",
    boxShadow:
      "0 5px 18px rgba(16, 24, 40, 0.04)",
  },

  statIcon: {
    width: "42px",
    height: "42px",
    borderRadius:
      "12px",
    display: "flex",
    alignItems:
      "center",
    justifyContent:
      "center",
    background:
      "#eff6ff",
    fontSize: "20px",
  },

  statValue: {
    fontSize: "22px",
    fontWeight: 800,
    color: "#111827",
  },

  statLabel: {
    fontSize: "12px",
    color: "#667085",
    marginTop: "2px",
  },

  tabs: {
    display: "flex",
    gap: "6px",
    background:
      "#e9eef5",
    padding: "5px",
    borderRadius:
      "12px",
    width: "fit-content",
    marginBottom:
      "20px",
  },

  tab: {
    border: "none",
    background:
      "transparent",
    color: "#667085",
    padding:
      "10px 17px",
    borderRadius:
      "9px",
    fontWeight: 700,
    cursor: "pointer",
  },

  tabActive: {
    border: "none",
    background:
      "white",
    color: "#1d4ed8",
    padding:
      "10px 17px",
    borderRadius:
      "9px",
    fontWeight: 800,
    cursor: "pointer",
    boxShadow:
      "0 2px 7px rgba(16, 24, 40, 0.08)",
  },

  formLayout: {
    display: "grid",
    gridTemplateColumns:
      "minmax(0, 1.15fr) minmax(0, 0.85fr)",
    gap: "20px",
  },

  card: {
    background:
      "white",
    border:
      "1px solid #e3e9f2",
    borderRadius:
      "17px",
    padding:
      "21px",
    boxShadow:
      "0 7px 25px rgba(16, 24, 40, 0.05)",
    minWidth: 0,
  },

  cardHeader: {
    display: "flex",
    justifyContent:
      "space-between",
    alignItems:
      "flex-start",
    gap: "15px",
    marginBottom:
      "19px",
  },

  cardTitle: {
    margin: 0,
    fontSize: "19px",
    fontWeight: 800,
    color: "#172033",
  },

  cardSubtitle: {
    margin:
      "5px 0 0",
    fontSize: "13px",
    color: "#667085",
  },

  formGroup: {
    marginBottom:
      "17px",
  },

  twoColumns: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "13px",
    marginBottom:
      "17px",
  },

  label: {
    display: "block",
    marginBottom:
      "7px",
    color: "#344054",
    fontSize: "13px",
    fontWeight: 700,
  },

  input: {
    width: "100%",
    boxSizing:
      "border-box",
    border:
      "1px solid #d0d5dd",
    borderRadius:
      "10px",
    padding:
      "11px 12px",
    background:
      "white",
    color: "#172033",
    fontSize: "14px",
    outline: "none",
  },

  textarea: {
    width: "100%",
    boxSizing:
      "border-box",
    border:
      "1px solid #d0d5dd",
    borderRadius:
      "11px",
    padding:
      "12px",
    background:
      "white",
    color: "#172033",
    fontSize: "14px",
    resize:
      "vertical",
    outline: "none",
    lineHeight: 1.6,
  },

  counter: {
    textAlign:
      "right",
    color: "#98a2b3",
    fontSize: "11px",
    marginTop: "5px",
  },

  actionRow: {
    display: "flex",
    justifyContent:
      "flex-end",
    flexWrap:
      "wrap",
    gap: "9px",
    paddingTop:
      "4px",
  },

  primaryButton: {
    border: "none",
    background:
      "linear-gradient(135deg, #2563eb, #4f46e5)",
    color: "white",
    borderRadius:
      "10px",
    padding:
      "11px 17px",
    fontWeight: 800,
    cursor: "pointer",
    boxShadow:
      "0 7px 15px rgba(37, 99, 235, 0.2)",
  },

  secondaryButton: {
    border:
      "1px solid #d5dce7",
    background:
      "#f8fafc",
    color: "#344054",
    borderRadius:
      "10px",
    padding:
      "10px 13px",
    fontWeight: 700,
    cursor: "pointer",
    whiteSpace:
      "nowrap",
  },

  dangerButton: {
    border: "none",
    background:
      "#dc2626",
    color: "white",
    borderRadius:
      "10px",
    padding:
      "10px 14px",
    fontWeight: 700,
    cursor: "pointer",
  },

  preview: {
    border:
      "1px solid #dce5f0",
    borderRadius:
      "15px",
    padding:
      "20px",
    background:
      "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
  },

  previewTop: {
    display: "flex",
    justifyContent:
      "space-between",
    alignItems:
      "center",
    gap: "10px",
    marginBottom:
      "17px",
  },

  previewBadge: {
    display:
      "inline-flex",
    alignItems:
      "center",
    width:
      "fit-content",
    padding:
      "6px 9px",
    borderRadius:
      "7px",
    background:
      "#eff6ff",
    color:
      "#1d4ed8",
    fontSize:
      "10px",
    fontWeight: 900,
    letterSpacing:
      "0.5px",
  },

  previewTitle: {
    margin:
      "0 0 10px",
    fontSize:
      "23px",
    lineHeight:
      1.25,
    color:
      "#111827",
    fontWeight:
      800,
  },

  previewMeta: {
    color:
      "#667085",
    fontSize:
      "12px",
    fontWeight:
      700,
  },

  previewLine: {
    height:
      "1px",
    background:
      "#e4eaf2",
    margin:
      "16px 0",
  },

  previewContent: {
    whiteSpace:
      "pre-wrap",
    color:
      "#344054",
    lineHeight:
      1.7,
    fontSize:
      "14px",
    minHeight:
      "150px",
  },

  previewFooter: {
    display:
      "flex",
    justifyContent:
      "space-between",
    gap:
      "10px",
    borderTop:
      "1px solid #e4eaf2",
    marginTop:
      "20px",
    paddingTop:
      "13px",
    color:
      "#98a2b3",
    fontSize:
      "11px",
  },

  infoBox: {
    display:
      "flex",
    flexDirection:
      "column",
    gap:
      "5px",
    marginTop:
      "15px",
    padding:
      "12px",
    borderRadius:
      "10px",
    background:
      "#eff6ff",
    border:
      "1px solid #bfdbfe",
    color:
      "#1e40af",
    fontSize:
      "12px",
    lineHeight:
      1.5,
  },

  filterGrid: {
    display:
      "grid",
    gridTemplateColumns:
      "minmax(0, 1fr) 190px 190px",
    gap:
      "10px",
    marginBottom:
      "18px",
  },

  communiqueList: {
    display:
      "flex",
    flexDirection:
      "column",
    gap:
      "10px",
  },

  communiqueItem: {
    display:
      "flex",
    alignItems:
      "flex-start",
    gap:
      "13px",
    padding:
      "15px",
    border:
      "1px solid #e4eaf2",
    borderRadius:
      "13px",
    background:
      "#fff",
  },

  communiqueIcon: {
    width:
      "42px",
    height:
      "42px",
    borderRadius:
      "11px",
    display:
      "flex",
    alignItems:
      "center",
    justifyContent:
      "center",
    background:
      "#eff6ff",
    fontSize:
      "20px",
    flexShrink:
      0,
  },

  communiqueMain: {
    flex: 1,
    minWidth: 0,
  },

  communiqueTitleRow: {
    display:
      "flex",
    alignItems:
      "center",
    flexWrap:
      "wrap",
    gap:
      "8px",
    marginBottom:
      "6px",
  },

  communiqueTitle: {
    margin: 0,
    fontSize:
      "15px",
    fontWeight:
      800,
    color:
      "#172033",
  },

  communiqueExcerpt: {
    margin:
      "0 0 9px",
    color:
      "#667085",
    fontSize:
      "13px",
    lineHeight:
      1.5,
  },

  communiqueMeta: {
    display:
      "flex",
    flexWrap:
      "wrap",
    gap:
      "13px",
    color:
      "#98a2b3",
    fontSize:
      "11px",
  },

  communiqueActions: {
    display:
      "flex",
    alignItems:
      "center",
    flexWrap:
      "wrap",
    gap:
      "5px",
  },

  iconButton: {
    width:
      "33px",
    height:
      "33px",
    border:
      "1px solid #dbe3ef",
    borderRadius:
      "8px",
    background:
      "white",
    cursor:
      "pointer",
    display:
      "flex",
    alignItems:
      "center",
    justifyContent:
      "center",
  },

  deleteButton: {
    width:
      "33px",
    height:
      "33px",
    border:
      "1px solid #fecaca",
    borderRadius:
      "8px",
    background:
      "#fff1f2",
    cursor:
      "pointer",
    display:
      "flex",
    alignItems:
      "center",
    justifyContent:
      "center",
  },

  badgeSuccess: {
    display:
      "inline-flex",
    padding:
      "5px 9px",
    borderRadius:
      "20px",
    background:
      "#dcfce7",
    color:
      "#15803d",
    fontSize:
      "11px",
    fontWeight:
      800,
  },

  badgeInfo: {
    display:
      "inline-flex",
    padding:
      "5px 9px",
    borderRadius:
      "20px",
    background:
      "#dbeafe",
    color:
      "#1d4ed8",
    fontSize:
      "11px",
    fontWeight:
      800,
  },

  badgeWarning: {
    display:
      "inline-flex",
    padding:
      "5px 9px",
    borderRadius:
      "20px",
    background:
      "#fef3c7",
    color:
      "#a16207",
    fontSize:
      "11px",
    fontWeight:
      800,
  },

  badgeNeutral: {
    display:
      "inline-flex",
    padding:
      "5px 9px",
    borderRadius:
      "20px",
    background:
      "#f2f4f7",
    color:
      "#475467",
    fontSize:
      "11px",
    fontWeight:
      800,
  },

  empty: {
    minHeight:
      "280px",
    display:
      "flex",
    flexDirection:
      "column",
    alignItems:
      "center",
    justifyContent:
      "center",
    textAlign:
      "center",
    color:
      "#667085",
    gap:
      "7px",
  },

  emptyIcon: {
    fontSize:
      "42px",
    marginBottom:
      "3px",
  },

  loading: {
    minHeight:
      "300px",
    display:
      "flex",
    flexDirection:
      "column",
    alignItems:
      "center",
    justifyContent:
      "center",
    background:
      "white",
    borderRadius:
      "17px",
    border:
      "1px solid #e3e9f2",
    color:
      "#667085",
    gap:
      "8px",
  },

  loadingIcon: {
    fontSize:
      "32px",
  },

  modalOverlay: {
    position:
      "fixed",
    inset:
      0,
    background:
      "rgba(15, 23, 42, 0.55)",
    display:
      "flex",
    alignItems:
      "center",
    justifyContent:
      "center",
    padding:
      "20px",
    zIndex:
      1000,
  },

  modal: {
    width:
      "100%",
    maxWidth:
      "750px",
    maxHeight:
      "90vh",
    overflowY:
      "auto",
    background:
      "white",
    borderRadius:
      "18px",
    padding:
      "23px",
    boxShadow:
      "0 25px 70px rgba(0, 0, 0, 0.22)",
  },

  modalHeader: {
    display:
      "flex",
    justifyContent:
      "space-between",
    alignItems:
      "flex-start",
    gap:
      "15px",
    marginBottom:
      "18px",
  },

  modalTitle: {
    margin:
      "12px 0 5px",
    fontSize:
      "23px",
    lineHeight:
      1.25,
    fontWeight:
      800,
    color:
      "#172033",
  },

  modalSubtitle: {
    margin:
      0,
    color:
      "#667085",
    fontSize:
      "13px",
  },

  modalClose: {
    border:
      "none",
    background:
      "#f2f4f7",
    width:
      "35px",
    height:
      "35px",
    borderRadius:
      "9px",
    fontSize:
      "23px",
    cursor:
      "pointer",
    color:
      "#344054",
  },

  modalInfo: {
    display:
      "flex",
    flexWrap:
      "wrap",
    gap:
      "10px 20px",
    padding:
      "12px",
    background:
      "#f8fafc",
    border:
      "1px solid #e4eaf2",
    borderRadius:
      "10px",
    color:
      "#667085",
    fontSize:
      "12px",
    marginBottom:
      "18px",
  },

  modalContent: {
    whiteSpace:
      "pre-wrap",
    lineHeight:
      1.7,
    color:
      "#344054",
    fontSize:
      "14px",
    padding:
      "17px",
    background:
      "#f8fafc",
    borderRadius:
      "11px",
    border:
      "1px solid #e4eaf2",
    minHeight:
      "180px",
  },

  modalActions: {
    display:
      "flex",
    justifyContent:
      "flex-end",
    flexWrap:
      "wrap",
    gap:
      "9px",
    marginTop:
      "19px",
    paddingTop:
      "15px",
    borderTop:
      "1px solid #e4eaf2",
  },
}