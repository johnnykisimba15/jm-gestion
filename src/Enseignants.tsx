import React, { useEffect, useMemo, useState } from "react"
import { supabase } from "./lib/supabaseClient"
import { getActivityTheme } from "./activityTheme"

type Props = {
  establishmentId: string
  onBack: () => void
}

type Enseignant = {
  id: string
  establishment_id: string
  nom: string
  postnom: string | null
  prenom: string | null
  sexe: string | null
  telephone: string | null
  email: string | null
  adresse: string | null
  specialite: string | null
  matricule: string | null
  actif: boolean
  created_at?: string
}

type EnseignantForm = {
  nom: string
  postnom: string
  prenom: string
  sexe: string
  telephone: string
  email: string
  adresse: string
  specialite: string
  matricule: string
  actif: boolean
}

const initialForm: EnseignantForm = {
  nom: "",
  postnom: "",
  prenom: "",
  sexe: "",
  telephone: "",
  email: "",
  adresse: "",
  specialite: "",
  matricule: "",
  actif: true,
}

/* ============================================================
   COULEURS JM GESTION
============================================================ */

const GOLD = "#C9A227"
const GOLD_DARK = "#A77D08"
const GOLD_LIGHT = "#FBF6E6"

const RED = "#C62828"
const RED_DARK = "#991B1B"
const RED_LIGHT = "#FDECEC"

const TEXT = "#202124"
const MUTED = "#6B7280"
const BORDER = "#E5E7EB"
const WHITE = "#FFFFFF"

export default function Enseignants({
  establishmentId,
  onBack,
}: Props) {
  const theme = getActivityTheme("ecole")

  const [enseignants, setEnseignants] = useState<Enseignant[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [search, setSearch] = useState("")
  const [statutFilter, setStatutFilter] = useState("")

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [form, setForm] =
    useState<EnseignantForm>(initialForm)

  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  /* ============================================================
     CHARGEMENT
  ============================================================ */

  useEffect(() => {
    chargerEnseignants()
  }, [establishmentId])

  async function chargerEnseignants() {
    setLoading(true)
    setError("")

    const { data, error } = await supabase
      .from("enseignants")
      .select(`
        id,
        establishment_id,
        nom,
        postnom,
        prenom,
        sexe,
        telephone,
        email,
        adresse,
        specialite,
        matricule,
        actif,
        created_at
      `)
      .eq("establishment_id", establishmentId)
      .order("nom", { ascending: true })
      .order("prenom", { ascending: true })

    if (error) {
      console.error(error)

      setError(
        "Impossible de charger les enseignants : " +
          error.message
      )

      setEnseignants([])
      setLoading(false)
      return
    }

    setEnseignants((data || []) as Enseignant[])
    setLoading(false)
  }

  /* ============================================================
     FORMULAIRE
  ============================================================ */

  function modifierChamp(
    champ: keyof EnseignantForm,
    valeur: string | boolean
  ) {
    setForm((ancien) => ({
      ...ancien,
      [champ]: valeur,
    }))
  }

  function afficherMessage(message: string) {
    setSuccess(message)

    setTimeout(() => {
      setSuccess("")
    }, 3000)
  }

  function ouvrirAjout() {
    setEditingId(null)
    setForm({ ...initialForm })
    setError("")
    setSuccess("")
    setShowForm(true)
  }

  function ouvrirModification(
    enseignant: Enseignant
  ) {
    setEditingId(enseignant.id)

    setForm({
      nom: enseignant.nom || "",
      postnom: enseignant.postnom || "",
      prenom: enseignant.prenom || "",
      sexe: enseignant.sexe || "",
      telephone: enseignant.telephone || "",
      email: enseignant.email || "",
      adresse: enseignant.adresse || "",
      specialite: enseignant.specialite || "",
      matricule: enseignant.matricule || "",
      actif: enseignant.actif ?? true,
    })

    setError("")
    setSuccess("")
    setShowForm(true)
  }

  function fermerFormulaire() {
    if (saving) return

    setShowForm(false)
    setEditingId(null)
    setForm({ ...initialForm })
    setError("")
  }

  /* ============================================================
     ENREGISTREMENT
  ============================================================ */

  async function enregistrerEnseignant(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    setError("")
    setSuccess("")

    if (!form.nom.trim()) {
      setError(
        "Le nom de l'enseignant est obligatoire."
      )
      return
    }

    setSaving(true)

    const donnees = {
      establishment_id: establishmentId,

      nom: form.nom.trim(),

      postnom:
        form.postnom.trim() || null,

      prenom:
        form.prenom.trim() || null,

      sexe:
        form.sexe || null,

      telephone:
        form.telephone.trim() || null,

      email:
        form.email.trim() || null,

      adresse:
        form.adresse.trim() || null,

      specialite:
        form.specialite.trim() || null,

      matricule:
        form.matricule.trim() || null,

      actif: form.actif,
    }

    if (editingId) {
      const { error } = await supabase
        .from("enseignants")
        .update(donnees)
        .eq("id", editingId)
        .eq(
          "establishment_id",
          establishmentId
        )

      if (error) {
        console.error(error)

        setError(
          "Erreur lors de la modification : " +
            error.message
        )

        setSaving(false)
        return
      }

      afficherMessage(
        "Enseignant modifié avec succès."
      )
    } else {
      const { error } = await supabase
        .from("enseignants")
        .insert(donnees)

      if (error) {
        console.error(error)

        setError(
          "Erreur lors de l'ajout : " +
            error.message
        )

        setSaving(false)
        return
      }

      afficherMessage(
        "Enseignant ajouté avec succès."
      )
    }

    setSaving(false)

    fermerFormulaire()

    await chargerEnseignants()
  }

  /* ============================================================
     SUPPRESSION
  ============================================================ */

  async function supprimerEnseignant(
    enseignant: Enseignant
  ) {
    const nomComplet = [
      enseignant.nom,
      enseignant.postnom,
      enseignant.prenom,
    ]
      .filter(Boolean)
      .join(" ")

    const confirmation = window.confirm(
      `Voulez-vous vraiment supprimer l'enseignant "${nomComplet}" ?`
    )

    if (!confirmation) return

    setError("")
    setSuccess("")

    const { error } = await supabase
      .from("enseignants")
      .delete()
      .eq("id", enseignant.id)
      .eq(
        "establishment_id",
        establishmentId
      )

    if (error) {
      console.error(error)

      setError(
        "Impossible de supprimer l'enseignant : " +
          error.message
      )

      return
    }

    afficherMessage(
      "Enseignant supprimé avec succès."
    )

    await chargerEnseignants()
  }

  /* ============================================================
     ACTIVATION / DESACTIVATION
  ============================================================ */

  async function changerStatut(
    enseignant: Enseignant
  ) {
    setError("")
    setSuccess("")

    const { error } = await supabase
      .from("enseignants")
      .update({
        actif: !enseignant.actif,
      })
      .eq("id", enseignant.id)
      .eq(
        "establishment_id",
        establishmentId
      )

    if (error) {
      console.error(error)

      setError(
        "Impossible de modifier le statut : " +
          error.message
      )

      return
    }

    afficherMessage(
      enseignant.actif
        ? "Enseignant désactivé."
        : "Enseignant activé."
    )

    await chargerEnseignants()
  }

  /* ============================================================
     FILTRES
  ============================================================ */

  const enseignantsFiltres = useMemo(() => {
    const terme =
      search.trim().toLowerCase()

    return enseignants.filter(
      (enseignant) => {
        const texte = [
          enseignant.nom,
          enseignant.postnom,
          enseignant.prenom,
          enseignant.matricule,
          enseignant.telephone,
          enseignant.email,
          enseignant.specialite,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()

        const correspondRecherche =
          !terme ||
          texte.includes(terme)

        const correspondStatut =
          statutFilter === "" ||
          (statutFilter === "actif" &&
            enseignant.actif) ||
          (statutFilter === "inactif" &&
            !enseignant.actif)

        return (
          correspondRecherche &&
          correspondStatut
        )
      }
    )
  }, [
    enseignants,
    search,
    statutFilter,
  ])

  /* ============================================================
     STATISTIQUES
  ============================================================ */

  const statistiques = useMemo(() => {
    const total = enseignants.length

    const actifs = enseignants.filter(
      (enseignant) => enseignant.actif
    ).length

    const inactifs =
      total - actifs

    const hommes =
      enseignants.filter(
        (enseignant) => {
          const sexe =
            enseignant.sexe?.toLowerCase()

          return (
            sexe === "masculin" ||
            sexe === "m"
          )
        }
      ).length

    const femmes =
      enseignants.filter(
        (enseignant) => {
          const sexe =
            enseignant.sexe?.toLowerCase()

          return (
            sexe === "féminin" ||
            sexe === "feminin" ||
            sexe === "f"
          )
        }
      ).length

    return {
      total,
      actifs,
      inactifs,
      hommes,
      femmes,
    }
  }, [enseignants])

  function nomComplet(
    enseignant: Enseignant
  ) {
    return [
      enseignant.nom,
      enseignant.postnom,
      enseignant.prenom,
    ]
      .filter(Boolean)
      .join(" ")
  }

  /* ============================================================
     INTERFACE
  ============================================================ */

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(135deg, #FFFDF8 0%, #F7F8FA 48%, #FFF5F5 100%)",
        color: TEXT,
        padding: "24px",
        boxSizing: "border-box",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* DECORATIONS */}

      <div
        style={{
          position: "fixed",
          width: "280px",
          height: "280px",
          borderRadius: "50%",
          background:
            "rgba(201, 162, 39, 0.08)",
          top: "-100px",
          right: "-80px",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          position: "fixed",
          width: "240px",
          height: "240px",
          borderRadius: "50%",
          background:
            "rgba(198, 40, 40, 0.05)",
          bottom: "-100px",
          left: "-80px",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          maxWidth: "1500px",
          margin: "0 auto",
          position: "relative",
          zIndex: 1,
        }}
      >
        {/* =====================================================
            EN-TÊTE
        ===================================================== */}

        <div
          style={{
            background:
              "rgba(255,255,255,0.92)",
            border:
              `1px solid ${BORDER}`,
            borderRadius: "20px",
            padding: "22px",
            marginBottom: "22px",
            boxShadow:
              "0 12px 35px rgba(15, 23, 42, 0.07)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "18px",
              flexWrap: "wrap",
            }}
          >
            <div>
              <button
                onClick={onBack}
                style={{
                  border: "none",
                  background: GOLD_LIGHT,
                  color: GOLD_DARK,
                  fontWeight: 800,
                  cursor: "pointer",
                  padding: "8px 12px",
                  borderRadius: "8px",
                  marginBottom: "12px",
                  fontSize: "13px",
                }}
              >
                ← Retour au tableau de bord
              </button>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                }}
              >
                <div
                  style={{
                    width: "54px",
                    height: "54px",
                    borderRadius: "15px",
                    background:
                      `linear-gradient(135deg, ${GOLD}, ${GOLD_DARK})`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "25px",
                    boxShadow:
                      "0 8px 18px rgba(167,125,8,0.20)",
                  }}
                >
                  👨‍🏫
                </div>

                <div>
                  <h1
                    style={{
                      margin: 0,
                      fontSize: "30px",
                      fontWeight: 850,
                      letterSpacing: "-0.5px",
                    }}
                  >
                    Gestion des enseignants
                  </h1>

                  <p
                    style={{
                      margin: "5px 0 0",
                      color: MUTED,
                      fontSize: "14px",
                    }}
                  >
                    Gérez les enseignants et leurs
                    informations professionnelles.
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={ouvrirAjout}
              style={{
                border: "none",
                background:
                  `linear-gradient(135deg, ${RED}, ${RED_DARK})`,
                color: WHITE,
                padding: "13px 19px",
                borderRadius: "11px",
                fontWeight: 800,
                cursor: "pointer",
                fontSize: "14px",
                boxShadow:
                  "0 8px 18px rgba(198,40,40,0.20)",
              }}
            >
              + Nouvel enseignant
            </button>
          </div>
        </div>

        {/* =====================================================
            MESSAGES
        ===================================================== */}

        {error && (
          <div
            style={{
              background: RED_LIGHT,
              border:
                `1px solid #F3B5B5`,
              color: RED_DARK,
              padding: "13px 15px",
              borderRadius: "11px",
              marginBottom: "16px",
              fontWeight: 600,
            }}
          >
            ⚠️ {error}
          </div>
        )}

        {success && (
          <div
            style={{
              background: "#ECFDF3",
              border:
                "1px solid #B7E4C7",
              color: "#166534",
              padding: "13px 15px",
              borderRadius: "11px",
              marginBottom: "16px",
              fontWeight: 600,
            }}
          >
            ✅ {success}
          </div>
        )}

        {/* =====================================================
            STATISTIQUES
        ===================================================== */}

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(190px, 1fr))",
            gap: "15px",
            marginBottom: "22px",
          }}
        >
          <StatCard
            icon="👨‍🏫"
            title="Total enseignants"
            value={statistiques.total}
            theme={theme}
          />

          <StatCard
            icon="✅"
            title="Actifs"
            value={statistiques.actifs}
            theme={theme}
          />

          <StatCard
            icon="⏸️"
            title="Inactifs"
            value={statistiques.inactifs}
            theme={theme}
          />

          <StatCard
            icon="👨"
            title="Hommes"
            value={statistiques.hommes}
            theme={theme}
          />

          <StatCard
            icon="👩"
            title="Femmes"
            value={statistiques.femmes}
            theme={theme}
          />
        </div>

        {/* =====================================================
            RECHERCHE
        ===================================================== */}

        <div
          style={{
            background:
              "rgba(255,255,255,0.94)",
            border:
              `1px solid ${BORDER}`,
            borderRadius: "16px",
            padding: "16px",
            marginBottom: "20px",
            boxShadow:
              "0 7px 22px rgba(15,23,42,0.05)",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "minmax(250px, 1fr) 220px auto",
              gap: "12px",
            }}
          >
            <input
              type="text"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="🔎 Rechercher un enseignant..."
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "12px 14px",
                borderRadius: "10px",
                border:
                  `1px solid ${BORDER}`,
                outline: "none",
                fontSize: "14px",
                background: "#FFFFFF",
              }}
            />

            <select
              value={statutFilter}
              onChange={(event) =>
                setStatutFilter(
                  event.target.value
                )
              }
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "12px 14px",
                borderRadius: "10px",
                border:
                  `1px solid ${BORDER}`,
                outline: "none",
                fontSize: "14px",
                background: WHITE,
              }}
            >
              <option value="">
                Tous les statuts
              </option>

              <option value="actif">
                Actifs
              </option>

              <option value="inactif">
                Inactifs
              </option>
            </select>

            <button
              onClick={chargerEnseignants}
              style={{
                border:
                  `1px solid ${GOLD}`,
                background: GOLD_LIGHT,
                color: GOLD_DARK,
                padding: "11px 16px",
                borderRadius: "10px",
                cursor: "pointer",
                fontWeight: 800,
              }}
            >
              ↻ Actualiser
            </button>
          </div>
        </div>

        {/* =====================================================
            FORMULAIRE
        ===================================================== */}

        {showForm && (
          <div
            style={{
              background:
                "rgba(255,255,255,0.97)",
              border:
                `1px solid ${BORDER}`,
              borderRadius: "18px",
              padding: "22px",
              marginBottom: "24px",
              boxShadow:
                "0 12px 32px rgba(15,23,42,0.08)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "20px",
                gap: "10px",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 800,
                    color: GOLD_DARK,
                    textTransform: "uppercase",
                    marginBottom: "5px",
                  }}
                >
                  Personnel pédagogique
                </div>

                <h2
                  style={{
                    margin: 0,
                    fontSize: "21px",
                  }}
                >
                  {editingId
                    ? "✏️ Modifier l'enseignant"
                    : "➕ Ajouter un enseignant"}
                </h2>
              </div>

              <button
                onClick={fermerFormulaire}
                disabled={saving}
                style={{
                  border: "none",
                  background: "#F3F4F6",
                  width: "38px",
                  height: "38px",
                  borderRadius: "10px",
                  fontSize: "21px",
                  cursor: saving
                    ? "not-allowed"
                    : "pointer",
                  color: MUTED,
                }}
              >
                ×
              </button>
            </div>

            <form
              onSubmit={enregistrerEnseignant}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: "16px",
                }}
              >
                <Field
                  label="Nom *"
                  value={form.nom}
                  onChange={(value) =>
                    modifierChamp("nom", value)
                  }
                  placeholder="Nom de famille"
                  theme={theme}
                />

                <Field
                  label="Postnom"
                  value={form.postnom}
                  onChange={(value) =>
                    modifierChamp("postnom", value)
                  }
                  placeholder="Postnom"
                  theme={theme}
                />

                <Field
                  label="Prénom"
                  value={form.prenom}
                  onChange={(value) =>
                    modifierChamp("prenom", value)
                  }
                  placeholder="Prénom"
                  theme={theme}
                />

                <SelectField
                  label="Sexe"
                  value={form.sexe}
                  onChange={(value) =>
                    modifierChamp("sexe", value)
                  }
                  options={[
                    "Masculin",
                    "Féminin",
                  ]}
                  placeholder="Sélectionner"
                  theme={theme}
                />

                <Field
                  label="Matricule"
                  value={form.matricule}
                  onChange={(value) =>
                    modifierChamp(
                      "matricule",
                      value
                    )
                  }
                  placeholder="Ex : ENS-2026-001"
                  theme={theme}
                />

                <Field
                  label="Téléphone"
                  value={form.telephone}
                  onChange={(value) =>
                    modifierChamp(
                      "telephone",
                      value
                    )
                  }
                  placeholder="Numéro de téléphone"
                  theme={theme}
                />

                <Field
                  label="Email"
                  value={form.email}
                  onChange={(value) =>
                    modifierChamp(
                      "email",
                      value
                    )
                  }
                  placeholder="enseignant@email.com"
                  type="email"
                  theme={theme}
                />

                <Field
                  label="Spécialité"
                  value={form.specialite}
                  onChange={(value) =>
                    modifierChamp(
                      "specialite",
                      value
                    )
                  }
                  placeholder="Ex : Mathématiques"
                  theme={theme}
                />

                <Field
                  label="Adresse"
                  value={form.adresse}
                  onChange={(value) =>
                    modifierChamp(
                      "adresse",
                      value
                    )
                  }
                  placeholder="Adresse"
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

                Enseignant actif
              </label>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "10px",
                  marginTop: "22px",
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="button"
                  onClick={fermerFormulaire}
                  disabled={saving}
                  style={{
                    border:
                      `1px solid ${BORDER}`,
                    background: WHITE,
                    color: TEXT,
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
                    background:
                      `linear-gradient(135deg, ${GOLD}, ${GOLD_DARK})`,
                    color: WHITE,
                    padding: "11px 20px",
                    borderRadius: "9px",
                    cursor: saving
                      ? "not-allowed"
                      : "pointer",
                    fontWeight: 800,
                    opacity: saving ? 0.65 : 1,
                    boxShadow:
                      "0 6px 15px rgba(167,125,8,0.18)",
                  }}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                    ? "Enregistrer les modifications"
                    : "Ajouter l'enseignant"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* =====================================================
            LISTE
        ===================================================== */}

        <div
          style={{
            background:
              "rgba(255,255,255,0.96)",
            border:
              `1px solid ${BORDER}`,
            borderRadius: "18px",
            overflow: "hidden",
            boxShadow:
              "0 10px 28px rgba(15,23,42,0.06)",
          }}
        >
          <div
            style={{
              padding: "18px 20px",
              borderBottom:
                `1px solid ${BORDER}`,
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
                📋 Liste des enseignants
              </h2>

              <p
                style={{
                  margin: "4px 0 0",
                  color: MUTED,
                  fontSize: "13px",
                }}
              >
                {enseignantsFiltres.length}{" "}
                enseignant(s) affiché(s)
              </p>
            </div>

            <div
              style={{
                background: GOLD_LIGHT,
                color: GOLD_DARK,
                padding: "7px 11px",
                borderRadius: "999px",
                fontSize: "12px",
                fontWeight: 800,
              }}
            >
              {statistiques.actifs} actifs
            </div>
          </div>

          {loading ? (
            <div
              style={{
                padding: "50px",
                textAlign: "center",
                color: MUTED,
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

              Chargement des enseignants...
            </div>
          ) : enseignantsFiltres.length === 0 ? (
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
                👨‍🏫
              </div>

              <h3
                style={{
                  margin: "0 0 8px",
                }}
              >
                Aucun enseignant trouvé
              </h3>

              <p
                style={{
                  margin: 0,
                  color: MUTED,
                }}
              >
                {search || statutFilter
                  ? "Aucun enseignant ne correspond aux filtres."
                  : "Commencez par ajouter votre premier enseignant."}
              </p>

              {!search && !statutFilter && (
                <button
                  onClick={ouvrirAjout}
                  style={{
                    marginTop: "18px",
                    border: "none",
                    background:
                      `linear-gradient(135deg, ${RED}, ${RED_DARK})`,
                    color: WHITE,
                    padding: "11px 18px",
                    borderRadius: "9px",
                    cursor: "pointer",
                    fontWeight: 800,
                  }}
                >
                  + Ajouter un enseignant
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
                  minWidth: "1050px",
                }}
              >
                <thead>
                  <tr
                    style={{
                      background:
                        "linear-gradient(90deg, #FBF6E6, #FFF9F0)",
                    }}
                  >
                    <Th>Matricule</Th>
                    <Th>Enseignant</Th>
                    <Th>Sexe</Th>
                    <Th>Spécialité</Th>
                    <Th>Téléphone</Th>
                    <Th>Email</Th>
                    <Th>Adresse</Th>
                    <Th>Statut</Th>
                    <Th>Actions</Th>
                  </tr>
                </thead>

                <tbody>
                  {enseignantsFiltres.map(
                    (enseignant) => (
                      <tr
                        key={enseignant.id}
                        style={{
                          borderTop:
                            `1px solid ${BORDER}`,
                        }}
                      >
                        <Td>
                          <span
                            style={{
                              fontWeight: 800,
                              color:
                                GOLD_DARK,
                            }}
                          >
                            {enseignant.matricule ||
                              "—"}
                          </span>
                        </Td>

                        <Td>
                          <strong>
                            {nomComplet(
                              enseignant
                            )}
                          </strong>
                        </Td>

                        <Td>
                          {enseignant.sexe || "—"}
                        </Td>

                        <Td>
                          {enseignant.specialite ||
                            "—"}
                        </Td>

                        <Td>
                          {enseignant.telephone ||
                            "—"}
                        </Td>

                        <Td>
                          {enseignant.email || "—"}
                        </Td>

                        <Td>
                          {enseignant.adresse || "—"}
                        </Td>

                        <Td>
                          <span
                            style={{
                              display:
                                "inline-flex",
                              padding: "5px 9px",
                              borderRadius: "999px",
                              fontSize: "12px",
                              fontWeight: 800,
                              background:
                                enseignant.actif
                                  ? "#DCFCE7"
                                  : "#F1F5F9",
                              color:
                                enseignant.actif
                                  ? "#166534"
                                  : "#64748B",
                            }}
                          >
                            {enseignant.actif
                              ? "Actif"
                              : "Inactif"}
                          </span>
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
                                  enseignant
                                )
                              }
                              theme={theme}
                            />

                            <ActionButton
                              label={
                                enseignant.actif
                                  ? "Désactiver"
                                  : "Activer"
                              }
                              onClick={() =>
                                changerStatut(
                                  enseignant
                                )
                              }
                              theme={theme}
                            />

                            <ActionButton
                              label="Supprimer"
                              onClick={() =>
                                supprimerEnseignant(
                                  enseignant
                                )
                              }
                              danger
                              theme={theme}
                            />
                          </div>
                        </Td>
                      </tr>
                    )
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

/* ============================================================
   STAT CARD
============================================================ */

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
        background:
          "rgba(255,255,255,0.96)",
        border:
          `1px solid ${BORDER}`,
        borderRadius: "16px",
        padding: "18px",
        display: "flex",
        alignItems: "center",
        gap: "14px",
        boxShadow:
          "0 7px 20px rgba(15,23,42,0.05)",
      }}
    >
      <div
        style={{
          width: "50px",
          height: "50px",
          borderRadius: "14px",
          background:
            `linear-gradient(135deg, ${GOLD_LIGHT}, #FFF9E8)`,
          border:
            `1px solid #EBDFAE`,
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
            color: MUTED,
            marginBottom: "4px",
          }}
        >
          {title}
        </div>

        <div
          style={{
            fontSize: "25px",
            fontWeight: 850,
            color: TEXT,
          }}
        >
          {value}
        </div>
      </div>
    </div>
  )
}

/* ============================================================
   FIELD
============================================================ */

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  theme,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
  theme: ReturnType<typeof getActivityTheme>
}) {
  return (
    <div>
      <label
        style={{
          display: "block",
          fontSize: "13px",
          fontWeight: 800,
          marginBottom: "7px",
          color: TEXT,
        }}
      >
        {label}
      </label>

      <input
        type={type}
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
        placeholder={placeholder}
        style={{
          width: "100%",
          boxSizing: "border-box",
          padding: "11px 12px",
          borderRadius: "9px",
          border:
            `1px solid ${BORDER}`,
          outline: "none",
          fontSize: "14px",
          background: WHITE,
          color: TEXT,
        }}
      />
    </div>
  )
}

/* ============================================================
   SELECT
============================================================ */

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
          fontWeight: 800,
          marginBottom: "7px",
          color: TEXT,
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
          border:
            `1px solid ${BORDER}`,
          outline: "none",
          fontSize: "14px",
          background: WHITE,
          color: TEXT,
        }}
      >
        <option value="">
          {placeholder}
        </option>

        {options.map((option) => (
          <option
            key={option}
            value={option}
          >
            {option}
          </option>
        ))}
      </select>
    </div>
  )
}

/* ============================================================
   TABLE HEADER
============================================================ */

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
        fontWeight: 850,
        whiteSpace: "nowrap",
        color: "#5B4A0B",
      }}
    >
      {children}
    </th>
  )
}

/* ============================================================
   TABLE CELL
============================================================ */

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
        color: TEXT,
      }}
    >
      {children}
    </td>
  )
}

/* ============================================================
   ACTION BUTTON
============================================================ */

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
        border:
          `1px solid ${
            danger
              ? "#F3B5B5"
              : "#E6D99F"
          }`,
        background: danger
          ? RED_LIGHT
          : GOLD_LIGHT,
        color: danger
          ? RED_DARK
          : GOLD_DARK,
        padding: "7px 9px",
        borderRadius: "7px",
        cursor: "pointer",
        fontSize: "11px",
        fontWeight: 800,
      }}
    >
      {label}
    </button>
  )
}