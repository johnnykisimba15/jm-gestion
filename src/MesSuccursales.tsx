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

interface MesSuccursalesProps {
  establishmentId: string
  onBack: () => void
}

interface Succursale {
  id: string
  establishment_id: string
  nom: string
  code: string | null
  ville: string | null
  adresse: string | null
  telephone: string | null
  email: string | null
  responsable: string | null
  description: string | null
  actif: boolean
  created_at?: string
  updated_at?: string
}

interface SuccursaleForm {
  nom: string
  code: string
  ville: string
  adresse: string
  telephone: string
  email: string
  responsable: string
  description: string
  actif: boolean
}

// ============================================================
// FORMULAIRE INITIAL
// ============================================================

const formulaireInitial: SuccursaleForm = {
  nom: "",
  code: "",
  ville: "",
  adresse: "",
  telephone: "",
  email: "",
  responsable: "",
  description: "",
  actif: true,
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function MesSuccursales({
  establishmentId,
  onBack,
}: MesSuccursalesProps) {
  const [succursales, setSuccursales] = useState<
    Succursale[]
  >([])

  const [loading, setLoading] = useState(true)

  const [saving, setSaving] = useState(false)

  const [showModal, setShowModal] = useState(false)

  const [editingId, setEditingId] = useState<
    string | null
  >(null)

  const [formulaire, setFormulaire] =
    useState<SuccursaleForm>(
      formulaireInitial,
    )

  const [recherche, setRecherche] =
    useState("")

  const [filtreStatut, setFiltreStatut] =
    useState<"toutes" | "actives" | "inactives">(
      "toutes",
    )

  const [error, setError] = useState("")

  const [message, setMessage] = useState("")

  const [suppressionId, setSuppressionId] =
    useState<string | null>(null)

  // ==========================================================
  // CHARGER LES SUCCURSALES
  // ==========================================================

  async function chargerSuccursales() {
    setLoading(true)
    setError("")

    try {
      const { data, error: supabaseError } =
        await supabase
          .from("succursales")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("created_at", {
            ascending: false,
          })

      if (supabaseError) {
        throw supabaseError
      }

      setSuccursales(
        (data || []) as Succursale[],
      )
    } catch (err) {
      console.error(
        "Erreur chargement succursales :",
        err,
      )

      setError(
        "Impossible de charger les succursales.",
      )
    } finally {
      setLoading(false)
    }
  }

  // ==========================================================
  // INITIALISATION
  // ==========================================================

  useEffect(() => {
    chargerSuccursales()
  }, [establishmentId])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const succursalesFiltrees = useMemo(() => {
    const texte = recherche
      .trim()
      .toLowerCase()

    return succursales.filter(
      (succursale) => {
        const correspondRecherche =
          !texte ||
          [
            succursale.nom,
            succursale.code,
            succursale.ville,
            succursale.adresse,
            succursale.telephone,
            succursale.email,
            succursale.responsable,
          ]
            .filter(Boolean)
            .some((valeur) =>
              String(valeur)
                .toLowerCase()
                .includes(texte),
            )

        const correspondStatut =
          filtreStatut === "toutes" ||
          (filtreStatut === "actives" &&
            succursale.actif) ||
          (filtreStatut === "inactives" &&
            !succursale.actif)

        return (
          correspondRecherche &&
          correspondStatut
        )
      },
    )
  }, [
    succursales,
    recherche,
    filtreStatut,
  ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const total = succursales.length

  const actives = succursales.filter(
    (item) => item.actif,
  ).length

  const inactives = succursales.filter(
    (item) => !item.actif,
  ).length

  // ==========================================================
  // MODIFIER LE FORMULAIRE
  // ==========================================================

  function modifierChamp(
    champ: keyof SuccursaleForm,
    valeur: string | boolean,
  ) {
    setFormulaire((ancien) => ({
      ...ancien,
      [champ]: valeur,
    }))

    setError("")
    setMessage("")
  }

  // ==========================================================
  // OUVRIR AJOUT
  // ==========================================================

  function ouvrirAjout() {
    setEditingId(null)

    setFormulaire(
      formulaireInitial,
    )

    setError("")
    setMessage("")

    setShowModal(true)
  }

  // ==========================================================
  // OUVRIR MODIFICATION
  // ==========================================================

  function ouvrirModification(
    succursale: Succursale,
  ) {
    setEditingId(succursale.id)

    setFormulaire({
      nom: succursale.nom || "",
      code: succursale.code || "",
      ville: succursale.ville || "",
      adresse: succursale.adresse || "",
      telephone:
        succursale.telephone || "",
      email: succursale.email || "",
      responsable:
        succursale.responsable || "",
      description:
        succursale.description || "",
      actif: succursale.actif,
    })

    setError("")
    setMessage("")

    setShowModal(true)
  }

  // ==========================================================
  // FERMER MODAL
  // ==========================================================

  function fermerModal() {
    if (saving) {
      return
    }

    setShowModal(false)
    setEditingId(null)
    setFormulaire(
      formulaireInitial,
    )
    setError("")
  }

  // ==========================================================
  // ENREGISTRER
  // ==========================================================

  async function enregistrer(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    setError("")
    setMessage("")

    const nom = formulaire.nom.trim()

    if (!nom) {
      setError(
        "Le nom de la succursale est obligatoire.",
      )
      return
    }

    setSaving(true)

    try {
      const donnees = {
        establishment_id:
          establishmentId,

        nom,

        code:
          formulaire.code.trim() ||
          null,

        ville:
          formulaire.ville.trim() ||
          null,

        adresse:
          formulaire.adresse.trim() ||
          null,

        telephone:
          formulaire.telephone.trim() ||
          null,

        email:
          formulaire.email.trim() ||
          null,

        responsable:
          formulaire.responsable.trim() ||
          null,

        description:
          formulaire.description.trim() ||
          null,

        actif: formulaire.actif,

        updated_at:
          new Date().toISOString(),
      }

      if (editingId) {
        const { error: updateError } =
          await supabase
            .from("succursales")
            .update(donnees)
            .eq("id", editingId)
            .eq(
              "establishment_id",
              establishmentId,
            )

        if (updateError) {
          throw updateError
        }

        setMessage(
          "La succursale a été modifiée avec succès.",
        )
      } else {
        const { error: insertError } =
          await supabase
            .from("succursales")
            .insert(donnees)

        if (insertError) {
          throw insertError
        }

        setMessage(
          "La succursale a été ajoutée avec succès.",
        )
      }

      setShowModal(false)
      setEditingId(null)
      setFormulaire(
        formulaireInitial,
      )

      await chargerSuccursales()
    } catch (err) {
      console.error(
        "Erreur enregistrement succursale :",
        err,
      )

      setError(
        "Impossible d'enregistrer la succursale. Vérifiez la connexion à Supabase.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // ACTIVER / DÉSACTIVER
  // ==========================================================

  async function changerStatut(
    succursale: Succursale,
  ) {
    setError("")
    setMessage("")

    try {
      const nouveauStatut =
        !succursale.actif

      const { error: updateError } =
        await supabase
          .from("succursales")
          .update({
            actif: nouveauStatut,
            updated_at:
              new Date().toISOString(),
          })
          .eq("id", succursale.id)
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (updateError) {
        throw updateError
      }

      setSuccursales((ancien) =>
        ancien.map((item) =>
          item.id === succursale.id
            ? {
                ...item,
                actif: nouveauStatut,
              }
            : item,
        ),
      )

      setMessage(
        nouveauStatut
          ? "La succursale a été activée."
          : "La succursale a été désactivée.",
      )
    } catch (err) {
      console.error(
        "Erreur changement statut :",
        err,
      )

      setError(
        "Impossible de modifier le statut de la succursale.",
      )
    }
  }

  // ==========================================================
  // SUPPRESSION
  // ==========================================================

  async function supprimer(
    succursale: Succursale,
  ) {
    setError("")
    setMessage("")

    const confirmation =
      window.confirm(
        `Voulez-vous vraiment supprimer la succursale "${succursale.nom}" ?\n\nCette action est définitive.`,
      )

    if (!confirmation) {
      return
    }

    setSuppressionId(
      succursale.id,
    )

    try {
      const { error: deleteError } =
        await supabase
          .from("succursales")
          .delete()
          .eq("id", succursale.id)
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (deleteError) {
        throw deleteError
      }

      setSuccursales((ancien) =>
        ancien.filter(
          (item) =>
            item.id !== succursale.id,
        ),
      )

      setMessage(
        "La succursale a été supprimée.",
      )
    } catch (err) {
      console.error(
        "Erreur suppression succursale :",
        err,
      )

      setError(
        "Impossible de supprimer cette succursale.",
      )
    } finally {
      setSuppressionId(null)
    }
  }

  // ==========================================================
  // AFFICHAGE CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loading}>
          <div style={styles.loadingIcon}>
            🏢
          </div>

          <h2 style={styles.loadingTitle}>
            Chargement des succursales...
          </h2>

          <p style={styles.loadingText}>
            Nous récupérons les informations.
          </p>
        </div>
      </div>
    )
  }

  // ==========================================================
  // AFFICHAGE PRINCIPAL
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* ======================================================
          HEADER
      ====================================================== */}

      <div style={styles.header}>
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
              COMPTE & ABONNEMENT
            </div>

            <h1 style={styles.headerTitle}>
              🏢 Mes succursales
            </h1>

            <p style={styles.headerSubtitle}>
              Gérez les différents établissements
              ou points d’activité liés à votre
              compte.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={ouvrirAjout}
          style={styles.addButtonHeader}
        >
          ＋ Nouvelle succursale
        </button>
      </div>

      {/* ======================================================
          MESSAGES
      ====================================================== */}

      {message && (
        <div style={styles.successBox}>
          <span style={styles.messageIcon}>
            ✅
          </span>

          <span>{message}</span>
        </div>
      )}

      {error && (
        <div style={styles.errorBox}>
          <span style={styles.messageIcon}>
            ⚠️
          </span>

          <span>{error}</span>
        </div>
      )}

      {/* ======================================================
          STATISTIQUES
      ====================================================== */}

      <div style={styles.statsGrid}>
        <StatCard
          icon="🏢"
          title="Total"
          value={total}
          description="Succursales enregistrées"
        />

        <StatCard
          icon="🟢"
          title="Actives"
          value={actives}
          description="Succursales opérationnelles"
        />

        <StatCard
          icon="🔴"
          title="Inactives"
          value={inactives}
          description="Succursales désactivées"
        />
      </div>

      {/* ======================================================
          BARRE DE RECHERCHE
      ====================================================== */}

      <div style={styles.toolbar}>
        <div style={styles.searchWrapper}>
          <span style={styles.searchIcon}>
            🔎
          </span>

          <input
            type="text"
            value={recherche}
            onChange={(event) =>
              setRecherche(
                event.target.value,
              )
            }
            placeholder="Rechercher une succursale, ville, responsable..."
            style={styles.searchInput}
          />

          {recherche && (
            <button
              type="button"
              onClick={() =>
                setRecherche("")
              }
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
              setFiltreStatut("toutes")
            }
            style={{
              ...styles.filterButton,
              ...(filtreStatut ===
              "toutes"
                ? styles.filterButtonActive
                : {}),
            }}
          >
            Toutes
          </button>

          <button
            type="button"
            onClick={() =>
              setFiltreStatut("actives")
            }
            style={{
              ...styles.filterButton,
              ...(filtreStatut ===
              "actives"
                ? styles.filterButtonActive
                : {}),
            }}
          >
            🟢 Actives
          </button>

          <button
            type="button"
            onClick={() =>
              setFiltreStatut("inactives")
            }
            style={{
              ...styles.filterButton,
              ...(filtreStatut ===
              "inactives"
                ? styles.filterButtonActive
                : {}),
            }}
          >
            🔴 Inactives
          </button>
        </div>
      </div>

      {/* ======================================================
          LISTE
      ====================================================== */}

      {succursalesFiltrees.length === 0 ? (
        <div style={styles.emptyState}>
          <div style={styles.emptyIcon}>
            {succursales.length === 0
              ? "🏢"
              : "🔎"}
          </div>

          <h2 style={styles.emptyTitle}>
            {succursales.length === 0
              ? "Aucune succursale"
              : "Aucun résultat"}
          </h2>

          <p style={styles.emptyText}>
            {succursales.length === 0
              ? "Commencez par ajouter votre première succursale."
              : "Aucune succursale ne correspond à votre recherche."}
          </p>

          {succursales.length === 0 && (
            <button
              type="button"
              onClick={ouvrirAjout}
              style={styles.emptyButton}
            >
              ＋ Ajouter une succursale
            </button>
          )}
        </div>
      ) : (
        <div style={styles.cardsGrid}>
          {succursalesFiltrees.map(
            (succursale) => (
              <SuccursaleCard
                key={succursale.id}
                succursale={
                  succursale
                }
                onEdit={() =>
                  ouvrirModification(
                    succursale,
                  )
                }
                onToggle={() =>
                  changerStatut(
                    succursale,
                  )
                }
                onDelete={() =>
                  supprimer(
                    succursale,
                  )
                }
                deleting={
                  suppressionId ===
                  succursale.id
                }
              />
            ),
          )}
        </div>
      )}

      {/* ======================================================
          PIED DE PAGE
      ====================================================== */}

      <div style={styles.footerNote}>
        <span>🔐</span>

        <span>
          Les succursales sont rattachées à
          votre établissement principal.
        </span>
      </div>

      {/* ======================================================
          MODAL
      ====================================================== */}

      {showModal && (
        <div
          style={styles.modalOverlay}
          onMouseDown={(event) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              fermerModal()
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
                  GESTION DES SUCCURSALES
                </div>

                <h2
                  style={
                    styles.modalTitle
                  }
                >
                  {editingId
                    ? "Modifier la succursale"
                    : "Nouvelle succursale"}
                </h2>

                <p
                  style={
                    styles.modalSubtitle
                  }
                >
                  Renseignez les informations
                  de la succursale.
                </p>
              </div>

              <button
                type="button"
                onClick={fermerModal}
                disabled={saving}
                style={
                  styles.closeButton
                }
              >
                ×
              </button>
            </div>

            <form
              onSubmit={enregistrer}
            >
              <div
                style={
                  styles.modalBody
                }
              >
                <div
                  style={
                    styles.fieldsGrid
                  }
                >
                  <Field
                    label="Nom de la succursale"
                    required
                    value={
                      formulaire.nom
                    }
                    placeholder="Ex. JM Gestion Likasi"
                    onChange={(
                      value,
                    ) =>
                      modifierChamp(
                        "nom",
                        value,
                      )
                    }
                  />

                  <Field
                    label="Code"
                    value={
                      formulaire.code
                    }
                    placeholder="Ex. JM-LKS-01"
                    onChange={(
                      value,
                    ) =>
                      modifierChamp(
                        "code",
                        value,
                      )
                    }
                  />

                  <Field
                    label="Ville"
                    value={
                      formulaire.ville
                    }
                    placeholder="Ex. Likasi"
                    onChange={(
                      value,
                    ) =>
                      modifierChamp(
                        "ville",
                        value,
                      )
                    }
                  />

                  <Field
                    label="Adresse"
                    value={
                      formulaire.adresse
                    }
                    placeholder="Adresse complète"
                    onChange={(
                      value,
                    ) =>
                      modifierChamp(
                        "adresse",
                        value,
                      )
                    }
                  />

                  <Field
                    label="Téléphone"
                    value={
                      formulaire.telephone
                    }
                    placeholder="+243 ..."
                    onChange={(
                      value,
                    ) =>
                      modifierChamp(
                        "telephone",
                        value,
                      )
                    }
                  />

                  <Field
                    label="E-mail"
                    type="email"
                    value={
                      formulaire.email
                    }
                    placeholder="contact@..."
                    onChange={(
                      value,
                    ) =>
                      modifierChamp(
                        "email",
                        value,
                      )
                    }
                  />

                  <Field
                    label="Responsable"
                    value={
                      formulaire.responsable
                    }
                    placeholder="Nom du responsable"
                    onChange={(
                      value,
                    ) =>
                      modifierChamp(
                        "responsable",
                        value,
                      )
                    }
                  />
                </div>

                <div
                  style={
                    styles.fieldFull
                  }
                >
                  <label
                    style={
                      styles.label
                    }
                  >
                    Description
                  </label>

                  <textarea
                    value={
                      formulaire.description
                    }
                    onChange={(event) =>
                      modifierChamp(
                        "description",
                        event.target
                          .value,
                      )
                    }
                    placeholder="Description ou informations complémentaires..."
                    rows={4}
                    style={
                      styles.textarea
                    }
                  />
                </div>

                <label
                  style={
                    styles.checkboxRow
                  }
                >
                  <input
                    type="checkbox"
                    checked={
                      formulaire.actif
                    }
                    onChange={(event) =>
                      modifierChamp(
                        "actif",
                        event.target
                          .checked,
                      )
                    }
                  />

                  <span>
                    <strong>
                      Succursale active
                    </strong>

                    <small>
                      La succursale est
                      actuellement
                      opérationnelle.
                    </small>
                  </span>
                </label>

                {error && (
                  <div
                    style={
                      styles.modalError
                    }
                  >
                    ⚠️ {error}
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
                  onClick={
                    fermerModal
                  }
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
                  style={{
                    ...styles.saveButton,
                    ...(saving
                      ? styles.buttonDisabled
                      : {}),
                  }}
                >
                  {saving
                    ? "⟳ Enregistrement..."
                    : editingId
                      ? "💾 Enregistrer"
                      : "＋ Ajouter la succursale"}
                </button>
              </div>
            </form>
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
  value: number
  description: string
}) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statIcon}>
        {icon}
      </div>

      <div style={styles.statContent}>
        <div style={styles.statTitle}>
          {title}
        </div>

        <div style={styles.statValue}>
          {value}
        </div>

        <div
          style={
            styles.statDescription
          }
        >
          {description}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// CARTE SUCCURSALE
// ============================================================

function SuccursaleCard({
  succursale,
  onEdit,
  onToggle,
  onDelete,
  deleting,
}: {
  succursale: Succursale
  onEdit: () => void
  onToggle: () => void
  onDelete: () => void
  deleting: boolean
}) {
  return (
    <div
      style={{
        ...styles.succursaleCard,
        ...(succursale.actif
          ? {}
          : styles.succursaleCardInactive),
      }}
    >
      {/* En-tête */}

      <div style={styles.succursaleHeader}>
        <div
          style={
            styles.succursaleIcon
          }
        >
          🏢
        </div>

        <div
          style={
            styles.succursaleTitleBlock
          }
        >
          <div
            style={
              styles.succursaleName
            }
          >
            {succursale.nom}
          </div>

          {succursale.code && (
            <div
              style={
                styles.succursaleCode
              }
            >
              {succursale.code}
            </div>
          )}
        </div>

        <span
          style={{
            ...styles.statusBadge,
            ...(succursale.actif
              ? styles.statusActive
              : styles.statusInactive),
          }}
        >
          {succursale.actif
            ? "● Active"
            : "● Inactive"}
        </span>
      </div>

      {/* Informations */}

      <div style={styles.infoList}>
        {succursale.ville && (
          <InfoLine
            icon="📍"
            label="Ville"
            value={
              succursale.ville
            }
          />
        )}

        {succursale.adresse && (
          <InfoLine
            icon="🏠"
            label="Adresse"
            value={
              succursale.adresse
            }
          />
        )}

        {succursale.telephone && (
          <InfoLine
            icon="📞"
            label="Téléphone"
            value={
              succursale.telephone
            }
          />
        )}

        {succursale.email && (
          <InfoLine
            icon="✉️"
            label="E-mail"
            value={
              succursale.email
            }
          />
        )}

        {succursale.responsable && (
          <InfoLine
            icon="👤"
            label="Responsable"
            value={
              succursale.responsable
            }
          />
        )}
      </div>

      {succursale.description && (
        <div
          style={
            styles.descriptionBox
          }
        >
          {succursale.description}
        </div>
      )}

      {/* Actions */}

      <div style={styles.cardActions}>
        <button
          type="button"
          onClick={onEdit}
          style={styles.editButton}
        >
          ✏️ Modifier
        </button>

        <button
          type="button"
          onClick={onToggle}
          style={
            succursale.actif
              ? styles.deactivateButton
              : styles.activateButton
          }
        >
          {succursale.actif
            ? "⏸ Désactiver"
            : "▶ Activer"}
        </button>

        <button
          type="button"
          onClick={onDelete}
          disabled={deleting}
          style={styles.deleteButton}
        >
          {deleting
            ? "..."
            : "🗑 Supprimer"}
        </button>
      </div>
    </div>
  )
}

// ============================================================
// LIGNE INFORMATION
// ============================================================

function InfoLine({
  icon,
  label,
  value,
}: {
  icon: string
  label: string
  value: string
}) {
  return (
    <div style={styles.infoLine}>
      <span style={styles.infoLineIcon}>
        {icon}
      </span>

      <div style={styles.infoLineContent}>
        <span
          style={
            styles.infoLineLabel
          }
        >
          {label}
        </span>

        <span
          style={
            styles.infoLineValue
          }
        >
          {value}
        </span>
      </div>
    </div>
  )
}

// ============================================================
// CHAMP
// ============================================================

function Field({
  label,
  value,
  onChange,
  placeholder,
  required = false,
  type = "text",
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  required?: boolean
  type?: string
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
        type={type}
        value={value}
        required={required}
        placeholder={placeholder}
        onChange={(event) =>
          onChange(
            event.target.value,
          )
        }
        style={styles.input}
      />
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
    padding: "24px",
    boxSizing: "border-box",
    background:
      "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
  },

  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "20px",
    padding: "26px",
    marginBottom: "20px",
    borderRadius: "22px",
    background:
      "linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)",
    color: "#ffffff",
    boxShadow:
      "0 14px 35px rgba(15, 23, 42, 0.18)",
  },

  headerLeft: {
    display: "flex",
    alignItems: "flex-start",
    gap: "18px",
    minWidth: 0,
  },

  backButton: {
    border:
      "1px solid rgba(255,255,255,0.25)",
    background:
      "rgba(255,255,255,0.10)",
    color: "#ffffff",
    borderRadius: "11px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  eyebrow: {
    fontSize: "11px",
    letterSpacing: "1.7px",
    fontWeight: 900,
    opacity: 0.7,
    marginBottom: "5px",
  },

  headerTitle: {
    margin: 0,
    fontSize: "28px",
    lineHeight: 1.2,
  },

  headerSubtitle: {
    margin: "7px 0 0",
    color:
      "rgba(255,255,255,0.75)",
    fontSize: "13px",
    lineHeight: 1.5,
  },

  addButtonHeader: {
    border: "none",
    background: "#ffffff",
    color: "#1d4ed8",
    borderRadius: "12px",
    padding: "12px 17px",
    cursor: "pointer",
    fontWeight: 900,
    whiteSpace: "nowrap",
  },

  successBox: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "14px 16px",
    marginBottom: "18px",
    borderRadius: "14px",
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#166534",
    fontSize: "13px",
    fontWeight: 700,
  },

  errorBox: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "14px 16px",
    marginBottom: "18px",
    borderRadius: "14px",
    background: "#fff7ed",
    border: "1px solid #fed7aa",
    color: "#9a3412",
    fontSize: "13px",
    fontWeight: 700,
  },

  messageIcon: {
    fontSize: "19px",
    flexShrink: 0,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(3, minmax(0, 1fr))",
    gap: "16px",
    marginBottom: "18px",
  },

  statCard: {
    display: "flex",
    alignItems: "center",
    gap: "15px",
    padding: "20px",
    borderRadius: "18px",
    background: "#ffffff",
    border:
      "1px solid #e2e8f0",
    boxShadow:
      "0 6px 18px rgba(15, 23, 42, 0.05)",
  },

  statIcon: {
    width: "52px",
    height: "52px",
    borderRadius: "15px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#eff6ff",
    fontSize: "24px",
    flexShrink: 0,
  },

  statContent: {
    minWidth: 0,
  },

  statTitle: {
    color: "#64748b",
    fontSize: "12px",
    fontWeight: 800,
  },

  statValue: {
    marginTop: "2px",
    color: "#0f172a",
    fontSize: "28px",
    fontWeight: 900,
  },

  statDescription: {
    color: "#94a3b8",
    fontSize: "10px",
  },

  toolbar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "15px",
    marginBottom: "18px",
    padding: "15px",
    borderRadius: "16px",
    background: "#ffffff",
    border:
      "1px solid #e2e8f0",
  },

  searchWrapper: {
    position: "relative",
    flex: 1,
    minWidth: 0,
  },

  searchIcon: {
    position: "absolute",
    left: "13px",
    top: "50%",
    transform: "translateY(-50%)",
    fontSize: "15px",
    pointerEvents: "none",
  },

  searchInput: {
    width: "100%",
    minHeight: "43px",
    boxSizing: "border-box",
    padding:
      "10px 38px 10px 38px",
    border:
      "1px solid #cbd5e1",
    borderRadius: "11px",
    outline: "none",
    fontSize: "12px",
    color: "#0f172a",
    background: "#ffffff",
  },

  clearSearch: {
    position: "absolute",
    right: "9px",
    top: "50%",
    transform: "translateY(-50%)",
    width: "25px",
    height: "25px",
    border: "none",
    borderRadius: "50%",
    background: "#e2e8f0",
    color: "#475569",
    cursor: "pointer",
    fontSize: "17px",
    lineHeight: 1,
  },

  filterGroup: {
    display: "flex",
    gap: "7px",
    flexWrap: "wrap",
  },

  filterButton: {
    border:
      "1px solid #e2e8f0",
    background: "#f8fafc",
    color: "#475569",
    borderRadius: "9px",
    padding: "9px 12px",
    cursor: "pointer",
    fontSize: "11px",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  filterButtonActive: {
    background: "#dbeafe",
    color: "#1d4ed8",
    borderColor: "#93c5fd",
  },

  cardsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "18px",
  },

  succursaleCard: {
    padding: "20px",
    borderRadius: "19px",
    background: "#ffffff",
    border:
      "1px solid #dbeafe",
    boxShadow:
      "0 8px 24px rgba(15, 23, 42, 0.06)",
  },

  succursaleCardInactive: {
    opacity: 0.75,
    borderColor: "#e2e8f0",
  },

  succursaleHeader: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    marginBottom: "18px",
  },

  succursaleIcon: {
    width: "50px",
    height: "50px",
    borderRadius: "14px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#eff6ff",
    fontSize: "23px",
    flexShrink: 0,
  },

  succursaleTitleBlock: {
    flex: 1,
    minWidth: 0,
  },

  succursaleName: {
    color: "#0f172a",
    fontSize: "16px",
    fontWeight: 900,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },

  succursaleCode: {
    marginTop: "3px",
    color: "#64748b",
    fontSize: "10px",
    fontWeight: 700,
  },

  statusBadge: {
    padding: "5px 8px",
    borderRadius: "999px",
    fontSize: "9px",
    fontWeight: 900,
    whiteSpace: "nowrap",
  },

  statusActive: {
    background: "#dcfce7",
    color: "#166534",
  },

  statusInactive: {
    background: "#fee2e2",
    color: "#991b1b",
  },

  infoList: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    padding:
      "14px 0",
    borderTop:
      "1px solid #f1f5f9",
    borderBottom:
      "1px solid #f1f5f9",
  },

  infoLine: {
    display: "flex",
    alignItems: "flex-start",
    gap: "9px",
  },

  infoLineIcon: {
    width: "22px",
    textAlign: "center",
    fontSize: "14px",
  },

  infoLineContent: {
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
  },

  infoLineLabel: {
    color: "#94a3b8",
    fontSize: "9px",
    fontWeight: 800,
    textTransform: "uppercase",
  },

  infoLineValue: {
    marginTop: "2px",
    color: "#334155",
    fontSize: "11px",
    overflowWrap: "anywhere",
  },

  descriptionBox: {
    marginTop: "14px",
    padding: "11px",
    borderRadius: "10px",
    background: "#f8fafc",
    color: "#64748b",
    fontSize: "11px",
    lineHeight: 1.5,
  },

  cardActions: {
    display: "flex",
    gap: "7px",
    flexWrap: "wrap",
    marginTop: "16px",
  },

  editButton: {
    border:
      "1px solid #bfdbfe",
    background: "#eff6ff",
    color: "#1d4ed8",
    borderRadius: "9px",
    padding: "8px 11px",
    cursor: "pointer",
    fontSize: "10px",
    fontWeight: 800,
  },

  activateButton: {
    border:
      "1px solid #bbf7d0",
    background: "#f0fdf4",
    color: "#15803d",
    borderRadius: "9px",
    padding: "8px 11px",
    cursor: "pointer",
    fontSize: "10px",
    fontWeight: 800,
  },

  deactivateButton: {
    border:
      "1px solid #fde68a",
    background: "#fffbeb",
    color: "#a16207",
    borderRadius: "9px",
    padding: "8px 11px",
    cursor: "pointer",
    fontSize: "10px",
    fontWeight: 800,
  },

  deleteButton: {
    border:
      "1px solid #fecaca",
    background: "#fef2f2",
    color: "#dc2626",
    borderRadius: "9px",
    padding: "8px 11px",
    cursor: "pointer",
    fontSize: "10px",
    fontWeight: 800,
  },

  emptyState: {
    padding: "65px 20px",
    borderRadius: "20px",
    background: "#ffffff",
    border:
      "1px solid #e2e8f0",
    textAlign: "center",
  },

  emptyIcon: {
    fontSize: "48px",
  },

  emptyTitle: {
    margin: "15px 0 5px",
    color: "#0f172a",
    fontSize: "21px",
  },

  emptyText: {
    margin: 0,
    color: "#64748b",
    fontSize: "13px",
  },

  emptyButton: {
    marginTop: "18px",
    border: "none",
    background: "#1d4ed8",
    color: "#ffffff",
    padding: "11px 16px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 800,
  },

  footerNote: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    marginTop: "18px",
    padding: "14px",
    borderRadius: "13px",
    background: "#f8fafc",
    border:
      "1px solid #e2e8f0",
    color: "#64748b",
    fontSize: "11px",
  },

  modalOverlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    background:
      "rgba(15, 23, 42, 0.62)",
    overflowY: "auto",
  },

  modal: {
    width: "min(760px, 100%)",
    maxHeight: "calc(100vh - 40px)",
    overflowY: "auto",
    borderRadius: "22px",
    background: "#ffffff",
    boxShadow:
      "0 30px 80px rgba(15, 23, 42, 0.30)",
  },

  modalHeader: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: "15px",
    padding: "22px 24px",
    borderBottom:
      "1px solid #e2e8f0",
  },

  modalEyebrow: {
    color: "#2563eb",
    fontSize: "9px",
    fontWeight: 900,
    letterSpacing: "1.5px",
  },

  modalTitle: {
    margin: "5px 0 0",
    color: "#0f172a",
    fontSize: "22px",
  },

  modalSubtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "12px",
  },

  closeButton: {
    width: "36px",
    height: "36px",
    border: "none",
    borderRadius: "10px",
    background: "#f1f5f9",
    color: "#475569",
    cursor: "pointer",
    fontSize: "23px",
    lineHeight: 1,
  },

  modalBody: {
    padding: "24px",
  },

  fieldsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "16px",
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  fieldFull: {
    marginTop: "17px",
  },

  label: {
    color: "#334155",
    fontSize: "11px",
    fontWeight: 800,
  },

  required: {
    color: "#dc2626",
  },

  input: {
    width: "100%",
    minHeight: "44px",
    padding: "10px 12px",
    boxSizing: "border-box",
    border:
      "1px solid #cbd5e1",
    borderRadius: "10px",
    outline: "none",
    background: "#ffffff",
    color: "#0f172a",
    fontSize: "12px",
    fontFamily: "inherit",
  },

  textarea: {
    width: "100%",
    boxSizing: "border-box",
    padding: "11px 12px",
    border:
      "1px solid #cbd5e1",
    borderRadius: "10px",
    outline: "none",
    resize: "vertical",
    color: "#0f172a",
    background: "#ffffff",
    fontSize: "12px",
    fontFamily: "inherit",
    lineHeight: 1.5,
  },

  checkboxRow: {
    display: "flex",
    alignItems: "flex-start",
    gap: "10px",
    marginTop: "18px",
    padding: "13px",
    borderRadius: "11px",
    background: "#f8fafc",
    border:
      "1px solid #e2e8f0",
    cursor: "pointer",
  },

  checkboxRowText: {},

  checkboxRowSmall: {},

  modalError: {
    marginTop: "15px",
    padding: "11px",
    borderRadius: "10px",
    background: "#fef2f2",
    border:
      "1px solid #fecaca",
    color: "#b91c1c",
    fontSize: "11px",
    fontWeight: 700,
  },

  modalFooter: {
    display: "flex",
    justifyContent: "flex-end",
    gap: "10px",
    padding: "17px 24px",
    borderTop:
      "1px solid #e2e8f0",
  },

  cancelButton: {
    border:
      "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#475569",
    padding: "11px 16px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: "12px",
  },

  saveButton: {
    border: "none",
    background: "#1d4ed8",
    color: "#ffffff",
    padding: "11px 17px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: "12px",
  },

  buttonDisabled: {
    opacity: 0.6,
    cursor: "not-allowed",
  },

  loading: {
    minHeight: "70vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
  },

  loadingIcon: {
    fontSize: "48px",
  },

  loadingTitle: {
    margin: "15px 0 5px",
    color: "#0f172a",
  },

  loadingText: {
    margin: 0,
    color: "#64748b",
    fontSize: "13px",
  },
}