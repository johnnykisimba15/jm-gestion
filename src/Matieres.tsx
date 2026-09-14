import {
  useEffect,
  useMemo,
  useState,
   type FormEvent,
  type ReactNode,
} from "react"

import { supabase } from "./lib/supabaseClient"

type Props = {
  establishmentId: string
  onBack: () => void
}

type Matiere = {
  id: string
  establishment_id: string
  nom: string
  code: string | null
  description: string | null
  coefficient: number | null
  actif: boolean | null
  created_at: string
}

type FormData = {
  nom: string
  code: string
  description: string
  coefficient: string
}

type Theme = {
  primary: string
  primaryDark: string
  primaryLight: string
  secondary: string
  background: string
  card: string
  text: string
  muted: string
  border: string
  success: string
  danger: string
  warning: string
}

const emptyForm: FormData = {
  nom: "",
  code: "",
  description: "",
  coefficient: "1",
}

const theme: Theme = {
  primary: "#2563eb",
  primaryDark: "#1d4ed8",
  primaryLight: "#dbeafe",
  secondary: "#0ea5e9",
  background: "#f8fbff",
  card: "#ffffff",
  text: "#0f172a",
  muted: "#64748b",
  border: "#dbeafe",
  success: "#16a34a",
  danger: "#dc2626",
  warning: "#d97706",
}

export default function Matieres({
  establishmentId,
  onBack,
}: Props) {
  const [matieres, setMatieres] = useState<Matiere[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all")

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<FormData>(emptyForm)

  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  useEffect(() => {
    void chargerMatieres()
  }, [establishmentId])

  async function chargerMatieres() {
    try {
      setLoading(true)
      setError("")

      const { data, error } = await supabase
        .from("matieres")
        .select(
          "id, establishment_id, nom, code, description, coefficient, actif, created_at",
        )
        .eq("establishment_id", establishmentId)
        .order("nom", { ascending: true })

      if (error) {
        console.error(error)
        setError(error.message)
        return
      }

      setMatieres((data || []) as Matiere[])
    } catch (err) {
      console.error(err)
      setError("Impossible de charger les matières.")
    } finally {
      setLoading(false)
    }
  }

  function afficherMessage(text: string) {
    setMessage(text)

    setTimeout(() => {
      setMessage("")
    }, 3000)
  }

  function ouvrirAjout() {
    setEditingId(null)
    setForm(emptyForm)
    setError("")
    setMessage("")
    setShowForm(true)
  }

  function ouvrirEdition(matiere: Matiere) {
    setEditingId(matiere.id)

    setForm({
      nom: matiere.nom || "",
      code: matiere.code || "",
      description: matiere.description || "",
      coefficient:
        matiere.coefficient !== null &&
        matiere.coefficient !== undefined
          ? String(matiere.coefficient)
          : "1",
    })

    setError("")
    setMessage("")
    setShowForm(true)
  }

  function fermerFormulaire() {
    setShowForm(false)
    setEditingId(null)
    setForm(emptyForm)
    setError("")
  }

  function modifierChamp(
    champ: keyof FormData,
    valeur: string,
  ) {
    setForm((ancien) => ({
      ...ancien,
      [champ]: valeur,
    }))
  }

  async function enregistrerMatiere(
    e: FormEvent<HTMLFormElement>,
  ) {
    e.preventDefault()

    setError("")
    setMessage("")

    const nom = form.nom.trim()
    const code = form.code.trim()
    const description = form.description.trim()

    if (!nom) {
      setError("Le nom de la matière est obligatoire.")
      return
    }

    const coefficient = Number(form.coefficient)

    if (
      !form.coefficient.trim() ||
      Number.isNaN(coefficient) ||
      coefficient <= 0
    ) {
      setError(
        "Le coefficient doit être un nombre supérieur à 0.",
      )
      return
    }

    try {
      setSaving(true)

      if (editingId) {
        const { error } = await supabase
          .from("matieres")
          .update({
            nom,
            code: code || null,
            description: description || null,
            coefficient,
          })
          .eq("id", editingId)
          .eq("establishment_id", establishmentId)

        if (error) {
          console.error(error)
          setError(error.message)
          return
        }

        afficherMessage("Matière modifiée avec succès.")
      } else {
        const { error } = await supabase
          .from("matieres")
          .insert({
            establishment_id: establishmentId,
            nom,
            code: code || null,
            description: description || null,
            coefficient,
            actif: true,
          })

        if (error) {
          console.error(error)
          setError(error.message)
          return
        }

        afficherMessage("Matière ajoutée avec succès.")
      }

      fermerFormulaire()
      await chargerMatieres()
    } catch (err) {
      console.error(err)
      setError(
        "Une erreur est survenue lors de l'enregistrement.",
      )
    } finally {
      setSaving(false)
    }
  }

  async function changerStatut(matiere: Matiere) {
    try {
      setError("")

      const nouveauStatut = !matiere.actif

      const { error } = await supabase
        .from("matieres")
        .update({
          actif: nouveauStatut,
        })
        .eq("id", matiere.id)
        .eq("establishment_id", establishmentId)

      if (error) {
        console.error(error)
        setError(error.message)
        return
      }

      afficherMessage(
        nouveauStatut
          ? "Matière activée."
          : "Matière désactivée.",
      )

      await chargerMatieres()
    } catch (err) {
      console.error(err)
      setError("Impossible de modifier le statut.")
    }
  }

  async function supprimerMatiere(matiere: Matiere) {
    const confirmation = window.confirm(
      `Voulez-vous vraiment supprimer la matière "${matiere.nom}" ?`,
    )

    if (!confirmation) {
      return
    }

    try {
      setError("")

      const { error } = await supabase
        .from("matieres")
        .delete()
        .eq("id", matiere.id)
        .eq("establishment_id", establishmentId)

      if (error) {
        console.error(error)
        setError(
          "Impossible de supprimer cette matière. Elle peut être utilisée dans les notes.",
        )
        return
      }

      afficherMessage("Matière supprimée avec succès.")

      await chargerMatieres()
    } catch (err) {
      console.error(err)
      setError(
        "Une erreur est survenue lors de la suppression.",
      )
    }
  }

  const matieresFiltrees = useMemo(() => {
    const terme = search.trim().toLowerCase()

    return matieres.filter((matiere) => {
      const correspondRecherche =
        !terme ||
        matiere.nom.toLowerCase().includes(terme) ||
        (matiere.code || "")
          .toLowerCase()
          .includes(terme) ||
        (matiere.description || "")
          .toLowerCase()
          .includes(terme)

      const correspondStatut =
        statusFilter === "all" ||
        (statusFilter === "active" && matiere.actif) ||
        (statusFilter === "inactive" && !matiere.actif)

      return (
        correspondRecherche &&
        correspondStatut
      )
    })
  }, [matieres, search, statusFilter])

  const totalMatieres = matieres.length

  const matieresActives = matieres.filter(
    (matiere) => matiere.actif,
  ).length

  const matieresInactives =
    totalMatieres - matieresActives

  const coefficientTotal = matieres.reduce(
    (total, matiere) =>
      total + Number(matiere.coefficient || 0),
    0,
  )

  function formatDate(date: string) {
    if (!date) return "-"

    const d = new Date(date)

    if (Number.isNaN(d.getTime())) {
      return "-"
    }

    return d.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    })
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: theme.background,
        color: theme.text,
        padding: "24px",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          maxWidth: "1400px",
          margin: "0 auto",
        }}
      >
        {/* HEADER */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "16px",
            flexWrap: "wrap",
            marginBottom: "24px",
          }}
        >
          <div>
            <button
              type="button"
              onClick={onBack}
              style={{
                border: "none",
                background: "transparent",
                color: theme.primary,
                cursor: "pointer",
                fontWeight: 700,
                padding: 0,
                marginBottom: "8px",
              }}
            >
              ← Retour au tableau de bord
            </button>

            <h1
              style={{
                margin: 0,
                fontSize: "30px",
                fontWeight: 800,
              }}
            >
              📚 Cours & Matières
            </h1>

            <p
              style={{
                margin: "6px 0 0",
                color: theme.muted,
              }}
            >
              Gestion des matières enseignées dans
              l'établissement.
            </p>
          </div>

          <button
            type="button"
            onClick={ouvrirAjout}
            style={{
              background: theme.primary,
              color: "#fff",
              border: "none",
              borderRadius: "12px",
              padding: "12px 18px",
              fontWeight: 700,
              cursor: "pointer",
              boxShadow:
                "0 8px 20px rgba(37, 99, 235, 0.18)",
            }}
          >
            + Ajouter une matière
          </button>
        </div>

        {/* MESSAGES */}
        {message && (
          <div
            style={{
              background: "#ecfdf5",
              border: "1px solid #bbf7d0",
              color: "#166534",
              padding: "12px 16px",
              borderRadius: "10px",
              marginBottom: "16px",
              fontWeight: 600,
            }}
          >
            ✅ {message}
          </div>
        )}

        {error && (
          <div
            style={{
              background: "#fef2f2",
              border: "1px solid #fecaca",
              color: "#991b1b",
              padding: "12px 16px",
              borderRadius: "10px",
              marginBottom: "16px",
              fontWeight: 600,
            }}
          >
            ⚠️ {error}
          </div>
        )}

        {/* STATISTIQUES */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(210px, 1fr))",
            gap: "16px",
            marginBottom: "24px",
          }}
        >
          <StatCard
            title="Total matières"
            value={totalMatieres}
            icon="📚"
            theme={theme}
          />

          <StatCard
            title="Matières actives"
            value={matieresActives}
            icon="✅"
            theme={theme}
          />

          <StatCard
            title="Matières inactives"
            value={matieresInactives}
            icon="⏸️"
            theme={theme}
          />

          <StatCard
            title="Total coefficients"
            value={coefficientTotal}
            icon="🧮"
            theme={theme}
          />
        </div>

        {/* FILTRES */}
        <div
          style={{
            background: theme.card,
            border:
              `1px solid ${theme.border}`,
            borderRadius: "16px",
            padding: "18px",
            marginBottom: "20px",
            boxShadow:
              "0 8px 30px rgba(15, 23, 42, 0.05)",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "minmax(240px, 1fr) 200px",
              gap: "12px",
            }}
          >
            <input
              type="text"
              placeholder="🔎 Rechercher une matière, un code..."
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "12px 14px",
                border:
                  `1px solid ${theme.border}`,
                borderRadius: "10px",
                outline: "none",
                fontSize: "14px",
              }}
            />

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as
                    | "all"
                    | "active"
                    | "inactive",
                )
              }
              style={{
                width: "100%",
                padding: "12px 14px",
                border:
                  `1px solid ${theme.border}`,
                borderRadius: "10px",
                background: "#fff",
                outline: "none",
                fontSize: "14px",
              }}
            >
              <option value="all">
                Tous les statuts
              </option>

              <option value="active">
                Actives
              </option>

              <option value="inactive">
                Inactives
              </option>
            </select>
          </div>
        </div>

        {/* FORMULAIRE */}
        {showForm && (
          <div
            style={{
              background: theme.card,
              border:
                `1px solid ${theme.border}`,
              borderRadius: "16px",
              padding: "22px",
              marginBottom: "20px",
              boxShadow:
                "0 8px 30px rgba(15, 23, 42, 0.06)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                marginBottom: "18px",
              }}
            >
              <div>
                <h2
                  style={{
                    margin: 0,
                    fontSize: "20px",
                  }}
                >
                  {editingId
                    ? "✏️ Modifier la matière"
                    : "➕ Nouvelle matière"}
                </h2>

                <p
                  style={{
                    margin: "5px 0 0",
                    color: theme.muted,
                    fontSize: "14px",
                  }}
                >
                  Remplissez les informations de la
                  matière.
                </p>
              </div>

              <button
                type="button"
                onClick={fermerFormulaire}
                style={{
                  border: "none",
                  background: "#f1f5f9",
                  color: theme.text,
                  width: "38px",
                  height: "38px",
                  borderRadius: "50%",
                  cursor: "pointer",
                  fontSize: "18px",
                }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={enregistrerMatiere}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: "16px",
                }}
              >
                <Field
                  label="Nom de la matière *"
                  value={form.nom}
                  onChange={(value) =>
                    modifierChamp("nom", value)
                  }
                  placeholder="Ex. Mathématiques"
                  theme={theme}
                />

                <Field
                  label="Code"
                  value={form.code}
                  onChange={(value) =>
                    modifierChamp("code", value)
                  }
                  placeholder="Ex. MATH"
                  theme={theme}
                />

                <Field
                  label="Coefficient *"
                  type="number"
                  value={form.coefficient}
                  onChange={(value) =>
                    modifierChamp(
                      "coefficient",
                      value,
                    )
                  }
                  placeholder="Ex. 2"
                  theme={theme}
                  min="0.1"
                  step="0.1"
                />

                <div
                  style={{
                    gridColumn: "1 / -1",
                  }}
                >
                  <Field
                    label="Description"
                    value={form.description}
                    onChange={(value) =>
                      modifierChamp(
                        "description",
                        value,
                      )
                    }
                    placeholder="Description ou informations complémentaires..."
                    theme={theme}
                    textarea
                  />
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "10px",
                  marginTop: "20px",
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="button"
                  onClick={fermerFormulaire}
                  style={{
                    background: "#f1f5f9",
                    color: theme.text,
                    border: "none",
                    borderRadius: "10px",
                    padding: "11px 18px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    background: saving
                      ? "#94a3b8"
                      : theme.primary,
                    color: "#fff",
                    border: "none",
                    borderRadius: "10px",
                    padding: "11px 18px",
                    fontWeight: 700,
                    cursor: saving
                      ? "not-allowed"
                      : "pointer",
                  }}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                    ? "Enregistrer les modifications"
                    : "Ajouter la matière"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TABLEAU */}
        <div
          style={{
            background: theme.card,
            border:
              `1px solid ${theme.border}`,
            borderRadius: "16px",
            overflow: "hidden",
            boxShadow:
              "0 8px 30px rgba(15, 23, 42, 0.05)",
          }}
        >
          <div
            style={{
              padding: "18px 20px",
              borderBottom:
                `1px solid ${theme.border}`,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: "18px",
                }}
              >
                Liste des matières
              </h2>

              <p
                style={{
                  margin: "5px 0 0",
                  color: theme.muted,
                  fontSize: "13px",
                }}
              >
                {matieresFiltrees.length} matière
                {matieresFiltrees.length !== 1
                  ? "s"
                  : ""}{" "}
                affichée
                {matieresFiltrees.length !== 1
                  ? "s"
                  : ""}
              </p>
            </div>
          </div>

          {loading ? (
            <div
              style={{
                padding: "50px 20px",
                textAlign: "center",
                color: theme.muted,
              }}
            >
              <div
                style={{
                  fontSize: "30px",
                  marginBottom: "10px",
                }}
              >
                ⏳
              </div>

              Chargement des matières...
            </div>
          ) : matieresFiltrees.length === 0 ? (
            <div
              style={{
                padding: "60px 20px",
                textAlign: "center",
                color: theme.muted,
              }}
            >
              <div
                style={{
                  fontSize: "45px",
                  marginBottom: "10px",
                }}
              >
                📚
              </div>

              <h3
                style={{
                  margin: "0 0 8px",
                  color: theme.text,
                }}
              >
                Aucune matière trouvée
              </h3>

              <p
                style={{
                  margin: 0,
                }}
              >
                Ajoutez votre première matière ou
                modifiez votre recherche.
              </p>
            </div>
          ) : (
            <div
              style={{
                overflowX: "auto",
              }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  minWidth: "850px",
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: "#f8fafc",
                    }}
                  >
                    <Th>Nom</Th>
                    <Th>Code</Th>
                    <Th>Description</Th>
                    <Th>Coefficient</Th>
                    <Th>Statut</Th>
                    <Th>Créée le</Th>
                    <Th align="right">
                      Actions
                    </Th>
                  </tr>
                </thead>

                <tbody>
                  {matieresFiltrees.map(
                    (matiere) => (
                      <tr
                        key={matiere.id}
                        style={{
                          borderTop:
                            `1px solid ${theme.border}`,
                        }}
                      >
                        <Td>
                          <div
                            style={{
                              fontWeight: 700,
                            }}
                          >
                            {matiere.nom}
                          </div>
                        </Td>

                        <Td>
                          {matiere.code || "-"}
                        </Td>

                        <Td>
                          <span
                            style={{
                              color: theme.muted,
                            }}
                          >
                            {matiere.description ||
                              "Aucune description"}
                          </span>
                        </Td>

                        <Td>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent:
                                "center",
                              minWidth: "40px",
                              padding: "5px 9px",
                              background:
                                theme.primaryLight,
                              color:
                                theme.primaryDark,
                              borderRadius: "8px",
                              fontWeight: 800,
                            }}
                          >
                            {matiere.coefficient ??
                              1}
                          </span>
                        </Td>

                        <Td>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                              padding: "6px 10px",
                              borderRadius: "999px",
                              background:
                                matiere.actif
                                  ? "#dcfce7"
                                  : "#f1f5f9",
                              color:
                                matiere.actif
                                  ? "#166534"
                                  : "#64748b",
                              fontWeight: 700,
                              fontSize: "12px",
                            }}
                          >
                            {matiere.actif
                              ? "● Active"
                              : "● Inactive"}
                          </span>
                        </Td>

                        <Td>
                          {formatDate(
                            matiere.created_at,
                          )}
                        </Td>

                        <Td align="right">
                          <div
                            style={{
                              display: "flex",
                              justifyContent:
                                "flex-end",
                              gap: "7px",
                              flexWrap: "wrap",
                            }}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                ouvrirEdition(
                                  matiere,
                                )
                              }
                              style={{
                                border: "none",
                                background:
                                  theme.primaryLight,
                                color:
                                  theme.primaryDark,
                                borderRadius: "8px",
                                padding:
                                  "8px 10px",
                                cursor: "pointer",
                                fontWeight: 700,
                              }}
                            >
                              ✏️ Modifier
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                changerStatut(
                                  matiere,
                                )
                              }
                              style={{
                                border: "none",
                                background:
                                  matiere.actif
                                    ? "#fff7ed"
                                    : "#ecfdf5",
                                color:
                                  matiere.actif
                                    ? "#c2410c"
                                    : "#166534",
                                borderRadius: "8px",
                                padding:
                                  "8px 10px",
                                cursor: "pointer",
                                fontWeight: 700,
                              }}
                            >
                              {matiere.actif
                                ? "⏸ Désactiver"
                                : "▶ Activer"}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                supprimerMatiere(
                                  matiere,
                                )
                              }
                              style={{
                                border: "none",
                                background:
                                  "#fef2f2",
                                color:
                                  theme.danger,
                                borderRadius: "8px",
                                padding:
                                  "8px 10px",
                                cursor: "pointer",
                                fontWeight: 700,
                              }}
                            >
                              🗑 Supprimer
                            </button>
                          </div>
                        </Td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  theme,
  type = "text",
  min,
  step,
  textarea = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  theme: Theme
  type?: string
  min?: string
  step?: string
  textarea?: boolean
}) {
  return (
    <label
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "7px",
      }}
    >
      <span
        style={{
          fontSize: "13px",
          fontWeight: 700,
          color: theme.text,
        }}
      >
        {label}
      </span>

      {textarea ? (
        <textarea
          value={value}
          onChange={(e) =>
            onChange(e.target.value)
          }
          placeholder={placeholder}
          rows={4}
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: "12px 14px",
            border:
              `1px solid ${theme.border}`,
            borderRadius: "10px",
            outline: "none",
            fontSize: "14px",
            resize: "vertical",
            fontFamily: "inherit",
          }}
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) =>
            onChange(e.target.value)
          }
          placeholder={placeholder}
          min={min}
          step={step}
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: "12px 14px",
            border:
              `1px solid ${theme.border}`,
            borderRadius: "10px",
            outline: "none",
            fontSize: "14px",
          }}
        />
      )}
    </label>
  )
}

function StatCard({
  title,
  value,
  icon,
  theme,
}: {
  title: string
  value: number
  icon: string
  theme: Theme
}) {
  return (
    <div
      style={{
        background: theme.card,
        border:
          `1px solid ${theme.border}`,
        borderRadius: "16px",
        padding: "18px",
        boxShadow:
          "0 8px 25px rgba(15, 23, 42, 0.05)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
        }}
      >
        <div>
          <div
            style={{
              color: theme.muted,
              fontSize: "13px",
              fontWeight: 600,
              marginBottom: "6px",
            }}
          >
            {title}
          </div>

          <div
            style={{
              fontSize: "27px",
              fontWeight: 800,
            }}
          >
            {value}
          </div>
        </div>

        <div
          style={{
            width: "48px",
            height: "48px",
            borderRadius: "14px",
            background:
              theme.primaryLight,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "23px",
          }}
        >
          {icon}
        </div>
      </div>
    </div>
  )
}

function Th({
  children,
  align = "left",
}: {
  children: ReactNode
  align?: "left" | "center" | "right"
}) {
  return (
    <th
      style={{
        padding: "13px 14px",
        textAlign: align,
        fontSize: "12px",
        textTransform: "uppercase",
        letterSpacing: "0.03em",
        color: "#64748b",
        fontWeight: 800,
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </th>
  )
}

function Td({
  children,
  align = "left",
}: {
  children: ReactNode
  align?: "left" | "center" | "right"
}) {
  return (
    <td
      style={{
        padding: "14px",
        textAlign: align,
        fontSize: "14px",
        verticalAlign: "middle",
      }}
    >
      {children}
    </td>
  )
}