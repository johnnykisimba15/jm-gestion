import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// PROPS
// ============================================================

type Props = {
  establishmentId: string
  onBack: () => void
}

// ============================================================
// TYPES
// ============================================================

type Enseignant = {
  id: string
  nom: string
  postnom: string | null
  prenom: string | null
  matricule: string | null
  actif: boolean | null
}

type Matiere = {
  id: string
  nom: string
  code: string | null
  coefficient: number | null
  actif: boolean | null
}

type Classe = {
  id: string
  nom: string
  niveau: string | null
  section: string | null
  actif: boolean | null
}

type Attribution = {
  id: string
  establishment_id: string
  enseignant_id: string
  matiere_id: string
  classe_id: string
  annee_scolaire: string | null
  coefficient: number | null
  volume_horaire: number | null
  remarque: string | null
  actif: boolean | null
  created_at: string

  enseignant?: {
    nom: string
    postnom: string | null
    prenom: string | null
    matricule: string | null
  } | null

  matiere?: {
    nom: string
    code: string | null
    coefficient: number | null
  } | null

  classe?: {
    nom: string
    niveau: string | null
    section: string | null
  } | null
}

type FormData = {
  enseignantId: string
  matiereId: string
  classeId: string
  anneeScolaire: string
  coefficient: string
  volumeHoraire: string
  remarque: string
}

// ============================================================
// TYPES DES RELATIONS SUPABASE
// ============================================================

type EnseignantRelation = {
  nom: string
  postnom: string | null
  prenom: string | null
  matricule: string | null
}

type MatiereRelation = {
  nom: string
  code: string | null
  coefficient: number | null
}

type ClasseRelation = {
  nom: string
  niveau: string | null
  section: string | null
}

type AttributionSupabaseRow = {
  id: string
  establishment_id: string
  enseignant_id: string
  matiere_id: string
  classe_id: string
  annee_scolaire: string | null
  coefficient: number | null
  volume_horaire: number | null
  remarque: string | null
  actif: boolean | null
  created_at: string

  enseignant:
    | EnseignantRelation
    | EnseignantRelation[]
    | null

  matiere:
    | MatiereRelation
    | MatiereRelation[]
    | null

  classe:
    | ClasseRelation
    | ClasseRelation[]
    | null
}

// ============================================================
// THÈME
// ============================================================

const theme = {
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
  successLight: "#dcfce7",
  danger: "#dc2626",
  dangerLight: "#fef2f2",
  warning: "#d97706",
  warningLight: "#fff7ed",
}

const emptyForm: FormData = {
  enseignantId: "",
  matiereId: "",
  classeId: "",
  anneeScolaire: "",
  coefficient: "1",
  volumeHoraire: "2",
  remarque: "",
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function AttributionCours({
  establishmentId,
  onBack,
}: Props) {
  const [enseignants, setEnseignants] = useState<Enseignant[]>([])
  const [matieres, setMatieres] = useState<Matiere[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [attributions, setAttributions] = useState<Attribution[]>([])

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

  // ==========================================================
  // CHARGEMENT INITIAL
  // ==========================================================

  useEffect(() => {
    void chargerDonnees()
  }, [establishmentId])

  async function chargerDonnees() {
    try {
      setLoading(true)
      setError("")

      await Promise.all([
        chargerEnseignants(),
        chargerMatieres(),
        chargerClasses(),
        chargerAttributions(),
      ])
    } catch (err) {
      console.error(err)

      setError(
        "Impossible de charger les données du module.",
      )
    } finally {
      setLoading(false)
    }
  }

  // ==========================================================
  // CHARGER ENSEIGNANTS
  // ==========================================================

  async function chargerEnseignants() {
    const { data, error } = await supabase
      .from("enseignants")
      .select(
        "id, nom, postnom, prenom, matricule, actif",
      )
      .eq("establishment_id", establishmentId)
      .order("nom", { ascending: true })

    if (error) {
      console.error(error)
      throw error
    }

    setEnseignants(
      (data || []) as Enseignant[],
    )
  }

  // ==========================================================
  // CHARGER MATIÈRES
  // ==========================================================

  async function chargerMatieres() {
    const { data, error } = await supabase
      .from("matieres")
      .select(
        "id, nom, code, coefficient, actif",
      )
      .eq("establishment_id", establishmentId)
      .order("nom", { ascending: true })

    if (error) {
      console.error(error)
      throw error
    }

    setMatieres(
      (data || []) as Matiere[],
    )
  }

  // ==========================================================
  // CHARGER CLASSES
  // ==========================================================

  async function chargerClasses() {
    const { data, error } = await supabase
      .from("classes")
      .select(
        "id, nom, niveau, section, actif",
      )
      .eq("establishment_id", establishmentId)
      .order("nom", { ascending: true })

    if (error) {
      console.error(error)
      throw error
    }

    setClasses(
      (data || []) as Classe[],
    )
  }

  // ==========================================================
  // CHARGER ATTRIBUTIONS
  // ==========================================================

  async function chargerAttributions() {
    const { data, error } = await supabase
      .from("attributions_cours")
      .select(
        `
        id,
        establishment_id,
        enseignant_id,
        matiere_id,
        classe_id,
        annee_scolaire,
        coefficient,
        volume_horaire,
        remarque,
        actif,
        created_at,
        enseignant:enseignants(
          nom,
          postnom,
          prenom,
          matricule
        ),
        matiere:matieres(
          nom,
          code,
          coefficient
        ),
        classe:classes(
          nom,
          niveau,
          section
        )
        `,
      )
      .eq(
        "establishment_id",
        establishmentId,
      )
      .order("created_at", {
        ascending: false,
      })

    if (error) {
      console.error(error)
      throw error
    }

    // ========================================================
    // NORMALISATION DES RELATIONS SUPABASE
    // ========================================================
    //
    // Supabase peut renvoyer les relations sous forme de
    // tableaux :
    //
    // enseignant: [{ ... }]
    // matiere:    [{ ... }]
    // classe:     [{ ... }]
    //
    // Alors que notre interface Attribution utilise un seul
    // objet pour chaque relation.
    //
    // On transforme donc proprement le résultat ici.
    // ========================================================

    const rows =
      (data || []) as unknown as AttributionSupabaseRow[]

    const normalizedAttributions: Attribution[] =
      rows.map((row) => {
        const enseignant =
          Array.isArray(row.enseignant)
            ? row.enseignant[0] ?? null
            : row.enseignant ?? null

        const matiere =
          Array.isArray(row.matiere)
            ? row.matiere[0] ?? null
            : row.matiere ?? null

        const classe =
          Array.isArray(row.classe)
            ? row.classe[0] ?? null
            : row.classe ?? null

        return {
          id: row.id,
          establishment_id:
            row.establishment_id,
          enseignant_id:
            row.enseignant_id,
          matiere_id:
            row.matiere_id,
          classe_id:
            row.classe_id,
          annee_scolaire:
            row.annee_scolaire,
          coefficient:
            row.coefficient,
          volume_horaire:
            row.volume_horaire,
          remarque:
            row.remarque,
          actif:
            row.actif,
          created_at:
            row.created_at,

          enseignant,
          matiere,
          classe,
        }
      })

    setAttributions(
      normalizedAttributions,
    )
  }

  // ==========================================================
  // MESSAGE
  // ==========================================================

  function afficherMessage(text: string) {
    setMessage(text)

    window.setTimeout(() => {
      setMessage("")
    }, 3000)
  }

  // ==========================================================
  // FORMULAIRE
  // ==========================================================

  function ouvrirAjout() {
    setEditingId(null)
    setForm({
      ...emptyForm,
    })
    setError("")
    setMessage("")
    setShowForm(true)
  }

  function ouvrirEdition(
    attribution: Attribution,
  ) {
    setEditingId(attribution.id)

    setForm({
      enseignantId:
        attribution.enseignant_id || "",

      matiereId:
        attribution.matiere_id || "",

      classeId:
        attribution.classe_id || "",

      anneeScolaire:
        attribution.annee_scolaire || "",

      coefficient:
        attribution.coefficient !== null &&
        attribution.coefficient !== undefined
          ? String(
              attribution.coefficient,
            )
          : "1",

      volumeHoraire:
        attribution.volume_horaire !== null &&
        attribution.volume_horaire !== undefined
          ? String(
              attribution.volume_horaire,
            )
          : "2",

      remarque:
        attribution.remarque || "",
    })

    setError("")
    setMessage("")
    setShowForm(true)
  }

  function fermerFormulaire() {
    setShowForm(false)
    setEditingId(null)
    setForm({
      ...emptyForm,
    })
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

  // ==========================================================
  // ENREGISTRER
  // ==========================================================

  async function enregistrerAttribution(
    e: FormEvent<HTMLFormElement>,
  ) {
    e.preventDefault()

    setError("")
    setMessage("")

    if (!form.enseignantId) {
      setError(
        "Veuillez sélectionner un enseignant.",
      )
      return
    }

    if (!form.matiereId) {
      setError(
        "Veuillez sélectionner une matière.",
      )
      return
    }

    if (!form.classeId) {
      setError(
        "Veuillez sélectionner une classe.",
      )
      return
    }

    const anneeScolaire =
      form.anneeScolaire.trim()

    if (!anneeScolaire) {
      setError(
        "Veuillez indiquer l'année scolaire.",
      )
      return
    }

    const coefficient = Number(
      form.coefficient,
    )

    if (
      !form.coefficient.trim() ||
      Number.isNaN(coefficient) ||
      coefficient <= 0
    ) {
      setError(
        "Le coefficient doit être supérieur à 0.",
      )
      return
    }

    const volumeHoraire = Number(
      form.volumeHoraire,
    )

    if (
      !form.volumeHoraire.trim() ||
      Number.isNaN(volumeHoraire) ||
      volumeHoraire <= 0
    ) {
      setError(
        "Le volume horaire doit être supérieur à 0.",
      )
      return
    }

    const remarque =
      form.remarque.trim()

    try {
      setSaving(true)

      // ======================================================
      // VÉRIFICATION DES DOUBLONS
      // ======================================================

      let doublonQuery = supabase
        .from("attributions_cours")
        .select("id")
        .eq(
          "establishment_id",
          establishmentId,
        )
        .eq(
          "enseignant_id",
          form.enseignantId,
        )
        .eq(
          "matiere_id",
          form.matiereId,
        )
        .eq(
          "classe_id",
          form.classeId,
        )
        .eq(
          "annee_scolaire",
          anneeScolaire,
        )

      if (editingId) {
        doublonQuery =
          doublonQuery.neq(
            "id",
            editingId,
          )
      }

      const {
        data: doublons,
        error: doublonError,
      } = await doublonQuery

      if (doublonError) {
        console.error(
          doublonError,
        )

        setError(
          doublonError.message,
        )

        return
      }

      if (
        doublons &&
        doublons.length > 0
      ) {
        setError(
          "Cette matière est déjà attribuée à cet enseignant pour cette classe et cette année scolaire.",
        )

        return
      }

      // ======================================================
      // MODIFICATION
      // ======================================================

      if (editingId) {
        const { error } =
          await supabase
            .from(
              "attributions_cours",
            )
            .update({
              enseignant_id:
                form.enseignantId,

              matiere_id:
                form.matiereId,

              classe_id:
                form.classeId,

              annee_scolaire:
                anneeScolaire,

              coefficient,

              volume_horaire:
                volumeHoraire,

              remarque:
                remarque || null,
            })
            .eq(
              "id",
              editingId,
            )
            .eq(
              "establishment_id",
              establishmentId,
            )

        if (error) {
          console.error(error)
          setError(error.message)
          return
        }

        afficherMessage(
          "Attribution modifiée avec succès.",
        )
      } else {
        // ====================================================
        // AJOUT
        // ====================================================

        const { error } =
          await supabase
            .from(
              "attributions_cours",
            )
            .insert({
              establishment_id:
                establishmentId,

              enseignant_id:
                form.enseignantId,

              matiere_id:
                form.matiereId,

              classe_id:
                form.classeId,

              annee_scolaire:
                anneeScolaire,

              coefficient,

              volume_horaire:
                volumeHoraire,

              remarque:
                remarque || null,

              actif: true,
            })

        if (error) {
          console.error(error)
          setError(error.message)
          return
        }

        afficherMessage(
          "Cours attribué avec succès.",
        )
      }

      fermerFormulaire()

      await chargerAttributions()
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
  // CHANGER STATUT
  // ==========================================================

  async function changerStatut(
    attribution: Attribution,
  ) {
    try {
      setError("")

      const nouveauStatut =
        !attribution.actif

      const { error } =
        await supabase
          .from(
            "attributions_cours",
          )
          .update({
            actif: nouveauStatut,
          })
          .eq(
            "id",
            attribution.id,
          )
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (error) {
        console.error(error)
        setError(error.message)
        return
      }

      afficherMessage(
        nouveauStatut
          ? "Attribution activée."
          : "Attribution désactivée.",
      )

      await chargerAttributions()
    } catch (err) {
      console.error(err)

      setError(
        "Impossible de modifier le statut.",
      )
    }
  }

  // ==========================================================
  // SUPPRESSION
  // ==========================================================

  async function supprimerAttribution(
    attribution: Attribution,
  ) {
    const nomEnseignant =
      obtenirNomEnseignant(
        attribution,
      )

    const nomMatiere =
      attribution.matiere?.nom ||
      "matière"

    const nomClasse =
      attribution.classe?.nom ||
      "classe"

    const confirmation =
      window.confirm(
        `Voulez-vous vraiment supprimer l'attribution "${nomMatiere}" à ${nomEnseignant} pour ${nomClasse} ?`,
      )

    if (!confirmation) {
      return
    }

    try {
      setError("")

      const { error } =
        await supabase
          .from(
            "attributions_cours",
          )
          .delete()
          .eq(
            "id",
            attribution.id,
          )
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (error) {
        console.error(error)

        setError(
          "Impossible de supprimer cette attribution.",
        )

        return
      }

      afficherMessage(
        "Attribution supprimée avec succès.",
      )

      await chargerAttributions()
    } catch (err) {
      console.error(err)

      setError(
        "Une erreur est survenue lors de la suppression.",
      )
    }
  }

  // ==========================================================
  // UTILITAIRES
  // ==========================================================

  function obtenirNomEnseignant(
    attribution: Attribution,
  ) {
    const enseignant =
      attribution.enseignant

    if (!enseignant) {
      return "Enseignant"
    }

    return [
      enseignant.nom,
      enseignant.postnom,
      enseignant.prenom,
    ]
      .filter(Boolean)
      .join(" ")
  }

  function obtenirNomClasse(
    classe: Classe,
  ) {
    return [
      classe.niveau,
      classe.nom,
    ]
      .filter(Boolean)
      .join(" - ")
  }

  function formatDate(
    date: string,
  ) {
    if (!date) {
      return "-"
    }

    const d = new Date(date)

    if (
      Number.isNaN(
        d.getTime(),
      )
    ) {
      return "-"
    }

    return d.toLocaleDateString(
      "fr-FR",
      {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      },
    )
  }

  // ==========================================================
  // FILTRE
  // ==========================================================

  const attributionsFiltrees =
    useMemo(() => {
      const terme =
        search
          .trim()
          .toLowerCase()

      return attributions.filter(
        (attribution) => {
          const nomEnseignant =
            obtenirNomEnseignant(
              attribution,
            ).toLowerCase()

          const nomMatiere =
            (
              attribution
                .matiere
                ?.nom || ""
            ).toLowerCase()

          const codeMatiere =
            (
              attribution
                .matiere
                ?.code || ""
            ).toLowerCase()

          const nomClasse =
            (
              attribution
                .classe
                ?.nom || ""
            ).toLowerCase()

          const niveauClasse =
            (
              attribution
                .classe
                ?.niveau || ""
            ).toLowerCase()

          const annee =
            (
              attribution
                .annee_scolaire ||
              ""
            ).toLowerCase()

          const correspondRecherche =
            !terme ||
            nomEnseignant.includes(
              terme,
            ) ||
            nomMatiere.includes(
              terme,
            ) ||
            codeMatiere.includes(
              terme,
            ) ||
            nomClasse.includes(
              terme,
            ) ||
            niveauClasse.includes(
              terme,
            ) ||
            annee.includes(
              terme,
            )

          const correspondStatut =
            statusFilter ===
              "all" ||
            (
              statusFilter ===
                "active" &&
              attribution.actif
            ) ||
            (
              statusFilter ===
                "inactive" &&
              !attribution.actif
            )

          return (
            correspondRecherche &&
            correspondStatut
          )
        },
      )
    }, [
      attributions,
      search,
      statusFilter,
    ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const totalAttributions =
    attributions.length

  const attributionsActives =
    attributions.filter(
      (item) => item.actif,
    ).length

  const attributionsInactives =
    totalAttributions -
    attributionsActives

  const volumeHoraireTotal =
    attributions.reduce(
      (total, item) =>
        total +
        Number(
          item.volume_horaire ||
            0,
        ),
      0,
    )

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          theme.background,
        color: theme.text,
        padding: "24px",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          maxWidth: "1500px",
          margin: "0 auto",
        }}
      >
        {/* ==================================================
            HEADER
        ================================================== */}

        <div
          style={{
            display: "flex",
            justifyContent:
              "space-between",
            alignItems:
              "center",
            gap: "16px",
            flexWrap:
              "wrap",
            marginBottom:
              "24px",
          }}
        >
          <div>
            <button
              type="button"
              onClick={onBack}
              style={{
                border: "none",
                background:
                  "transparent",
                color:
                  theme.primary,
                cursor:
                  "pointer",
                fontWeight: 700,
                padding: 0,
                marginBottom:
                  "8px",
              }}
            >
              ← Retour au tableau de bord
            </button>

            <h1
              style={{
                margin: 0,
                fontSize:
                  "30px",
                fontWeight: 800,
              }}
            >
              👨‍🏫 Attribution des cours
            </h1>

            <p
              style={{
                margin:
                  "6px 0 0",
                color:
                  theme.muted,
              }}
            >
              Associez les enseignants,
              matières et classes.
            </p>
          </div>

          <button
            type="button"
            onClick={
              ouvrirAjout
            }
            style={{
              background:
                theme.primary,
              color: "#fff",
              border: "none",
              borderRadius:
                "12px",
              padding:
                "12px 18px",
              fontWeight: 700,
              cursor:
                "pointer",
              boxShadow:
                "0 8px 20px rgba(37, 99, 235, 0.18)",
            }}
          >
            + Attribuer un cours
          </button>
        </div>

        {/* ==================================================
            MESSAGES
        ================================================== */}

        {message && (
          <div
            style={{
              background:
                "#ecfdf5",
              border:
                "1px solid #bbf7d0",
              color:
                "#166534",
              padding:
                "12px 16px",
              borderRadius:
                "10px",
              marginBottom:
                "16px",
              fontWeight: 600,
            }}
          >
            ✅ {message}
          </div>
        )}

        {error && (
          <div
            style={{
              background:
                theme.dangerLight,
              border:
                "1px solid #fecaca",
              color:
                "#991b1b",
              padding:
                "12px 16px",
              borderRadius:
                "10px",
              marginBottom:
                "16px",
              fontWeight: 600,
              whiteSpace:
                "pre-wrap",
            }}
          >
            ⚠️ {error}
          </div>
        )}

        {/* ==================================================
            STATISTIQUES
        ================================================== */}

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(210px, 1fr))",
            gap: "16px",
            marginBottom:
              "24px",
          }}
        >
          <StatCard
            title="Total attributions"
            value={
              totalAttributions
            }
            icon="📚"
          />

          <StatCard
            title="Attributions actives"
            value={
              attributionsActives
            }
            icon="✅"
          />

          <StatCard
            title="Attributions inactives"
            value={
              attributionsInactives
            }
            icon="⏸️"
          />

          <StatCard
            title="Volume horaire total"
            value={
              volumeHoraireTotal
            }
            icon="🕐"
          />
        </div>

        {/* ==================================================
            FILTRES
        ================================================== */}

        <div
          style={{
            background:
              theme.card,
            border:
              `1px solid ${theme.border}`,
            borderRadius:
              "16px",
            padding:
              "18px",
            marginBottom:
              "20px",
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
              placeholder="🔎 Rechercher enseignant, matière, classe..."
              value={search}
              onChange={(e) =>
                setSearch(
                  e.target.value,
                )
              }
              style={
                inputStyle
              }
            />

            <select
              value={
                statusFilter
              }
              onChange={(e) =>
                setStatusFilter(
                  e.target
                    .value as
                    | "all"
                    | "active"
                    | "inactive",
                )
              }
              style={
                selectStyle
              }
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

        {/* ==================================================
            FORMULAIRE
        ================================================== */}

        {showForm && (
          <div
            style={{
              background:
                theme.card,
              border:
                `1px solid ${theme.border}`,
              borderRadius:
                "16px",
              padding:
                "22px",
              marginBottom:
                "20px",
              boxShadow:
                "0 8px 30px rgba(15, 23, 42, 0.06)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent:
                  "space-between",
                alignItems:
                  "center",
                gap: "12px",
                marginBottom:
                  "18px",
              }}
            >
              <div>
                <h2
                  style={{
                    margin: 0,
                    fontSize:
                      "20px",
                  }}
                >
                  {editingId
                    ? "✏️ Modifier l'attribution"
                    : "➕ Nouvelle attribution"}
                </h2>

                <p
                  style={{
                    margin:
                      "5px 0 0",
                    color:
                      theme.muted,
                    fontSize:
                      "14px",
                  }}
                >
                  Définissez quel enseignant
                  enseigne quelle matière
                  dans quelle classe.
                </p>
              </div>

              <button
                type="button"
                onClick={
                  fermerFormulaire
                }
                style={{
                  border: "none",
                  background:
                    "#f1f5f9",
                  color:
                    theme.text,
                  width: "38px",
                  height: "38px",
                  borderRadius:
                    "50%",
                  cursor:
                    "pointer",
                  fontSize:
                    "18px",
                }}
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={
                enregistrerAttribution
              }
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(230px, 1fr))",
                  gap: "16px",
                }}
              >
                {/* ENSEIGNANT */}

                <SelectField
                  label="Enseignant *"
                  value={
                    form.enseignantId
                  }
                  onChange={(value) =>
                    modifierChamp(
                      "enseignantId",
                      value,
                    )
                  }
                >
                  <option value="">
                    -- Sélectionner un enseignant --
                  </option>

                  {enseignants
                    .filter(
                      (item) =>
                        item.actif !==
                        false,
                    )
                    .map(
                      (
                        enseignant,
                      ) => (
                        <option
                          key={
                            enseignant.id
                          }
                          value={
                            enseignant.id
                          }
                        >
                          {[
                            enseignant.nom,
                            enseignant.postnom,
                            enseignant.prenom,
                          ]
                            .filter(
                              Boolean,
                            )
                            .join(
                              " ",
                            )}
                          {enseignant.matricule
                            ? ` — ${enseignant.matricule}`
                            : ""}
                        </option>
                      ),
                    )}
                </SelectField>

                {/* MATIÈRE */}

                <SelectField
                  label="Matière *"
                  value={
                    form.matiereId
                  }
                  onChange={(value) => {
                    modifierChamp(
                      "matiereId",
                      value,
                    )

                    const matiere =
                      matieres.find(
                        (item) =>
                          item.id ===
                          value,
                      )

                    if (
                      matiere?.coefficient
                    ) {
                      modifierChamp(
                        "coefficient",
                        String(
                          matiere.coefficient,
                        ),
                      )
                    }
                  }}
                >
                  <option value="">
                    -- Sélectionner une matière --
                  </option>

                  {matieres
                    .filter(
                      (item) =>
                        item.actif !==
                        false,
                    )
                    .map(
                      (matiere) => (
                        <option
                          key={
                            matiere.id
                          }
                          value={
                            matiere.id
                          }
                        >
                          {matiere.nom}
                          {matiere.code
                            ? ` (${matiere.code})`
                            : ""}
                        </option>
                      ),
                    )}
                </SelectField>

                {/* CLASSE */}

                <SelectField
                  label="Classe *"
                  value={
                    form.classeId
                  }
                  onChange={(value) =>
                    modifierChamp(
                      "classeId",
                      value,
                    )
                  }
                >
                  <option value="">
                    -- Sélectionner une classe --
                  </option>

                  {classes
                    .filter(
                      (item) =>
                        item.actif !==
                        false,
                    )
                    .map(
                      (classe) => (
                        <option
                          key={
                            classe.id
                          }
                          value={
                            classe.id
                          }
                        >
                          {obtenirNomClasse(
                            classe,
                          )}
                          {classe.section
                            ? ` — ${classe.section}`
                            : ""}
                        </option>
                      ),
                    )}
                </SelectField>

                {/* ANNÉE */}

                <Field
                  label="Année scolaire *"
                  value={
                    form.anneeScolaire
                  }
                  onChange={(value) =>
                    modifierChamp(
                      "anneeScolaire",
                      value,
                    )
                  }
                  placeholder="Ex. 2026-2027"
                />

                {/* COEFFICIENT */}

                <Field
                  label="Coefficient *"
                  type="number"
                  value={
                    form.coefficient
                  }
                  onChange={(value) =>
                    modifierChamp(
                      "coefficient",
                      value,
                    )
                  }
                  placeholder="Ex. 2"
                  min="0.1"
                  step="0.1"
                />

                {/* VOLUME HORAIRE */}

                <Field
                  label="Volume horaire / semaine *"
                  type="number"
                  value={
                    form.volumeHoraire
                  }
                  onChange={(value) =>
                    modifierChamp(
                      "volumeHoraire",
                      value,
                    )
                  }
                  placeholder="Ex. 4"
                  min="0.5"
                  step="0.5"
                />

                {/* REMARQUE */}

                <div
                  style={{
                    gridColumn:
                      "1 / -1",
                  }}
                >
                  <Field
                    label="Remarque"
                    value={
                      form.remarque
                    }
                    onChange={(value) =>
                      modifierChamp(
                        "remarque",
                        value,
                      )
                    }
                    placeholder="Informations complémentaires..."
                    textarea
                  />
                </div>
              </div>

              {/* BOUTONS */}

              <div
                style={{
                  display: "flex",
                  justifyContent:
                    "flex-end",
                  gap: "10px",
                  marginTop:
                    "20px",
                  flexWrap:
                    "wrap",
                }}
              >
                <button
                  type="button"
                  onClick={
                    fermerFormulaire
                  }
                  style={{
                    background:
                      "#f1f5f9",
                    color:
                      theme.text,
                    border: "none",
                    borderRadius:
                      "10px",
                    padding:
                      "11px 18px",
                    fontWeight: 700,
                    cursor:
                      "pointer",
                  }}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={
                    saving
                  }
                  style={{
                    background:
                      saving
                        ? "#94a3b8"
                        : theme.primary,
                    color: "#fff",
                    border: "none",
                    borderRadius:
                      "10px",
                    padding:
                      "11px 18px",
                    fontWeight: 700,
                    cursor:
                      saving
                        ? "not-allowed"
                        : "pointer",
                  }}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                    ? "Enregistrer les modifications"
                    : "Attribuer le cours"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ==================================================
            LISTE
        ================================================== */}

        <div
          style={{
            background:
              theme.card,
            border:
              `1px solid ${theme.border}`,
            borderRadius:
              "16px",
            overflow:
              "hidden",
            boxShadow:
              "0 8px 30px rgba(15, 23, 42, 0.05)",
          }}
        >
          <div
            style={{
              padding:
                "18px 20px",
              borderBottom:
                `1px solid ${theme.border}`,
              display: "flex",
              justifyContent:
                "space-between",
              alignItems:
                "center",
              gap: "12px",
              flexWrap:
                "wrap",
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize:
                    "18px",
                }}
              >
                📋 Cours attribués
              </h2>

              <p
                style={{
                  margin:
                    "5px 0 0",
                  color:
                    theme.muted,
                  fontSize:
                    "13px",
                }}
              >
                {
                  attributionsFiltrees.length
                }{" "}
                attribution
                {attributionsFiltrees.length !==
                1
                  ? "s"
                  : ""}{" "}
                affichée
                {attributionsFiltrees.length !==
                1
                  ? "s"
                  : ""}
              </p>
            </div>
          </div>

          {loading ? (
            <div
              style={{
                padding:
                  "60px 20px",
                textAlign:
                  "center",
                color:
                  theme.muted,
              }}
            >
              <div
                style={{
                  fontSize:
                    "32px",
                  marginBottom:
                    "10px",
                }}
              >
                ⏳
              </div>

              Chargement des attributions...
            </div>
          ) : attributionsFiltrees.length ===
            0 ? (
            <div
              style={{
                padding:
                  "60px 20px",
                textAlign:
                  "center",
                color:
                  theme.muted,
              }}
            >
              <div
                style={{
                  fontSize:
                    "48px",
                  marginBottom:
                    "10px",
                }}
              >
                📚
              </div>

              <h3
                style={{
                  margin:
                    "0 0 8px",
                  color:
                    theme.text,
                }}
              >
                Aucune attribution trouvée
              </h3>

              <p
                style={{
                  margin: 0,
                }}
              >
                Attribuez votre premier cours
                à un enseignant.
              </p>
            </div>
          ) : (
            <div
              style={{
                overflowX:
                  "auto",
              }}
            >
              <table
                style={{
                  width:
                    "100%",
                  borderCollapse:
                    "collapse",
                  minWidth:
                    "1250px",
                }}
              >
                <thead>
                  <tr
                    style={{
                      background:
                        "#f8fafc",
                    }}
                  >
                    <Th>
                      Enseignant
                    </Th>

                    <Th>
                      Matière
                    </Th>

                    <Th>
                      Classe
                    </Th>

                    <Th>
                      Année
                    </Th>

                    <Th>
                      Coefficient
                    </Th>

                    <Th>
                      Volume / semaine
                    </Th>

                    <Th>
                      Statut
                    </Th>

                    <Th>
                      Créé le
                    </Th>

                    <Th align="right">
                      Actions
                    </Th>
                  </tr>
                </thead>

                <tbody>
                  {attributionsFiltrees.map(
                    (
                      attribution,
                    ) => (
                      <tr
                        key={
                          attribution.id
                        }
                        style={{
                          borderTop:
                            `1px solid ${theme.border}`,
                        }}
                      >
                        {/* ENSEIGNANT */}

                        <Td>
                          <div
                            style={{
                              fontWeight:
                                700,
                            }}
                          >
                            {obtenirNomEnseignant(
                              attribution,
                            )}
                          </div>

                          {attribution
                            .enseignant
                            ?.matricule && (
                            <div
                              style={{
                                color:
                                  theme.muted,
                                fontSize:
                                  "12px",
                                marginTop:
                                  "3px",
                              }}
                            >
                              Matricule :{" "}
                              {
                                attribution
                                  .enseignant
                                  .matricule
                              }
                            </div>
                          )}
                        </Td>

                        {/* MATIÈRE */}

                        <Td>
                          <div
                            style={{
                              fontWeight:
                                700,
                            }}
                          >
                            {
                              attribution
                                .matiere
                                ?.nom
                            }
                          </div>

                          {attribution
                            .matiere
                            ?.code && (
                            <div
                              style={{
                                color:
                                  theme.muted,
                                fontSize:
                                  "12px",
                                marginTop:
                                  "3px",
                              }}
                            >
                              {
                                attribution
                                  .matiere
                                  .code
                              }
                            </div>
                          )}
                        </Td>

                        {/* CLASSE */}

                        <Td>
                          <div
                            style={{
                              fontWeight:
                                700,
                            }}
                          >
                            {
                              attribution
                                .classe
                                ?.nom
                            }
                          </div>

                          {attribution
                            .classe
                            ?.niveau && (
                            <div
                              style={{
                                color:
                                  theme.muted,
                                fontSize:
                                  "12px",
                              }}
                            >
                              {
                                attribution
                                  .classe
                                  .niveau
                              }
                            </div>
                          )}
                        </Td>

                        {/* ANNÉE */}

                        <Td>
                          <span
                            style={{
                              display:
                                "inline-flex",
                              padding:
                                "6px 10px",
                              borderRadius:
                                "8px",
                              background:
                                "#f1f5f9",
                              fontWeight:
                                700,
                            }}
                          >
                            {attribution
                              .annee_scolaire ||
                              "-"}
                          </span>
                        </Td>

                        {/* COEFFICIENT */}

                        <Td>
                          <span
                            style={{
                              display:
                                "inline-flex",
                              alignItems:
                                "center",
                              justifyContent:
                                "center",
                              minWidth:
                                "42px",
                              padding:
                                "6px 10px",
                              background:
                                theme.primaryLight,
                              color:
                                theme.primaryDark,
                              borderRadius:
                                "8px",
                              fontWeight:
                                800,
                            }}
                          >
                            {attribution
                              .coefficient ??
                              1}
                          </span>
                        </Td>

                        {/* VOLUME */}

                        <Td>
                          <span
                            style={{
                              fontWeight:
                                700,
                            }}
                          >
                            {attribution
                              .volume_horaire ??
                              0}{" "}
                            h
                          </span>
                        </Td>

                        {/* STATUT */}

                        <Td>
                          <span
                            style={{
                              display:
                                "inline-flex",
                              alignItems:
                                "center",
                              gap:
                                "6px",
                              padding:
                                "6px 10px",
                              borderRadius:
                                "999px",
                              background:
                                attribution.actif
                                  ? theme.successLight
                                  : "#f1f5f9",
                              color:
                                attribution.actif
                                  ? "#166534"
                                  : theme.muted,
                              fontWeight:
                                700,
                              fontSize:
                                "12px",
                            }}
                          >
                            {attribution.actif
                              ? "● Active"
                              : "● Inactive"}
                          </span>
                        </Td>

                        {/* DATE */}

                        <Td>
                          {formatDate(
                            attribution.created_at,
                          )}
                        </Td>

                        {/* ACTIONS */}

                        <Td align="right">
                          <div
                            style={{
                              display:
                                "flex",
                              justifyContent:
                                "flex-end",
                              gap:
                                "7px",
                              flexWrap:
                                "wrap",
                            }}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                ouvrirEdition(
                                  attribution,
                                )
                              }
                              style={{
                                border:
                                  "none",
                                background:
                                  theme.primaryLight,
                                color:
                                  theme.primaryDark,
                                borderRadius:
                                  "8px",
                                padding:
                                  "8px 10px",
                                cursor:
                                  "pointer",
                                fontWeight:
                                  700,
                              }}
                            >
                              ✏️ Modifier
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                changerStatut(
                                  attribution,
                                )
                              }
                              style={{
                                border:
                                  "none",
                                background:
                                  attribution.actif
                                    ? theme.warningLight
                                    : theme.successLight,
                                color:
                                  attribution.actif
                                    ? "#c2410c"
                                    : "#166534",
                                borderRadius:
                                  "8px",
                                padding:
                                  "8px 10px",
                                cursor:
                                  "pointer",
                                fontWeight:
                                  700,
                              }}
                            >
                              {attribution.actif
                                ? "⏸ Désactiver"
                                : "▶ Activer"}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                supprimerAttribution(
                                  attribution,
                                )
                              }
                              style={{
                                border:
                                  "none",
                                background:
                                  theme.dangerLight,
                                color:
                                  theme.danger,
                                borderRadius:
                                  "8px",
                                padding:
                                  "8px 10px",
                                cursor:
                                  "pointer",
                                fontWeight:
                                  700,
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

// ============================================================
// FIELD
// ============================================================

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  min,
  step,
  textarea = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
  min?: string
  step?: string
  textarea?: boolean
}) {
  return (
    <label
      style={{
        display: "flex",
        flexDirection:
          "column",
        gap: "7px",
      }}
    >
      <span
        style={{
          fontSize:
            "13px",
          fontWeight: 700,
          color:
            theme.text,
        }}
      >
        {label}
      </span>

      {textarea ? (
        <textarea
          value={value}
          onChange={(e) =>
            onChange(
              e.target.value,
            )
          }
          placeholder={
            placeholder
          }
          rows={4}
          style={{
            width: "100%",
            boxSizing:
              "border-box",
            padding:
              "12px 14px",
            border:
              `1px solid ${theme.border}`,
            borderRadius:
              "10px",
            outline: "none",
            fontSize:
              "14px",
            resize:
              "vertical",
            fontFamily:
              "inherit",
          }}
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) =>
            onChange(
              e.target.value,
            )
          }
          placeholder={
            placeholder
          }
          min={min}
          step={step}
          style={{
            width: "100%",
            boxSizing:
              "border-box",
            padding:
              "12px 14px",
            border:
              `1px solid ${theme.border}`,
            borderRadius:
              "10px",
            outline: "none",
            fontSize:
              "14px",
          }}
        />
      )}
    </label>
  )
}

// ============================================================
// SELECT FIELD
// ============================================================

function SelectField({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (
    value: string,
  ) => void
  children: React.ReactNode
}) {
  return (
    <label
      style={{
        display: "flex",
        flexDirection:
          "column",
        gap: "7px",
      }}
    >
      <span
        style={{
          fontSize:
            "13px",
          fontWeight: 700,
          color:
            theme.text,
        }}
      >
        {label}
      </span>

      <select
        value={value}
        onChange={(e) =>
          onChange(
            e.target.value,
          )
        }
        style={
          selectStyle
        }
      >
        {children}
      </select>
    </label>
  )
}

// ============================================================
// STAT CARD
// ============================================================

function StatCard({
  title,
  value,
  icon,
}: {
  title: string
  value: number
  icon: string
}) {
  return (
    <div
      style={{
        background:
          theme.card,
        border:
          `1px solid ${theme.border}`,
        borderRadius:
          "16px",
        padding:
          "18px",
        boxShadow:
          "0 8px 25px rgba(15, 23, 42, 0.05)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent:
            "space-between",
          alignItems:
            "center",
          gap: "12px",
        }}
      >
        <div>
          <div
            style={{
              color:
                theme.muted,
              fontSize:
                "13px",
              fontWeight:
                600,
              marginBottom:
                "6px",
            }}
          >
            {title}
          </div>

          <div
            style={{
              fontSize:
                "27px",
              fontWeight:
                800,
            }}
          >
            {value}
          </div>
        </div>

        <div
          style={{
            width: "48px",
            height: "48px",
            borderRadius:
              "14px",
            background:
              theme.primaryLight,
            display: "flex",
            alignItems:
              "center",
            justifyContent:
              "center",
            fontSize:
              "23px",
          }}
        >
          {icon}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// TABLE HEADER
// ============================================================

function Th({
  children,
  align = "left",
}: {
  children: React.ReactNode
  align?:
    | "left"
    | "center"
    | "right"
}) {
  return (
    <th
      style={{
        padding:
          "13px 14px",
        textAlign:
          align,
        fontSize:
          "12px",
        textTransform:
          "uppercase",
        letterSpacing:
          "0.03em",
        color:
          theme.muted,
        fontWeight:
          800,
        whiteSpace:
          "nowrap",
      }}
    >
      {children}
    </th>
  )
}

// ============================================================
// TABLE CELL
// ============================================================

function Td({
  children,
  align = "left",
}: {
  children: React.ReactNode
  align?:
    | "left"
    | "center"
    | "right"
}) {
  return (
    <td
      style={{
        padding:
          "14px",
        textAlign:
          align,
        fontSize:
          "14px",
        verticalAlign:
          "middle",
      }}
    >
      {children}
    </td>
  )
}

// ============================================================
// STYLES
// ============================================================

const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing:
    "border-box",
  padding:
    "12px 14px",
  border:
    `1px solid ${theme.border}`,
  borderRadius:
    "10px",
  outline: "none",
  fontSize:
    "14px",
}

const selectStyle: CSSProperties = {
  width: "100%",
  boxSizing:
    "border-box",
  padding:
    "12px 14px",
  border:
    `1px solid ${theme.border}`,
  borderRadius:
    "10px",
  background:
    "#ffffff",
  outline: "none",
  fontSize:
    "14px",
}