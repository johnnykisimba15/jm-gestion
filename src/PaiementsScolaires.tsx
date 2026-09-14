import React, { useEffect, useMemo, useState } from "react"
import { supabase } from "./lib/supabaseClient"
import { getActivityTheme } from "./activityTheme"

// ============================================================
// TYPES
// ============================================================

type Props = {
  establishmentId: string
  onBack: () => void
}

type Classe = {
  id: string
  nom: string
  niveau: string | null
}

type FraisScolaire = {
  id: string
  establishment_id: string
  nom: string
  categorie: string
  periode: string | null
  montant: number
  devise: string
  niveau: string | null
  obligatoire: boolean
  actif: boolean
  created_at?: string
}

type FormData = {
  nom: string
  categorie: string
  periode: string
  montant: string
  devise: string
  niveau: string
  obligatoire: boolean
  actif: boolean
}

// ============================================================
// OPTIONS
// ============================================================

const TYPES_FRAIS = [
  {
    nom: "Inscription",
    categorie: "Inscription",
    icon: "📝",
    description: "Frais d'inscription de l'élève",
  },
  {
    nom: "Minerval / Mensualité",
    categorie: "Minerval",
    icon: "💰",
    description: "Paiement mensuel de la scolarité",
  },
  {
    nom: "Frais d'examen",
    categorie: "Examen",
    icon: "🧪",
    description: "Frais liés aux examens et évaluations",
  },
  {
    nom: "Bulletin",
    categorie: "Bulletin",
    icon: "📄",
    description: "Frais d'impression ou délivrance du bulletin",
  },
  {
    nom: "Transport scolaire",
    categorie: "Transport",
    icon: "🚌",
    description: "Frais de transport scolaire",
  },
  {
    nom: "Cantine",
    categorie: "Cantine",
    icon: "🍽️",
    description: "Frais de restauration scolaire",
  },
  {
    nom: "Uniforme",
    categorie: "Uniforme",
    icon: "👕",
    description: "Uniformes et équipements scolaires",
  },
  {
    nom: "Fournitures scolaires",
    categorie: "Fournitures",
    icon: "📚",
    description: "Cahiers, livres et autres fournitures",
  },
  {
    nom: "Autres frais",
    categorie: "Autres",
    icon: "🏫",
    description: "Tout autre frais scolaire",
  },
]

const PERIODES = [
  "Toute l'année",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre",
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Ponctuel",
]

const DEVISES = ["CDF", "USD"]

// ============================================================
// FORMULAIRE INITIAL
// ============================================================

const FORM_INITIAL: FormData = {
  nom: "",
  categorie: "Inscription",
  periode: "Toute l'année",
  montant: "",
  devise: "CDF",
  niveau: "",
  obligatoire: true,
  actif: true,
}

// ============================================================
// HELPERS
// ============================================================

function formaterMontant(
  montant: number | string,
  devise: string = "CDF",
) {
  const valeur = Number(montant || 0)

  return `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(valeur)} ${devise}`
}

function obtenirIconeCategorie(categorie: string) {
  const item = TYPES_FRAIS.find(
    (type) => type.categorie === categorie,
  )

  return item?.icon || "💳"
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function FraisScolaires({
  establishmentId,
  onBack,
}: Props) {
  const theme = getActivityTheme("ecole")

  const [frais, setFrais] = useState<FraisScolaire[]>([])
  const [classes, setClasses] = useState<Classe[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [form, setForm] =
    useState<FormData>(FORM_INITIAL)

  const [search, setSearch] = useState("")
  const [filterCategorie, setFilterCategorie] =
    useState("Toutes")
  const [filterDevise, setFilterDevise] =
    useState("Toutes")
  const [filterStatut, setFilterStatut] =
    useState("Tous")

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  async function chargerDonnees() {
    try {
      setLoading(true)
      setError("")

      const [
        fraisResponse,
        classesResponse,
      ] = await Promise.all([
        supabase
          .from("frais_scolaires")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("categorie", {
            ascending: true,
          })
          .order("nom", {
            ascending: true,
          }),

        supabase
          .from("classes")
          .select("id, nom, niveau")
          .eq("establishment_id", establishmentId)
          .eq("actif", true)
          .order("nom", {
            ascending: true,
          }),
      ])

      if (fraisResponse.error) {
        throw fraisResponse.error
      }

      if (classesResponse.error) {
        throw classesResponse.error
      }

      setFrais(
        (fraisResponse.data || []) as FraisScolaire[],
      )

      setClasses(
        (classesResponse.data || []) as Classe[],
      )
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Impossible de charger les frais scolaires.",
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (establishmentId) {
      chargerDonnees()
    }
  }, [establishmentId])

  // ==========================================================
  // OUVRIR FORMULAIRE
  // ==========================================================

  function ouvrirNouveau(
    categorie = "Inscription",
    nom = "",
  ) {
    setEditingId(null)

    setForm({
      ...FORM_INITIAL,
      categorie,
      nom,
    })

    setError("")
    setSuccess("")
    setShowForm(true)
  }

  function modifier(item: FraisScolaire) {
    setEditingId(item.id)

    setForm({
      nom: item.nom,
      categorie: item.categorie,
      periode:
        item.periode || "Toute l'année",
      montant: String(item.montant),
      devise: item.devise || "CDF",
      niveau: item.niveau || "",
      obligatoire: item.obligatoire,
      actif: item.actif,
    })

    setError("")
    setSuccess("")
    setShowForm(true)
  }

  function fermerFormulaire() {
    if (saving) return

    setShowForm(false)
    setEditingId(null)
    setForm(FORM_INITIAL)
    setError("")
  }

  // ==========================================================
  // CHANGEMENT TYPE DE FRAIS
  // ==========================================================

  function choisirTypeFrais(categorie: string) {
    const type = TYPES_FRAIS.find(
      (item) => item.categorie === categorie,
    )

    setForm((ancien) => ({
      ...ancien,
      categorie,
      nom:
        type && !ancien.nom
          ? type.nom
          : ancien.nom,
    }))
  }

  // ==========================================================
  // ENREGISTRER
  // ==========================================================

  async function enregistrer() {
    setError("")
    setSuccess("")

    const nom = form.nom.trim()
    const montant = Number(form.montant)

    if (!nom) {
      setError(
        "Veuillez saisir le nom du frais.",
      )
      return
    }

    if (!form.categorie) {
      setError(
        "Veuillez sélectionner une catégorie.",
      )
      return
    }

    if (
      !form.montant ||
      Number.isNaN(montant) ||
      montant <= 0
    ) {
      setError(
        "Veuillez saisir un montant supérieur à zéro.",
      )
      return
    }

    try {
      setSaving(true)

      const donnees = {
        establishment_id: establishmentId,
        nom,
        categorie: form.categorie,
        periode: form.periode || null,
        montant,
        devise: form.devise,
        niveau: form.niveau || null,
        obligatoire: form.obligatoire,
        actif: form.actif,
      }

      if (editingId) {
        const { error: updateError } =
          await supabase
            .from("frais_scolaires")
            .update(donnees)
            .eq("id", editingId)
            .eq(
              "establishment_id",
              establishmentId,
            )

        if (updateError) {
          throw updateError
        }

        setSuccess(
          "Le frais scolaire a été modifié avec succès.",
        )
      } else {
        const { error: insertError } =
          await supabase
            .from("frais_scolaires")
            .insert(donnees)

        if (insertError) {
          throw insertError
        }

        setSuccess(
          "Le frais scolaire a été ajouté avec succès.",
        )
      }

      await chargerDonnees()

      setShowForm(false)
      setEditingId(null)
      setForm(FORM_INITIAL)
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Impossible d'enregistrer le frais.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // SUPPRIMER
  // ==========================================================

  async function supprimer(item: FraisScolaire) {
    const confirmation = window.confirm(
      `Voulez-vous vraiment supprimer "${item.nom}" ?`,
    )

    if (!confirmation) {
      return
    }

    try {
      setError("")
      setSuccess("")

      const { error: deleteError } =
        await supabase
          .from("frais_scolaires")
          .delete()
          .eq("id", item.id)
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (deleteError) {
        throw deleteError
      }

      setSuccess(
        "Le frais a été supprimé avec succès.",
      )

      await chargerDonnees()
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Impossible de supprimer ce frais.",
      )
    }
  }

  // ==========================================================
  // ACTIVER / DÉSACTIVER
  // ==========================================================

  async function changerStatut(
    item: FraisScolaire,
  ) {
    try {
      setError("")
      setSuccess("")

      const { error: updateError } =
        await supabase
          .from("frais_scolaires")
          .update({
            actif: !item.actif,
          })
          .eq("id", item.id)
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (updateError) {
        throw updateError
      }

      await chargerDonnees()

      setSuccess(
        item.actif
          ? "Le frais a été désactivé."
          : "Le frais a été activé.",
      )
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Impossible de modifier le statut.",
      )
    }
  }

  // ==========================================================
  // DUPLIQUER
  // ==========================================================

  async function dupliquer(item: FraisScolaire) {
    try {
      setError("")
      setSuccess("")

      const nouveauNom = `${item.nom} - Copie`

      const { error: insertError } =
        await supabase
          .from("frais_scolaires")
          .insert({
            establishment_id: establishmentId,
            nom: nouveauNom,
            categorie: item.categorie,
            periode: item.periode,
            montant: item.montant,
            devise: item.devise,
            niveau: item.niveau,
            obligatoire: item.obligatoire,
            actif: true,
          })

      if (insertError) {
        throw insertError
      }

      await chargerDonnees()

      setSuccess(
        `Le frais "${item.nom}" a été dupliqué.`,
      )
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Impossible de dupliquer ce frais.",
      )
    }
  }

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const fraisFiltres = useMemo(() => {
    const recherche = search
      .trim()
      .toLowerCase()

    return frais.filter((item) => {
      const correspondRecherche =
        !recherche ||
        item.nom
          .toLowerCase()
          .includes(recherche) ||
        item.categorie
          .toLowerCase()
          .includes(recherche) ||
        (item.niveau || "")
          .toLowerCase()
          .includes(recherche)

      const correspondCategorie =
        filterCategorie === "Toutes" ||
        item.categorie === filterCategorie

      const correspondDevise =
        filterDevise === "Toutes" ||
        item.devise === filterDevise

      const correspondStatut =
        filterStatut === "Tous" ||
        (filterStatut === "Actifs" &&
          item.actif) ||
        (filterStatut === "Inactifs" &&
          !item.actif)

      return (
        correspondRecherche &&
        correspondCategorie &&
        correspondDevise &&
        correspondStatut
      )
    })
  }, [
    frais,
    search,
    filterCategorie,
    filterDevise,
    filterStatut,
  ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const statistiques = useMemo(() => {
    const actifs = frais.filter(
      (item) => item.actif,
    )

    const cdf = actifs
      .filter((item) => item.devise === "CDF")
      .reduce(
        (total, item) =>
          total + Number(item.montant || 0),
        0,
      )

    const usd = actifs
      .filter((item) => item.devise === "USD")
      .reduce(
        (total, item) =>
          total + Number(item.montant || 0),
        0,
      )

    return {
      total: frais.length,
      actifs: actifs.length,
      inactifs: frais.length - actifs.length,
      cdf,
      usd,
    }
  }, [frais])

  // ==========================================================
  // RENDU CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingBox}>
          <div style={styles.loadingIcon}>
            💰
          </div>

          <h2 style={styles.loadingTitle}>
            Chargement des frais scolaires...
          </h2>

          <p style={styles.loadingText}>
            Veuillez patienter.
          </p>
        </div>
      </div>
    )
  }

  // ==========================================================
  // RENDU PRINCIPAL
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* ======================================================
          HEADER
      ====================================================== */}

      <div
        style={{
          ...styles.header,
          borderColor:
            theme?.primary || "#2563eb",
        }}
      >
        <div style={styles.headerLeft}>
          <button
            type="button"
            onClick={onBack}
            style={styles.backButton}
          >
            ← Retour
          </button>

          <div>
            <div style={styles.breadcrumb}>
              Gestion École / Finances
            </div>

            <h1 style={styles.title}>
              💰 Frais scolaires
            </h1>

            <p style={styles.subtitle}>
              Configurez les différents frais
              payables par les élèves.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => ouvrirNouveau()}
          style={{
            ...styles.primaryButton,
            background:
              theme?.primary || "#2563eb",
          }}
        >
          ＋ Ajouter un frais
        </button>
      </div>

      {/* ======================================================
          MESSAGES
      ====================================================== */}

      {error && (
        <div style={styles.errorBox}>
          <span>⚠️</span>

          <div>
            <strong>Erreur</strong>
            <div>{error}</div>
          </div>
        </div>
      )}

      {success && (
        <div style={styles.successBox}>
          <span>✅</span>

          <div>
            <strong>Opération réussie</strong>
            <div>{success}</div>
          </div>
        </div>
      )}

      {/* ======================================================
          STATISTIQUES
      ====================================================== */}

      <div style={styles.statsGrid}>
        <StatCard
          icon="💳"
          title="Total des frais"
          value={String(statistiques.total)}
          description="Frais configurés"
        />

        <StatCard
          icon="✅"
          title="Frais actifs"
          value={String(statistiques.actifs)}
          description="Disponibles pour paiement"
        />

        <StatCard
          icon="💵"
          title="Total CDF"
          value={formaterMontant(
            statistiques.cdf,
            "CDF",
          )}
          description="Montants configurés"
        />

        <StatCard
          icon="💲"
          title="Total USD"
          value={formaterMontant(
            statistiques.usd,
            "USD",
          )}
          description="Montants configurés"
        />
      </div>

      {/* ======================================================
          TYPES RAPIDES
      ====================================================== */}

      <section style={styles.quickSection}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              Ajouter rapidement un type de frais
            </h2>

            <p style={styles.sectionSubtitle}>
              Sélectionnez un type pour préremplir
              automatiquement le formulaire.
            </p>
          </div>
        </div>

        <div style={styles.quickGrid}>
          {TYPES_FRAIS.map((type) => (
            <button
              key={type.categorie}
              type="button"
              onClick={() =>
                ouvrirNouveau(
                  type.categorie,
                  type.nom,
                )
              }
              style={styles.quickCard}
            >
              <div style={styles.quickIcon}>
                {type.icon}
              </div>

              <div style={styles.quickContent}>
                <strong>
                  {type.nom}
                </strong>

                <span>
                  {type.description}
                </span>
              </div>

              <span style={styles.quickArrow}>
                →
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* ======================================================
          FILTRES
      ====================================================== */}

      <section style={styles.card}>
        <div style={styles.filterGrid}>
          <div style={styles.field}>
            <label style={styles.label}>
              Rechercher
            </label>

            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Nom, catégorie, niveau..."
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
                  event.target.value,
                )
              }
              style={styles.input}
            >
              <option value="Toutes">
                Toutes les catégories
              </option>

              {TYPES_FRAIS.map((type) => (
                <option
                  key={type.categorie}
                  value={type.categorie}
                >
                  {type.icon} {type.categorie}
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
                  event.target.value,
                )
              }
              style={styles.input}
            >
              <option value="Toutes">
                Toutes les devises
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
              Statut
            </label>

            <select
              value={filterStatut}
              onChange={(event) =>
                setFilterStatut(
                  event.target.value,
                )
              }
              style={styles.input}
            >
              <option value="Tous">
                Tous
              </option>

              <option value="Actifs">
                Actifs
              </option>

              <option value="Inactifs">
                Inactifs
              </option>
            </select>
          </div>
        </div>
      </section>

      {/* ======================================================
          TABLE
      ====================================================== */}

      <section style={styles.card}>
        <div style={styles.tableHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              Liste des frais
            </h2>

            <p style={styles.sectionSubtitle}>
              {fraisFiltres.length} frais affiché(s)
            </p>
          </div>
        </div>

        {fraisFiltres.length === 0 ? (
          <div style={styles.emptyBox}>
            <div style={styles.emptyIcon}>
              💰
            </div>

            <h3>
              Aucun frais trouvé
            </h3>

            <p>
              Ajoutez votre premier frais scolaire
              ou modifiez les filtres.
            </p>

            <button
              type="button"
              onClick={() => ouvrirNouveau()}
              style={{
                ...styles.primaryButton,
                background:
                  theme?.primary || "#2563eb",
              }}
            >
              ＋ Ajouter un frais
            </button>
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>
                    Frais
                  </th>

                  <th style={styles.th}>
                    Catégorie
                  </th>

                  <th style={styles.th}>
                    Période
                  </th>

                  <th style={styles.th}>
                    Niveau
                  </th>

                  <th style={styles.th}>
                    Montant
                  </th>

                  <th style={styles.th}>
                    Obligatoire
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
                {fraisFiltres.map((item) => (
                  <tr key={item.id}>
                    <td style={styles.td}>
                      <div style={styles.nameCell}>
                        <div
                          style={
                            styles.categoryIcon
                          }
                        >
                          {obtenirIconeCategorie(
                            item.categorie,
                          )}
                        </div>

                        <div>
                          <strong>
                            {item.nom}
                          </strong>

                          <small>
                            {item.niveau
                              ? `Niveau : ${item.niveau}`
                              : "Tous les niveaux"}
                          </small>
                        </div>
                      </div>
                    </td>

                    <td style={styles.td}>
                      <span
                        style={
                          styles.categoryBadge
                        }
                      >
                        {item.categorie}
                      </span>
                    </td>

                    <td style={styles.td}>
                      {item.periode ||
                        "Toute l'année"}
                    </td>

                    <td style={styles.td}>
                      {item.niveau ||
                        "Tous les niveaux"}
                    </td>

                    <td style={styles.td}>
                      <strong>
                        {formaterMontant(
                          item.montant,
                          item.devise,
                        )}
                      </strong>
                    </td>

                    <td style={styles.td}>
                      {item.obligatoire ? (
                        <span
                          style={
                            styles.requiredBadge
                          }
                        >
                          Oui
                        </span>
                      ) : (
                        <span
                          style={
                            styles.optionalBadge
                          }
                        >
                          Non
                        </span>
                      )}
                    </td>

                    <td style={styles.td}>
                      <button
                        type="button"
                        onClick={() =>
                          changerStatut(item)
                        }
                        style={
                          item.actif
                            ? styles.activeBadge
                            : styles.inactiveBadge
                        }
                      >
                        {item.actif
                          ? "Actif"
                          : "Inactif"}
                      </button>
                    </td>

                    <td style={styles.td}>
                      <div
                        style={styles.actions}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            modifier(item)
                          }
                          style={
                            styles.editButton
                          }
                          title="Modifier"
                        >
                          ✏️
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            dupliquer(item)
                          }
                          style={
                            styles.copyButton
                          }
                          title="Dupliquer"
                        >
                          📋
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            supprimer(item)
                          }
                          style={
                            styles.deleteButton
                          }
                          title="Supprimer"
                        >
                          🗑️
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ======================================================
          MODAL FORMULAIRE
      ====================================================== */}

      {showForm && (
        <div
          style={styles.overlay}
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget
            ) {
              fermerFormulaire()
            }
          }}
        >
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <div>
                <div style={styles.modalIcon}>
                  {editingId ? "✏️" : "💰"}
                </div>

                <div>
                  <h2
                    style={styles.modalTitle}
                  >
                    {editingId
                      ? "Modifier le frais"
                      : "Ajouter un frais scolaire"}
                  </h2>

                  <p
                    style={
                      styles.modalSubtitle
                    }
                  >
                    Configurez les informations du
                    frais.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={fermerFormulaire}
                style={styles.closeButton}
              >
                ×
              </button>
            </div>

            <div style={styles.modalBody}>
              {/* TYPE */}

              <div style={styles.field}>
                <label style={styles.label}>
                  Type de frais *
                </label>

                <select
                  value={form.categorie}
                  onChange={(event) =>
                    choisirTypeFrais(
                      event.target.value,
                    )
                  }
                  style={styles.input}
                >
                  {TYPES_FRAIS.map((type) => (
                    <option
                      key={type.categorie}
                      value={type.categorie}
                    >
                      {type.icon} {type.nom}
                    </option>
                  ))}
                </select>
              </div>

              {/* NOM */}

              <div style={styles.field}>
                <label style={styles.label}>
                  Nom du frais *
                </label>

                <input
                  value={form.nom}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      nom: event.target.value,
                    })
                  }
                  placeholder="Ex. Minerval du mois de septembre"
                  style={styles.input}
                />

                <small
                  style={
                    styles.helpText
                  }
                >
                  Vous pouvez modifier le nom
                  proposé automatiquement.
                </small>
              </div>

              {/* MONTANT + DEVISE */}

              <div
                style={styles.twoColumns}
              >
                <div style={styles.field}>
                  <label
                    style={styles.label}
                  >
                    Montant *
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.montant}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        montant:
                          event.target.value,
                      })
                    }
                    placeholder="Ex. 50000"
                    style={styles.input}
                  />
                </div>

                <div style={styles.field}>
                  <label
                    style={styles.label}
                  >
                    Devise *
                  </label>

                  <select
                    value={form.devise}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        devise:
                          event.target.value,
                      })
                    }
                    style={styles.input}
                  >
                    {DEVISES.map(
                      (devise) => (
                        <option
                          key={devise}
                          value={devise}
                        >
                          {devise}
                        </option>
                      ),
                    )}
                  </select>
                </div>
              </div>

              {/* PERIODE + NIVEAU */}

              <div
                style={styles.twoColumns}
              >
                <div style={styles.field}>
                  <label
                    style={styles.label}
                  >
                    Période
                  </label>

                  <select
                    value={form.periode}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        periode:
                          event.target.value,
                      })
                    }
                    style={styles.input}
                  >
                    {PERIODES.map(
                      (periode) => (
                        <option
                          key={periode}
                          value={periode}
                        >
                          {periode}
                        </option>
                      ),
                    )}
                  </select>
                </div>

                <div style={styles.field}>
                  <label
                    style={styles.label}
                  >
                    Niveau concerné
                  </label>

                  <select
                    value={form.niveau}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        niveau:
                          event.target.value,
                      })
                    }
                    style={styles.input}
                  >
                    <option value="">
                      Tous les niveaux
                    </option>

                    {classes.map(
                      (classe) => (
                        <option
                          key={classe.id}
                          value={
                            classe.niveau ||
                            classe.nom
                          }
                        >
                          {classe.niveau ||
                            classe.nom}
                        </option>
                      ),
                    )}
                  </select>
                </div>
              </div>

              {/* OPTIONS */}

              <div style={styles.optionsBox}>
                <label
                  style={styles.checkboxRow}
                >
                  <input
                    type="checkbox"
                    checked={
                      form.obligatoire
                    }
                    onChange={(event) =>
                      setForm({
                        ...form,
                        obligatoire:
                          event.target
                            .checked,
                      })
                    }
                  />

                  <span>
                    <strong>
                      Frais obligatoire
                    </strong>

                    <small>
                      Ce frais doit être payé
                      par l'élève.
                    </small>
                  </span>
                </label>

                <label
                  style={styles.checkboxRow}
                >
                  <input
                    type="checkbox"
                    checked={form.actif}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        actif:
                          event.target.checked,
                      })
                    }
                  />

                  <span>
                    <strong>
                      Frais actif
                    </strong>

                    <small>
                      Il sera disponible dans
                      le module Paiements.
                    </small>
                  </span>
                </label>
              </div>

              {/* APERÇU */}

              {form.montant && (
                <div
                  style={styles.previewBox}
                >
                  <div
                    style={
                      styles.previewIcon
                    }
                  >
                    {obtenirIconeCategorie(
                      form.categorie,
                    )}
                  </div>

                  <div>
                    <strong>
                      {form.nom ||
                        "Nouveau frais"}
                    </strong>

                    <span>
                      {form.categorie} •{" "}
                      {form.periode}
                    </span>

                    <b>
                      {formaterMontant(
                        Number(
                          form.montant,
                        ),
                        form.devise,
                      )}
                    </b>
                  </div>
                </div>
              )}
            </div>

            {/* MODAL FOOTER */}

            <div style={styles.modalFooter}>
              <button
                type="button"
                onClick={fermerFormulaire}
                disabled={saving}
                style={
                  styles.secondaryButton
                }
              >
                Annuler
              </button>

              <button
                type="button"
                onClick={enregistrer}
                disabled={saving}
                style={{
                  ...styles.primaryButton,
                  background:
                    theme?.primary ||
                    "#2563eb",
                  opacity: saving ? 0.7 : 1,
                }}
              >
                {saving
                  ? "Enregistrement..."
                  : editingId
                    ? "💾 Enregistrer les modifications"
                    : "＋ Ajouter le frais"}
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
  title,
  value,
  description,
}: {
  icon: string
  title: string
  value: string
  description: string
}) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statIcon}>
        {icon}
      </div>

      <div>
        <div style={styles.statTitle}>
          {title}
        </div>

        <div style={styles.statValue}>
          {value}
        </div>

        <div style={styles.statDescription}>
          {description}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<
  string,
  React.CSSProperties
> = {
  page: {
    minHeight: "100%",
    background:
      "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
    padding: "24px",
    color: "#172033",
    boxSizing: "border-box",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 20,
    padding: "20px 22px",
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderLeft: "5px solid",
    borderRadius: 18,
    marginBottom: 20,
    boxShadow:
      "0 8px 24px rgba(15, 23, 42, 0.06)",
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: 18,
  },

  backButton: {
    border: "1px solid #e2e8f0",
    background: "#ffffff",
    color: "#334155",
    padding: "10px 14px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 700,
  },

  breadcrumb: {
    color: "#64748b",
    fontSize: 13,
    marginBottom: 4,
  },

  title: {
    margin: 0,
    fontSize: 27,
    fontWeight: 800,
  },

  subtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: 14,
  },

  primaryButton: {
    border: "none",
    color: "#ffffff",
    padding: "12px 17px",
    borderRadius: 11,
    cursor: "pointer",
    fontWeight: 800,
    fontSize: 14,
    boxShadow:
      "0 5px 14px rgba(37, 99, 235, 0.20)",
  },

  secondaryButton: {
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#334155",
    padding: "12px 17px",
    borderRadius: 11,
    cursor: "pointer",
    fontWeight: 700,
  },

  errorBox: {
    display: "flex",
    gap: 12,
    alignItems: "flex-start",
    padding: 14,
    marginBottom: 16,
    background: "#fff1f2",
    border: "1px solid #fecdd3",
    color: "#9f1239",
    borderRadius: 12,
  },

  successBox: {
    display: "flex",
    gap: 12,
    alignItems: "flex-start",
    padding: 14,
    marginBottom: 16,
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#166534",
    borderRadius: 12,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(210px, 1fr))",
    gap: 15,
    marginBottom: 20,
  },

  statCard: {
    display: "flex",
    alignItems: "center",
    gap: 14,
    padding: 18,
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 16,
    boxShadow:
      "0 5px 18px rgba(15, 23, 42, 0.05)",
  },

  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 13,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#eff6ff",
    fontSize: 23,
    flexShrink: 0,
  },

  statTitle: {
    fontSize: 12,
    color: "#64748b",
    fontWeight: 700,
  },

  statValue: {
    marginTop: 3,
    fontSize: 20,
    fontWeight: 850,
    color: "#172033",
  },

  statDescription: {
    marginTop: 2,
    fontSize: 11,
    color: "#94a3b8",
  },

  quickSection: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 18,
    padding: 20,
    marginBottom: 20,
    boxShadow:
      "0 5px 18px rgba(15, 23, 42, 0.05)",
  },

  sectionHeader: {
    marginBottom: 16,
  },

  sectionTitle: {
    margin: 0,
    fontSize: 18,
    fontWeight: 800,
  },

  sectionSubtitle: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: 13,
  },

  quickGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 10,
  },

  quickCard: {
    display: "flex",
    alignItems: "center",
    gap: 11,
    textAlign: "left",
    border: "1px solid #e2e8f0",
    background: "#f8fafc",
    borderRadius: 13,
    padding: 12,
    cursor: "pointer",
    color: "#172033",
  },

  quickIcon: {
    width: 42,
    height: 42,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    background: "#ffffff",
    fontSize: 21,
    flexShrink: 0,
  },

  quickContent: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
    flex: 1,
  },

  quickArrow: {
    color: "#64748b",
    fontSize: 18,
  },

  card: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 18,
    padding: 20,
    marginBottom: 20,
    boxShadow:
      "0 5px 18px rgba(15, 23, 42, 0.05)",
  },

  filterGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(200px, 1fr))",
    gap: 14,
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
  },

  label: {
    fontSize: 13,
    fontWeight: 750,
    color: "#334155",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#172033",
    borderRadius: 10,
    padding: "11px 12px",
    fontSize: 14,
    outline: "none",
  },

  helpText: {
    color: "#94a3b8",
    fontSize: 11,
  },

  tableHeader: {
    display: "flex",
    justifyContent: "space-between",
    marginBottom: 16,
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 1050,
  },

  th: {
    textAlign: "left",
    padding: "12px 10px",
    background: "#f8fafc",
    color: "#475569",
    fontSize: 12,
    fontWeight: 800,
    borderBottom: "1px solid #e2e8f0",
    whiteSpace: "nowrap",
  },

  td: {
    padding: "13px 10px",
    borderBottom: "1px solid #f1f5f9",
    fontSize: 13,
    verticalAlign: "middle",
  },

  nameCell: {
    display: "flex",
    alignItems: "center",
    gap: 10,
  },

  nameCellSmall: {},

  nameCellStrong: {},

  categoryIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 18,
    flexShrink: 0,
  },

  categoryBadge: {
    display: "inline-flex",
    padding: "5px 9px",
    borderRadius: 999,
    background: "#f1f5f9",
    color: "#475569",
    fontSize: 11,
    fontWeight: 750,
  },

  requiredBadge: {
    display: "inline-flex",
    padding: "5px 9px",
    borderRadius: 999,
    background: "#fff7ed",
    color: "#c2410c",
    fontSize: 11,
    fontWeight: 750,
  },

  optionalBadge: {
    display: "inline-flex",
    padding: "5px 9px",
    borderRadius: 999,
    background: "#f1f5f9",
    color: "#64748b",
    fontSize: 11,
    fontWeight: 750,
  },

  activeBadge: {
    border: "none",
    padding: "5px 9px",
    borderRadius: 999,
    background: "#dcfce7",
    color: "#166534",
    fontSize: 11,
    fontWeight: 800,
    cursor: "pointer",
  },

  inactiveBadge: {
    border: "none",
    padding: "5px 9px",
    borderRadius: 999,
    background: "#fee2e2",
    color: "#991b1b",
    fontSize: 11,
    fontWeight: 800,
    cursor: "pointer",
  },

  actions: {
    display: "flex",
    gap: 6,
  },

  editButton: {
    border: "1px solid #bfdbfe",
    background: "#eff6ff",
    borderRadius: 8,
    padding: "7px 9px",
    cursor: "pointer",
  },

  copyButton: {
    border: "1px solid #ddd6fe",
    background: "#f5f3ff",
    borderRadius: 8,
    padding: "7px 9px",
    cursor: "pointer",
  },

  deleteButton: {
    border: "1px solid #fecdd3",
    background: "#fff1f2",
    borderRadius: 8,
    padding: "7px 9px",
    cursor: "pointer",
  },

  emptyBox: {
    textAlign: "center",
    padding: "55px 20px",
    color: "#64748b",
  },

  emptyIcon: {
    fontSize: 45,
    marginBottom: 10,
  },

  overlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    background:
      "rgba(15, 23, 42, 0.58)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },

  modal: {
    width: "100%",
    maxWidth: 700,
    maxHeight: "92vh",
    overflow: "auto",
    background: "#ffffff",
    borderRadius: 20,
    boxShadow:
      "0 30px 80px rgba(15, 23, 42, 0.25)",
  },

  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 15,
    padding: 22,
    borderBottom: "1px solid #e2e8f0",
  },

  modalIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 21,
    marginBottom: 9,
  },

  modalTitle: {
    margin: 0,
    fontSize: 20,
    fontWeight: 850,
  },

  modalSubtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: 13,
  },

  closeButton: {
    width: 36,
    height: 36,
    border: "none",
    background: "#f1f5f9",
    borderRadius: 9,
    fontSize: 25,
    lineHeight: 1,
    cursor: "pointer",
    color: "#475569",
  },

  modalBody: {
    padding: 22,
    display: "flex",
    flexDirection: "column",
    gap: 17,
  },

  twoColumns: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: 14,
  },

  optionsBox: {
    display: "grid",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
  },

  checkboxRow: {
    display: "flex",
    alignItems: "flex-start",
    gap: 10,
    cursor: "pointer",
    color: "#334155",
  },

  previewBox: {
    display: "flex",
    alignItems: "center",
    gap: 13,
    padding: 14,
    borderRadius: 13,
    background:
      "linear-gradient(135deg, #eff6ff, #f8fafc)",
    border: "1px solid #bfdbfe",
  },

  previewIcon: {
    width: 45,
    height: 45,
    borderRadius: 11,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#ffffff",
    fontSize: 21,
  },

  modalFooter: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    padding: 20,
    borderTop: "1px solid #e2e8f0",
  },

  loadingBox: {
    minHeight: "70vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
  },

  loadingIcon: {
    fontSize: 45,
    marginBottom: 12,
  },

  loadingTitle: {
    margin: 0,
    fontSize: 21,
  },

  loadingText: {
    color: "#64748b",
  },
}

// ============================================================
// RESPONSIVE
// ============================================================

if (
  typeof document !== "undefined"
) {
  const styleId =
    "frais-scolaires-responsive"

  if (
    !document.getElementById(styleId)
  ) {
    const style =
      document.createElement("style")

    style.id = styleId

    style.textContent = `
      @media (max-width: 800px) {
        .frais-scolaires-page {
          padding: 14px !important;
        }
      }

      @media (max-width: 700px) {
        .frais-scolaires-two-columns {
          grid-template-columns: 1fr !important;
        }
      }
    `

    document.head.appendChild(style)
  }
}