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
  nom: string
}

type Classe = {
  id: string
  nom: string
  niveau?: string | null
  section_id?: string | null
}

type AnneeScolaire = {
  id: string
  nom: string
  actif: boolean
  statut?: string | null
}

type Eleve = {
  id: string
  establishment_id: string
  matricule: string
  nom: string
  postnom: string | null
  prenom: string
  sexe: string | null
  date_naissance: string | null
  lieu_naissance: string | null
  nationalite: string | null
  adresse: string | null
  nom_parent: string | null
  telephone_parent: string | null
  email_parent: string | null
  profession_parent: string | null
  section_id: string | null
  classe_id: string | null
  annee_scolaire_id: string | null
  date_inscription: string
  actif: boolean
  created_at: string
  updated_at: string
}

type InscriptionEleveProps = {
  establishmentId: string
  onBack: () => void
}

type FormData = {
  matricule: string
  nom: string
  postnom: string
  prenom: string
  sexe: string
  date_naissance: string
  lieu_naissance: string
  nationalite: string
  adresse: string
  nom_parent: string
  telephone_parent: string
  email_parent: string
  profession_parent: string
  section_id: string
  classe_id: string
  annee_scolaire_id: string
  date_inscription: string
}

// ============================================================
// FORMULAIRE INITIAL
// ============================================================

const emptyForm: FormData = {
  matricule: "",
  nom: "",
  postnom: "",
  prenom: "",
  sexe: "",
  date_naissance: "",
  lieu_naissance: "",
  nationalite: "Congolaise",
  adresse: "",
  nom_parent: "",
  telephone_parent: "",
  email_parent: "",
  profession_parent: "",
  section_id: "",
  classe_id: "",
  annee_scolaire_id: "",
  date_inscription: new Date()
    .toISOString()
    .slice(0, 10),
}

// ============================================================
// COMPOSANT
// ============================================================

export default function InscriptionEleve({
  establishmentId,
  onBack,
}: InscriptionEleveProps) {
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [annees, setAnnees] = useState<
    AnneeScolaire[]
  >([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const [search, setSearch] = useState("")

  const [filter, setFilter] = useState<
    "tous" | "actifs" | "inactifs"
  >("tous")

  const [showForm, setShowForm] = useState(false)
  const [showDetails, setShowDetails] = useState(false)

  const [editingId, setEditingId] = useState<
    string | null
  >(null)

  const [selectedEleve, setSelectedEleve] =
    useState<Eleve | null>(null)

  const [form, setForm] =
    useState<FormData>(emptyForm)

  // ==========================================================
  // CHARGER LES DONNÉES
  // ==========================================================

  const loadData = useCallback(async () => {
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

      const [
        elevesResult,
        sectionsResult,
        classesResult,
        anneesResult,
      ] = await Promise.all([
        supabase
          .from("eleves")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId
          )
          .order("created_at", {
            ascending: false,
          }),

        supabase
          .from("sections")
          .select("id, nom")
          .eq(
            "establishment_id",
            establishmentId
          )
          .eq("actif", true)
          .order("nom"),

        supabase
          .from("classes")
          .select(
            "id, nom, niveau, section_id"
          )
          .eq(
            "establishment_id",
            establishmentId
          )
          .order("nom"),

        supabase
          .from("annees_scolaires")
          .select(
            "id, nom, actif, statut"
          )
          .eq(
            "establishment_id",
            establishmentId
          )
          .order("date_debut", {
            ascending: false,
            nullsFirst: false,
          }),
      ])

      if (elevesResult.error) {
        throw elevesResult.error
      }

      if (sectionsResult.error) {
        throw sectionsResult.error
      }

      if (classesResult.error) {
        throw classesResult.error
      }

      if (anneesResult.error) {
        throw anneesResult.error
      }

      setEleves(
        (elevesResult.data ?? []) as Eleve[]
      )

      setSections(
        (sectionsResult.data ?? []) as Section[]
      )

      setClasses(
        (classesResult.data ?? []) as Classe[]
      )

      setAnnees(
        (anneesResult.data ?? []) as AnneeScolaire[]
      )
    } catch (err) {
      console.error(err)

      setError(
        "Impossible de charger les données nécessaires à l'inscription."
      )
    } finally {
      setLoading(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void loadData()
  }, [loadData])

  // ==========================================================
  // ANNÉE ACTIVE PAR DÉFAUT
  // ==========================================================

  useEffect(() => {
    if (
      form.annee_scolaire_id ||
      annees.length === 0
    ) {
      return
    }

    const activeYear =
      annees.find(
        (annee) =>
          annee.actif &&
          annee.statut === "En cours"
      ) ??
      annees.find(
        (annee) => annee.actif
      )

    if (activeYear) {
      setForm((previous) => ({
        ...previous,
        annee_scolaire_id:
          activeYear.id,
      }))
    }
  }, [
    annees,
    form.annee_scolaire_id,
  ])

  // ==========================================================
  // FILTRAGE DES CLASSES
  // ==========================================================

  const availableClasses = useMemo(() => {
    if (!form.section_id) {
      return classes
    }

    return classes.filter(
      (classe) =>
        !classe.section_id ||
        classe.section_id ===
          form.section_id
    )
  }, [classes, form.section_id])

  // ==========================================================
  // RECHERCHE
  // ==========================================================

  const filteredEleves = useMemo(() => {
    const query = search
      .trim()
      .toLowerCase()

    return eleves.filter((eleve) => {
      const matchesSearch =
        !query ||
        eleve.matricule
          .toLowerCase()
          .includes(query) ||
        eleve.nom
          .toLowerCase()
          .includes(query) ||
        eleve.prenom
          .toLowerCase()
          .includes(query) ||
        (eleve.postnom ?? "")
          .toLowerCase()
          .includes(query) ||
        (eleve.nom_parent ?? "")
          .toLowerCase()
          .includes(query) ||
        (eleve.telephone_parent ?? "")
          .toLowerCase()
          .includes(query)

      const matchesFilter =
        filter === "tous" ||
        (filter === "actifs" &&
          eleve.actif) ||
        (filter === "inactifs" &&
          !eleve.actif)

      return (
        matchesSearch &&
        matchesFilter
      )
    })
  }, [eleves, search, filter])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const totalEleves = eleves.length

  const activeEleves = eleves.filter(
    (eleve) => eleve.actif
  ).length

  const filles = eleves.filter(
    (eleve) =>
      eleve.sexe?.toLowerCase() ===
      "féminin"
  ).length

  const garcons = eleves.filter(
    (eleve) =>
      eleve.sexe?.toLowerCase() ===
      "masculin"
  ).length

  // ==========================================================
  // MATRICULE
  // ==========================================================

  function generateMatricule() {
    const year = new Date()
      .getFullYear()
      .toString()

    const number =
      eleves.length + 1

    return `JM-${year}-${String(
      number
    ).padStart(4, "0")}`
  }

  // ==========================================================
  // OUVRIR AJOUT
  // ==========================================================

  function openCreateForm() {
    setEditingId(null)

    setForm({
      ...emptyForm,
      matricule: generateMatricule(),
      date_inscription: new Date()
        .toISOString()
        .slice(0, 10),
    })

    setError("")
    setSuccess("")
    setShowForm(true)
  }

  // ==========================================================
  // OUVRIR MODIFICATION
  // ==========================================================

  function openEditForm(
    eleve: Eleve
  ) {
    setEditingId(eleve.id)

    setForm({
      matricule: eleve.matricule,

      nom: eleve.nom,
      postnom: eleve.postnom ?? "",
      prenom: eleve.prenom,

      sexe: eleve.sexe ?? "",
      date_naissance:
        eleve.date_naissance ?? "",
      lieu_naissance:
        eleve.lieu_naissance ?? "",

      nationalite:
        eleve.nationalite ??
        "Congolaise",

      adresse: eleve.adresse ?? "",

      nom_parent:
        eleve.nom_parent ?? "",

      telephone_parent:
        eleve.telephone_parent ??
        "",

      email_parent:
        eleve.email_parent ?? "",

      profession_parent:
        eleve.profession_parent ??
        "",

      section_id:
        eleve.section_id ?? "",

      classe_id:
        eleve.classe_id ?? "",

      annee_scolaire_id:
        eleve.annee_scolaire_id ??
        "",

      date_inscription:
        eleve.date_inscription ??
        new Date()
          .toISOString()
          .slice(0, 10),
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
  // VALIDATION
  // ==========================================================

  function validateForm() {
    if (!form.nom.trim()) {
      return "Le nom de l'élève est obligatoire."
    }

    if (!form.prenom.trim()) {
      return "Le prénom de l'élève est obligatoire."
    }

    if (!form.sexe) {
      return "Veuillez sélectionner le sexe de l'élève."
    }

    if (!form.annee_scolaire_id) {
      return "Veuillez sélectionner une année scolaire."
    }

    if (form.email_parent.trim()) {
      const emailRegex =
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/

      if (
        !emailRegex.test(
          form.email_parent.trim()
        )
      ) {
        return "L'adresse e-mail du parent est invalide."
      }
    }

    return ""
  }

  // ==========================================================
  // ENREGISTREMENT
  // ==========================================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    setError("")
    setSuccess("")

    const validationError =
      validateForm()

    if (validationError) {
      setError(validationError)
      return
    }

    if (!establishmentId) {
      setError(
        "Établissement non identifié."
      )
      return
    }

    try {
      setSaving(true)

      const payload = {
        matricule:
          form.matricule.trim() ||
          generateMatricule(),

        nom: form.nom.trim(),

        postnom:
          form.postnom.trim() || null,

        prenom:
          form.prenom.trim(),

        sexe: form.sexe || null,

        date_naissance:
          form.date_naissance ||
          null,

        lieu_naissance:
          form.lieu_naissance.trim() ||
          null,

        nationalite:
          form.nationalite.trim() ||
          null,

        adresse:
          form.adresse.trim() ||
          null,

        nom_parent:
          form.nom_parent.trim() ||
          null,

        telephone_parent:
          form.telephone_parent.trim() ||
          null,

        email_parent:
          form.email_parent.trim() ||
          null,

        profession_parent:
          form.profession_parent.trim() ||
          null,

        section_id:
          form.section_id || null,

        classe_id:
          form.classe_id || null,

        annee_scolaire_id:
          form.annee_scolaire_id ||
          null,

        date_inscription:
          form.date_inscription ||
          new Date()
            .toISOString()
            .slice(0, 10),

        updated_at:
          new Date().toISOString(),
      }

      if (editingId) {
        const { error: updateError } =
          await supabase
            .from("eleves")
            .update(payload)
            .eq("id", editingId)
            .eq(
              "establishment_id",
              establishmentId
            )

        if (updateError) {
          throw updateError
        }

        setSuccess(
          "Élève modifié avec succès."
        )
      } else {
        const { error: insertError } =
          await supabase
            .from("eleves")
            .insert({
              establishment_id:
                establishmentId,
              ...payload,
              actif: true,
            })

        if (insertError) {
          throw insertError
        }

        setSuccess(
          "Élève inscrit avec succès."
        )
      }

      await loadData()

      setTimeout(() => {
        setShowForm(false)
        setEditingId(null)
        setForm(emptyForm)
        setSuccess("")
      }, 700)
    } catch (err) {
      console.error(err)

      setError(
        "Impossible d'enregistrer l'élève. Vérifiez les données et la structure de la table « eleves »."
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // ACTIVATION / DÉSACTIVATION
  // ==========================================================

  async function toggleEleve(
    eleve: Eleve
  ) {
    try {
      setError("")
      setSuccess("")

      const { error: updateError } =
        await supabase
          .from("eleves")
          .update({
            actif: !eleve.actif,
            updated_at:
              new Date().toISOString(),
          })
          .eq("id", eleve.id)
          .eq(
            "establishment_id",
            establishmentId
          )

      if (updateError) {
        throw updateError
      }

      setEleves((previous) =>
        previous.map((item) =>
          item.id === eleve.id
            ? {
                ...item,
                actif: !item.actif,
              }
            : item
        )
      )

      setSuccess(
        eleve.actif
          ? "Élève désactivé."
          : "Élève activé."
      )

      setTimeout(() => {
        setSuccess("")
      }, 1800)
    } catch (err) {
      console.error(err)

      setError(
        "Impossible de modifier le statut de l'élève."
      )
    }
  }

  // ==========================================================
  // SUPPRESSION
  // ==========================================================

  async function deleteEleve(
    eleve: Eleve
  ) {
    const confirmed =
      window.confirm(
        `Voulez-vous vraiment supprimer l'élève « ${eleve.nom} ${eleve.prenom} » ?\n\nCette action est irréversible.`
      )

    if (!confirmed) return

    try {
      setError("")
      setSuccess("")

      const { error: deleteError } =
        await supabase
          .from("eleves")
          .delete()
          .eq("id", eleve.id)
          .eq(
            "establishment_id",
            establishmentId
          )

      if (deleteError) {
        throw deleteError
      }

      setEleves((previous) =>
        previous.filter(
          (item) =>
            item.id !== eleve.id
        )
      )

      if (
        selectedEleve &&
        selectedEleve.id === eleve.id
      ) {
        setSelectedEleve(null)
        setShowDetails(false)
      }

      setSuccess(
        "Élève supprimé avec succès."
      )

      setTimeout(() => {
        setSuccess("")
      }, 1800)
    } catch (err) {
      console.error(err)

      setError(
        "Impossible de supprimer cet élève."
      )
    }
  }

  // ==========================================================
  // DÉTAILS
  // ==========================================================

  function openDetails(
    eleve: Eleve
  ) {
    setSelectedEleve(eleve)
    setShowDetails(true)
  }

  // ==========================================================
  // NOM COMPLET
  // ==========================================================

  function fullName(
    eleve: Eleve
  ) {
    return [
      eleve.nom,
      eleve.postnom,
      eleve.prenom,
    ]
      .filter(Boolean)
      .join(" ")
  }

  // ==========================================================
  // NOM SECTION
  // ==========================================================

  function sectionName(
    sectionId: string | null
  ) {
    if (!sectionId) {
      return "Non affectée"
    }

    return (
      sections.find(
        (section) =>
          section.id === sectionId
      )?.nom ??
      "Section inconnue"
    )
  }

  // ==========================================================
  // NOM CLASSE
  // ==========================================================

  function classeName(
    classeId: string | null
  ) {
    if (!classeId) {
      return "Non affectée"
    }

    return (
      classes.find(
        (classe) =>
          classe.id === classeId
      )?.nom ??
      "Classe inconnue"
    )
  }

  // ==========================================================
  // NOM ANNÉE
  // ==========================================================

  function anneeName(
    anneeId: string | null
  ) {
    if (!anneeId) {
      return "Non définie"
    }

    return (
      annees.find(
        (annee) =>
          annee.id === anneeId
      )?.nom ??
      "Année inconnue"
    )
  }

  // ==========================================================
  // FORMAT DATE
  // ==========================================================

  function formatDate(
    value: string | null
  ) {
    if (!value) return "Non définie"

    const date = new Date(value)

    if (
      Number.isNaN(
        date.getTime()
      )
    ) {
      return "Non définie"
    }

    return new Intl.DateTimeFormat(
      "fr-FR",
      {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }
    ).format(date)
  }

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function printEleve(
    eleve: Eleve
  ) {
    const printWindow =
      window.open(
        "",
        "_blank",
        "width=900,height=700"
      )

    if (!printWindow) {
      setError(
        "La fenêtre d'impression n'a pas pu être ouverte."
      )
      return
    }

    const html = `
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8" />
        <title>Fiche d'inscription - ${fullName(
          eleve
        )}</title>

        <style>
          * {
            box-sizing: border-box;
          }

          body {
            font-family: Arial, sans-serif;
            color: #172033;
            margin: 0;
            padding: 40px;
          }

          .header {
            text-align: center;
            border-bottom: 2px solid #175cd3;
            padding-bottom: 20px;
            margin-bottom: 25px;
          }

          .header h1 {
            margin: 0 0 7px;
            font-size: 24px;
          }

          .header p {
            margin: 0;
            color: #667085;
          }

          .matricule {
            display: inline-block;
            margin-top: 12px;
            padding: 7px 12px;
            background: #eff4ff;
            color: #175cd3;
            font-weight: bold;
            border-radius: 6px;
          }

          .section {
            margin-bottom: 25px;
          }

          .section h2 {
            font-size: 16px;
            border-bottom: 1px solid #ddd;
            padding-bottom: 8px;
            margin-bottom: 15px;
          }

          .grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 12px;
          }

          .item {
            padding: 10px;
            border: 1px solid #e4e7ec;
            border-radius: 6px;
          }

          .label {
            display: block;
            font-size: 10px;
            color: #667085;
            text-transform: uppercase;
            margin-bottom: 4px;
          }

          .value {
            font-weight: bold;
            font-size: 13px;
          }

          .footer {
            margin-top: 45px;
            display: flex;
            justify-content: space-between;
          }

          @media print {
            body {
              padding: 20px;
            }
          }
        </style>
      </head>

      <body>
        <div class="header">
          <h1>FICHE D'INSCRIPTION DE L'ÉLÈVE</h1>
          <p>JM GESTION — Gestion scolaire</p>

          <div class="matricule">
            Matricule : ${eleve.matricule}
          </div>
        </div>

        <div class="section">
          <h2>Informations de l'élève</h2>

          <div class="grid">
            <div class="item">
              <span class="label">Nom complet</span>
              <span class="value">${fullName(
                eleve
              )}</span>
            </div>

            <div class="item">
              <span class="label">Sexe</span>
              <span class="value">${
                eleve.sexe ||
                "Non renseigné"
              }</span>
            </div>

            <div class="item">
              <span class="label">Date de naissance</span>
              <span class="value">${formatDate(
                eleve.date_naissance
              )}</span>
            </div>

            <div class="item">
              <span class="label">Lieu de naissance</span>
              <span class="value">${
                eleve.lieu_naissance ||
                "Non renseigné"
              }</span>
            </div>

            <div class="item">
              <span class="label">Nationalité</span>
              <span class="value">${
                eleve.nationalite ||
                "Non renseignée"
              }</span>
            </div>

            <div class="item">
              <span class="label">Adresse</span>
              <span class="value">${
                eleve.adresse ||
                "Non renseignée"
              }</span>
            </div>
          </div>
        </div>

        <div class="section">
          <h2>Scolarité</h2>

          <div class="grid">
            <div class="item">
              <span class="label">Section</span>
              <span class="value">${sectionName(
                eleve.section_id
              )}</span>
            </div>

            <div class="item">
              <span class="label">Classe</span>
              <span class="value">${classeName(
                eleve.classe_id
              )}</span>
            </div>

            <div class="item">
              <span class="label">Année scolaire</span>
              <span class="value">${anneeName(
                eleve.annee_scolaire_id
              )}</span>
            </div>

            <div class="item">
              <span class="label">Date d'inscription</span>
              <span class="value">${formatDate(
                eleve.date_inscription
              )}</span>
            </div>
          </div>
        </div>

        <div class="section">
          <h2>Parent / Tuteur</h2>

          <div class="grid">
            <div class="item">
              <span class="label">Nom du parent</span>
              <span class="value">${
                eleve.nom_parent ||
                "Non renseigné"
              }</span>
            </div>

            <div class="item">
              <span class="label">Téléphone</span>
              <span class="value">${
                eleve.telephone_parent ||
                "Non renseigné"
              }</span>
            </div>

            <div class="item">
              <span class="label">E-mail</span>
              <span class="value">${
                eleve.email_parent ||
                "Non renseigné"
              }</span>
            </div>

            <div class="item">
              <span class="label">Profession</span>
              <span class="value">${
                eleve.profession_parent ||
                "Non renseignée"
              }</span>
            </div>
          </div>
        </div>

        <div class="footer">
          <div>
            Signature du responsable
          </div>

          <div>
            Signature du parent / tuteur
          </div>
        </div>

        <script>
          window.onload = function () {
            window.print();
          };
        </script>
      </body>
      </html>
    `

    printWindow.document.write(html)
    printWindow.document.close()
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>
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
              GESTION DES ÉLÈVES
            </div>

            <h1 style={styles.title}>
              ➕ Inscription élève
            </h1>

            <p style={styles.subtitle}>
              Enregistrez les élèves et
              leurs informations scolaires
              et familiales.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          style={styles.primaryButton}
        >
          ＋ Inscrire un élève
        </button>
      </header>

      {error && (
        <div style={styles.errorAlert}>
          <span style={styles.alertIcon}>
            ⚠️
          </span>

          <div>
            <strong>Attention</strong>
            <div>{error}</div>
          </div>

          <button
            type="button"
            onClick={() =>
              setError("")
            }
            style={styles.alertClose}
          >
            ×
          </button>
        </div>
      )}

      {success && (
        <div
          style={styles.successAlert}
        >
          <span style={styles.alertIcon}>
            ✓
          </span>

          <div>
            <strong>
              Opération réussie
            </strong>

            <div>{success}</div>
          </div>

          <button
            type="button"
            onClick={() =>
              setSuccess("")
            }
            style={styles.alertClose}
          >
            ×
          </button>
        </div>
      )}

      <section style={styles.statsGrid}>
        <StatCard
          icon="👨‍🎓"
          label="Total élèves"
          value={totalEleves}
          description="Élèves enregistrés"
        />

        <StatCard
          icon="✅"
          label="Actifs"
          value={activeEleves}
          description="Élèves actifs"
        />

        <StatCard
          icon="👧"
          label="Filles"
          value={filles}
          description="Élèves féminins"
        />

        <StatCard
          icon="👦"
          label="Garçons"
          value={garcons}
          description="Élèves masculins"
        />
      </section>

      <section style={styles.toolbar}>
        <div style={styles.searchWrapper}>
          <span style={styles.searchIcon}>
            🔎
          </span>

          <input
            type="text"
            value={search}
            onChange={(event) =>
              setSearch(
                event.target.value
              )
            }
            placeholder="Rechercher par nom, matricule, parent, téléphone..."
            style={styles.searchInput}
          />

          {search && (
            <button
              type="button"
              onClick={() =>
                setSearch("")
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
              setFilter("tous")
            }
            style={{
              ...styles.filterButton,
              ...(filter === "tous"
                ? styles.filterButtonActive
                : {}),
            }}
          >
            Tous
          </button>

          <button
            type="button"
            onClick={() =>
              setFilter("actifs")
            }
            style={{
              ...styles.filterButton,
              ...(filter === "actifs"
                ? styles.filterButtonActive
                : {}),
            }}
          >
            Actifs
          </button>

          <button
            type="button"
            onClick={() =>
              setFilter("inactifs")
            }
            style={{
              ...styles.filterButton,
              ...(filter === "inactifs"
                ? styles.filterButtonActive
                : {}),
            }}
          >
            Inactifs
          </button>
        </div>
      </section>

      <main style={styles.contentCard}>
        <div style={styles.contentHeader}>
          <div>
            <h2
              style={styles.contentTitle}
            >
              Élèves inscrits
            </h2>

            <p
              style={styles.contentSubtitle}
            >
              {filteredEleves.length} élève
              {filteredEleves.length >
              1
                ? "s"
                : ""}{" "}
              affiché
              {filteredEleves.length >
              1
                ? "s"
                : ""}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              void loadData()
            }
            style={
              styles.refreshButton
            }
            disabled={loading}
          >
            ↻ Actualiser
          </button>
        </div>

        {loading ? (
          <div
            style={styles.loadingBox}
          >
            <div
              style={styles.spinner}
            />

            <strong>
              Chargement des élèves...
            </strong>

            <span>
              Veuillez patienter.
            </span>
          </div>
        ) : filteredEleves.length ===
          0 ? (
          <div
            style={styles.emptyState}
          >
            <div
              style={styles.emptyIcon}
            >
              👨‍🎓
            </div>

            <h3
              style={styles.emptyTitle}
            >
              Aucun élève trouvé
            </h3>

            <p
              style={styles.emptyText}
            >
              {search ||
              filter !== "tous"
                ? "Aucun élève ne correspond à vos critères."
                : "Commencez par inscrire le premier élève de votre établissement."}
            </p>

            {!search &&
              filter === "tous" && (
                <button
                  type="button"
                  onClick={
                    openCreateForm
                  }
                  style={
                    styles.primaryButton
                  }
                >
                  ＋ Inscrire un élève
                </button>
              )}
          </div>
        ) : (
          <div
            style={
              styles.tableWrapper
            }
          >
            <table
              style={styles.table}
            >
              <thead>
                <tr>
                  <th
                    style={styles.th}
                  >
                    Élève
                  </th>

                  <th
                    style={styles.th}
                  >
                    Matricule
                  </th>

                  <th
                    style={styles.th}
                  >
                    Section
                  </th>

                  <th
                    style={styles.th}
                  >
                    Classe
                  </th>

                  <th
                    style={styles.th}
                  >
                    Année
                  </th>

                  <th
                    style={styles.th}
                  >
                    État
                  </th>

                  <th
                    style={{
                      ...styles.th,
                      textAlign:
                        "right",
                    }}
                  >
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredEleves.map(
                  (eleve) => (
                    <tr
                      key={eleve.id}
                      style={styles.tr}
                    >
                      <td
                        style={styles.td}
                      >
                        <div
                          style={
                            styles.eleveCell
                          }
                        >
                          <div
                            style={
                              styles.eleveAvatar
                            }
                          >
                            {eleve.prenom
                              ?.charAt(
                                0
                              )
                              .toUpperCase() ||
                              "E"}
                          </div>

                          <div>
                            <strong
                              style={
                                styles.eleveName
                              }
                            >
                              {fullName(
                                eleve
                              )}
                            </strong>

                            <span
                              style={
                                styles.elevePhone
                              }
                            >
                              {eleve.telephone_parent ||
                                "Téléphone non renseigné"}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td
                        style={styles.td}
                      >
                        <span
                          style={
                            styles.matriculeBadge
                          }
                        >
                          {
                            eleve.matricule
                          }
                        </span>
                      </td>

                      <td
                        style={styles.td}
                      >
                        {sectionName(
                          eleve.section_id
                        )}
                      </td>

                      <td
                        style={styles.td}
                      >
                        {classeName(
                          eleve.classe_id
                        )}
                      </td>

                      <td
                        style={styles.td}
                      >
                        {anneeName(
                          eleve.annee_scolaire_id
                        )}
                      </td>

                      <td
                        style={styles.td}
                      >
                        <span
                          style={{
                            ...styles.statusBadge,
                            ...(eleve.actif
                              ? styles.statusActive
                              : styles.statusInactive),
                          }}
                        >
                          {eleve.actif
                            ? "● Actif"
                            : "● Inactif"}
                        </span>
                      </td>

                      <td
                        style={{
                          ...styles.td,
                          textAlign:
                            "right",
                        }}
                      >
                        <div
                          style={
                            styles.actions
                          }
                        >
                          <button
                            type="button"
                            onClick={() =>
                              openDetails(
                                eleve
                              )
                            }
                            style={
                              styles.actionButton
                            }
                            title="Voir la fiche"
                          >
                            👁️
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              openEditForm(
                                eleve
                              )
                            }
                            style={
                              styles.actionButton
                            }
                            title="Modifier"
                          >
                            ✏️
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              printEleve(
                                eleve
                              )
                            }
                            style={
                              styles.actionButton
                            }
                            title="Imprimer"
                          >
                            🖨️
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void toggleEleve(
                                eleve
                              )
                            }
                            style={
                              styles.actionButton
                            }
                            title={
                              eleve.actif
                                ? "Désactiver"
                                : "Activer"
                            }
                          >
                            {eleve.actif
                              ? "⏸️"
                              : "▶️"}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void deleteEleve(
                                eleve
                              )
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
                  )
                )}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {showForm && (
        <div
          style={styles.overlay}
          onMouseDown={(event) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              closeForm()
            }
          }}
        >
          <div
            style={
              styles.largeModal
            }
          >
            <div
              style={
                styles.modalHeader
              }
            >
              <div>
                <div
                  style={
                    styles.modalEyebrow
                  }
                >
                  {editingId
                    ? "MODIFICATION"
                    : "NOUVELLE INSCRIPTION"}
                </div>

                <h2
                  style={
                    styles.modalTitle
                  }
                >
                  {editingId
                    ? "Modifier l'élève"
                    : "Inscrire un nouvel élève"}
                </h2>

                <p
                  style={
                    styles.modalSubtitle
                  }
                >
                  Remplissez les informations
                  de l'élève et de son
                  responsable.
                </p>
              </div>

              <button
                type="button"
                onClick={closeForm}
                style={
                  styles.modalClose
                }
                disabled={saving}
              >
                ×
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              style={styles.form}
            >
              <FormSection
                icon="🪪"
                title="Identification de l'élève"
                description="Informations principales de l'élève."
              />

              <div
                style={
                  styles.formGrid
                }
              >
                <FormField
                  label="Matricule"
                  value={
                    form.matricule
                  }
                  onChange={(value) =>
                    updateField(
                      "matricule",
                      value
                    )
                  }
                  placeholder="Matricule"
                  disabled
                />

                <FormField
                  label="Nom"
                  required
                  value={form.nom}
                  onChange={(value) =>
                    updateField(
                      "nom",
                      value
                    )
                  }
                  placeholder="Nom de famille"
                />

                <FormField
                  label="Postnom"
                  value={
                    form.postnom
                  }
                  onChange={(value) =>
                    updateField(
                      "postnom",
                      value
                    )
                  }
                  placeholder="Postnom"
                />

                <FormField
                  label="Prénom"
                  required
                  value={
                    form.prenom
                  }
                  onChange={(value) =>
                    updateField(
                      "prenom",
                      value
                    )
                  }
                  placeholder="Prénom"
                />

                <div
                  style={
                    styles.field
                  }
                >
                  <label
                    style={
                      styles.label
                    }
                  >
                    Sexe
                    <span
                      style={
                        styles.required
                      }
                    >
                      {" "}
                      *
                    </span>
                  </label>

                  <select
                    value={form.sexe}
                    onChange={(
                      event
                    ) =>
                      updateField(
                        "sexe",
                        event.target
                          .value
                      )
                    }
                    style={
                      styles.input
                    }
                    required
                  >
                    <option value="">
                      Sélectionner
                    </option>

                    <option value="Masculin">
                      Masculin
                    </option>

                    <option value="Féminin">
                      Féminin
                    </option>
                  </select>
                </div>

                <div
                  style={
                    styles.field
                  }
                >
                  <label
                    style={
                      styles.label
                    }
                  >
                    Date de naissance
                  </label>

                  <input
                    type="date"
                    value={
                      form.date_naissance
                    }
                    onChange={(
                      event
                    ) =>
                      updateField(
                        "date_naissance",
                        event.target
                          .value
                      )
                    }
                    style={
                      styles.input
                    }
                  />
                </div>

                <FormField
                  label="Lieu de naissance"
                  value={
                    form.lieu_naissance
                  }
                  onChange={(value) =>
                    updateField(
                      "lieu_naissance",
                      value
                    )
                  }
                  placeholder="Ville / territoire"
                />

                <FormField
                  label="Nationalité"
                  value={
                    form.nationalite
                  }
                  onChange={(value) =>
                    updateField(
                      "nationalite",
                      value
                    )
                  }
                  placeholder="Nationalité"
                />
              </div>

              <div
                style={styles.field}
              >
                <label
                  style={
                    styles.label
                  }
                >
                  Adresse
                </label>

                <textarea
                  value={form.adresse}
                  onChange={(
                    event
                  ) =>
                    updateField(
                      "adresse",
                      event.target
                        .value
                    )
                  }
                  placeholder="Adresse complète de l'élève"
                  rows={3}
                  style={
                    styles.textarea
                  }
                />
              </div>

              <FormSection
                icon="🏫"
                title="Informations scolaires"
                description="Affectation de l'élève dans l'établissement."
              />

              <div
                style={
                  styles.formGrid
                }
              >
                <div
                  style={
                    styles.field
                  }
                >
                  <label
                    style={
                      styles.label
                    }
                  >
                    Année scolaire
                    <span
                      style={
                        styles.required
                      }
                    >
                      {" "}
                      *
                    </span>
                  </label>

                  <select
                    value={
                      form.annee_scolaire_id
                    }
                    onChange={(
                      event
                    ) =>
                      updateField(
                        "annee_scolaire_id",
                        event.target
                          .value
                      )
                    }
                    style={
                      styles.input
                    }
                    required
                  >
                    <option value="">
                      Sélectionner une année
                    </option>

                    {annees.map(
                      (annee) => (
                        <option
                          key={
                            annee.id
                          }
                          value={
                            annee.id
                          }
                        >
                          {annee.nom}
                          {annee.actif
                            ? " — Active"
                            : ""}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div
                  style={
                    styles.field
                  }
                >
                  <label
                    style={
                      styles.label
                    }
                  >
                    Section
                  </label>

                  <select
                    value={
                      form.section_id
                    }
                    onChange={(
                      event
                    ) => {
                      updateField(
                        "section_id",
                        event.target
                          .value
                      )

                      updateField(
                        "classe_id",
                        ""
                      )
                    }}
                    style={
                      styles.input
                    }
                  >
                    <option value="">
                      Aucune section
                    </option>

                    {sections.map(
                      (section) => (
                        <option
                          key={
                            section.id
                          }
                          value={
                            section.id
                          }
                        >
                          {
                            section.nom
                          }
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div
                  style={
                    styles.field
                  }
                >
                  <label
                    style={
                      styles.label
                    }
                  >
                    Classe
                  </label>

                  <select
                    value={
                      form.classe_id
                    }
                    onChange={(
                      event
                    ) =>
                      updateField(
                        "classe_id",
                        event.target
                          .value
                      )
                    }
                    style={
                      styles.input
                    }
                  >
                    <option value="">
                      Aucune classe
                    </option>

                    {availableClasses.map(
                      (classe) => (
                        <option
                          key={
                            classe.id
                          }
                          value={
                            classe.id
                          }
                        >
                          {classe.nom}
                          {classe.niveau
                            ? ` — ${classe.niveau}`
                            : ""}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div
                  style={
                    styles.field
                  }
                >
                  <label
                    style={
                      styles.label
                    }
                  >
                    Date d'inscription
                  </label>

                  <input
                    type="date"
                    value={
                      form.date_inscription
                    }
                    onChange={(
                      event
                    ) =>
                      updateField(
                        "date_inscription",
                        event.target
                          .value
                      )
                    }
                    style={
                      styles.input
                    }
                  />
                </div>
              </div>

              <FormSection
                icon="👨‍👩‍👦"
                title="Parent / tuteur"
                description="Coordonnées du responsable de l'élève."
              />

              <div
                style={
                  styles.formGrid
                }
              >
                <FormField
                  label="Nom du parent / tuteur"
                  value={
                    form.nom_parent
                  }
                  onChange={(value) =>
                    updateField(
                      "nom_parent",
                      value
                    )
                  }
                  placeholder="Nom complet"
                />

                <FormField
                  label="Téléphone"
                  value={
                    form.telephone_parent
                  }
                  onChange={(value) =>
                    updateField(
                      "telephone_parent",
                      value
                    )
                  }
                  placeholder="+243..."
                />

                <FormField
                  label="E-mail"
                  value={
                    form.email_parent
                  }
                  onChange={(value) =>
                    updateField(
                      "email_parent",
                      value
                    )
                  }
                  placeholder="parent@email.com"
                  type="email"
                />

                <FormField
                  label="Profession"
                  value={
                    form.profession_parent
                  }
                  onChange={(value) =>
                    updateField(
                      "profession_parent",
                      value
                    )
                  }
                  placeholder="Profession du parent"
                />
              </div>

              {error && (
                <div
                  style={
                    styles.formError
                  }
                >
                  ⚠️ {error}
                </div>
              )}

              {success && (
                <div
                  style={
                    styles.formSuccess
                  }
                >
                  ✓ {success}
                </div>
              )}

              <div
                style={
                  styles.modalFooter
                }
              >
                <button
                  type="button"
                  onClick={closeForm}
                  style={
                    styles.secondaryButton
                  }
                  disabled={saving}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  style={
                    styles.primaryButton
                  }
                  disabled={saving}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                    ? "💾 Enregistrer les modifications"
                    : "🎓 Inscrire l'élève"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showDetails &&
        selectedEleve && (
          <div
            style={styles.overlay}
            onMouseDown={(event) => {
              if (
                event.target ===
                event.currentTarget
              ) {
                setShowDetails(false)
              }
            }}
          >
            <div
              style={
                styles.largeModal
              }
            >
              <div
                style={
                  styles.modalHeader
                }
              >
                <div>
                  <div
                    style={
                      styles.modalEyebrow
                    }
                  >
                    FICHE ÉLÈVE
                  </div>

                  <h2
                    style={
                      styles.modalTitle
                    }
                  >
                    {fullName(
                      selectedEleve
                    )}
                  </h2>

                  <p
                    style={
                      styles.modalSubtitle
                    }
                  >
                    Matricule :{" "}
                    <strong>
                      {
                        selectedEleve.matricule
                      }
                    </strong>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setShowDetails(
                      false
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
                  styles.detailsGrid
                }
              >
                <DetailItem
                  label="Nom complet"
                  value={fullName(
                    selectedEleve
                  )}
                />

                <DetailItem
                  label="Sexe"
                  value={
                    selectedEleve.sexe ||
                    "Non renseigné"
                  }
                />

                <DetailItem
                  label="Date de naissance"
                  value={formatDate(
                    selectedEleve.date_naissance
                  )}
                />

                <DetailItem
                  label="Lieu de naissance"
                  value={
                    selectedEleve.lieu_naissance ||
                    "Non renseigné"
                  }
                />

                <DetailItem
                  label="Nationalité"
                  value={
                    selectedEleve.nationalite ||
                    "Non renseignée"
                  }
                />

                <DetailItem
                  label="Adresse"
                  value={
                    selectedEleve.adresse ||
                    "Non renseignée"
                  }
                />

                <DetailItem
                  label="Section"
                  value={sectionName(
                    selectedEleve.section_id
                  )}
                />

                <DetailItem
                  label="Classe"
                  value={classeName(
                    selectedEleve.classe_id
                  )}
                />

                <DetailItem
                  label="Année scolaire"
                  value={anneeName(
                    selectedEleve.annee_scolaire_id
                  )}
                />

                <DetailItem
                  label="Date d'inscription"
                  value={formatDate(
                    selectedEleve.date_inscription
                  )}
                />

                <DetailItem
                  label="Parent / tuteur"
                  value={
                    selectedEleve.nom_parent ||
                    "Non renseigné"
                  }
                />

                <DetailItem
                  label="Téléphone parent"
                  value={
                    selectedEleve.telephone_parent ||
                    "Non renseigné"
                  }
                />

                <DetailItem
                  label="E-mail parent"
                  value={
                    selectedEleve.email_parent ||
                    "Non renseigné"
                  }
                />

                <DetailItem
                  label="Profession parent"
                  value={
                    selectedEleve.profession_parent ||
                    "Non renseignée"
                  }
                />

                <DetailItem
                  label="État"
                  value={
                    selectedEleve.actif
                      ? "Actif"
                      : "Inactif"
                  }
                />
              </div>

              <div
                style={
                  styles.modalFooter
                }
              >
                <button
                  type="button"
                  onClick={() =>
                    printEleve(
                      selectedEleve
                    )
                  }
                  style={
                    styles.primaryButton
                  }
                >
                  🖨️ Imprimer la fiche
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDetails(
                      false
                    )
                    openEditForm(
                      selectedEleve
                    )
                  }}
                  style={
                    styles.secondaryButton
                  }
                >
                  ✏️ Modifier
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setShowDetails(
                      false
                    )
                  }
                  style={
                    styles.secondaryButton
                  }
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
// SECTION DE FORMULAIRE
// ============================================================

function FormSection({
  icon,
  title,
  description,
}: {
  icon: string
  title: string
  description: string
}) {
  return (
    <div
      style={
        styles.formSection
      }
    >
      <div
        style={
          styles.formSectionIcon
        }
      >
        {icon}
      </div>

      <div>
        <h3
          style={
            styles.formSectionTitle
          }
        >
          {title}
        </h3>

        <p
          style={
            styles.formSectionDescription
          }
        >
          {description}
        </p>
      </div>
    </div>
  )
}

// ============================================================
// CHAMP
// ============================================================

function FormField({
  label,
  required,
  value,
  onChange,
  placeholder,
  disabled,
  type = "text",
}: {
  label: string
  required?: boolean
  value: string
  onChange: (
    value: string
  ) => void
  placeholder: string
  disabled?: boolean
  type?: string
}) {
  return (
    <div style={styles.field}>
      <label
        style={styles.label}
      >
        {label}

        {required && (
          <span
            style={
              styles.required
            }
          >
            {" "}
            *
          </span>
        )}
      </label>

      <input
        type={type}
        value={value}
        onChange={(event) =>
          onChange(
            event.target.value
          )
        }
        placeholder={
          placeholder
        }
        style={{
          ...styles.input,
          ...(disabled
            ? styles.inputDisabled
            : {}),
        }}
        disabled={disabled}
        required={required}
      />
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
    <div
      style={styles.statCard}
    >
      <div
        style={styles.statIcon}
      >
        {icon}
      </div>

      <div
        style={styles.statContent}
      >
        <span
          style={styles.statLabel}
        >
          {label}
        </span>

        <strong
          style={styles.statValue}
        >
          {value}
        </strong>

        <span
          style={
            styles.statDescription
          }
        >
          {description}
        </span>
      </div>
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
    <div
      style={styles.detailItem}
    >
      <span
        style={styles.detailLabel}
      >
        {label}
      </span>

      <strong
        style={styles.detailValue}
      >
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
    maxWidth: "1450px",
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
    maxWidth: "1450px",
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
    maxWidth: "1450px",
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
    maxWidth: "1450px",
    margin: "0 auto 20px",
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(210px, 1fr))",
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
    maxWidth: "1450px",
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
    maxWidth: "700px",
  },

  searchIcon: {
    position: "absolute",
    left: "14px",
    top: "50%",
    transform:
      "translateY(-50%)",
    fontSize: "15px",
    pointerEvents: "none",
  },

  searchInput: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #d0d5dd",
    background: "#ffffff",
    borderRadius: "11px",
    padding: "12px 40px",
    fontSize: "14px",
    outline: "none",
    color: "#101828",
  },

  clearSearch: {
    position: "absolute",
    right: "9px",
    top: "50%",
    transform:
      "translateY(-50%)",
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
    maxWidth: "1450px",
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
    borderBottom:
      "1px solid #eaecf0",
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
    border:
      "3px solid #e4e7ec",
    borderTopColor: "#175cd3",
    animation:
      "jmInscriptionSpin 0.8s linear infinite",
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
    minWidth: "1100px",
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
    borderBottom:
      "1px solid #eaecf0",
    whiteSpace: "nowrap",
  },

  tr: {
    borderBottom:
      "1px solid #f2f4f7",
  },

  td: {
    padding: "14px 16px",
    fontSize: "13px",
    color: "#344054",
    verticalAlign: "middle",
  },

  eleveCell: {
    display: "flex",
    alignItems: "center",
    gap: "11px",
    minWidth: "230px",
  },

  eleveAvatar: {
    width: "40px",
    height: "40px",
    borderRadius: "50%",
    background:
      "linear-gradient(135deg, #eff4ff, #dbe7ff)",
    color: "#175cd3",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 800,
    fontSize: "14px",
    flexShrink: 0,
  },

  eleveName: {
    display: "block",
    color: "#101828",
    fontSize: "14px",
  },

  elevePhone: {
    display: "block",
    color: "#98a2b3",
    fontSize: "11px",
    marginTop: "3px",
  },

  matriculeBadge: {
    display: "inline-flex",
    padding: "5px 8px",
    borderRadius: "7px",
    background: "#f2f4f7",
    color: "#344054",
    fontSize: "11px",
    fontWeight: 750,
    whiteSpace: "nowrap",
  },

  statusBadge: {
    display: "inline-flex",
    alignItems: "center",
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
    border:
      "1px solid #e4e7ec",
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
    background:
      "rgba(16, 24, 40, 0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    zIndex: 1000,
    boxSizing: "border-box",
  },

  largeModal: {
    width: "100%",
    maxWidth: "950px",
    maxHeight: "92vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "18px",
    boxShadow:
      "0 25px 70px rgba(16, 24, 40, 0.22)",
  },

  modalHeader: {
    padding: "21px 23px",
    borderBottom:
      "1px solid #eaecf0",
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

  modalSubtitle: {
    margin: "6px 0 0",
    fontSize: "13px",
    color: "#667085",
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

  formSection: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "14px 0",
    marginBottom: "17px",
    borderBottom:
      "1px solid #eaecf0",
  },

  formSectionIcon: {
    width: "42px",
    height: "42px",
    borderRadius: "11px",
    background: "#eff4ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
    flexShrink: 0,
  },

  formSectionTitle: {
    margin: 0,
    fontSize: "15px",
    color: "#101828",
  },

  formSectionDescription: {
    margin: "3px 0 0",
    fontSize: "12px",
    color: "#667085",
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
    border:
      "1px solid #d0d5dd",
    background: "#ffffff",
    color: "#101828",
    borderRadius: "9px",
    padding: "11px 12px",
    fontSize: "13px",
    outline: "none",
  },

  inputDisabled: {
    background: "#f2f4f7",
    color: "#667085",
    cursor: "not-allowed",
  },

  textarea: {
    width: "100%",
    boxSizing: "border-box",
    resize: "vertical",
    minHeight: "90px",
    border:
      "1px solid #d0d5dd",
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
    border:
      "1px solid #fecdca",
    color: "#b42318",
    borderRadius: "9px",
    padding: "10px 12px",
    fontSize: "12px",
    marginBottom: "15px",
  },

  formSuccess: {
    background: "#ecfdf3",
    border:
      "1px solid #abefc6",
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
    paddingTop: "12px",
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
    border:
      "1px solid #eaecf0",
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
}

// ============================================================
// ANIMATION
// ============================================================

if (
  typeof document !== "undefined" &&
  !document.getElementById(
    "jm-inscription-animation"
  )
) {
  const style =
    document.createElement("style")

  style.id =
    "jm-inscription-animation"

  style.textContent = `
    @keyframes jmInscriptionSpin {
      from {
        transform: rotate(0deg);
      }

      to {
        transform: rotate(360deg);
      }
    }
  `

  document.head.appendChild(style)
}