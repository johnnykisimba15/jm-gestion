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

interface AnnoncesProps {
  establishmentId: string
  onBack: () => void
}

interface Annonce {
  id: string
  establishment_id: string
  titre: string
  contenu: string
  categorie: string
  niveau: string
  important: boolean
  actif: boolean
  date_publication: string
  date_expiration: string | null
  auteur: string | null
  created_at: string
  updated_at: string
}

interface AnnonceForm {
  titre: string
  contenu: string
  categorie: string
  niveau: string
  important: boolean
  actif: boolean
  date_publication: string
  date_expiration: string
  auteur: string
}

// ============================================================
// CONSTANTES
// ============================================================

const CATEGORIES = [
  "Information",
  "Urgent",
  "Événement",
  "Scolaire",
  "Financier",
  "Administratif",
  "Promotion",
  "Maintenance",
  "Autre",
]

const NIVEAUX = [
  "Tous",
  "Administration",
  "Enseignants",
  "Élèves",
  "Parents",
  "Personnel",
  "Clients",
  "Tous les utilisateurs",
]

const DEFAULT_FORM: AnnonceForm = {
  titre: "",
  contenu: "",
  categorie: "Information",
  niveau: "Tous",
  important: false,
  actif: true,
  date_publication: "",
  date_expiration: "",
  auteur: "",
}

// ============================================================
// HELPERS
// ============================================================

function formatDate(
  value: string | null | undefined,
) {
  if (!value) {
    return "—"
  }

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

function formatDateTime(
  value: string | null | undefined,
) {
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

function toDateTimeLocal(
  value: string | null | undefined,
) {
  if (!value) {
    return ""
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return ""
  }

  const year = date.getFullYear()
  const month = String(
    date.getMonth() + 1,
  ).padStart(2, "0")
  const day = String(
    date.getDate(),
  ).padStart(2, "0")
  const hours = String(
    date.getHours(),
  ).padStart(2, "0")
  const minutes = String(
    date.getMinutes(),
  ).padStart(2, "0")

  return `${year}-${month}-${day}T${hours}:${minutes}`
}

function getDateForInput() {
  const date = new Date()

  const year = date.getFullYear()
  const month = String(
    date.getMonth() + 1,
  ).padStart(2, "0")
  const day = String(
    date.getDate(),
  ).padStart(2, "0")
  const hours = String(
    date.getHours(),
  ).padStart(2, "0")
  const minutes = String(
    date.getMinutes(),
  ).padStart(2, "0")

  return `${year}-${month}-${day}T${hours}:${minutes}`
}

function truncate(
  text: string,
  length = 130,
) {
  if (text.length <= length) {
    return text
  }

  return `${text.substring(0, length)}…`
}

// ============================================================
// COMPOSANT
// ============================================================

export default function Annonces({
  establishmentId,
  onBack,
}: AnnoncesProps) {
  // ----------------------------------------------------------
  // ÉTATS
  // ----------------------------------------------------------

  const [annonces, setAnnonces] = useState<Annonce[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [processingId, setProcessingId] =
    useState<string | null>(null)

  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const [search, setSearch] = useState("")
  const [filterCategorie, setFilterCategorie] =
    useState("Toutes")
  const [filterStatut, setFilterStatut] =
    useState("Toutes")
  const [filterNiveau, setFilterNiveau] =
    useState("Tous")

  const [showForm, setShowForm] = useState(false)
  const [editingAnnonce, setEditingAnnonce] =
    useState<Annonce | null>(null)

  const [selectedAnnonce, setSelectedAnnonce] =
    useState<Annonce | null>(null)

  const [form, setForm] =
    useState<AnnonceForm>(DEFAULT_FORM)

  // ----------------------------------------------------------
  // CHARGEMENT
  // ----------------------------------------------------------

  useEffect(() => {
    chargerAnnonces()
  }, [establishmentId])

  // ==========================================================
  // CHARGER LES ANNONCES
  // ==========================================================

  async function chargerAnnonces() {
    try {
      setLoading(true)
      setError("")

      const {
        data,
        error: supabaseError,
      } = await supabase
        .from("annonces")
        .select("*")
        .eq(
          "establishment_id",
          establishmentId,
        )
        .order(
          "date_publication",
          {
            ascending: false,
          },
        )

      if (supabaseError) {
        throw supabaseError
      }

      setAnnonces(
        (data || []) as Annonce[],
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les annonces.",
      )
    } finally {
      setLoading(false)
    }
  }

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const statistiques = useMemo(() => {
    const total = annonces.length

    const actives = annonces.filter(
      (annonce) => annonce.actif,
    ).length

    const inactives = annonces.filter(
      (annonce) => !annonce.actif,
    ).length

    const importantes = annonces.filter(
      (annonce) => annonce.important,
    ).length

    const expirees = annonces.filter(
      (annonce) => {
        if (!annonce.date_expiration) {
          return false
        }

        return (
          new Date(
            annonce.date_expiration,
          ).getTime() <
          Date.now()
        )
      },
    ).length

    return {
      total,
      actives,
      inactives,
      importantes,
      expirees,
    }
  }, [annonces])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const annoncesFiltrees = useMemo(() => {
    const terme = search
      .trim()
      .toLowerCase()

    return annonces.filter(
      (annonce) => {
        const correspondRecherche =
          !terme ||
          annonce.titre
            .toLowerCase()
            .includes(terme) ||
          annonce.contenu
            .toLowerCase()
            .includes(terme) ||
          annonce.categorie
            .toLowerCase()
            .includes(terme) ||
          annonce.niveau
            .toLowerCase()
            .includes(terme) ||
          (annonce.auteur || "")
            .toLowerCase()
            .includes(terme)

        const correspondCategorie =
          filterCategorie === "Toutes" ||
          annonce.categorie ===
            filterCategorie

        const correspondNiveau =
          filterNiveau === "Tous" ||
          annonce.niveau ===
            filterNiveau

        let correspondStatut = true

        if (filterStatut === "Actives") {
          correspondStatut =
            annonce.actif
        }

        if (filterStatut === "Inactives") {
          correspondStatut =
            !annonce.actif
        }

        if (filterStatut === "Importantes") {
          correspondStatut =
            annonce.important
        }

        if (filterStatut === "Expirées") {
          correspondStatut =
            !!annonce.date_expiration &&
            new Date(
              annonce.date_expiration,
            ).getTime() <
              Date.now()
        }

        return (
          correspondRecherche &&
          correspondCategorie &&
          correspondNiveau &&
          correspondStatut
        )
      },
    )
  }, [
    annonces,
    search,
    filterCategorie,
    filterStatut,
    filterNiveau,
  ])

  // ==========================================================
  // OUVRIR CRÉATION
  // ==========================================================

  function ouvrirCreation() {
    setEditingAnnonce(null)

    setForm({
      ...DEFAULT_FORM,
      date_publication:
        getDateForInput(),
    })

    setShowForm(true)
    setError("")
    setSuccess("")
  }

  // ==========================================================
  // OUVRIR MODIFICATION
  // ==========================================================

  function ouvrirModification(
    annonce: Annonce,
  ) {
    setEditingAnnonce(annonce)

    setForm({
      titre: annonce.titre,
      contenu: annonce.contenu,
      categorie:
        annonce.categorie ||
        "Information",
      niveau:
        annonce.niveau || "Tous",
      important:
        annonce.important,
      actif:
        annonce.actif,
      date_publication:
        toDateTimeLocal(
          annonce.date_publication,
        ),
      date_expiration:
        toDateTimeLocal(
          annonce.date_expiration,
        ),
      auteur:
        annonce.auteur || "",
    })

    setShowForm(true)
    setError("")
    setSuccess("")
  }

  // ==========================================================
  // FERMER FORMULAIRE
  // ==========================================================

  function fermerFormulaire() {
    if (saving) {
      return
    }

    setShowForm(false)
    setEditingAnnonce(null)
    setForm(DEFAULT_FORM)
  }

  // ==========================================================
  // CHANGER LE FORMULAIRE
  // ==========================================================

  function changerChamp(
    champ: keyof AnnonceForm,
    valeur:
      | string
      | boolean,
  ) {
    setForm((ancien) => ({
      ...ancien,
      [champ]: valeur,
    }))
  }

  // ==========================================================
  // ENREGISTRER
  // ==========================================================

  async function enregistrerAnnonce(
    event: FormEvent,
  ) {
    event.preventDefault()

    if (!form.titre.trim()) {
      setError(
        "Le titre de l'annonce est obligatoire.",
      )
      return
    }

    if (!form.contenu.trim()) {
      setError(
        "Le contenu de l'annonce est obligatoire.",
      )
      return
    }

    if (!form.date_publication) {
      setError(
        "La date de publication est obligatoire.",
      )
      return
    }

    if (
      form.date_expiration &&
      new Date(
        form.date_expiration,
      ).getTime() <
        new Date(
          form.date_publication,
        ).getTime()
    ) {
      setError(
        "La date d'expiration doit être postérieure à la date de publication.",
      )
      return
    }

    try {
      setSaving(true)
      setError("")
      setSuccess("")

      const donnees = {
        titre: form.titre.trim(),
        contenu: form.contenu.trim(),
        categorie: form.categorie,
        niveau: form.niveau,
        important: form.important,
        actif: form.actif,
        date_publication:
          new Date(
            form.date_publication,
          ).toISOString(),
        date_expiration:
          form.date_expiration
            ? new Date(
                form.date_expiration,
              ).toISOString()
            : null,
        auteur:
          form.auteur.trim() ||
          null,
        updated_at:
          new Date().toISOString(),
      }

      if (editingAnnonce) {
        const {
          error: updateError,
        } = await supabase
          .from("annonces")
          .update(donnees)
          .eq(
            "id",
            editingAnnonce.id,
          )
          .eq(
            "establishment_id",
            establishmentId,
          )

        if (updateError) {
          throw updateError
        }

        setSuccess(
          "Annonce modifiée avec succès.",
        )
      } else {
        const {
          error: insertError,
        } = await supabase
          .from("annonces")
          .insert({
            establishment_id:
              establishmentId,
            ...donnees,
          })

        if (insertError) {
          throw insertError
        }

        setSuccess(
          "Annonce créée avec succès.",
        )
      }

      fermerFormulaire()
      await chargerAnnonces()
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer l'annonce.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // ACTIVER / DÉSACTIVER
  // ==========================================================

  async function changerStatut(
    annonce: Annonce,
  ) {
    try {
      setProcessingId(annonce.id)
      setError("")
      setSuccess("")

      const nouveauStatut =
        !annonce.actif

      const {
        error: updateError,
      } = await supabase
        .from("annonces")
        .update({
          actif: nouveauStatut,
          updated_at:
            new Date().toISOString(),
        })
        .eq(
          "id",
          annonce.id,
        )
        .eq(
          "establishment_id",
          establishmentId,
        )

      if (updateError) {
        throw updateError
      }

      setAnnonces((ancien) =>
        ancien.map((item) =>
          item.id === annonce.id
            ? {
                ...item,
                actif:
                  nouveauStatut,
              }
            : item,
        ),
      )

      setSuccess(
        nouveauStatut
          ? "Annonce publiée."
          : "Annonce archivée.",
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de modifier le statut.",
      )
    } finally {
      setProcessingId(null)
    }
  }

  // ==========================================================
  // IMPORTANTE / NON IMPORTANTE
  // ==========================================================

  async function changerImportance(
    annonce: Annonce,
  ) {
    try {
      setProcessingId(annonce.id)
      setError("")
      setSuccess("")

      const nouvelleValeur =
        !annonce.important

      const {
        error: updateError,
      } = await supabase
        .from("annonces")
        .update({
          important:
            nouvelleValeur,
          updated_at:
            new Date().toISOString(),
        })
        .eq(
          "id",
          annonce.id,
        )
        .eq(
          "establishment_id",
          establishmentId,
        )

      if (updateError) {
        throw updateError
      }

      setAnnonces((ancien) =>
        ancien.map((item) =>
          item.id === annonce.id
            ? {
                ...item,
                important:
                  nouvelleValeur,
              }
            : item,
        ),
      )

      setSuccess(
        nouvelleValeur
          ? "Annonce marquée comme importante."
          : "Annonce retirée des annonces importantes.",
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de modifier l'importance.",
      )
    } finally {
      setProcessingId(null)
    }
  }

  // ==========================================================
  // SUPPRIMER
  // ==========================================================

  async function supprimerAnnonce(
    annonce: Annonce,
  ) {
    const confirmation =
      window.confirm(
        `Voulez-vous vraiment supprimer l'annonce « ${annonce.titre} » ?`,
      )

    if (!confirmation) {
      return
    }

    try {
      setProcessingId(annonce.id)
      setError("")
      setSuccess("")

      const {
        error: deleteError,
      } = await supabase
        .from("annonces")
        .delete()
        .eq(
          "id",
          annonce.id,
        )
        .eq(
          "establishment_id",
          establishmentId,
        )

      if (deleteError) {
        throw deleteError
      }

      setAnnonces((ancien) =>
        ancien.filter(
          (item) =>
            item.id !== annonce.id,
        ),
      )

      if (
        selectedAnnonce?.id ===
        annonce.id
      ) {
        setSelectedAnnonce(null)
      }

      setSuccess(
        "Annonce supprimée avec succès.",
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer l'annonce.",
      )
    } finally {
      setProcessingId(null)
    }
  }

  // ==========================================================
  // ÉTAT D'UNE ANNONCE
  // ==========================================================

  function getEtatAnnonce(
    annonce: Annonce,
  ) {
    if (!annonce.actif) {
      return {
        label: "Archivée",
        style: styles.badgeInactive,
      }
    }

    if (
      annonce.date_expiration &&
      new Date(
        annonce.date_expiration,
      ).getTime() <
        Date.now()
    ) {
      return {
        label: "Expirée",
        style: styles.badgeExpired,
      }
    }

    if (
      new Date(
        annonce.date_publication,
      ).getTime() >
      Date.now()
    ) {
      return {
        label: "Programmée",
        style: styles.badgeScheduled,
      }
    }

    return {
      label: "Publiée",
      style: styles.badgeActive,
    }
  }

  // ==========================================================
  // RENDU CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingCard}>
          <div style={styles.loadingIcon}>
            📢
          </div>

          <h2 style={styles.loadingTitle}>
            Chargement des annonces...
          </h2>

          <p style={styles.loadingText}>
            Récupération des informations.
          </p>
        </div>
      </div>
    )
  }

  // ==========================================================
  // INTERFACE PRINCIPALE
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
              <div style={styles.titleIcon}>
                📢
              </div>

              <div>
                <h1 style={styles.title}>
                  Annonces
                </h1>

                <p style={styles.subtitle}>
                  Publiez les informations importantes
                  de votre établissement.
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={ouvrirCreation}
            style={styles.addButton}
          >
            ＋ Nouvelle annonce
          </button>
        </div>

        {/* ==================================================
            MESSAGES
        ================================================== */}

        {error && (
          <div style={styles.errorBox}>
            <span>⚠️</span>

            <div>
              <strong>
                Une erreur est survenue
              </strong>

              <p>
                {error}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setError("")}
              style={styles.closeMessage}
            >
              ×
            </button>
          </div>
        )}

        {success && (
          <div style={styles.successBox}>
            <span>✅</span>

            <div>
              <strong>
                Opération réussie
              </strong>

              <p>
                {success}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSuccess("")}
              style={styles.closeMessage}
            >
              ×
            </button>
          </div>
        )}

        {/* ==================================================
            STATISTIQUES
        ================================================== */}

        <div style={styles.statsGrid}>

          <div style={styles.statCard}>
            <div
              style={{
                ...styles.statIcon,
                background: "#dbeafe",
                color: "#2563eb",
              }}
            >
              📢
            </div>

            <div>
              <span style={styles.statLabel}>
                Total
              </span>

              <strong style={styles.statValue}>
                {statistiques.total}
              </strong>
            </div>
          </div>

          <div style={styles.statCard}>
            <div
              style={{
                ...styles.statIcon,
                background: "#dcfce7",
                color: "#16a34a",
              }}
            >
              ✅
            </div>

            <div>
              <span style={styles.statLabel}>
                Publiées
              </span>

              <strong style={styles.statValue}>
                {statistiques.actives}
              </strong>
            </div>
          </div>

          <div style={styles.statCard}>
            <div
              style={{
                ...styles.statIcon,
                background: "#fef3c7",
                color: "#d97706",
              }}
            >
              ⭐
            </div>

            <div>
              <span style={styles.statLabel}>
                Importantes
              </span>

              <strong style={styles.statValue}>
                {statistiques.importantes}
              </strong>
            </div>
          </div>

          <div style={styles.statCard}>
            <div
              style={{
                ...styles.statIcon,
                background: "#fee2e2",
                color: "#dc2626",
              }}
            >
              ⏰
            </div>

            <div>
              <span style={styles.statLabel}>
                Expirées
              </span>

              <strong style={styles.statValue}>
                {statistiques.expirees}
              </strong>
            </div>
          </div>
        </div>

        {/* ==================================================
            FILTRES
        ================================================== */}

        <section style={styles.filterCard}>

          <div style={styles.searchWrapper}>
            <span style={styles.searchIcon}>
              🔎
            </span>

            <input
              type="text"
              value={search}
              onChange={(event) =>
                setSearch(
                  event.target.value,
                )
              }
              placeholder="Rechercher une annonce..."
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
            <option value="Toutes">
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
            value={filterStatut}
            onChange={(event) =>
              setFilterStatut(
                event.target.value,
              )
            }
            style={styles.select}
          >
            <option value="Toutes">
              Tous les statuts
            </option>

            <option value="Actives">
              Publiées
            </option>

            <option value="Inactives">
              Archivées
            </option>

            <option value="Importantes">
              Importantes
            </option>

            <option value="Expirées">
              Expirées
            </option>
          </select>

          <select
            value={filterNiveau}
            onChange={(event) =>
              setFilterNiveau(
                event.target.value,
              )
            }
            style={styles.select}
          >
            {NIVEAUX.map(
              (niveau) => (
                <option
                  key={niveau}
                  value={niveau}
                >
                  {niveau}
                </option>
              ),
            )}
          </select>

          <button
            type="button"
            onClick={() => {
              setSearch("")
              setFilterCategorie(
                "Toutes",
              )
              setFilterStatut(
                "Toutes",
              )
              setFilterNiveau("Tous")
            }}
            style={styles.resetButton}
          >
            ↺ Réinitialiser
          </button>
        </section>

        {/* ==================================================
            LISTE
        ================================================== */}

        <div style={styles.listHeader}>
          <div>
            <h2 style={styles.listTitle}>
              Liste des annonces
            </h2>

            <p style={styles.listSubtitle}>
              {annoncesFiltrees.length} annonce
              {annoncesFiltrees.length > 1
                ? "s"
                : ""} affichée
              {annoncesFiltrees.length > 1
                ? "s"
                : ""}
            </p>
          </div>

          <button
            type="button"
            onClick={chargerAnnonces}
            style={styles.refreshButton}
          >
            🔄 Actualiser
          </button>
        </div>

        {annoncesFiltrees.length === 0 ? (
          <div style={styles.emptyCard}>
            <div style={styles.emptyIcon}>
              📢
            </div>

            <h3>
              Aucune annonce trouvée
            </h3>

            <p>
              {annonces.length === 0
                ? "Commencez par créer votre première annonce."
                : "Aucune annonce ne correspond aux filtres sélectionnés."}
            </p>

            {annonces.length === 0 && (
              <button
                type="button"
                onClick={ouvrirCreation}
                style={styles.addButton}
              >
                ＋ Créer une annonce
              </button>
            )}
          </div>
        ) : (
          <div style={styles.annoncesGrid}>
            {annoncesFiltrees.map(
              (annonce) => {
                const etat =
                  getEtatAnnonce(
                    annonce,
                  )

                const processing =
                  processingId ===
                  annonce.id

                return (
                  <article
                    key={annonce.id}
                    style={{
                      ...styles.annonceCard,
                      opacity:
                        processing
                          ? 0.65
                          : 1,
                    }}
                  >
                    <div
                      style={
                        styles.annonceTop
                      }
                    >
                      <div
                        style={
                          styles.badges
                        }
                      >
                        <span
                          style={{
                            ...styles.categoryBadge,
                          }}
                        >
                          {annonce.categorie}
                        </span>

                        <span
                          style={
                            etat.style
                          }
                        >
                          {etat.label}
                        </span>

                        {annonce.important && (
                          <span
                            style={
                              styles.importantBadge
                            }
                          >
                            ⭐ Important
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setSelectedAnnonce(
                            annonce,
                          )
                        }
                        style={
                          styles.moreButton
                        }
                        title="Voir"
                      >
                        ⋮
                      </button>
                    </div>

                    <h3
                      style={
                        styles.annonceTitle
                      }
                    >
                      {annonce.titre}
                    </h3>

                    <p
                      style={
                        styles.annonceContent
                      }
                    >
                      {truncate(
                        annonce.contenu,
                        150,
                      )}
                    </p>

                    <div
                      style={
                        styles.annonceMeta
                      }
                    >
                      <span>
                        📅{" "}
                        {formatDate(
                          annonce.date_publication,
                        )}
                      </span>

                      <span>
                        👥{" "}
                        {annonce.niveau}
                      </span>

                      {annonce.auteur && (
                        <span>
                          ✍️{" "}
                          {annonce.auteur}
                        </span>
                      )}
                    </div>

                    {annonce.date_expiration && (
                      <div
                        style={
                          styles.expiration
                        }
                      >
                        ⏰ Expire le{" "}
                        {formatDate(
                          annonce.date_expiration,
                        )}
                      </div>
                    )}

                    <div
                      style={
                        styles.annonceActions
                      }
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedAnnonce(
                            annonce,
                          )
                        }
                        style={
                          styles.viewButton
                        }
                      >
                        👁️ Voir
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          ouvrirModification(
                            annonce,
                          )
                        }
                        style={
                          styles.editButton
                        }
                      >
                        ✏️ Modifier
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          changerStatut(
                            annonce,
                          )
                        }
                        disabled={processing}
                        style={
                          annonce.actif
                            ? styles.archiveButton
                            : styles.publishButton
                        }
                      >
                        {annonce.actif
                          ? "📦 Archiver"
                          : "📢 Publier"}
                      </button>
                    </div>
                  </article>
                )
              },
            )}
          </div>
        )}

        {/* ==================================================
            MODAL CRÉATION / MODIFICATION
        ================================================== */}

        {showForm && (
          <div
            style={styles.modalOverlay}
            onMouseDown={(event) => {
              if (
                event.target ===
                event.currentTarget
              ) {
                fermerFormulaire()
              }
            }}
          >
            <div style={styles.modal}>
              <div style={styles.modalHeader}>
                <div>
                  <h2
                    style={
                      styles.modalTitle
                    }
                  >
                    {editingAnnonce
                      ? "✏️ Modifier l'annonce"
                      : "📢 Nouvelle annonce"}
                  </h2>

                  <p
                    style={
                      styles.modalSubtitle
                    }
                  >
                    Remplissez les informations
                    de l'annonce.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={
                    fermerFormulaire
                  }
                  style={
                    styles.modalClose
                  }
                >
                  ×
                </button>
              </div>

              <form
                onSubmit={
                  enregistrerAnnonce
                }
              >
                <div
                  style={
                    styles.formGrid
                  }
                >
                  <div
                    style={
                      styles.formGroupFull
                    }
                  >
                    <label
                      style={
                        styles.label
                      }
                    >
                      Titre *
                    </label>

                    <input
                      type="text"
                      value={
                        form.titre
                      }
                      onChange={(event) =>
                        changerChamp(
                          "titre",
                          event.target
                            .value,
                        )
                      }
                      placeholder="Ex. Réunion des parents"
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
                      Catégorie
                    </label>

                    <select
                      value={
                        form.categorie
                      }
                      onChange={(event) =>
                        changerChamp(
                          "categorie",
                          event.target
                            .value,
                        )
                      }
                      style={
                        styles.input
                      }
                    >
                      {CATEGORIES.map(
                        (categorie) => (
                          <option
                            key={
                              categorie
                            }
                            value={
                              categorie
                            }
                          >
                            {categorie}
                          </option>
                        ),
                      )}
                    </select>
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
                      Destinataires
                    </label>

                    <select
                      value={
                        form.niveau
                      }
                      onChange={(event) =>
                        changerChamp(
                          "niveau",
                          event.target
                            .value,
                        )
                      }
                      style={
                        styles.input
                      }
                    >
                      {NIVEAUX.map(
                        (niveau) => (
                          <option
                            key={niveau}
                            value={niveau}
                          >
                            {niveau}
                          </option>
                        ),
                      )}
                    </select>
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
                      Date de publication *
                    </label>

                    <input
                      type="datetime-local"
                      value={
                        form.date_publication
                      }
                      onChange={(event) =>
                        changerChamp(
                          "date_publication",
                          event.target
                            .value,
                        )
                      }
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
                      Date d'expiration
                    </label>

                    <input
                      type="datetime-local"
                      value={
                        form.date_expiration
                      }
                      onChange={(event) =>
                        changerChamp(
                          "date_expiration",
                          event.target
                            .value,
                        )
                      }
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
                      Auteur
                    </label>

                    <input
                      type="text"
                      value={
                        form.auteur
                      }
                      onChange={(event) =>
                        changerChamp(
                          "auteur",
                          event.target
                            .value,
                        )
                      }
                      placeholder="Nom du responsable"
                      style={
                        styles.input
                      }
                    />
                  </div>

                  <div
                    style={
                      styles.formGroupFull
                    }
                  >
                    <label
                      style={
                        styles.label
                      }
                    >
                      Contenu *
                    </label>

                    <textarea
                      value={
                        form.contenu
                      }
                      onChange={(event) =>
                        changerChamp(
                          "contenu",
                          event.target
                            .value,
                        )
                      }
                      placeholder="Écrivez le contenu de votre annonce..."
                      rows={7}
                      style={
                        styles.textarea
                      }
                    />
                  </div>

                  <div
                    style={
                      styles.formoptions
                    }
                  >
                    <label
                      style={
                        styles.checkboxLabel
                      }
                    >
                      <input
                        type="checkbox"
                        checked={
                          form.important
                        }
                        onChange={(event) =>
                          changerChamp(
                            "important",
                            event.target
                              .checked,
                          )
                        }
                      />

                      <span>
                        ⭐ Marquer comme
                        importante
                      </span>
                    </label>

                    <label
                      style={
                        styles.checkboxLabel
                      }
                    >
                      <input
                        type="checkbox"
                        checked={
                          form.actif
                        }
                        onChange={(event) =>
                          changerChamp(
                            "actif",
                            event.target
                              .checked,
                          )
                        }
                      />

                      <span>
                        📢 Publier
                        immédiatement
                      </span>
                    </label>
                  </div>
                </div>

                <div
                  style={
                    styles.modalFooter
                  }
                >
                  <button
                    type="button"
                    onClick={
                      fermerFormulaire
                    }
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
                      styles.saveButton
                    }
                  >
                    {saving
                      ? "⏳ Enregistrement..."
                      : editingAnnonce
                        ? "💾 Enregistrer les modifications"
                        : "📢 Créer l'annonce"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ==================================================
            MODAL DÉTAIL
        ================================================== */}

        {selectedAnnonce && (
          <div
            style={styles.modalOverlay}
            onMouseDown={(event) => {
              if (
                event.target ===
                event.currentTarget
              ) {
                setSelectedAnnonce(null)
              }
            }}
          >
            <div
              style={
                styles.detailModal
              }
            >
              <div
                style={
                  styles.detailHeader
                }
              >
                <div
                  style={
                    styles.detailCategory
                  }
                >
                  {selectedAnnonce.categorie}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setSelectedAnnonce(
                      null,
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
                  styles.detailBadges
                }
              >
                {selectedAnnonce.important && (
                  <span
                    style={
                      styles.importantBadge
                    }
                  >
                    ⭐ Important
                  </span>
                )}

                <span
                  style={
                    getEtatAnnonce(
                      selectedAnnonce,
                    ).style
                  }
                >
                  {
                    getEtatAnnonce(
                      selectedAnnonce,
                    ).label
                  }
                </span>

                <span
                  style={
                    styles.categoryBadge
                  }
                >
                  👥{" "}
                  {
                    selectedAnnonce.niveau
                  }
                </span>
              </div>

              <h2
                style={
                  styles.detailTitle
                }
              >
                {selectedAnnonce.titre}
              </h2>

              <div
                style={
                  styles.detailMeta
                }
              >
                <span>
                  📅 Publiée le{" "}
                  {formatDateTime(
                    selectedAnnonce.date_publication,
                  )}
                </span>

                {selectedAnnonce.date_expiration && (
                  <span>
                    ⏰ Expire le{" "}
                    {formatDateTime(
                      selectedAnnonce.date_expiration,
                    )}
                  </span>
                )}

                {selectedAnnonce.auteur && (
                  <span>
                    ✍️ Auteur :{" "}
                    {
                      selectedAnnonce.auteur
                    }
                  </span>
                )}
              </div>

              <div
                style={
                  styles.detailContent
                }
              >
                {selectedAnnonce.contenu}
              </div>

              <div
                style={
                  styles.detailActions
                }
              >
                <button
                  type="button"
                  onClick={() => {
                    ouvrirModification(
                      selectedAnnonce,
                    )
                    setSelectedAnnonce(
                      null,
                    )
                  }}
                  style={
                    styles.editButton
                  }
                >
                  ✏️ Modifier
                </button>

                <button
                  type="button"
                  onClick={() => {
                    changerImportance(
                      selectedAnnonce,
                    )
                  }}
                  style={
                    styles.secondaryButton
                  }
                >
                  {selectedAnnonce.important
                    ? "☆ Retirer importance"
                    : "⭐ Marquer importante"}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    changerStatut(
                      selectedAnnonce,
                    )
                  }
                  style={
                    selectedAnnonce.actif
                      ? styles.archiveButton
                      : styles.publishButton
                  }
                >
                  {selectedAnnonce.actif
                    ? "📦 Archiver"
                    : "📢 Publier"}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    supprimerAnnonce(
                      selectedAnnonce,
                    )
                  }
                  style={
                    styles.deleteButton
                  }
                >
                  🗑️ Supprimer
                </button>
              </div>
            </div>
          </div>
        )}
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
    minHeight: "100%",
    background:
      "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
    padding: "24px",
    boxSizing: "border-box",
  },

  container: {
    width: "100%",
    maxWidth: "1450px",
    margin: "0 auto",
  },

  // ----------------------------------------------------------
  // HEADER
  // ----------------------------------------------------------

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-end",
    gap: "20px",
    flexWrap: "wrap",
    marginBottom: "22px",
  },

  backButton: {
    border: "none",
    background: "transparent",
    color: "#475569",
    fontSize: "14px",
    fontWeight: 700,
    cursor: "pointer",
    padding: "3px 0",
    marginBottom: "12px",
  },

  titleRow: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
  },

  titleIcon: {
    width: "58px",
    height: "58px",
    borderRadius: "16px",
    background:
      "linear-gradient(135deg, #2563eb, #4f46e5)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#ffffff",
    fontSize: "28px",
    boxShadow:
      "0 12px 25px rgba(37,99,235,0.22)",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    fontWeight: 850,
    color: "#0f172a",
  },

  subtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  addButton: {
    border: "none",
    borderRadius: "12px",
    background:
      "linear-gradient(135deg, #2563eb, #4f46e5)",
    color: "#ffffff",
    padding: "12px 17px",
    fontSize: "13px",
    fontWeight: 800,
    cursor: "pointer",
    boxShadow:
      "0 7px 18px rgba(37,99,235,0.22)",
  },

  // ----------------------------------------------------------
  // MESSAGES
  // ----------------------------------------------------------

  errorBox: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    padding: "14px 16px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    borderRadius: "14px",
    color: "#991b1b",
    marginBottom: "18px",
  },

  successBox: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    padding: "14px 16px",
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    borderRadius: "14px",
    color: "#166534",
    marginBottom: "18px",
  },

  closeMessage: {
    marginLeft: "auto",
    border: "none",
    background: "transparent",
    cursor: "pointer",
    color: "inherit",
    fontSize: "20px",
  },

  // ----------------------------------------------------------
  // STATS
  // ----------------------------------------------------------

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "14px",
    marginBottom: "20px",
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "16px",
    display: "flex",
    alignItems: "center",
    gap: "13px",
    boxShadow:
      "0 6px 22px rgba(15,23,42,0.05)",
  },

  statIcon: {
    width: "45px",
    height: "45px",
    borderRadius: "12px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
    flexShrink: 0,
  },

  statLabel: {
    display: "block",
    color: "#64748b",
    fontSize: "12px",
    marginBottom: "4px",
  },

  statValue: {
    display: "block",
    color: "#0f172a",
    fontSize: "23px",
  },

  // ----------------------------------------------------------
  // FILTRES
  // ----------------------------------------------------------

  filterCard: {
    display: "grid",
    gridTemplateColumns:
      "minmax(220px, 1.5fr) repeat(3, minmax(150px, 1fr)) auto",
    gap: "10px",
    alignItems: "center",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "14px",
    marginBottom: "22px",
    boxShadow:
      "0 6px 22px rgba(15,23,42,0.04)",
  },

  searchWrapper: {
    position: "relative",
    display: "flex",
    alignItems: "center",
  },

  searchIcon: {
    position: "absolute",
    left: "12px",
    fontSize: "14px",
    pointerEvents: "none",
  },

  searchInput: {
    width: "100%",
    height: "42px",
    border: "1px solid #cbd5e1",
    borderRadius: "10px",
    padding: "0 12px 0 36px",
    boxSizing: "border-box",
    outline: "none",
    fontSize: "13px",
  },

  select: {
    width: "100%",
    height: "42px",
    border: "1px solid #cbd5e1",
    borderRadius: "10px",
    padding: "0 10px",
    background: "#ffffff",
    color: "#334155",
    fontSize: "12px",
    outline: "none",
  },

  resetButton: {
    height: "42px",
    border: "1px solid #cbd5e1",
    borderRadius: "10px",
    padding: "0 12px",
    background: "#ffffff",
    color: "#475569",
    fontSize: "12px",
    fontWeight: 700,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },

  // ----------------------------------------------------------
  // LISTE
  // ----------------------------------------------------------

  listHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    marginBottom: "12px",
  },

  listTitle: {
    margin: 0,
    color: "#0f172a",
    fontSize: "20px",
    fontWeight: 800,
  },

  listSubtitle: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "12px",
  },

  refreshButton: {
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#475569",
    borderRadius: "10px",
    padding: "9px 12px",
    fontSize: "12px",
    fontWeight: 700,
    cursor: "pointer",
  },

  annoncesGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(330px, 1fr))",
    gap: "16px",
  },

  annonceCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "17px",
    padding: "18px",
    boxShadow:
      "0 7px 24px rgba(15,23,42,0.05)",
    transition:
      "transform 0.2s ease",
  },

  annonceTop: {
    display: "flex",
    justifyContent: "space-between",
    gap: "10px",
    marginBottom: "13px",
  },

  badges: {
    display: "flex",
    gap: "6px",
    flexWrap: "wrap",
  },

  categoryBadge: {
    display: "inline-flex",
    alignItems: "center",
    padding: "5px 8px",
    borderRadius: "999px",
    background: "#eff6ff",
    color: "#1d4ed8",
    fontSize: "10px",
    fontWeight: 800,
  },

  badgeActive: {
    display: "inline-flex",
    alignItems: "center",
    padding: "5px 8px",
    borderRadius: "999px",
    background: "#dcfce7",
    color: "#166534",
    fontSize: "10px",
    fontWeight: 800,
  },

  badgeInactive: {
    display: "inline-flex",
    alignItems: "center",
    padding: "5px 8px",
    borderRadius: "999px",
    background: "#f1f5f9",
    color: "#64748b",
    fontSize: "10px",
    fontWeight: 800,
  },

  badgeExpired: {
    display: "inline-flex",
    alignItems: "center",
    padding: "5px 8px",
    borderRadius: "999px",
    background: "#fee2e2",
    color: "#b91c1c",
    fontSize: "10px",
    fontWeight: 800,
  },

  badgeScheduled: {
    display: "inline-flex",
    alignItems: "center",
    padding: "5px 8px",
    borderRadius: "999px",
    background: "#fef3c7",
    color: "#92400e",
    fontSize: "10px",
    fontWeight: 800,
  },

  importantBadge: {
    display: "inline-flex",
    alignItems: "center",
    padding: "5px 8px",
    borderRadius: "999px",
    background: "#fff7ed",
    color: "#c2410c",
    fontSize: "10px",
    fontWeight: 800,
  },

  moreButton: {
    width: "30px",
    height: "30px",
    border: "1px solid #e2e8f0",
    borderRadius: "8px",
    background: "#ffffff",
    color: "#64748b",
    cursor: "pointer",
    fontSize: "18px",
  },

  annonceTitle: {
    margin: "0 0 8px",
    color: "#0f172a",
    fontSize: "17px",
    fontWeight: 800,
    lineHeight: 1.3,
  },

  annonceContent: {
    margin: 0,
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.6,
    minHeight: "62px",
  },

  annonceMeta: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    marginTop: "14px",
    paddingTop: "12px",
    borderTop: "1px solid #f1f5f9",
    color: "#64748b",
    fontSize: "10px",
  },

  expiration: {
    marginTop: "9px",
    padding: "7px 9px",
    borderRadius: "8px",
    background: "#fff7ed",
    color: "#9a3412",
    fontSize: "10px",
    fontWeight: 700,
  },

  annonceActions: {
    display: "flex",
    gap: "7px",
    flexWrap: "wrap",
    marginTop: "14px",
  },

  viewButton: {
    border: "1px solid #cbd5e1",
    borderRadius: "9px",
    background: "#ffffff",
    color: "#475569",
    padding: "8px 10px",
    fontSize: "11px",
    fontWeight: 700,
    cursor: "pointer",
  },

  editButton: {
    border: "1px solid #bfdbfe",
    borderRadius: "9px",
    background: "#eff6ff",
    color: "#1d4ed8",
    padding: "8px 10px",
    fontSize: "11px",
    fontWeight: 700,
    cursor: "pointer",
  },

  archiveButton: {
    border: "1px solid #fed7aa",
    borderRadius: "9px",
    background: "#fff7ed",
    color: "#c2410c",
    padding: "8px 10px",
    fontSize: "11px",
    fontWeight: 700,
    cursor: "pointer",
  },

  publishButton: {
    border: "1px solid #bbf7d0",
    borderRadius: "9px",
    background: "#f0fdf4",
    color: "#15803d",
    padding: "8px 10px",
    fontSize: "11px",
    fontWeight: 700,
    cursor: "pointer",
  },

  deleteButton: {
    border: "1px solid #fecaca",
    borderRadius: "9px",
    background: "#fef2f2",
    color: "#b91c1c",
    padding: "8px 10px",
    fontSize: "11px",
    fontWeight: 700,
    cursor: "pointer",
  },

  secondaryButton: {
    border: "1px solid #cbd5e1",
    borderRadius: "9px",
    background: "#ffffff",
    color: "#475569",
    padding: "8px 10px",
    fontSize: "11px",
    fontWeight: 700,
    cursor: "pointer",
  },

  // ----------------------------------------------------------
  // EMPTY
  // ----------------------------------------------------------

  emptyCard: {
    background: "#ffffff",
    border: "1px dashed #cbd5e1",
    borderRadius: "18px",
    padding: "55px 20px",
    textAlign: "center",
    color: "#64748b",
  },

  emptyIcon: {
    fontSize: "46px",
    marginBottom: "12px",
  },

  // ----------------------------------------------------------
  // MODALS
  // ----------------------------------------------------------

  modalOverlay: {
    position: "fixed",
    inset: 0,
    background:
      "rgba(15,23,42,0.58)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    padding: "20px",
    zIndex: 1000,
    overflowY: "auto",
  },

  modal: {
    width: "100%",
    maxWidth: "850px",
    maxHeight: "92vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "20px",
    boxShadow:
      "0 25px 70px rgba(15,23,42,0.25)",
  },

  detailModal: {
    width: "100%",
    maxWidth: "750px",
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "20px",
    padding: "25px",
    boxShadow:
      "0 25px 70px rgba(15,23,42,0.25)",
    boxSizing: "border-box",
  },

  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    padding: "22px 24px",
    borderBottom: "1px solid #e2e8f0",
  },

  modalTitle: {
    margin: 0,
    color: "#0f172a",
    fontSize: "20px",
  },

  modalSubtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "12px",
  },

  modalClose: {
    width: "35px",
    height: "35px",
    border: "1px solid #e2e8f0",
    borderRadius: "9px",
    background: "#ffffff",
    color: "#64748b",
    cursor: "pointer",
    fontSize: "22px",
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "15px",
    padding: "22px 24px",
  },

  formGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  formGroupFull: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
    gridColumn: "1 / -1",
  },

  label: {
    color: "#334155",
    fontSize: "12px",
    fontWeight: 800,
  },

  input: {
    width: "100%",
    height: "43px",
    boxSizing: "border-box",
    border: "1px solid #cbd5e1",
    borderRadius: "10px",
    padding: "0 12px",
    background: "#ffffff",
    color: "#334155",
    outline: "none",
    fontSize: "13px",
  },

  textarea: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #cbd5e1",
    borderRadius: "10px",
    padding: "12px",
    background: "#ffffff",
    color: "#334155",
    outline: "none",
    fontSize: "13px",
    lineHeight: 1.6,
    resize: "vertical",
    fontFamily: "inherit",
  },

  formoptions: {
    gridColumn: "1 / -1",
    display: "flex",
    gap: "20px",
    flexWrap: "wrap",
    padding: "14px",
    borderRadius: "12px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
  },

  checkboxLabel: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    color: "#475569",
    fontSize: "12px",
    fontWeight: 700,
    cursor: "pointer",
  },

  modalFooter: {
    display: "flex",
    justifyContent: "flex-end",
    gap: "10px",
    padding: "17px 24px",
    borderTop: "1px solid #e2e8f0",
  },

  cancelButton: {
    border: "1px solid #cbd5e1",
    borderRadius: "10px",
    background: "#ffffff",
    color: "#475569",
    padding: "11px 15px",
    fontSize: "12px",
    fontWeight: 700,
    cursor: "pointer",
  },

  saveButton: {
    border: "none",
    borderRadius: "10px",
    background:
      "linear-gradient(135deg, #2563eb, #4f46e5)",
    color: "#ffffff",
    padding: "11px 16px",
    fontSize: "12px",
    fontWeight: 800,
    cursor: "pointer",
  },

  // ----------------------------------------------------------
  // DÉTAIL
  // ----------------------------------------------------------

  detailHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
  },

  detailCategory: {
    display: "inline-flex",
    padding: "7px 10px",
    borderRadius: "999px",
    background: "#eff6ff",
    color: "#1d4ed8",
    fontSize: "11px",
    fontWeight: 800,
  },

  detailBadges: {
    display: "flex",
    flexWrap: "wrap",
    gap: "7px",
    marginTop: "20px",
  },

  detailTitle: {
    margin: "17px 0 12px",
    color: "#0f172a",
    fontSize: "27px",
    lineHeight: 1.25,
  },

  detailMeta: {
    display: "flex",
    flexDirection: "column",
    gap: "5px",
    padding: "13px",
    background: "#f8fafc",
    borderRadius: "12px",
    color: "#64748b",
    fontSize: "11px",
  },

  detailContent: {
    marginTop: "18px",
    color: "#334155",
    fontSize: "14px",
    lineHeight: 1.8,
    whiteSpace: "pre-wrap",
    padding: "5px 0",
  },

  detailActions: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    marginTop: "22px",
    paddingTop: "17px",
    borderTop: "1px solid #e2e8f0",
  },

  // ----------------------------------------------------------
  // LOADING
  // ----------------------------------------------------------

  loadingCard: {
    maxWidth: "500px",
    margin: "100px auto",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "20px",
    padding: "45px",
    textAlign: "center",
    boxShadow:
      "0 15px 40px rgba(15,23,42,0.08)",
  },

  loadingIcon: {
    fontSize: "44px",
    marginBottom: "15px",
  },

  loadingTitle: {
    margin: 0,
    color: "#0f172a",
  },

  loadingText: {
    color: "#64748b",
    fontSize: "13px",
  },
}