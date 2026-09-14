import {
  useEffect,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react"

import { supabase } from "./lib/supabaseClient"

type OptionScolaire = {
  id: string
  establishment_id: string
  nom: string
  code: string | null
  description: string | null
  niveau: string | null
  orientation: string | null
  actif: boolean
  created_at: string
  updated_at: string
}

type OptionsProps = {
  establishmentId: string
  onBack: () => void
}

// ============================================================
// COULEURS JM GESTION
// ============================================================

const GOLD = "#C9A227"
const GOLD_DARK = "#A77D08"
const GOLD_LIGHT = "#FBF6E6"

const RED = "#C62828"
const RED_DARK = "#991B1B"
const RED_LIGHT = "#FDECEC"

const BLACK = "#111111"
const DARK = "#181818"

const WHITE = "#FFFFFF"
const GRAY = "#6B7280"

const LIGHT_GRAY = "#F5F6F8"
const BORDER = "#E5E7EB"
const BORDER_GOLD = "#E6D39A"

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function Options({
  establishmentId,
  onBack,
}: OptionsProps) {
  const [options, setOptions] = useState<OptionScolaire[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [search, setSearch] = useState("")
  const [showForm, setShowForm] = useState(false)

  const [editingId, setEditingId] = useState<string | null>(null)

  const [nom, setNom] = useState("")
  const [code, setCode] = useState("")
  const [description, setDescription] = useState("")
  const [niveau, setNiveau] = useState("")
  const [orientation, setOrientation] = useState("")
  const [actif, setActif] = useState(true)

  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  useEffect(() => {
    loadOptions()
  }, [establishmentId])

  async function loadOptions() {
    try {
      setLoading(true)
      setError("")

      const { data, error: supabaseError } = await supabase
        .from("options_scolaires")
        .select(
          `
            id,
            establishment_id,
            nom,
            code,
            description,
            niveau,
            orientation,
            actif,
            created_at,
            updated_at
          `,
        )
        .eq("establishment_id", establishmentId)
        .order("nom", { ascending: true })

      if (supabaseError) {
        throw supabaseError
      }

      setOptions((data ?? []) as OptionScolaire[])
    } catch (err) {
      console.error(err)

      setError(
        "Impossible de charger les options scolaires.",
      )
    } finally {
      setLoading(false)
    }
  }

  // ==========================================================
  // FORMULAIRE
  // ==========================================================

  function resetForm() {
    setNom("")
    setCode("")
    setDescription("")
    setNiveau("")
    setOrientation("")
    setActif(true)
    setEditingId(null)
    setMessage("")
    setError("")
  }

  function openNewForm() {
    resetForm()
    setShowForm(true)
  }

  function openEditForm(option: OptionScolaire) {
    setEditingId(option.id)
    setNom(option.nom)
    setCode(option.code ?? "")
    setDescription(option.description ?? "")
    setNiveau(option.niveau ?? "")
    setOrientation(option.orientation ?? "")
    setActif(option.actif)
    setMessage("")
    setError("")
    setShowForm(true)
  }

  function closeForm() {
    setShowForm(false)
    resetForm()
  }

  // ==========================================================
  // ENREGISTREMENT
  // ==========================================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    setMessage("")
    setError("")

    if (!nom.trim()) {
      setError("Le nom de l'option est obligatoire.")
      return
    }

    try {
      setSaving(true)

      const now = new Date().toISOString()

      const payload = {
        establishment_id: establishmentId,
        nom: nom.trim(),
        code: code.trim() || null,
        description: description.trim() || null,
        niveau: niveau.trim() || null,
        orientation: orientation.trim() || null,
        actif,
        updated_at: now,
      }

      if (editingId) {
        const { error: updateError } = await supabase
          .from("options_scolaires")
          .update(payload)
          .eq("id", editingId)
          .eq("establishment_id", establishmentId)

        if (updateError) {
          throw updateError
        }

        setMessage(
          "Option scolaire modifiée avec succès.",
        )
      } else {
        const { error: insertError } = await supabase
          .from("options_scolaires")
          .insert({
            ...payload,
            created_at: now,
          })

        if (insertError) {
          throw insertError
        }

        setMessage(
          "Option scolaire ajoutée avec succès.",
        )
      }

      await loadOptions()

      setTimeout(() => {
        closeForm()
      }, 500)
    } catch (err) {
      console.error(err)

      setError(
        "Une erreur est survenue lors de l'enregistrement.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // ACTIVER / DESACTIVER
  // ==========================================================

  async function toggleOption(
    option: OptionScolaire,
  ) {
    try {
      setError("")
      setMessage("")

      const { error: updateError } = await supabase
        .from("options_scolaires")
        .update({
          actif: !option.actif,
          updated_at: new Date().toISOString(),
        })
        .eq("id", option.id)
        .eq("establishment_id", establishmentId)

      if (updateError) {
        throw updateError
      }

      await loadOptions()

      setMessage(
        option.actif
          ? "Option désactivée."
          : "Option activée.",
      )
    } catch (err) {
      console.error(err)

      setError(
        "Impossible de modifier le statut de cette option.",
      )
    }
  }

  // ==========================================================
  // SUPPRESSION
  // ==========================================================

  async function deleteOption(
    option: OptionScolaire,
  ) {
    const confirmed = window.confirm(
      `Voulez-vous vraiment supprimer l'option "${option.nom}" ?`,
    )

    if (!confirmed) {
      return
    }

    try {
      setError("")
      setMessage("")

      const { error: deleteError } = await supabase
        .from("options_scolaires")
        .delete()
        .eq("id", option.id)
        .eq("establishment_id", establishmentId)

      if (deleteError) {
        throw deleteError
      }

      setOptions((current) =>
        current.filter(
          (item) => item.id !== option.id,
        ),
      )

      setMessage(
        "Option supprimée avec succès.",
      )
    } catch (err) {
      console.error(err)

      setError(
        "Impossible de supprimer cette option.",
      )
    }
  }

  // ==========================================================
  // RECHERCHE
  // ==========================================================

  const filteredOptions = options.filter((option) => {
    const text = `
      ${option.nom}
      ${option.code ?? ""}
      ${option.niveau ?? ""}
      ${option.orientation ?? ""}
      ${option.description ?? ""}
    `.toLowerCase()

    return text.includes(search.toLowerCase())
  })

  const activeCount = options.filter(
    (option) => option.actif,
  ).length

  const inactiveCount =
    options.length - activeCount

  // ==========================================================
  // AFFICHAGE
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* ======================================================
          BARRE SUPÉRIEURE
          ====================================================== */}

      <div style={styles.topBar}>
        <button
          type="button"
          onClick={onBack}
          style={styles.backButton}
        >
          ← Retour
        </button>

        <div style={styles.topBarTitle}>
          <div style={styles.topBarIcon}>
            🎓
          </div>

          <div>
            <h1 style={styles.title}>
              Options scolaires
            </h1>

            <p style={styles.subtitle}>
              Gestion des filières et orientations
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openNewForm}
          style={styles.primaryButton}
        >
          <span>＋</span>
          Nouvelle option
        </button>
      </div>

      {/* ======================================================
          CONTENU
          ====================================================== */}

      <div style={styles.content}>
        {/* ====================================================
            BANNIÈRE INFORMATION
            ==================================================== */}

        <div style={styles.infoBanner}>
          <div style={styles.infoIcon}>
            💡
          </div>

          <div>
            <strong style={styles.infoTitle}>
              Gestion des options scolaires
            </strong>

            <p style={styles.infoText}>
              Ajoutez les différentes options proposées
              par votre établissement et associez-les
              aux niveaux concernés.
            </p>
          </div>
        </div>

        {/* ====================================================
            MESSAGES
            ==================================================== */}

        {message && (
          <div style={styles.successMessage}>
            ✓ {message}
          </div>
        )}

        {error && (
          <div style={styles.errorMessage}>
            ⚠ {error}
          </div>
        )}

        {/* ====================================================
            STATISTIQUES
            ==================================================== */}

        <div style={styles.statsGrid}>
          <StatCard
            icon="🎓"
            title="Total"
            value={options.length}
            description="Options enregistrées"
          />

          <StatCard
            icon="✓"
            title="Actives"
            value={activeCount}
            description="Options disponibles"
          />

          <StatCard
            icon="⏸"
            title="Inactives"
            value={inactiveCount}
            description="Options désactivées"
          />
        </div>

        {/* ====================================================
            BARRE DE RECHERCHE
            ==================================================== */}

        <div style={styles.toolbar}>
          <div style={styles.searchWrapper}>
            <span style={styles.searchIcon}>
              🔎
            </span>

            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Rechercher une option..."
              style={styles.searchInput}
            />
          </div>

          <button
            type="button"
            onClick={loadOptions}
            style={styles.refreshButton}
          >
            ↻ Actualiser
          </button>
        </div>

        {/* ====================================================
            FORMULAIRE
            ==================================================== */}

        {showForm && (
          <div style={styles.formCard}>
            <div style={styles.formHeader}>
              <div>
                <h2 style={styles.formTitle}>
                  {editingId
                    ? "Modifier l'option"
                    : "Nouvelle option"}
                </h2>

                <p style={styles.formSubtitle}>
                  Renseignez les informations de
                  l'option scolaire.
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

            <form onSubmit={handleSubmit}>
              <div style={styles.formGrid}>
                <FormField
                  label="Nom de l'option"
                  required
                >
                  <input
                    value={nom}
                    onChange={(event) =>
                      setNom(event.target.value)
                    }
                    placeholder="Ex. Commerciale et Gestion"
                    style={styles.input}
                  />
                </FormField>

                <FormField label="Code">
                  <input
                    value={code}
                    onChange={(event) =>
                      setCode(event.target.value)
                    }
                    placeholder="Ex. CG"
                    style={styles.input}
                  />
                </FormField>

                <FormField label="Niveau">
                  <input
                    value={niveau}
                    onChange={(event) =>
                      setNiveau(event.target.value)
                    }
                    placeholder="Ex. 5ème secondaire"
                    style={styles.input}
                  />
                </FormField>

                <FormField label="Orientation">
                  <input
                    value={orientation}
                    onChange={(event) =>
                      setOrientation(
                        event.target.value,
                      )
                    }
                    placeholder="Ex. Technique"
                    style={styles.input}
                  />
                </FormField>

                <div style={styles.fullField}>
                  <FormField label="Description">
                    <textarea
                      value={description}
                      onChange={(event) =>
                        setDescription(
                          event.target.value,
                        )
                      }
                      placeholder="Description de l'option..."
                      rows={4}
                      style={{
                        ...styles.input,
                        ...styles.textarea,
                      }}
                    />
                  </FormField>
                </div>

                <div style={styles.fullField}>
                  <label style={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={actif}
                      onChange={(event) =>
                        setActif(
                          event.target.checked,
                        )
                      }
                    />

                    <span>
                      Option active
                    </span>
                  </label>
                </div>
              </div>

              <div style={styles.formActions}>
                <button
                  type="button"
                  onClick={closeForm}
                  style={styles.secondaryButton}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    ...styles.primaryButton,
                    opacity: saving ? 0.7 : 1,
                  }}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                      ? "Enregistrer les modifications"
                      : "Ajouter l'option"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ====================================================
            LISTE DES OPTIONS
            ==================================================== */}

        <div style={styles.listCard}>
          <div style={styles.listHeader}>
            <div>
              <h2 style={styles.listTitle}>
                Options de l'établissement
              </h2>

              <p style={styles.listSubtitle}>
                {filteredOptions.length} option
                {filteredOptions.length > 1
                  ? "s"
                  : ""}{" "}
                affichée
                {filteredOptions.length > 1
                  ? "s"
                  : ""}
              </p>
            </div>
          </div>

          {loading ? (
            <div style={styles.emptyState}>
              <div style={styles.loadingIcon}>
                ⏳
              </div>

              <h3 style={styles.emptyTitle}>
                Chargement...
              </h3>

              <p style={styles.emptyText}>
                Récupération des options scolaires.
              </p>
            </div>
          ) : filteredOptions.length === 0 ? (
            <div style={styles.emptyState}>
              <div style={styles.emptyIcon}>
                🎓
              </div>

              <h3 style={styles.emptyTitle}>
                Aucune option trouvée
              </h3>

              <p style={styles.emptyText}>
                {search
                  ? "Aucune option ne correspond à votre recherche."
                  : "Commencez par ajouter une option scolaire."}
              </p>

              {!search && (
                <button
                  type="button"
                  onClick={openNewForm}
                  style={styles.primaryButton}
                >
                  ＋ Ajouter une option
                </button>
              )}
            </div>
          ) : (
            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>
                      Option
                    </th>

                    <th style={styles.th}>
                      Code
                    </th>

                    <th style={styles.th}>
                      Niveau
                    </th>

                    <th style={styles.th}>
                      Orientation
                    </th>

                    <th style={styles.th}>
                      Statut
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
                  {filteredOptions.map((option) => (
                    <tr key={option.id}>
                      <td style={styles.td}>
                        <div style={styles.optionCell}>
                          <div style={styles.optionIcon}>
                            🎓
                          </div>

                          <div>
                            <strong
                              style={
                                styles.optionName
                              }
                            >
                              {option.nom}
                            </strong>

                            {option.description && (
                              <div
                                style={
                                  styles.optionDescription
                                }
                              >
                                {option.description}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td style={styles.td}>
                        {option.code ? (
                          <span
                            style={styles.codeBadge}
                          >
                            {option.code}
                          </span>
                        ) : (
                          <span
                            style={
                              styles.mutedText
                            }
                          >
                            —
                          </span>
                        )}
                      </td>

                      <td style={styles.td}>
                        {option.niveau || "—"}
                      </td>

                      <td style={styles.td}>
                        {option.orientation ||
                          "—"}
                      </td>

                      <td style={styles.td}>
                        <span
                          style={{
                            ...styles.statusBadge,
                            ...(option.actif
                              ? styles.statusActive
                              : styles.statusInactive),
                          }}
                        >
                          {option.actif
                            ? "Active"
                            : "Inactive"}
                        </span>
                      </td>

                      <td style={styles.td}>
                        <div
                          style={
                            styles.actionButtons
                          }
                        >
                          <button
                            type="button"
                            onClick={() =>
                              openEditForm(option)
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
                              toggleOption(option)
                            }
                            style={
                              styles.toggleButton
                            }
                            title={
                              option.actif
                                ? "Désactiver"
                                : "Activer"
                            }
                          >
                            {option.actif
                              ? "⏸"
                              : "▶"}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              deleteOption(option)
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
        </div>
      </div>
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
        <span style={styles.statTitle}>
          {title}
        </span>

        <strong style={styles.statValue}>
          {value}
        </strong>

        <span style={styles.statDescription}>
          {description}
        </span>
      </div>
    </div>
  )
}

// ============================================================
// CHAMP DE FORMULAIRE
// ============================================================

function FormField({
  label,
  required,
  children,
}: {
  label: string
  required?: boolean
  children: ReactNode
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

      {children}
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
      "linear-gradient(135deg, #F8F9FB 0%, #FFFFFF 55%, #FBF6E6 100%)",
    color: BLACK,
  },

  topBar: {
    minHeight: 88,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
    padding: "18px 28px",
    background: WHITE,
    borderBottom: `1px solid ${BORDER}`,
    boxShadow:
      "0 4px 20px rgba(0,0,0,0.05)",
    position: "sticky",
    top: 0,
    zIndex: 10,
  },

  backButton: {
    border: `1px solid ${BORDER}`,
    background: WHITE,
    color: DARK,
    borderRadius: 10,
    padding: "10px 16px",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: 14,
  },

  topBarTitle: {
    flex: 1,
    display: "flex",
    alignItems: "center",
    gap: 14,
  },

  topBarIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: GOLD_LIGHT,
    fontSize: 24,
    border: `1px solid ${BORDER_GOLD}`,
  },

  title: {
    margin: 0,
    fontSize: 24,
    fontWeight: 800,
    letterSpacing: "-0.4px",
  },

  subtitle: {
    margin: "4px 0 0",
    color: GRAY,
    fontSize: 13,
  },

  content: {
    maxWidth: 1400,
    margin: "0 auto",
    padding: 28,
  },

  infoBanner: {
    display: "flex",
    alignItems: "flex-start",
    gap: 14,
    padding: 18,
    marginBottom: 22,
    borderRadius: 16,
    background:
      "linear-gradient(135deg, #FFFDF5, #FBF6E6)",
    border: `1px solid ${BORDER_GOLD}`,
  },

  infoIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: WHITE,
    fontSize: 20,
  },

  infoTitle: {
    display: "block",
    fontSize: 15,
    marginBottom: 4,
  },

  infoText: {
    margin: 0,
    color: GRAY,
    fontSize: 13,
    lineHeight: 1.6,
  },

  successMessage: {
    padding: "12px 16px",
    borderRadius: 10,
    marginBottom: 18,
    background: "#ECFDF3",
    border: "1px solid #A7F3D0",
    color: "#047857",
    fontWeight: 600,
    fontSize: 14,
  },

  errorMessage: {
    padding: "12px 16px",
    borderRadius: 10,
    marginBottom: 18,
    background: RED_LIGHT,
    border: "1px solid #F5B5B5",
    color: RED_DARK,
    fontWeight: 600,
    fontSize: 14,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 18,
    marginBottom: 22,
  },

  statCard: {
    display: "flex",
    alignItems: "center",
    gap: 14,
    padding: 20,
    background: WHITE,
    borderRadius: 16,
    border: `1px solid ${BORDER}`,
    boxShadow:
      "0 8px 24px rgba(17,17,17,0.05)",
  },

  statIcon: {
    width: 50,
    height: 50,
    borderRadius: 14,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: GOLD_LIGHT,
    border: `1px solid ${BORDER_GOLD}`,
    fontSize: 23,
  },

  statContent: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
  },

  statTitle: {
    color: GRAY,
    fontSize: 12,
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },

  statValue: {
    fontSize: 26,
    lineHeight: 1.1,
    color: BLACK,
  },

  statDescription: {
    color: GRAY,
    fontSize: 12,
  },

  toolbar: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
  },

  searchWrapper: {
    flex: 1,
    position: "relative",
  },

  searchIcon: {
    position: "absolute",
    left: 14,
    top: "50%",
    transform: "translateY(-50%)",
    fontSize: 16,
  },

  searchInput: {
    width: "100%",
    boxSizing: "border-box",
    padding: "13px 16px 13px 42px",
    border: `1px solid ${BORDER}`,
    borderRadius: 12,
    outline: "none",
    fontSize: 14,
    background: WHITE,
  },

  refreshButton: {
    padding: "12px 16px",
    borderRadius: 10,
    border: `1px solid ${BORDER}`,
    background: WHITE,
    color: DARK,
    cursor: "pointer",
    fontWeight: 700,
  },

  primaryButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    border: "none",
    background:
      `linear-gradient(135deg, ${GOLD}, ${GOLD_DARK})`,
    color: WHITE,
    borderRadius: 10,
    padding: "11px 17px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: 14,
    boxShadow:
      "0 6px 16px rgba(167,125,8,0.22)",
  },

  secondaryButton: {
    border: `1px solid ${BORDER}`,
    background: WHITE,
    color: DARK,
    borderRadius: 10,
    padding: "11px 17px",
    cursor: "pointer",
    fontWeight: 700,
  },

  formCard: {
    background: WHITE,
    border: `1px solid ${BORDER}`,
    borderRadius: 18,
    padding: 24,
    marginBottom: 22,
    boxShadow:
      "0 10px 30px rgba(0,0,0,0.06)",
  },

  formHeader: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 24,
  },

  formTitle: {
    margin: 0,
    fontSize: 20,
    fontWeight: 800,
  },

  formSubtitle: {
    margin: "5px 0 0",
    color: GRAY,
    fontSize: 13,
  },

  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    border: `1px solid ${BORDER}`,
    background: WHITE,
    cursor: "pointer",
    fontSize: 22,
    color: GRAY,
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: 18,
  },

  fullField: {
    gridColumn: "1 / -1",
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
  },

  label: {
    fontSize: 13,
    fontWeight: 700,
    color: DARK,
  },

  required: {
    color: RED,
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    border: `1px solid ${BORDER}`,
    borderRadius: 10,
    padding: "12px 13px",
    fontSize: 14,
    outline: "none",
    background: WHITE,
    color: BLACK,
  },

  textarea: {
    resize: "vertical",
    fontFamily: "inherit",
  },

  checkboxLabel: {
    display: "inline-flex",
    alignItems: "center",
    gap: 9,
    cursor: "pointer",
    fontSize: 14,
    fontWeight: 600,
  },

  formActions: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 24,
    paddingTop: 18,
    borderTop: `1px solid ${BORDER}`,
  },

  listCard: {
    background: WHITE,
    border: `1px solid ${BORDER}`,
    borderRadius: 18,
    overflow: "hidden",
    boxShadow:
      "0 10px 30px rgba(0,0,0,0.05)",
  },

  listHeader: {
    padding: 22,
    borderBottom: `1px solid ${BORDER}`,
  },

  listTitle: {
    margin: 0,
    fontSize: 18,
    fontWeight: 800,
  },

  listSubtitle: {
    margin: "5px 0 0",
    color: GRAY,
    fontSize: 13,
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 900,
  },

  th: {
    padding: "13px 16px",
    textAlign: "left",
    background: LIGHT_GRAY,
    color: GRAY,
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    fontWeight: 800,
    borderBottom: `1px solid ${BORDER}`,
  },

  td: {
    padding: "15px 16px",
    borderBottom: `1px solid ${BORDER}`,
    fontSize: 13,
    verticalAlign: "middle",
  },

  optionCell: {
    display: "flex",
    alignItems: "center",
    gap: 12,
  },

  optionIcon: {
    width: 40,
    height: 40,
    borderRadius: 11,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: GOLD_LIGHT,
    fontSize: 18,
  },

  optionName: {
    display: "block",
    fontSize: 14,
    marginBottom: 3,
  },

  optionDescription: {
    color: GRAY,
    fontSize: 12,
    maxWidth: 300,
  },

  codeBadge: {
    display: "inline-flex",
    padding: "5px 9px",
    borderRadius: 7,
    background: GOLD_LIGHT,
    color: GOLD_DARK,
    border: `1px solid ${BORDER_GOLD}`,
    fontWeight: 800,
    fontSize: 12,
  },

  mutedText: {
    color: GRAY,
  },

  statusBadge: {
    display: "inline-flex",
    padding: "6px 10px",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 800,
  },

  statusActive: {
    color: "#047857",
    background: "#ECFDF3",
    border: "1px solid #A7F3D0",
  },

  statusInactive: {
    color: RED_DARK,
    background: RED_LIGHT,
    border: "1px solid #F5B5B5",
  },

  actionButtons: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 7,
  },

  editButton: {
    width: 34,
    height: 34,
    borderRadius: 8,
    border: `1px solid ${BORDER}`,
    background: WHITE,
    cursor: "pointer",
  },

  toggleButton: {
    width: 34,
    height: 34,
    borderRadius: 8,
    border: `1px solid ${BORDER}`,
    background: WHITE,
    cursor: "pointer",
  },

  deleteButton: {
    width: 34,
    height: 34,
    borderRadius: 8,
    border: "1px solid #F5B5B5",
    background: RED_LIGHT,
    cursor: "pointer",
  },

  emptyState: {
    padding: "70px 25px",
    textAlign: "center",
  },

  emptyIcon: {
    width: 70,
    height: 70,
    borderRadius: 20,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    margin: "0 auto 15px",
    background: GOLD_LIGHT,
    fontSize: 32,
  },

  loadingIcon: {
    fontSize: 36,
    marginBottom: 12,
  },

  emptyTitle: {
    margin: "0 0 6px",
    fontSize: 18,
    fontWeight: 800,
  },

  emptyText: {
    margin: "0 auto 20px",
    color: GRAY,
    fontSize: 13,
    maxWidth: 450,
    lineHeight: 1.6,
  },
}