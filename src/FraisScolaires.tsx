import React, { useEffect, useMemo, useState } from "react"
import { supabase } from "./lib/supabaseClient"
import { getActivityTheme } from "./activityTheme"

type Props = {
  establishmentId: string
  onBack: () => void
}

type Frais = {
  id: string
  establishment_id: string
  nom: string
  description: string | null
  categorie: string
  periode: string | null
  montant: number
  devise: string
  niveau: string | null
  obligatoire: boolean
  actif: boolean
  created_at?: string
}

const categories = [
  "Scolarité",
  "Frais mensuels",
  "Inscription",
  "Réinscription",
  "Examen",
  "Bulletin",
  "Frais de l'État",
  "Tenue scolaire",
  "Matériel scolaire",
  "Transport",
  "Cantine",
  "Construction",
  "Activité scolaire",
  "Autre",
]

const periodes = [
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

const niveaux = [
  "Tous les niveaux",
  "Maternelle",
  "Primaire",
  "Secondaire",
  "Humanités",
  "Autre",
]

const emptyForm = {
  nom: "",
  description: "",
  categorie: "Frais mensuels",
  periode: "Toute l'année",
  montant: "",
  devise: "CDF",
  niveau: "Tous les niveaux",
  obligatoire: true,
  actif: true,
}

export default function FraisScolaires({
  establishmentId,
  onBack,
}: Props) {
  const theme = getActivityTheme("ecole")

  const [frais, setFrais] = useState<Frais[]>([])
  const [form, setForm] = useState(emptyForm)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [filterCategorie, setFilterCategorie] = useState("Toutes")
  const [filterDevise, setFilterDevise] = useState("Toutes")
  const [filterStatut, setFilterStatut] = useState("Tous")

  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    chargerFrais()
  }, [establishmentId])

  async function chargerFrais() {
    setLoading(true)
    setError("")

    try {
      const { data, error } = await supabase
        .from("frais_scolaires")
        .select(
          `
          id,
          establishment_id,
          nom,
          description,
          categorie,
          periode,
          montant,
          devise,
          niveau,
          obligatoire,
          actif,
          created_at
        `
        )
        .eq("establishment_id", establishmentId)
        .order("categorie", { ascending: true })
        .order("nom", { ascending: true })

      if (error) throw error

      setFrais(data || [])
    } catch (err: any) {
      setError(
        err?.message ||
          "Impossible de charger les frais scolaires."
      )
    } finally {
      setLoading(false)
    }
  }

  function ouvrirNouveau() {
    setEditingId(null)

    setForm({
      ...emptyForm,
    })

    setShowForm(true)
    setError("")
  }

  function modifier(fraisItem: Frais) {
    setEditingId(fraisItem.id)

    setForm({
      nom: fraisItem.nom,
      description: fraisItem.description || "",
      categorie: fraisItem.categorie || "Autre",
      periode: fraisItem.periode || "Toute l'année",
      montant: String(fraisItem.montant),
      devise: fraisItem.devise || "CDF",
      niveau: fraisItem.niveau || "Tous les niveaux",
      obligatoire: fraisItem.obligatoire,
      actif: fraisItem.actif,
    })

    setShowForm(true)
    setError("")
  }

  function fermerFormulaire() {
    setShowForm(false)
    setEditingId(null)
    setForm({
      ...emptyForm,
    })
  }

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault()

    setError("")

    if (!form.nom.trim()) {
      setError("Le nom du frais est obligatoire.")
      return
    }

    const montant = Number(form.montant)

    if (!Number.isFinite(montant) || montant < 0) {
      setError("Veuillez saisir un montant valide.")
      return
    }

    setSaving(true)

    try {
      const payload = {
        establishment_id: establishmentId,
        nom: form.nom.trim(),
        description:
          form.description.trim() || null,
        categorie: form.categorie,
        periode: form.periode,
        montant,
        devise: form.devise,
        niveau:
          form.niveau === "Tous les niveaux"
            ? null
            : form.niveau,
        obligatoire: form.obligatoire,
        actif: form.actif,
      }

      if (editingId) {
        const { error } = await supabase
          .from("frais_scolaires")
          .update(payload)
          .eq("id", editingId)
          .eq("establishment_id", establishmentId)

        if (error) throw error
      } else {
        const { error } = await supabase
          .from("frais_scolaires")
          .insert(payload)

        if (error) throw error
      }

      await chargerFrais()
      fermerFormulaire()
    } catch (err: any) {
      setError(
        err?.message ||
          "Impossible d'enregistrer ce frais."
      )
    } finally {
      setSaving(false)
    }
  }

  async function supprimer(id: string) {
    const confirmation = window.confirm(
      "Voulez-vous vraiment supprimer ce frais scolaire ?"
    )

    if (!confirmation) return

    try {
      const { error } = await supabase
        .from("frais_scolaires")
        .delete()
        .eq("id", id)
        .eq("establishment_id", establishmentId)

      if (error) throw error

      await chargerFrais()
    } catch (err: any) {
      setError(
        err?.message ||
          "Impossible de supprimer ce frais."
      )
    }
  }

  async function changerStatut(item: Frais) {
    try {
      const { error } = await supabase
        .from("frais_scolaires")
        .update({
          actif: !item.actif,
        })
        .eq("id", item.id)
        .eq("establishment_id", establishmentId)

      if (error) throw error

      await chargerFrais()
    } catch (err: any) {
      setError(
        err?.message ||
          "Impossible de modifier le statut."
      )
    }
  }

  const fraisFiltres = useMemo(() => {
    const recherche = search.trim().toLowerCase()

    return frais.filter((item) => {
      const correspondRecherche =
        !recherche ||
        item.nom.toLowerCase().includes(recherche) ||
        (item.description || "")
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
        (filterStatut === "Actifs" && item.actif) ||
        (filterStatut === "Inactifs" && !item.actif)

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

  const statistiques = useMemo(() => {
    const actifs = frais.filter((f) => f.actif)

    const totalCDF = actifs
      .filter((f) => f.devise === "CDF")
      .reduce((total, f) => total + Number(f.montant), 0)

    const totalUSD = actifs
      .filter((f) => f.devise === "USD")
      .reduce((total, f) => total + Number(f.montant), 0)

    const fraisEtat = actifs.filter(
      (f) => f.categorie === "Frais de l'État"
    )

    const totalEtatCDF = fraisEtat
      .filter((f) => f.devise === "CDF")
      .reduce((total, f) => total + Number(f.montant), 0)

    const totalEtatUSD = fraisEtat
      .filter((f) => f.devise === "USD")
      .reduce((total, f) => total + Number(f.montant), 0)

    const mensuels = actifs.filter(
      (f) => f.categorie === "Frais mensuels"
    )

    return {
      total: frais.length,
      actifs: actifs.length,
      totalCDF,
      totalUSD,
      fraisEtat: fraisEtat.length,
      totalEtatCDF,
      totalEtatUSD,
      mensuels: mensuels.length,
    }
  }, [frais])

  function formatMontant(
    montant: number,
    devise: string
  ) {
    return `${Number(montant).toLocaleString(
      "fr-FR"
    )} ${devise}`
  }

  function couleurCategorie(categorie: string) {
    if (categorie === "Frais de l'État") {
      return {
        background: "#fef3c7",
        color: "#92400e",
      }
    }

    if (categorie === "Frais mensuels") {
      return {
        background: theme.primaryLight,
        color: theme.primaryDark,
      }
    }

    if (categorie === "Scolarité") {
      return {
        background: "#dcfce7",
        color: "#166534",
      }
    }

    return {
      background: "#f1f5f9",
      color: "#475569",
    }
  }

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: theme.background,
          padding: 30,
          color: theme.text,
        }}
      >
        Chargement des frais scolaires...
      </div>
    )
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: theme.background,
        padding: 24,
        color: theme.text,
      }}
    >
      {/* EN-TÊTE */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 15,
          flexWrap: "wrap",
          marginBottom: 25,
        }}
      >
        <div>
          <button
            onClick={onBack}
            style={{
              border: "none",
              background: "transparent",
              color: theme.primary,
              cursor: "pointer",
              fontWeight: 700,
              marginBottom: 8,
            }}
          >
            ← Retour au tableau de bord
          </button>

          <h1
            style={{
              margin: 0,
              fontSize: 28,
            }}
          >
            💰 Frais scolaires
          </h1>

          <p
            style={{
              margin: "7px 0 0",
              color: theme.muted,
            }}
          >
            Gestion de tous les frais de l'établissement
          </p>
        </div>

        <button
          onClick={ouvrirNouveau}
          style={{
            border: "none",
            borderRadius: 10,
            padding: "12px 18px",
            background: theme.primary,
            color: "white",
            cursor: "pointer",
            fontWeight: 700,
          }}
        >
          + Ajouter un frais
        </button>
      </div>

      {/* ERREUR */}
      {error && (
        <div
          style={{
            background: "#fee2e2",
            color: "#991b1b",
            padding: 14,
            borderRadius: 10,
            marginBottom: 20,
          }}
        >
          {error}
        </div>
      )}

      {/* STATISTIQUES */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 15,
          marginBottom: 24,
        }}
      >
        <StatCard
          title="Frais enregistrés"
          value={String(statistiques.total)}
          icon="📋"
          theme={theme}
        />

        <StatCard
          title="Frais actifs"
          value={String(statistiques.actifs)}
          icon="✅"
          theme={theme}
        />

        <StatCard
          title="Frais mensuels"
          value={String(statistiques.mensuels)}
          icon="📅"
          theme={theme}
        />

        <StatCard
          title="Frais de l'État"
          value={String(statistiques.fraisEtat)}
          icon="🏛️"
          theme={theme}
        />

        <StatCard
          title="Total CDF actif"
          value={formatMontant(
            statistiques.totalCDF,
            "CDF"
          )}
          icon="🇨🇩"
          theme={theme}
        />

        <StatCard
          title="Total USD actif"
          value={formatMontant(
            statistiques.totalUSD,
            "USD"
          )}
          icon="💵"
          theme={theme}
        />
      </div>

      {/* FILTRES */}
      <div
        style={{
          background: theme.card,
          border: `1px solid ${theme.border}`,
          borderRadius: 14,
          padding: 18,
          marginBottom: 20,
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(190px, 1fr))",
            gap: 12,
          }}
        >
          <input
            value={search}
            onChange={(e) =>
              setSearch(e.target.value)
            }
            placeholder="🔎 Rechercher un frais..."
            style={inputStyle}
          />

          <select
            value={filterCategorie}
            onChange={(e) =>
              setFilterCategorie(e.target.value)
            }
            style={inputStyle}
          >
            <option value="Toutes">
              Toutes les catégories
            </option>

            {categories.map((categorie) => (
              <option
                key={categorie}
                value={categorie}
              >
                {categorie}
              </option>
            ))}
          </select>

          <select
            value={filterDevise}
            onChange={(e) =>
              setFilterDevise(e.target.value)
            }
            style={inputStyle}
          >
            <option value="Toutes">
              Toutes les devises
            </option>
            <option value="CDF">CDF</option>
            <option value="USD">USD</option>
          </select>

          <select
            value={filterStatut}
            onChange={(e) =>
              setFilterStatut(e.target.value)
            }
            style={inputStyle}
          >
            <option value="Tous">
              Tous les statuts
            </option>
            <option value="Actifs">Actifs</option>
            <option value="Inactifs">
              Inactifs
            </option>
          </select>
        </div>
      </div>

      {/* TABLEAU */}
      <div
        style={{
          background: theme.card,
          border: `1px solid ${theme.border}`,
          borderRadius: 14,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            overflowX: "auto",
          }}
        >
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              minWidth: 950,
            }}
          >
            <thead>
              <tr
                style={{
                  background: theme.primary,
                  color: "white",
                }}
              >
                <th style={thStyle}>Frais</th>
                <th style={thStyle}>Catégorie</th>
                <th style={thStyle}>Période</th>
                <th style={thStyle}>Niveau</th>
                <th style={thStyle}>Montant</th>
                <th style={thStyle}>Obligatoire</th>
                <th style={thStyle}>Statut</th>
                <th style={thStyle}>Actions</th>
              </tr>
            </thead>

            <tbody>
              {fraisFiltres.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    style={{
                      padding: 40,
                      textAlign: "center",
                      color: theme.muted,
                    }}
                  >
                    Aucun frais trouvé.
                  </td>
                </tr>
              ) : (
                fraisFiltres.map((item) => {
                  const categorieStyle =
                    couleurCategorie(
                      item.categorie
                    )

                  return (
                    <tr key={item.id}>
                      <td style={tdStyle}>
                        <div
                          style={{
                            fontWeight: 700,
                          }}
                        >
                          {item.nom}
                        </div>

                        {item.description && (
                          <div
                            style={{
                              fontSize: 12,
                              color: theme.muted,
                              marginTop: 4,
                            }}
                          >
                            {item.description}
                          </div>
                        )}
                      </td>

                      <td style={tdStyle}>
                        <span
                          style={{
                            background:
                              categorieStyle.background,
                            color:
                              categorieStyle.color,
                            padding:
                              "5px 9px",
                            borderRadius: 20,
                            fontSize: 12,
                            fontWeight: 700,
                          }}
                        >
                          {item.categorie}
                        </span>
                      </td>

                      <td style={tdStyle}>
                        {item.periode || "Toute l'année"}
                      </td>

                      <td style={tdStyle}>
                        {item.niveau || "Tous les niveaux"}
                      </td>

                      <td
                        style={{
                          ...tdStyle,
                          fontWeight: 800,
                        }}
                      >
                        {formatMontant(
                          item.montant,
                          item.devise
                        )}
                      </td>

                      <td style={tdStyle}>
                        {item.obligatoire ? (
                          <span
                            style={{
                              color: "#166534",
                              fontWeight: 700,
                            }}
                          >
                            Oui
                          </span>
                        ) : (
                          <span
                            style={{
                              color: theme.muted,
                            }}
                          >
                            Non
                          </span>
                        )}
                      </td>

                      <td style={tdStyle}>
                        <button
                          onClick={() =>
                            changerStatut(item)
                          }
                          style={{
                            border: "none",
                            borderRadius: 20,
                            padding:
                              "5px 10px",
                            cursor: "pointer",
                            fontWeight: 700,
                            background:
                              item.actif
                                ? "#dcfce7"
                                : "#fee2e2",
                            color:
                              item.actif
                                ? "#166534"
                                : "#991b1b",
                          }}
                        >
                          {item.actif
                            ? "Actif"
                            : "Inactif"}
                        </button>
                      </td>

                      <td style={tdStyle}>
                        <div
                          style={{
                            display: "flex",
                            gap: 7,
                          }}
                        >
                          <button
                            onClick={() =>
                              modifier(item)
                            }
                            style={{
                              ...actionButton,
                              background:
                                theme.primaryLight,
                              color:
                                theme.primaryDark,
                            }}
                          >
                            Modifier
                          </button>

                          <button
                            onClick={() =>
                              supprimer(item.id)
                            }
                            style={{
                              ...actionButton,
                              background:
                                "#fee2e2",
                              color:
                                "#991b1b",
                            }}
                          >
                            Supprimer
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* FORMULAIRE */}
      {showForm && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background:
              "rgba(15,23,42,0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
            zIndex: 1000,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 720,
              maxHeight: "92vh",
              overflowY: "auto",
              background: "white",
              borderRadius: 16,
              padding: 25,
              boxShadow:
                "0 20px 50px rgba(0,0,0,0.2)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent:
                  "space-between",
                alignItems: "center",
                marginBottom: 20,
              }}
            >
              <div>
                <h2
                  style={{
                    margin: 0,
                  }}
                >
                  {editingId
                    ? "Modifier le frais"
                    : "Ajouter un frais scolaire"}
                </h2>

                <p
                  style={{
                    margin: "5px 0 0",
                    color: theme.muted,
                  }}
                >
                  Configurez précisément ce qui doit
                  être payé par les élèves.
                </p>
              </div>

              <button
                onClick={fermerFormulaire}
                style={{
                  border: "none",
                  background:
                    "#f1f5f9",
                  borderRadius: 8,
                  width: 38,
                  height: 38,
                  cursor: "pointer",
                  fontSize: 18,
                }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={enregistrer}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 15,
                }}
              >
                <Field
                  label="Nom du frais *"
                  value={form.nom}
                  onChange={(value) =>
                    setForm({
                      ...form,
                      nom: value,
                    })
                  }
                  placeholder="Ex. Minerval mensuel"
                />

                <div>
                  <label style={labelStyle}>
                    Catégorie *
                  </label>

                  <select
                    value={form.categorie}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        categorie:
                          e.target.value,
                      })
                    }
                    style={inputStyle}
                  >
                    {categories.map(
                      (categorie) => (
                        <option
                          key={categorie}
                          value={categorie}
                        >
                          {categorie}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>
                    Période *
                  </label>

                  <select
                    value={form.periode}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        periode:
                          e.target.value,
                      })
                    }
                    style={inputStyle}
                  >
                    {periodes.map(
                      (periode) => (
                        <option
                          key={periode}
                          value={periode}
                        >
                          {periode}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <Field
                  label="Montant *"
                  value={form.montant}
                  onChange={(value) =>
                    setForm({
                      ...form,
                      montant: value,
                    })
                  }
                  type="number"
                  placeholder="0"
                />

                <div>
                  <label style={labelStyle}>
                    Devise *
                  </label>

                  <select
                    value={form.devise}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        devise:
                          e.target.value,
                      })
                    }
                    style={inputStyle}
                  >
                    <option value="CDF">
                      CDF — Franc congolais
                    </option>

                    <option value="USD">
                      USD — Dollar américain
                    </option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>
                    Niveau concerné
                  </label>

                  <select
                    value={form.niveau}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        niveau:
                          e.target.value,
                      })
                    }
                    style={inputStyle}
                  >
                    {niveaux.map(
                      (niveau) => (
                        <option
                          key={niveau}
                          value={niveau}
                        >
                          {niveau}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div
                style={{
                  marginTop: 15,
                }}
              >
                <label style={labelStyle}>
                  Description
                </label>

                <textarea
                  value={form.description}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      description:
                        e.target.value,
                    })
                  }
                  placeholder="Description ou précision concernant ce frais..."
                  rows={3}
                  style={{
                    ...inputStyle,
                    resize: "vertical",
                  }}
                />
              </div>

              <div
                style={{
                  display: "flex",
                  gap: 25,
                  flexWrap: "wrap",
                  marginTop: 18,
                }}
              >
                <label
                  style={{
                    display: "flex",
                    gap: 8,
                    alignItems: "center",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={form.obligatoire}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        obligatoire:
                          e.target.checked,
                      })
                    }
                  />
                  Frais obligatoire
                </label>

                <label
                  style={{
                    display: "flex",
                    gap: 8,
                    alignItems: "center",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={form.actif}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        actif:
                          e.target.checked,
                      })
                    }
                  />
                  Frais actif
                </label>
              </div>

              {form.categorie ===
                "Frais de l'État" && (
                <div
                  style={{
                    marginTop: 18,
                    padding: 14,
                    borderRadius: 10,
                    background: "#fffbeb",
                    border:
                      "1px solid #fde68a",
                    color: "#92400e",
                    fontSize: 13,
                  }}
                >
                  🏛️ <strong>Frais de l'État :</strong>{" "}
                  utilisez cette catégorie pour les
                  frais ou obligations administratives
                  officiellement applicables à
                  l'établissement. Le montant doit être
                  celui communiqué ou validé par
                  l'autorité compétente.
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: 10,
                  marginTop: 25,
                }}
              >
                <button
                  type="button"
                  onClick={fermerFormulaire}
                  style={{
                    padding:
                      "11px 18px",
                    borderRadius: 9,
                    border:
                      "1px solid #cbd5e1",
                    background: "white",
                    cursor: "pointer",
                  }}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    padding:
                      "11px 20px",
                    borderRadius: 9,
                    border: "none",
                    background:
                      theme.primary,
                    color: "white",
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
                    : "Ajouter le frais"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({
  title,
  value,
  icon,
  theme,
}: {
  title: string
  value: string
  icon: string
  theme: ReturnType<typeof getActivityTheme>
}) {
  return (
    <div
      style={{
        background: theme.card,
        border: `1px solid ${theme.border}`,
        borderRadius: 14,
        padding: 18,
      }}
    >
      <div
        style={{
          fontSize: 24,
          marginBottom: 8,
        }}
      >
        {icon}
      </div>

      <div
        style={{
          color: theme.muted,
          fontSize: 13,
        }}
      >
        {title}
      </div>

      <div
        style={{
          fontSize: 20,
          fontWeight: 800,
          marginTop: 5,
          color: theme.primaryDark,
        }}
      >
        {value}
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
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
}) {
  return (
    <div>
      <label style={labelStyle}>
        {label}
      </label>

      <input
        type={type}
        value={value}
        onChange={(e) =>
          onChange(e.target.value)
        }
        placeholder={placeholder}
        style={inputStyle}
      />
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "11px 12px",
  borderRadius: 9,
  border: "1px solid #cbd5e1",
  background: "white",
  outline: "none",
}

const labelStyle: React.CSSProperties = {
  display: "block",
  marginBottom: 7,
  fontWeight: 700,
  fontSize: 14,
}

const thStyle: React.CSSProperties = {
  padding: 12,
  textAlign: "left",
  fontSize: 13,
}

const tdStyle: React.CSSProperties = {
  padding: 12,
  borderBottom: "1px solid #e2e8f0",
  verticalAlign: "middle",
  fontSize: 14,
}

const actionButton: React.CSSProperties = {
  border: "none",
  borderRadius: 7,
  padding: "7px 9px",
  cursor: "pointer",
  fontSize: 12,
  fontWeight: 700,
}