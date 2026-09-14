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

type Section = {
  id: string
  establishment_id: string
  nom: string
  code: string | null
  description: string | null
  niveau: string | null
  responsable: string | null
  actif: boolean
  created_at: string
  updated_at: string
}

type SectionsProps = {
  establishmentId: string
  onBack: () => void
}

type FormData = {
  nom: string
  code: string
  description: string
  niveau: string
  responsable: string
}

// ============================================================
// VALEURS INITIALES
// ============================================================

const emptyForm: FormData = {
  nom: "",
  code: "",
  description: "",
  niveau: "",
  responsable: "",
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function Sections({
  establishmentId,
  onBack,
}: SectionsProps) {
  const [sections, setSections] = useState<Section[]>([])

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

  const [editingId, setEditingId] = useState<string | null>(null)
  const [selectedSection, setSelectedSection] =
    useState<Section | null>(null)

  const [form, setForm] = useState<FormData>(emptyForm)

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  const loadSections = useCallback(async () => {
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
        .from("sections")
        .select("*")
        .eq("establishment_id", establishmentId)
        .order("nom", { ascending: true })

      if (supabaseError) {
        throw supabaseError
      }

      setSections((data ?? []) as Section[])
    } catch (err) {
      console.error(err)

      setError(
        "Impossible de charger les sections. Vérifiez que la table « sections » existe dans Supabase."
      )
    } finally {
      setLoading(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void loadSections()
  }, [loadSections])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const filteredSections = useMemo(() => {
    const query = search.trim().toLowerCase()

    return sections.filter((section) => {
      const matchesSearch =
        !query ||
        section.nom.toLowerCase().includes(query) ||
        (section.code ?? "").toLowerCase().includes(query) ||
        (section.niveau ?? "").toLowerCase().includes(query) ||
        (section.responsable ?? "")
          .toLowerCase()
          .includes(query) ||
        (section.description ?? "")
          .toLowerCase()
          .includes(query)

      const matchesFilter =
        filter === "toutes" ||
        (filter === "actives" && section.actif) ||
        (filter === "inactives" && !section.actif)

      return matchesSearch && matchesFilter
    })
  }, [sections, search, filter])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const totalSections = sections.length

  const activeSections = sections.filter(
    (section) => section.actif
  ).length

  const inactiveSections = sections.filter(
    (section) => !section.actif
  ).length

  // ==========================================================
  // OUVRIR FORMULAIRE AJOUT
  // ==========================================================

  function openCreateForm() {
    setEditingId(null)
    setForm(emptyForm)
    setError("")
    setSuccess("")
    setShowForm(true)
  }

  // ==========================================================
  // OUVRIR FORMULAIRE MODIFICATION
  // ==========================================================

  function openEditForm(section: Section) {
    setEditingId(section.id)

    setForm({
      nom: section.nom,
      code: section.code ?? "",
      description: section.description ?? "",
      niveau: section.niveau ?? "",
      responsable: section.responsable ?? "",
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
  // ENREGISTRER
  // ==========================================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    setError("")
    setSuccess("")

    const nom = form.nom.trim()

    if (!nom) {
      setError("Le nom de la section est obligatoire.")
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

      if (editingId) {
        const { error: updateError } = await supabase
          .from("sections")
          .update({
            nom,
            code: form.code.trim() || null,
            description:
              form.description.trim() || null,
            niveau: form.niveau.trim() || null,
            responsable:
              form.responsable.trim() || null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", editingId)
          .eq(
            "establishment_id",
            establishmentId
          )

        if (updateError) {
          throw updateError
        }

        setSuccess("Section modifiée avec succès.")
      } else {
        const { error: insertError } = await supabase
          .from("sections")
          .insert({
            establishment_id: establishmentId,
            nom,
            code: form.code.trim() || null,
            description:
              form.description.trim() || null,
            niveau: form.niveau.trim() || null,
            responsable:
              form.responsable.trim() || null,
            actif: true,
          })

        if (insertError) {
          throw insertError
        }

        setSuccess("Section ajoutée avec succès.")
      }

      await loadSections()

      setForm(emptyForm)
      setEditingId(null)

      setTimeout(() => {
        setShowForm(false)
        setSuccess("")
      }, 700)
    } catch (err) {
      console.error(err)

      setError(
        "Une erreur est survenue pendant l'enregistrement de la section."
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // ACTIVATION / DÉSACTIVATION
  // ==========================================================

  async function toggleSection(section: Section) {
    try {
      setError("")
      setSuccess("")

      const { error: updateError } = await supabase
        .from("sections")
        .update({
          actif: !section.actif,
          updated_at: new Date().toISOString(),
        })
        .eq("id", section.id)
        .eq(
          "establishment_id",
          establishmentId
        )

      if (updateError) {
        throw updateError
      }

      setSections((previous) =>
        previous.map((item) =>
          item.id === section.id
            ? {
                ...item,
                actif: !item.actif,
              }
            : item
        )
      )

      setSuccess(
        section.actif
          ? "Section désactivée."
          : "Section activée."
      )

      setTimeout(() => {
        setSuccess("")
      }, 1800)
    } catch (err) {
      console.error(err)

      setError(
        "Impossible de modifier le statut de cette section."
      )
    }
  }

  // ==========================================================
  // SUPPRESSION
  // ==========================================================

  async function deleteSection(section: Section) {
    const confirmed = window.confirm(
      `Voulez-vous vraiment supprimer la section « ${section.nom} » ?\n\nCette action est irréversible.`
    )

    if (!confirmed) return

    try {
      setError("")
      setSuccess("")

      const { error: deleteError } = await supabase
        .from("sections")
        .delete()
        .eq("id", section.id)
        .eq(
          "establishment_id",
          establishmentId
        )

      if (deleteError) {
        throw deleteError
      }

      setSections((previous) =>
        previous.filter(
          (item) => item.id !== section.id
        )
      )

      if (
        selectedSection &&
        selectedSection.id === section.id
      ) {
        setSelectedSection(null)
        setShowDetails(false)
      }

      setSuccess("Section supprimée avec succès.")

      setTimeout(() => {
        setSuccess("")
      }, 1800)
    } catch (err) {
      console.error(err)

      setError(
        "Impossible de supprimer cette section."
      )
    }
  }

  // ==========================================================
  // DÉTAILS
  // ==========================================================

  function openDetails(section: Section) {
    setSelectedSection(section)
    setShowDetails(true)
  }

  // ==========================================================
  // FORMAT DATE
  // ==========================================================

  function formatDate(value: string) {
    if (!value) return "—"

    const date = new Date(value)

    if (Number.isNaN(date.getTime())) {
      return "—"
    }

    return new Intl.DateTimeFormat("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date)
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* =====================================================
          EN-TÊTE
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
              🏢 Sections
            </h1>

            <p style={styles.subtitle}>
              Organisez les différentes sections de
              votre établissement scolaire.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          style={styles.primaryButton}
        >
          ＋ Nouvelle section
        </button>
      </header>

      {/* =====================================================
          ALERTES
      ===================================================== */}

      {error && (
        <div style={styles.errorAlert}>
          <span style={styles.alertIcon}>⚠️</span>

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
          <span style={styles.alertIcon}>✓</span>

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
          icon="🏢"
          label="Total sections"
          value={totalSections}
          description="Toutes les sections"
        />

        <StatCard
          icon="✅"
          label="Sections actives"
          value={activeSections}
          description="Sections disponibles"
        />

        <StatCard
          icon="⏸️"
          label="Sections inactives"
          value={inactiveSections}
          description="Sections désactivées"
        />
      </section>

      {/* =====================================================
          BARRE DE RECHERCHE
      ===================================================== */}

      <section style={styles.toolbar}>
        <div style={styles.searchWrapper}>
          <span style={styles.searchIcon}>🔎</span>

          <input
            type="text"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Rechercher une section, un code, un niveau..."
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
            onClick={() => setFilter("toutes")}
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
            onClick={() => setFilter("actives")}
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
            onClick={() => setFilter("inactives")}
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
          CONTENU
      ===================================================== */}

      <main style={styles.contentCard}>
        <div style={styles.contentHeader}>
          <div>
            <h2 style={styles.contentTitle}>
              Liste des sections
            </h2>

            <p style={styles.contentSubtitle}>
              {filteredSections.length} section
              {filteredSections.length > 1
                ? "s"
                : ""}{" "}
              affichée
              {filteredSections.length > 1
                ? "s"
                : ""}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadSections()}
            style={styles.refreshButton}
            disabled={loading}
          >
            ↻ Actualiser
          </button>
        </div>

        {/* ===================================================
            CHARGEMENT
        =================================================== */}

        {loading ? (
          <div style={styles.loadingBox}>
            <div style={styles.spinner} />

            <strong>
              Chargement des sections...
            </strong>

            <span>
              Veuillez patienter.
            </span>
          </div>
        ) : filteredSections.length === 0 ? (
          /* =================================================
             VIDE
          ================================================= */

          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>
              🏢
            </div>

            <h3 style={styles.emptyTitle}>
              Aucune section trouvée
            </h3>

            <p style={styles.emptyText}>
              {search || filter !== "toutes"
                ? "Aucune section ne correspond à vos critères."
                : "Commencez par créer la première section de votre établissement."}
            </p>

            {!search && filter === "toutes" && (
              <button
                type="button"
                onClick={openCreateForm}
                style={styles.primaryButton}
              >
                ＋ Créer une section
              </button>
            )}
          </div>
        ) : (
          /* =================================================
             TABLEAU
          ================================================= */

          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Section</th>
                  <th style={styles.th}>Code</th>
                  <th style={styles.th}>Niveau</th>
                  <th style={styles.th}>
                    Responsable
                  </th>
                  <th style={styles.th}>Statut</th>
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
                {filteredSections.map((section) => (
                  <tr
                    key={section.id}
                    style={styles.tr}
                  >
                    <td style={styles.td}>
                      <div style={styles.sectionCell}>
                        <div style={styles.sectionIcon}>
                          🏢
                        </div>

                        <div>
                          <strong
                            style={styles.sectionName}
                          >
                            {section.nom}
                          </strong>

                          {section.description && (
                            <span
                              style={
                                styles.descriptionText
                              }
                            >
                              {section.description}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td style={styles.td}>
                      {section.code ? (
                        <span style={styles.codeBadge}>
                          {section.code}
                        </span>
                      ) : (
                        <span style={styles.muted}>
                          —
                        </span>
                      )}
                    </td>

                    <td style={styles.td}>
                      {section.niveau || (
                        <span style={styles.muted}>
                          —
                        </span>
                      )}
                    </td>

                    <td style={styles.td}>
                      {section.responsable || (
                        <span style={styles.muted}>
                          Non défini
                        </span>
                      )}
                    </td>

                    <td style={styles.td}>
                      <span
                        style={{
                          ...styles.statusBadge,
                          ...(section.actif
                            ? styles.statusActive
                            : styles.statusInactive),
                        }}
                      >
                        {section.actif
                          ? "● Active"
                          : "● Inactive"}
                      </span>
                    </td>

                    <td
                      style={{
                        ...styles.td,
                        textAlign: "right",
                      }}
                    >
                      <div style={styles.actions}>
                        <button
                          type="button"
                          onClick={() =>
                            openDetails(section)
                          }
                          style={styles.actionButton}
                          title="Voir les détails"
                        >
                          👁️
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            openEditForm(section)
                          }
                          style={styles.actionButton}
                          title="Modifier"
                        >
                          ✏️
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void toggleSection(section)
                          }
                          style={styles.actionButton}
                          title={
                            section.actif
                              ? "Désactiver"
                              : "Activer"
                          }
                        >
                          {section.actif
                            ? "⏸️"
                            : "▶️"}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void deleteSection(section)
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* =====================================================
          MODALE FORMULAIRE
      ===================================================== */}

      {showForm && (
        <div
          style={styles.overlay}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeForm()
            }
          }}
        >
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <div>
                <div style={styles.modalEyebrow}>
                  {editingId
                    ? "MODIFICATION"
                    : "NOUVELLE SECTION"}
                </div>

                <h2 style={styles.modalTitle}>
                  {editingId
                    ? "Modifier la section"
                    : "Créer une section"}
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
              <div style={styles.formGrid}>
                <FormField
                  label="Nom de la section"
                  required
                  value={form.nom}
                  onChange={(value) =>
                    updateField("nom", value)
                  }
                  placeholder="Ex. Section Technique"
                />

                <FormField
                  label="Code"
                  value={form.code}
                  onChange={(value) =>
                    updateField("code", value)
                  }
                  placeholder="Ex. TECH"
                />

                <FormField
                  label="Niveau"
                  value={form.niveau}
                  onChange={(value) =>
                    updateField("niveau", value)
                  }
                  placeholder="Ex. Secondaire"
                />

                <FormField
                  label="Responsable"
                  value={form.responsable}
                  onChange={(value) =>
                    updateField(
                      "responsable",
                      value
                    )
                  }
                  placeholder="Nom du responsable"
                />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>
                  Description
                </label>

                <textarea
                  value={form.description}
                  onChange={(event) =>
                    updateField(
                      "description",
                      event.target.value
                    )
                  }
                  placeholder="Décrivez brièvement cette section..."
                  rows={4}
                  style={styles.textarea}
                />
              </div>

              {error && (
                <div style={styles.formError}>
                  ⚠️ {error}
                </div>
              )}

              {success && (
                <div style={styles.formSuccess}>
                  ✓ {success}
                </div>
              )}

              <div style={styles.modalFooter}>
                <button
                  type="button"
                  onClick={closeForm}
                  style={styles.secondaryButton}
                  disabled={saving}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  style={styles.primaryButton}
                  disabled={saving}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                    ? "💾 Enregistrer les modifications"
                    : "＋ Créer la section"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================
          MODALE DÉTAILS
      ===================================================== */}

      {showDetails && selectedSection && (
        <div
          style={styles.overlay}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowDetails(false)
            }
          }}
        >
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <div>
                <div style={styles.modalEyebrow}>
                  DÉTAILS
                </div>

                <h2 style={styles.modalTitle}>
                  {selectedSection.nom}
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowDetails(false)
                }
                style={styles.modalClose}
              >
                ×
              </button>
            </div>

            <div style={styles.detailsGrid}>
              <DetailItem
                label="Nom"
                value={selectedSection.nom}
              />

              <DetailItem
                label="Code"
                value={
                  selectedSection.code || "Non défini"
                }
              />

              <DetailItem
                label="Niveau"
                value={
                  selectedSection.niveau ||
                  "Non défini"
                }
              />

              <DetailItem
                label="Responsable"
                value={
                  selectedSection.responsable ||
                  "Non défini"
                }
              />

              <DetailItem
                label="Statut"
                value={
                  selectedSection.actif
                    ? "Active"
                    : "Inactive"
                }
              />

              <DetailItem
                label="Créée le"
                value={formatDate(
                  selectedSection.created_at
                )}
              />
            </div>

            <div style={styles.detailDescription}>
              <span style={styles.detailLabel}>
                Description
              </span>

              <div style={styles.detailDescriptionBox}>
                {selectedSection.description ||
                  "Aucune description disponible."}
              </div>
            </div>

            <div style={styles.modalFooter}>
              <button
                type="button"
                onClick={() => {
                  setShowDetails(false)
                  openEditForm(selectedSection)
                }}
                style={styles.primaryButton}
              >
                ✏️ Modifier
              </button>

              <button
                type="button"
                onClick={() =>
                  setShowDetails(false)
                }
                style={styles.secondaryButton}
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
      <div style={styles.statIcon}>{icon}</div>

      <div style={styles.statContent}>
        <span style={styles.statLabel}>
          {label}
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
// CHAMP FORMULAIRE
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
          <span style={styles.required}> *</span>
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
      "repeat(auto-fit, minmax(220px, 1fr))",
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
    padding: "12px 40px 12px 40px",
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
    animation: "jmSectionsSpin 0.8s linear infinite",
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
    minWidth: "850px",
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

  sectionCell: {
    display: "flex",
    alignItems: "center",
    gap: "11px",
    minWidth: "220px",
  },

  sectionIcon: {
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

  sectionName: {
    display: "block",
    color: "#101828",
    fontSize: "14px",
  },

  descriptionText: {
    display: "block",
    maxWidth: "310px",
    marginTop: "3px",
    color: "#98a2b3",
    fontSize: "11px",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },

  codeBadge: {
    display: "inline-flex",
    alignItems: "center",
    borderRadius: "7px",
    background: "#f2f4f7",
    color: "#344054",
    padding: "5px 8px",
    fontSize: "11px",
    fontWeight: 750,
  },

  muted: {
    color: "#98a2b3",
  },

  statusBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "5px",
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
// ANIMATION CSS
// ============================================================

if (
  typeof document !== "undefined" &&
  !document.getElementById("jm-sections-animation")
) {
  const style = document.createElement("style")

  style.id = "jm-sections-animation"

  style.textContent = `
    @keyframes jmSectionsSpin {
      from {
        transform: rotate(0deg);
      }
      to {
        transform: rotate(360deg);
      }
    }

    @media (max-width: 700px) {
      .jm-sections-mobile {
        grid-template-columns: 1fr !important;
      }
    }
  `

  document.head.appendChild(style)
}