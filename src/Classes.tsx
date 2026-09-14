import React, { useEffect, useMemo, useState } from "react"
import { supabase } from "./lib/supabaseClient"
import { getActivityTheme } from "./activityTheme"

type Props = {
  establishmentId: string
  onBack: () => void
}

type Classe = {
  id: string
  establishment_id: string
  nom: string
  niveau: string | null
  section: string | null
  annee_scolaire: string | null
  responsable: string | null
  capacite: number | null
  actif: boolean
  created_at?: string
}

type ClasseForm = {
  nom: string
  niveau: string
  section: string
  annee_scolaire: string
  responsable: string
  capacite: string
  actif: boolean
}

const initialForm: ClasseForm = {
  nom: "",
  niveau: "",
  section: "",
  annee_scolaire: "",
  responsable: "",
  capacite: "",
  actif: true,
}

export default function Classes({
  establishmentId,
  onBack,
}: Props) {
  const theme = getActivityTheme("ecole")

  const [classes, setClasses] = useState<Classe[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [search, setSearch] = useState("")

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [form, setForm] = useState<ClasseForm>(initialForm)

  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  useEffect(() => {
    chargerClasses()
  }, [establishmentId])

  async function chargerClasses() {
    setLoading(true)
    setError("")

    const { data, error } = await supabase
      .from("classes")
      .select(
        `
        id,
        establishment_id,
        nom,
        niveau,
        section,
        annee_scolaire,
        responsable,
        capacite,
        actif,
        created_at
        `
      )
      .eq("establishment_id", establishmentId)
      .order("niveau", { ascending: true })
      .order("nom", { ascending: true })

    if (error) {
      console.error(error)
      setError(
        "Impossible de charger les classes : " + error.message
      )
      setClasses([])
    } else {
      setClasses((data || []) as Classe[])
    }

    setLoading(false)
  }

  function afficherMessage(message: string) {
    setSuccess(message)

    setTimeout(() => {
      setSuccess("")
    }, 3000)
  }

  function ouvrirAjout() {
    setEditingId(null)
    setForm(initialForm)
    setError("")
    setShowForm(true)
  }

  function ouvrirModification(classe: Classe) {
    setEditingId(classe.id)

    setForm({
      nom: classe.nom || "",
      niveau: classe.niveau || "",
      section: classe.section || "",
      annee_scolaire: classe.annee_scolaire || "",
      responsable: classe.responsable || "",
      capacite:
        classe.capacite !== null && classe.capacite !== undefined
          ? String(classe.capacite)
          : "",
      actif: classe.actif ?? true,
    })

    setError("")
    setShowForm(true)
  }

  function fermerFormulaire() {
    if (saving) return

    setShowForm(false)
    setEditingId(null)
    setForm(initialForm)
    setError("")
  }

  function modifierChamp(
    champ: keyof ClasseForm,
    valeur: string | boolean
  ) {
    setForm((ancien) => ({
      ...ancien,
      [champ]: valeur,
    }))
  }

  async function enregistrerClasse(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    setError("")
    setSuccess("")

    const nom = form.nom.trim()

    if (!nom) {
      setError("Le nom de la classe est obligatoire.")
      return
    }

    let capacite: number | null = null

    if (form.capacite.trim() !== "") {
      const valeur = Number(form.capacite)

      if (!Number.isFinite(valeur) || valeur < 0) {
        setError(
          "La capacité doit être un nombre positif ou égal à zéro."
        )
        return
      }

      capacite = Math.floor(valeur)
    }

    setSaving(true)

    const donnees = {
      establishment_id: establishmentId,
      nom,
      niveau: form.niveau.trim() || null,
      section: form.section.trim() || null,
      annee_scolaire: form.annee_scolaire.trim() || null,
      responsable: form.responsable.trim() || null,
      capacite,
      actif: form.actif,
    }

    if (editingId) {
      const { error } = await supabase
        .from("classes")
        .update(donnees)
        .eq("id", editingId)
        .eq("establishment_id", establishmentId)

      if (error) {
        console.error(error)
        setError(
          "Erreur lors de la modification : " + error.message
        )
      } else {
        afficherMessage("Classe modifiée avec succès.")
        fermerFormulaire()
        await chargerClasses()
      }
    } else {
      const { error } = await supabase
        .from("classes")
        .insert(donnees)

      if (error) {
        console.error(error)
        setError(
          "Erreur lors de l'ajout : " + error.message
        )
      } else {
        afficherMessage("Classe ajoutée avec succès.")
        fermerFormulaire()
        await chargerClasses()
      }
    }

    setSaving(false)
  }

  async function supprimerClasse(classe: Classe) {
    const confirmation = window.confirm(
      `Voulez-vous vraiment supprimer la classe "${classe.nom}" ?\n\nAttention : si des élèves, présences ou notes sont déjà liés à cette classe, la suppression peut être refusée ou avoir des conséquences sur ces données.`
    )

    if (!confirmation) return

    setError("")
    setSuccess("")

    const { error } = await supabase
      .from("classes")
      .delete()
      .eq("id", classe.id)
      .eq("establishment_id", establishmentId)

    if (error) {
      console.error(error)

      setError(
        "Impossible de supprimer cette classe : " +
          error.message
      )

      return
    }

    afficherMessage("Classe supprimée avec succès.")
    await chargerClasses()
  }

  async function changerStatut(classe: Classe) {
    setError("")
    setSuccess("")

    const { error } = await supabase
      .from("classes")
      .update({
        actif: !classe.actif,
      })
      .eq("id", classe.id)
      .eq("establishment_id", establishmentId)

    if (error) {
      console.error(error)

      setError(
        "Impossible de modifier le statut : " +
          error.message
      )

      return
    }

    afficherMessage(
      classe.actif
        ? "Classe désactivée."
        : "Classe activée."
    )

    await chargerClasses()
  }

  const classesFiltrees = useMemo(() => {
    const terme = search.trim().toLowerCase()

    if (!terme) return classes

    return classes.filter((classe) => {
      const texte = [
        classe.nom,
        classe.niveau,
        classe.section,
        classe.annee_scolaire,
        classe.responsable,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()

      return texte.includes(terme)
    })
  }, [classes, search])

  const statistiques = useMemo(() => {
    const total = classes.length

    const actives = classes.filter(
      (classe) => classe.actif
    ).length

    const inactives = classes.filter(
      (classe) => !classe.actif
    ).length

    const capaciteTotale = classes.reduce(
      (total, classe) =>
        total + Number(classe.capacite || 0),
      0
    )

    return {
      total,
      actives,
      inactives,
      capaciteTotale,
    }
  }, [classes])

  function formatDate(date?: string) {
    if (!date) return "—"

    const valeur = new Date(date)

    if (Number.isNaN(valeur.getTime())) {
      return "—"
    }

    return valeur.toLocaleDateString("fr-FR")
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
              onClick={onBack}
              style={{
                border: "none",
                background: "transparent",
                color: theme.primary,
                fontWeight: 700,
                cursor: "pointer",
                padding: 0,
                marginBottom: "10px",
                fontSize: "14px",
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
              🏫 Gestion des classes
            </h1>

            <p
              style={{
                margin: "6px 0 0",
                color: theme.muted,
              }}
            >
              Organisez les classes, niveaux, sections et
              responsables de l'établissement.
            </p>
          </div>

          <button
            onClick={ouvrirAjout}
            style={{
              border: "none",
              background: theme.primary,
              color: "#ffffff",
              padding: "12px 18px",
              borderRadius: "10px",
              fontWeight: 700,
              cursor: "pointer",
              fontSize: "14px",
              boxShadow: "0 4px 12px rgba(37, 99, 235, 0.20)",
            }}
          >
            + Nouvelle classe
          </button>
        </div>

        {/* MESSAGES */}
        {error && (
          <div
            style={{
              background: "#fee2e2",
              border: "1px solid #fecaca",
              color: "#991b1b",
              padding: "12px 14px",
              borderRadius: "10px",
              marginBottom: "16px",
            }}
          >
            ⚠️ {error}
          </div>
        )}

        {success && (
          <div
            style={{
              background: "#dcfce7",
              border: "1px solid #bbf7d0",
              color: "#166534",
              padding: "12px 14px",
              borderRadius: "10px",
              marginBottom: "16px",
            }}
          >
            ✅ {success}
          </div>
        )}

        {/* STATISTIQUES */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "16px",
            marginBottom: "24px",
          }}
        >
          <StatCard
            icon="🏫"
            title="Total classes"
            value={statistiques.total}
            theme={theme}
          />

          <StatCard
            icon="✅"
            title="Classes actives"
            value={statistiques.actives}
            theme={theme}
          />

          <StatCard
            icon="⏸️"
            title="Classes inactives"
            value={statistiques.inactives}
            theme={theme}
          />

          <StatCard
            icon="👨‍🎓"
            title="Capacité totale"
            value={statistiques.capaciteTotale}
            theme={theme}
          />
        </div>

        {/* RECHERCHE */}
        <div
          style={{
            background: theme.card,
            border: `1px solid ${theme.border}`,
            borderRadius: "14px",
            padding: "16px",
            marginBottom: "20px",
          }}
        >
          <div
            style={{
              display: "flex",
              gap: "12px",
              flexWrap: "wrap",
            }}
          >
            <input
              type="text"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="🔎 Rechercher une classe, un niveau, une section..."
              style={{
                flex: 1,
                minWidth: "250px",
                padding: "12px 14px",
                borderRadius: "9px",
                border: `1px solid ${theme.border}`,
                outline: "none",
                fontSize: "14px",
                boxSizing: "border-box",
              }}
            />

            <button
              onClick={chargerClasses}
              style={{
                border: `1px solid ${theme.border}`,
                background: theme.primaryLight,
                color: theme.primaryDark,
                padding: "11px 16px",
                borderRadius: "9px",
                cursor: "pointer",
                fontWeight: 700,
              }}
            >
              ↻ Actualiser
            </button>
          </div>
        </div>

        {/* FORMULAIRE */}
        {showForm && (
          <div
            style={{
              background: theme.card,
              border: `1px solid ${theme.border}`,
              borderRadius: "14px",
              padding: "22px",
              marginBottom: "24px",
              boxShadow: "0 6px 20px rgba(15, 23, 42, 0.06)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "20px",
              }}
            >
              <h2
                style={{
                  margin: 0,
                  fontSize: "20px",
                }}
              >
                {editingId
                  ? "✏️ Modifier la classe"
                  : "➕ Ajouter une classe"}
              </h2>

              <button
                onClick={fermerFormulaire}
                disabled={saving}
                style={{
                  border: "none",
                  background: "transparent",
                  fontSize: "22px",
                  cursor: saving
                    ? "not-allowed"
                    : "pointer",
                  color: theme.muted,
                }}
              >
                ×
              </button>
            </div>

            <form onSubmit={enregistrerClasse}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: "16px",
                }}
              >
                <Field
                  label="Nom de la classe *"
                  value={form.nom}
                  onChange={(value) =>
                    modifierChamp("nom", value)
                  }
                  placeholder="Ex : 6e A"
                  theme={theme}
                />

                <SelectField
                  label="Niveau"
                  value={form.niveau}
                  onChange={(value) =>
                    modifierChamp("niveau", value)
                  }
                  options={[
                    "Maternelle",
                    "Primaire",
                    "Secondaire",
                    "Humanités",
                    "Autre",
                  ]}
                  placeholder="Sélectionner le niveau"
                  theme={theme}
                />

                <Field
                  label="Section"
                  value={form.section}
                  onChange={(value) =>
                    modifierChamp("section", value)
                  }
                  placeholder="Ex : Commerciale"
                  theme={theme}
                />

                <Field
                  label="Année scolaire"
                  value={form.annee_scolaire}
                  onChange={(value) =>
                    modifierChamp(
                      "annee_scolaire",
                      value
                    )
                  }
                  placeholder="Ex : 2026-2027"
                  theme={theme}
                />

                <Field
                  label="Responsable de classe"
                  value={form.responsable}
                  onChange={(value) =>
                    modifierChamp(
                      "responsable",
                      value
                    )
                  }
                  placeholder="Nom de l'enseignant"
                  theme={theme}
                />

                <Field
                  label="Capacité"
                  value={form.capacite}
                  onChange={(value) =>
                    modifierChamp("capacite", value)
                  }
                  placeholder="Ex : 50"
                  type="number"
                  min="0"
                  theme={theme}
                />
              </div>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "9px",
                  marginTop: "18px",
                  cursor: "pointer",
                  fontSize: "14px",
                  fontWeight: 600,
                }}
              >
                <input
                  type="checkbox"
                  checked={form.actif}
                  onChange={(event) =>
                    modifierChamp(
                      "actif",
                      event.target.checked
                    )
                  }
                />

                Classe active
              </label>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "10px",
                  marginTop: "22px",
                }}
              >
                <button
                  type="button"
                  onClick={fermerFormulaire}
                  disabled={saving}
                  style={{
                    border: `1px solid ${theme.border}`,
                    background: "#ffffff",
                    color: theme.text,
                    padding: "11px 18px",
                    borderRadius: "9px",
                    cursor: saving
                      ? "not-allowed"
                      : "pointer",
                    fontWeight: 700,
                  }}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    border: "none",
                    background: theme.primary,
                    color: "#ffffff",
                    padding: "11px 20px",
                    borderRadius: "9px",
                    cursor: saving
                      ? "not-allowed"
                      : "pointer",
                    fontWeight: 700,
                  }}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                    ? "Enregistrer les modifications"
                    : "Ajouter la classe"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TABLEAU */}
        <div
          style={{
            background: theme.card,
            border: `1px solid ${theme.border}`,
            borderRadius: "14px",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "18px 20px",
              borderBottom: `1px solid ${theme.border}`,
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
                  fontSize: "19px",
                }}
              >
                📋 Liste des classes
              </h2>

              <p
                style={{
                  margin: "4px 0 0",
                  color: theme.muted,
                  fontSize: "13px",
                }}
              >
                {classesFiltrees.length} classe(s)
                affichée(s)
              </p>
            </div>
          </div>

          {loading ? (
            <div
              style={{
                padding: "50px",
                textAlign: "center",
                color: theme.muted,
              }}
            >
              Chargement des classes...
            </div>
          ) : classesFiltrees.length === 0 ? (
            <div
              style={{
                padding: "55px 20px",
                textAlign: "center",
              }}
            >
              <div
                style={{
                  fontSize: "45px",
                  marginBottom: "10px",
                }}
              >
                🏫
              </div>

              <h3
                style={{
                  margin: "0 0 8px",
                }}
              >
                Aucune classe trouvée
              </h3>

              <p
                style={{
                  margin: 0,
                  color: theme.muted,
                }}
              >
                {search
                  ? "Aucune classe ne correspond à votre recherche."
                  : "Commencez par ajouter votre première classe."}
              </p>

              {!search && (
                <button
                  onClick={ouvrirAjout}
                  style={{
                    marginTop: "18px",
                    border: "none",
                    background: theme.primary,
                    color: "#ffffff",
                    padding: "11px 18px",
                    borderRadius: "9px",
                    cursor: "pointer",
                    fontWeight: 700,
                  }}
                >
                  + Ajouter une classe
                </button>
              )}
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
                  minWidth: "950px",
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: theme.primaryLight,
                    }}
                  >
                    <Th>Classe</Th>
                    <Th>Niveau</Th>
                    <Th>Section</Th>
                    <Th>Année scolaire</Th>
                    <Th>Responsable</Th>
                    <Th>Capacité</Th>
                    <Th>Statut</Th>
                    <Th>Créée le</Th>
                    <Th>Actions</Th>
                  </tr>
                </thead>

                <tbody>
                  {classesFiltrees.map((classe) => (
                    <tr
                      key={classe.id}
                      style={{
                        borderTop: `1px solid ${theme.border}`,
                      }}
                    >
                      <Td>
                        <strong>{classe.nom}</strong>
                      </Td>

                      <Td>
                        {classe.niveau || "—"}
                      </Td>

                      <Td>
                        {classe.section || "—"}
                      </Td>

                      <Td>
                        {classe.annee_scolaire || "—"}
                      </Td>

                      <Td>
                        {classe.responsable || "—"}
                      </Td>

                      <Td>
                        {classe.capacite !== null &&
                        classe.capacite !== undefined
                          ? `${classe.capacite} élèves`
                          : "—"}
                      </Td>

                      <Td>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            padding: "5px 9px",
                            borderRadius: "999px",
                            fontSize: "12px",
                            fontWeight: 700,
                            background: classe.actif
                              ? "#dcfce7"
                              : "#f1f5f9",
                            color: classe.actif
                              ? "#166534"
                              : "#64748b",
                          }}
                        >
                          {classe.actif
                            ? "Active"
                            : "Inactive"}
                        </span>
                      </Td>

                      <Td>
                        {formatDate(
                          classe.created_at
                        )}
                      </Td>

                      <Td>
                        <div
                          style={{
                            display: "flex",
                            gap: "7px",
                            flexWrap: "wrap",
                          }}
                        >
                          <ActionButton
                            label="Modifier"
                            onClick={() =>
                              ouvrirModification(
                                classe
                              )
                            }
                            theme={theme}
                          />

                          <ActionButton
                            label={
                              classe.actif
                                ? "Désactiver"
                                : "Activer"
                            }
                            onClick={() =>
                              changerStatut(
                                classe
                              )
                            }
                            theme={theme}
                          />

                          <ActionButton
                            label="Supprimer"
                            onClick={() =>
                              supprimerClasse(
                                classe
                              )
                            }
                            danger
                            theme={theme}
                          />
                        </div>
                      </Td>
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

/* ============================================
   COMPOSANTS UI
============================================ */

function StatCard({
  icon,
  title,
  value,
  theme,
}: {
  icon: string
  title: string
  value: number
  theme: ReturnType<typeof getActivityTheme>
}) {
  return (
    <div
      style={{
        background: theme.card,
        border: `1px solid ${theme.border}`,
        borderRadius: "14px",
        padding: "18px",
        display: "flex",
        alignItems: "center",
        gap: "14px",
      }}
    >
      <div
        style={{
          width: "48px",
          height: "48px",
          borderRadius: "12px",
          background: theme.primaryLight,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "22px",
          flexShrink: 0,
        }}
      >
        {icon}
      </div>

      <div>
        <div
          style={{
            fontSize: "13px",
            color: theme.muted,
            marginBottom: "4px",
          }}
        >
          {title}
        </div>

        <div
          style={{
            fontSize: "25px",
            fontWeight: 800,
          }}
        >
          {value}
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
  type = "text",
  min,
  theme,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
  min?: string
  theme: ReturnType<typeof getActivityTheme>
}) {
  return (
    <div>
      <label
        style={{
          display: "block",
          fontSize: "13px",
          fontWeight: 700,
          marginBottom: "7px",
        }}
      >
        {label}
      </label>

      <input
        type={type}
        value={value}
        min={min}
        onChange={(event) =>
          onChange(event.target.value)
        }
        placeholder={placeholder}
        style={{
          width: "100%",
          boxSizing: "border-box",
          padding: "11px 12px",
          borderRadius: "9px",
          border: `1px solid ${theme.border}`,
          outline: "none",
          fontSize: "14px",
          background: "#ffffff",
          color: theme.text,
        }}
      />
    </div>
  )
}

function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder,
  theme,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: string[]
  placeholder: string
  theme: ReturnType<typeof getActivityTheme>
}) {
  return (
    <div>
      <label
        style={{
          display: "block",
          fontSize: "13px",
          fontWeight: 700,
          marginBottom: "7px",
        }}
      >
        {label}
      </label>

      <select
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
        style={{
          width: "100%",
          boxSizing: "border-box",
          padding: "11px 12px",
          borderRadius: "9px",
          border: `1px solid ${theme.border}`,
          outline: "none",
          fontSize: "14px",
          background: "#ffffff",
          color: theme.text,
        }}
      >
        <option value="">{placeholder}</option>

        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  )
}

function Th({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <th
      style={{
        textAlign: "left",
        padding: "13px 12px",
        fontSize: "12px",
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
}: {
  children: React.ReactNode
}) {
  return (
    <td
      style={{
        padding: "13px 12px",
        fontSize: "13px",
        verticalAlign: "middle",
      }}
    >
      {children}
    </td>
  )
}

function ActionButton({
  label,
  onClick,
  theme,
  danger = false,
}: {
  label: string
  onClick: () => void
  theme: ReturnType<typeof getActivityTheme>
  danger?: boolean
}) {
  return (
    <button
      onClick={onClick}
      style={{
        border: `1px solid ${
          danger ? "#fecaca" : theme.border
        }`,
        background: danger
          ? "#fef2f2"
          : theme.primaryLight,
        color: danger
          ? "#b91c1c"
          : theme.primaryDark,
        padding: "7px 9px",
        borderRadius: "7px",
        cursor: "pointer",
        fontSize: "11px",
        fontWeight: 700,
      }}
    >
      {label}
    </button>
  )
}