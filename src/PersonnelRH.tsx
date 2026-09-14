import React, {
  useEffect,
  useMemo,
  useState,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type Props = {
  establishmentId: string
  onBack: () => void
}

type Personnel = {
  id: string
  establishment_id: string
  matricule: string | null
  nom: string
  postnom: string | null
  prenom: string | null
  sexe: string | null
  date_naissance: string | null
  telephone: string | null
  email: string | null
  adresse: string | null
  fonction: string | null
  departement: string | null
  type_personnel: string | null
  date_engagement: string | null
  salaire_base: number | null
  devise: string | null
  statut: string | null
  observation: string | null
}

type PersonnelForm = {
  matricule: string
  nom: string
  postnom: string
  prenom: string
  sexe: string
  date_naissance: string
  telephone: string
  email: string
  adresse: string
  fonction: string
  departement: string
  type_personnel: string
  date_engagement: string
  salaire_base: string
  devise: string
  statut: string
  observation: string
}

// ============================================================
// CONSTANTES
// ============================================================

const TYPES_PERSONNEL = [
  "Enseignant",
  "Direction",
  "Administration",
  "Comptabilité",
  "Surveillance",
  "Secrétariat",
  "Technique",
  "Entretien",
  "Sécurité",
  "Autre",
]

const DEPARTEMENTS = [
  "Direction",
  "Pédagogie",
  "Administration",
  "Finance",
  "Scolarité",
  "Technique",
  "Entretien",
  "Sécurité",
  "Autre",
]

const FORM_INITIAL: PersonnelForm = {
  matricule: "",
  nom: "",
  postnom: "",
  prenom: "",
  sexe: "",
  date_naissance: "",
  telephone: "",
  email: "",
  adresse: "",
  fonction: "",
  departement: "",
  type_personnel: "Enseignant",
  date_engagement: "",
  salaire_base: "",
  devise: "CDF",
  statut: "Actif",
  observation: "",
}

// ============================================================
// HELPERS
// ============================================================

function nomComplet(personnel: Personnel) {
  return [
    personnel.nom,
    personnel.postnom,
    personnel.prenom,
  ]
    .filter(Boolean)
    .join(" ")
}

function formaterDate(date: string | null) {
  if (!date) return "-"

  const valeur = new Date(`${date}T00:00:00`)

  if (Number.isNaN(valeur.getTime())) {
    return date
  }

  return valeur.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

function formaterMontant(
  montant: number | null,
  devise: string | null,
) {
  if (montant === null || montant === undefined) {
    return "-"
  }

  return `${new Intl.NumberFormat("fr-FR").format(
    montant,
  )} ${devise || "CDF"}`
}

function obtenirDateAujourdhui() {
  const maintenant = new Date()

  return `${maintenant.getFullYear()}-${String(
    maintenant.getMonth() + 1,
  ).padStart(2, "0")}-${String(
    maintenant.getDate(),
  ).padStart(2, "0")}`
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function PersonnelRH({
  establishmentId,
  onBack,
}: Props) {
  const [personnel, setPersonnel] = useState<Personnel[]>([])

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState("")

  const [success, setSuccess] = useState("")

  const [recherche, setRecherche] = useState("")

  const [filtreType, setFiltreType] = useState("Tous")

  const [filtreStatut, setFiltreStatut] =
    useState("Tous")

  const [showForm, setShowForm] = useState(false)

  const [showDetails, setShowDetails] =
    useState<Personnel | null>(null)

  const [personnelEdit, setPersonnelEdit] =
    useState<Personnel | null>(null)

  const [form, setForm] =
    useState<PersonnelForm>(FORM_INITIAL)

  const [saving, setSaving] = useState(false)

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  async function chargerPersonnel() {
    try {
      setLoading(true)
      setError("")

      const response = await supabase
        .from("personnel_rh")
        .select("*")
        .eq(
          "establishment_id",
          establishmentId,
        )
        .order("nom", {
          ascending: true,
        })

      if (response.error) {
        throw response.error
      }

      setPersonnel(
        (response.data || []) as Personnel[],
      )
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Impossible de charger le personnel.",
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (establishmentId) {
      void chargerPersonnel()
    }
  }, [establishmentId])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const statistiques = useMemo(() => {
    const total = personnel.length

    const actifs = personnel.filter(
      (item) =>
        (item.statut || "").toLowerCase() ===
        "actif",
    ).length

    const enseignants = personnel.filter(
      (item) =>
        (item.type_personnel || "")
          .toLowerCase() === "enseignant",
    ).length

    const direction = personnel.filter(
      (item) =>
        (item.type_personnel || "")
          .toLowerCase() === "direction",
    ).length

    return {
      total,
      actifs,
      enseignants,
      direction,
    }
  }, [personnel])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const personnelFiltres = useMemo(() => {
    const texte = recherche
      .trim()
      .toLowerCase()

    return personnel.filter((item) => {
      const nom = nomComplet(item).toLowerCase()

      const matricule = (
        item.matricule || ""
      ).toLowerCase()

      const telephone = (
        item.telephone || ""
      ).toLowerCase()

      const correspondRecherche =
        !texte ||
        nom.includes(texte) ||
        matricule.includes(texte) ||
        telephone.includes(texte)

      const correspondType =
        filtreType === "Tous" ||
        item.type_personnel === filtreType

      const correspondStatut =
        filtreStatut === "Tous" ||
        item.statut === filtreStatut

      return (
        correspondRecherche &&
        correspondType &&
        correspondStatut
      )
    })
  }, [
    personnel,
    recherche,
    filtreType,
    filtreStatut,
  ])

  // ==========================================================
  // OUVRIR NOUVEAU
  // ==========================================================

  function nouveauPersonnel() {
    setPersonnelEdit(null)

    setForm({
      ...FORM_INITIAL,
      date_engagement:
        obtenirDateAujourdhui(),
    })

    setShowForm(true)

    setShowDetails(null)

    setError("")
    setSuccess("")
  }

  // ==========================================================
  // MODIFIER
  // ==========================================================

  function modifierPersonnel(
    item: Personnel,
  ) {
    setPersonnelEdit(item)

    setForm({
      matricule: item.matricule || "",
      nom: item.nom || "",
      postnom: item.postnom || "",
      prenom: item.prenom || "",
      sexe: item.sexe || "",
      date_naissance:
        item.date_naissance || "",
      telephone: item.telephone || "",
      email: item.email || "",
      adresse: item.adresse || "",
      fonction: item.fonction || "",
      departement:
        item.departement || "",
      type_personnel:
        item.type_personnel ||
        "Enseignant",
      date_engagement:
        item.date_engagement || "",
      salaire_base:
        item.salaire_base !== null
          ? String(item.salaire_base)
          : "",
      devise: item.devise || "CDF",
      statut: item.statut || "Actif",
      observation:
        item.observation || "",
    })

    setShowForm(true)
    setShowDetails(null)

    setError("")
    setSuccess("")
  }

  // ==========================================================
  // CHANGEMENT FORMULAIRE
  // ==========================================================

  function modifierChamp(
    champ: keyof PersonnelForm,
    valeur: string,
  ) {
    setForm((ancien) => ({
      ...ancien,
      [champ]: valeur,
    }))
  }

  // ==========================================================
  // VALIDATION
  // ==========================================================

  function validerFormulaire() {
    if (!form.nom.trim()) {
      setError("Le nom est obligatoire.")
      return false
    }

    if (!form.prenom.trim()) {
      setError(
        "Le prénom est obligatoire.",
      )
      return false
    }

    if (!form.fonction.trim()) {
      setError(
        "La fonction est obligatoire.",
      )
      return false
    }

    if (
      form.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        form.email.trim(),
      )
    ) {
      setError(
        "L'adresse e-mail n'est pas valide.",
      )
      return false
    }

    return true
  }

  // ==========================================================
  // ENREGISTRER
  // ==========================================================

  async function enregistrerPersonnel() {
    if (!validerFormulaire()) {
      return
    }

    try {
      setSaving(true)
      setError("")
      setSuccess("")

      const donnees = {
        establishment_id:
          establishmentId,

        matricule:
          form.matricule.trim() ||
          null,

        nom: form.nom.trim(),

        postnom:
          form.postnom.trim() ||
          null,

        prenom:
          form.prenom.trim() ||
          null,

        sexe:
          form.sexe ||
          null,

        date_naissance:
          form.date_naissance ||
          null,

        telephone:
          form.telephone.trim() ||
          null,

        email:
          form.email.trim() ||
          null,

        adresse:
          form.adresse.trim() ||
          null,

        fonction:
          form.fonction.trim() ||
          null,

        departement:
          form.departement ||
          null,

        type_personnel:
          form.type_personnel ||
          null,

        date_engagement:
          form.date_engagement ||
          null,

        salaire_base:
          form.salaire_base.trim()
            ? Number(
                form.salaire_base.replace(
                  /[^\d.-]/g,
                  "",
                ),
              )
            : null,

        devise:
          form.devise ||
          "CDF",

        statut:
          form.statut ||
          "Actif",

        observation:
          form.observation.trim() ||
          null,
      }

      if (personnelEdit) {
        const response = await supabase
          .from("personnel_rh")
          .update(donnees)
          .eq(
            "id",
            personnelEdit.id,
          )
          .eq(
            "establishment_id",
            establishmentId,
          )

        if (response.error) {
          throw response.error
        }

        setSuccess(
          "Personnel modifié avec succès.",
        )
      } else {
        const response = await supabase
          .from("personnel_rh")
          .insert(donnees)

        if (response.error) {
          throw response.error
        }

        setSuccess(
          "Personnel enregistré avec succès.",
        )
      }

      setShowForm(false)
      setPersonnelEdit(null)

      await chargerPersonnel()
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Impossible d'enregistrer le personnel.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // SUPPRESSION
  // ==========================================================

  async function supprimerPersonnel(
    item: Personnel,
  ) {
    const confirmation =
      window.confirm(
        `Voulez-vous vraiment supprimer ${nomComplet(
          item,
        )} ?`,
      )

    if (!confirmation) {
      return
    }

    try {
      setError("")
      setSuccess("")

      const response = await supabase
        .from("personnel_rh")
        .delete()
        .eq("id", item.id)
        .eq(
          "establishment_id",
          establishmentId,
        )

      if (response.error) {
        throw response.error
      }

      setSuccess(
        "Personnel supprimé avec succès.",
      )

      await chargerPersonnel()
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Impossible de supprimer le personnel.",
      )
    }
  }

  // ==========================================================
  // CHANGER STATUT
  // ==========================================================

  async function changerStatut(
    item: Personnel,
    statut: string,
  ) {
    try {
      const response = await supabase
        .from("personnel_rh")
        .update({
          statut,
        })
        .eq("id", item.id)
        .eq(
          "establishment_id",
          establishmentId,
        )

      if (response.error) {
        throw response.error
      }

      await chargerPersonnel()

      setSuccess(
        `Statut modifié : ${statut}.`,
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
  // IMPRESSION
  // ==========================================================

  function imprimerListe() {
    const lignes =
      personnelFiltres
        .map(
          (item) => `
            <tr>
              <td>${item.matricule || "-"}</td>
              <td>${nomComplet(item)}</td>
              <td>${item.type_personnel || "-"}</td>
              <td>${item.fonction || "-"}</td>
              <td>${item.telephone || "-"}</td>
              <td>${item.statut || "-"}</td>
            </tr>
          `,
        )
        .join("")

    const contenu = `
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8">
        <title>Liste du personnel</title>

        <style>
          @page {
            size: A4 landscape;
            margin: 15mm;
          }

          body {
            font-family: Arial, sans-serif;
            color: #111827;
          }

          h1 {
            text-align: center;
            margin-bottom: 5px;
          }

          .date {
            text-align: center;
            color: #64748b;
            margin-bottom: 25px;
          }

          table {
            width: 100%;
            border-collapse: collapse;
          }

          th,
          td {
            border: 1px solid #cbd5e1;
            padding: 8px;
            font-size: 11px;
          }

          th {
            background: #f1f5f9;
            font-weight: bold;
          }

          .footer {
            margin-top: 25px;
            text-align: center;
            font-size: 10px;
            color: #64748b;
          }
        </style>
      </head>

      <body>

        <h1>LISTE DU PERSONNEL</h1>

        <div class="date">
          Gestion École — JM GESTION
        </div>

        <table>

          <thead>
            <tr>
              <th>Matricule</th>
              <th>Nom complet</th>
              <th>Type</th>
              <th>Fonction</th>
              <th>Téléphone</th>
              <th>Statut</th>
            </tr>
          </thead>

          <tbody>
            ${lignes}
          </tbody>

        </table>

        <div class="footer">
          Document généré par JM GESTION
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 500);
          };
        </script>

      </body>
      </html>
    `

    const fenetre = window.open(
      "",
      "_blank",
      "width=1100,height=800",
    )

    if (!fenetre) {
      setError(
        "La fenêtre d'impression a été bloquée.",
      )
      return
    }

    fenetre.document.open()
    fenetre.document.write(contenu)
    fenetre.document.close()
  }

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loading}>
          <div style={styles.loadingIcon}>
            👥
          </div>

          <h2>
            Chargement du personnel...
          </h2>

          <p>
            Préparation du module Ressources
            humaines.
          </p>
        </div>
      </div>
    )
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>

      {/* ======================================================
          HEADER
      ====================================================== */}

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
            <div style={styles.breadcrumb}>
              Gestion École / Direction &
              Ressources
            </div>

            <h1 style={styles.title}>
              👥 Personnel / RH
            </h1>

            <p style={styles.subtitle}>
              Gérez les agents, enseignants,
              responsables et autres membres
              du personnel.
            </p>
          </div>

        </div>

        <div style={styles.headerActions}>

          <button
            type="button"
            onClick={imprimerListe}
            style={styles.secondaryButton}
          >
            🖨️ Imprimer
          </button>

          <button
            type="button"
            onClick={nouveauPersonnel}
            style={styles.primaryButton}
          >
            ＋ Nouveau personnel
          </button>

        </div>

      </header>

      {/* ======================================================
          MESSAGES
      ====================================================== */}

      {error && (
        <div style={styles.errorBox}>
          <span>⚠️</span>

          <div>
            <strong>Attention</strong>

            <div>{error}</div>
          </div>
        </div>
      )}

      {success && (
        <div style={styles.successBox}>
          <span>✅</span>

          <div>{success}</div>

          <button
            type="button"
            onClick={() =>
              setSuccess("")
            }
            style={styles.messageClose}
          >
            ×
          </button>
        </div>
      )}

      {/* ======================================================
          STATISTIQUES
      ====================================================== */}

      <div style={styles.statsGrid}>

        <StatCard
          icon="👥"
          title="Personnel"
          value={String(
            statistiques.total,
          )}
          description="Total enregistré"
        />

        <StatCard
          icon="✅"
          title="Actifs"
          value={String(
            statistiques.actifs,
          )}
          description="Personnel actif"
        />

        <StatCard
          icon="👨‍🏫"
          title="Enseignants"
          value={String(
            statistiques.enseignants,
          )}
          description="Personnel pédagogique"
        />

        <StatCard
          icon="🏛️"
          title="Direction"
          value={String(
            statistiques.direction,
          )}
          description="Membres de direction"
        />

      </div>

      {/* ======================================================
          FORMULAIRE
      ====================================================== */}

      {showForm && (
        <section style={styles.formSection}>

          <div style={styles.formHeader}>

            <div>
              <h2 style={styles.sectionTitle}>
                {personnelEdit
                  ? "✏️ Modifier le personnel"
                  : "➕ Ajouter un membre du personnel"}
              </h2>

              <p style={styles.sectionSubtitle}>
                Renseignez les informations
                administratives et professionnelles.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                setShowForm(false)
              }
              style={styles.closeButton}
            >
              Fermer
            </button>

          </div>

          <div style={styles.formGrid}>

            {/* IDENTITÉ */}

            <div style={styles.formTitle}>
              👤 Informations personnelles
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Matricule
              </label>

              <input
                value={form.matricule}
                onChange={(e) =>
                  modifierChamp(
                    "matricule",
                    e.target.value,
                  )
                }
                style={styles.input}
                placeholder="Ex. PERS-001"
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Nom *
              </label>

              <input
                value={form.nom}
                onChange={(e) =>
                  modifierChamp(
                    "nom",
                    e.target.value,
                  )
                }
                style={styles.input}
                placeholder="Nom"
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Postnom
              </label>

              <input
                value={form.postnom}
                onChange={(e) =>
                  modifierChamp(
                    "postnom",
                    e.target.value,
                  )
                }
                style={styles.input}
                placeholder="Postnom"
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Prénom *
              </label>

              <input
                value={form.prenom}
                onChange={(e) =>
                  modifierChamp(
                    "prenom",
                    e.target.value,
                  )
                }
                style={styles.input}
                placeholder="Prénom"
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Sexe
              </label>

              <select
                value={form.sexe}
                onChange={(e) =>
                  modifierChamp(
                    "sexe",
                    e.target.value,
                  )
                }
                style={styles.input}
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

            <div style={styles.field}>
              <label style={styles.label}>
                Date de naissance
              </label>

              <input
                type="date"
                value={
                  form.date_naissance
                }
                onChange={(e) =>
                  modifierChamp(
                    "date_naissance",
                    e.target.value,
                  )
                }
                style={styles.input}
              />
            </div>

            {/* CONTACT */}

            <div style={styles.formTitle}>
              📞 Coordonnées
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Téléphone
              </label>

              <input
                value={form.telephone}
                onChange={(e) =>
                  modifierChamp(
                    "telephone",
                    e.target.value,
                  )
                }
                style={styles.input}
                placeholder="+243..."
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                E-mail
              </label>

              <input
                type="email"
                value={form.email}
                onChange={(e) =>
                  modifierChamp(
                    "email",
                    e.target.value,
                  )
                }
                style={styles.input}
                placeholder="exemple@email.com"
              />
            </div>

            <div style={styles.fieldFull}>
              <label style={styles.label}>
                Adresse
              </label>

              <input
                value={form.adresse}
                onChange={(e) =>
                  modifierChamp(
                    "adresse",
                    e.target.value,
                  )
                }
                style={styles.input}
                placeholder="Adresse du personnel"
              />
            </div>

            {/* PROFESSION */}

            <div style={styles.formTitle}>
              🏛️ Informations professionnelles
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Type de personnel
              </label>

              <select
                value={
                  form.type_personnel
                }
                onChange={(e) =>
                  modifierChamp(
                    "type_personnel",
                    e.target.value,
                  )
                }
                style={styles.input}
              >
                {TYPES_PERSONNEL.map(
                  (type) => (
                    <option
                      key={type}
                      value={type}
                    >
                      {type}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Fonction *
              </label>

              <input
                value={form.fonction}
                onChange={(e) =>
                  modifierChamp(
                    "fonction",
                    e.target.value,
                  )
                }
                style={styles.input}
                placeholder="Ex. Professeur de mathématiques"
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Département
              </label>

              <select
                value={
                  form.departement
                }
                onChange={(e) =>
                  modifierChamp(
                    "departement",
                    e.target.value,
                  )
                }
                style={styles.input}
              >
                <option value="">
                  Sélectionner
                </option>

                {DEPARTEMENTS.map(
                  (departement) => (
                    <option
                      key={departement}
                      value={departement}
                    >
                      {departement}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Date d'engagement
              </label>

              <input
                type="date"
                value={
                  form.date_engagement
                }
                onChange={(e) =>
                  modifierChamp(
                    "date_engagement",
                    e.target.value,
                  )
                }
                style={styles.input}
              />
            </div>

            {/* FINANCE */}

            <div style={styles.formTitle}>
              💰 Informations salariales
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Salaire de base
              </label>

              <input
                type="number"
                min="0"
                value={
                  form.salaire_base
                }
                onChange={(e) =>
                  modifierChamp(
                    "salaire_base",
                    e.target.value,
                  )
                }
                style={styles.input}
                placeholder="0"
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Devise
              </label>

              <select
                value={form.devise}
                onChange={(e) =>
                  modifierChamp(
                    "devise",
                    e.target.value,
                  )
                }
                style={styles.input}
              >
                <option value="CDF">
                  CDF
                </option>

                <option value="USD">
                  USD
                </option>
              </select>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Statut
              </label>

              <select
                value={form.statut}
                onChange={(e) =>
                  modifierChamp(
                    "statut",
                    e.target.value,
                  )
                }
                style={styles.input}
              >
                <option value="Actif">
                  Actif
                </option>

                <option value="Inactif">
                  Inactif
                </option>

                <option value="Suspendu">
                  Suspendu
                </option>

                <option value="Congé">
                  Congé
                </option>

                <option value="Sorti">
                  Sorti
                </option>
              </select>
            </div>

            <div style={styles.fieldFull}>
              <label style={styles.label}>
                Observation
              </label>

              <textarea
                value={
                  form.observation
                }
                onChange={(e) =>
                  modifierChamp(
                    "observation",
                    e.target.value,
                  )
                }
                rows={4}
                style={{
                  ...styles.input,
                  resize: "vertical",
                }}
                placeholder="Informations complémentaires..."
              />
            </div>

          </div>

          <div style={styles.formActions}>

            <button
              type="button"
              onClick={() =>
                setShowForm(false)
              }
              style={styles.secondaryButton}
            >
              Annuler
            </button>

            <button
              type="button"
              onClick={
                enregistrerPersonnel
              }
              disabled={saving}
              style={{
                ...styles.primaryButton,
                opacity: saving ? 0.6 : 1,
              }}
            >
              {saving
                ? "Enregistrement..."
                : personnelEdit
                  ? "💾 Enregistrer les modifications"
                  : "💾 Enregistrer le personnel"}
            </button>

          </div>

        </section>
      )}

      {/* ======================================================
          FILTRES
      ====================================================== */}

      <section style={styles.section}>

        <div style={styles.sectionHeader}>

          <div>
            <h2 style={styles.sectionTitle}>
              👥 Personnel enregistré
            </h2>

            <p style={styles.sectionSubtitle}>
              Recherchez et gérez les membres
              du personnel.
            </p>
          </div>

          <strong style={styles.resultCount}>
            {personnelFiltres.length} résultat(s)
          </strong>

        </div>

        <div style={styles.filtersGrid}>

          <div style={styles.searchBox}>
            🔎

            <input
              value={recherche}
              onChange={(e) =>
                setRecherche(
                  e.target.value,
                )
              }
              placeholder="Nom, matricule ou téléphone..."
              style={styles.searchInput}
            />
          </div>

          <select
            value={filtreType}
            onChange={(e) =>
              setFiltreType(
                e.target.value,
              )
            }
            style={styles.input}
          >
            <option value="Tous">
              Tous les types
            </option>

            {TYPES_PERSONNEL.map(
              (type) => (
                <option
                  key={type}
                  value={type}
                >
                  {type}
                </option>
              ),
            )}
          </select>

          <select
            value={filtreStatut}
            onChange={(e) =>
              setFiltreStatut(
                e.target.value,
              )
            }
            style={styles.input}
          >
            <option value="Tous">
              Tous les statuts
            </option>

            <option value="Actif">
              Actif
            </option>

            <option value="Inactif">
              Inactif
            </option>

            <option value="Suspendu">
              Suspendu
            </option>

            <option value="Congé">
              Congé
            </option>

            <option value="Sorti">
              Sorti
            </option>
          </select>

        </div>

      </section>

      {/* ======================================================
          TABLEAU
      ====================================================== */}

      <section style={styles.section}>

        {personnelFiltres.length === 0 ? (

          <div style={styles.empty}>

            <div style={styles.emptyIcon}>
              👥
            </div>

            <h3>
              Aucun personnel trouvé
            </h3>

            <p>
              Ajoutez un membre du personnel
              pour commencer.
            </p>

            <button
              type="button"
              onClick={nouveauPersonnel}
              style={styles.primaryButton}
            >
              ＋ Ajouter le personnel
            </button>

          </div>

        ) : (

          <div style={styles.tableWrapper}>

            <table style={styles.table}>

              <thead>
                <tr>

                  <th>Personnel</th>

                  <th>Matricule</th>

                  <th>Type</th>

                  <th>Fonction</th>

                  <th>Téléphone</th>

                  <th>Statut</th>

                  <th>Actions</th>

                </tr>
              </thead>

              <tbody>

                {personnelFiltres.map(
                  (item) => (
                    <tr key={item.id}>

                      <td>

                        <div style={styles.personCell}>

                          <div
                            style={
                              styles.avatar
                            }
                          >
                            {item.nom
                              .charAt(0)
                              .toUpperCase()}
                          </div>

                          <div>

                            <strong>
                              {nomComplet(
                                item,
                              )}
                            </strong>

                            <span>
                              {item.email ||
                                "Aucun e-mail"}
                            </span>

                          </div>

                        </div>

                      </td>

                      <td>
                        {item.matricule ||
                          "-"}
                      </td>

                      <td>
                        <span
                          style={
                            styles.typeBadge
                          }
                        >
                          {item.type_personnel ||
                            "-"}
                        </span>
                      </td>

                      <td>
                        {item.fonction ||
                          "-"}
                      </td>

                      <td>
                        {item.telephone ||
                          "-"}
                      </td>

                      <td>

                        <select
                          value={
                            item.statut ||
                            "Actif"
                          }
                          onChange={(e) =>
                            void changerStatut(
                              item,
                              e.target.value,
                            )
                          }
                          style={
                            styles.statusSelect
                          }
                        >
                          <option value="Actif">
                            Actif
                          </option>

                          <option value="Inactif">
                            Inactif
                          </option>

                          <option value="Suspendu">
                            Suspendu
                          </option>

                          <option value="Congé">
                            Congé
                          </option>

                          <option value="Sorti">
                            Sorti
                          </option>
                        </select>

                      </td>

                      <td>

                        <div style={styles.actions}>

                          <button
                            type="button"
                            onClick={() =>
                              setShowDetails(
                                item,
                              )
                            }
                            style={
                              styles.iconButton
                            }
                            title="Voir"
                          >
                            👁️
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              modifierPersonnel(
                                item,
                              )
                            }
                            style={
                              styles.iconButton
                            }
                            title="Modifier"
                          >
                            ✏️
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void supprimerPersonnel(
                                item,
                              )
                            }
                            style={{
                              ...styles.iconButton,
                              color: "#dc2626",
                            }}
                            title="Supprimer"
                          >
                            🗑️
                          </button>

                        </div>

                      </td>

                    </tr>
                  ),
                )}

              </tbody>

            </table>

          </div>

        )}

      </section>

      {/* ======================================================
          MODALE DÉTAILS
      ====================================================== */}

      {showDetails && (
        <div style={styles.modalOverlay}>

          <div style={styles.modal}>

            <div style={styles.modalHeader}>

              <div>

                <div style={styles.modalAvatar}>
                  {showDetails.nom
                    .charAt(0)
                    .toUpperCase()}
                </div>

              </div>

              <div style={{ flex: 1 }}>

                <h2 style={styles.modalTitle}>
                  {nomComplet(
                    showDetails,
                  )}
                </h2>

                <p style={styles.modalSubtitle}>
                  {showDetails.fonction ||
                    "Fonction non définie"}
                </p>

              </div>

              <button
                type="button"
                onClick={() =>
                  setShowDetails(null)
                }
                style={styles.closeModal}
              >
                ×
              </button>

            </div>

            <div style={styles.detailsGrid}>

              <Detail
                label="Matricule"
                value={
                  showDetails.matricule
                }
              />

              <Detail
                label="Type"
                value={
                  showDetails.type_personnel
                }
              />

              <Detail
                label="Département"
                value={
                  showDetails.departement
                }
              />

              <Detail
                label="Sexe"
                value={
                  showDetails.sexe
                }
              />

              <Detail
                label="Date de naissance"
                value={formaterDate(
                  showDetails.date_naissance,
                )}
              />

              <Detail
                label="Téléphone"
                value={
                  showDetails.telephone
                }
              />

              <Detail
                label="E-mail"
                value={
                  showDetails.email
                }
              />

              <Detail
                label="Adresse"
                value={
                  showDetails.adresse
                }
              />

              <Detail
                label="Date d'engagement"
                value={formaterDate(
                  showDetails.date_engagement,
                )}
              />

              <Detail
                label="Salaire de base"
                value={formaterMontant(
                  showDetails.salaire_base,
                  showDetails.devise,
                )}
              />

              <Detail
                label="Statut"
                value={
                  showDetails.statut
                }
              />

              <Detail
                label="Observation"
                value={
                  showDetails.observation
                }
              />

            </div>

            <div style={styles.modalActions}>

              <button
                type="button"
                onClick={() => {
                  modifierPersonnel(
                    showDetails,
                  )
                }}
                style={styles.primaryButton}
              >
                ✏️ Modifier
              </button>

              <button
                type="button"
                onClick={() =>
                  setShowDetails(null)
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
// DÉTAIL
// ============================================================

function Detail({
  label,
  value,
}: {
  label: string
  value: string | null | undefined
}) {
  return (
    <div style={styles.detailCard}>

      <span>
        {label}
      </span>

      <strong>
        {value || "-"}
      </strong>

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
    padding: 24,
    background:
      "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
    color: "#172033",
    boxSizing: "border-box",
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
    fontSize: 55,
    marginBottom: 10,
  },

  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
    padding: 20,
    marginBottom: 20,
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 18,
    boxShadow:
      "0 8px 25px rgba(15,23,42,.06)",
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: 16,
  },

  headerActions: {
    display: "flex",
    gap: 10,
    alignItems: "center",
    flexWrap: "wrap",
  },

  backButton: {
    border: "1px solid #dbe3ec",
    background: "#ffffff",
    color: "#334155",
    padding: "10px 14px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 700,
  },

  breadcrumb: {
    color: "#64748b",
    fontSize: 12,
    marginBottom: 4,
  },

  title: {
    margin: 0,
    fontSize: 27,
    fontWeight: 850,
  },

  subtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: 14,
  },

  primaryButton: {
    border: "none",
    background: "#2563eb",
    color: "#ffffff",
    padding: "12px 17px",
    borderRadius: 11,
    cursor: "pointer",
    fontWeight: 800,
  },

  secondaryButton: {
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#334155",
    padding: "11px 15px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 750,
  },

  errorBox: {
    display: "flex",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    marginBottom: 15,
    borderRadius: 12,
    background: "#fff1f2",
    border: "1px solid #fecdd3",
    color: "#9f1239",
  },

  successBox: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: 14,
    marginBottom: 15,
    borderRadius: 12,
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#166534",
  },

  messageClose: {
    marginLeft: "auto",
    border: "none",
    background: "transparent",
    cursor: "pointer",
    fontSize: 20,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit,minmax(210px,1fr))",
    gap: 14,
    marginBottom: 20,
  },

  statCard: {
    display: "flex",
    alignItems: "center",
    gap: 13,
    padding: 18,
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 16,
    boxShadow:
      "0 5px 18px rgba(15,23,42,.05)",
  },

  statIcon: {
    width: 48,
    height: 48,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    background: "#eff6ff",
    fontSize: 23,
  },

  statTitle: {
    color: "#64748b",
    fontSize: 12,
    fontWeight: 700,
  },

  statValue: {
    marginTop: 3,
    fontSize: 22,
    fontWeight: 850,
  },

  statDescription: {
    marginTop: 2,
    color: "#94a3b8",
    fontSize: 11,
  },

  section: {
    padding: 20,
    marginBottom: 20,
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 18,
    boxShadow:
      "0 5px 18px rgba(15,23,42,.05)",
  },

  formSection: {
    padding: 22,
    marginBottom: 20,
    background: "#ffffff",
    border: "1px solid #bfdbfe",
    borderRadius: 18,
    boxShadow:
      "0 8px 25px rgba(37,99,235,.08)",
  },

  sectionHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 15,
    marginBottom: 17,
  },

  formHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 15,
    marginBottom: 22,
  },

  sectionTitle: {
    margin: 0,
    fontSize: 19,
    fontWeight: 850,
  },

  sectionSubtitle: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: 13,
  },

  resultCount: {
    color: "#2563eb",
    fontSize: 13,
  },

  closeButton: {
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#475569",
    padding: "9px 13px",
    borderRadius: 9,
    cursor: "pointer",
    fontWeight: 700,
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2,minmax(0,1fr))",
    gap: 15,
  },

  formTitle: {
    gridColumn: "1 / -1",
    paddingTop: 8,
    paddingBottom: 3,
    color: "#1d4ed8",
    fontWeight: 850,
    fontSize: 14,
    borderBottom:
      "1px solid #e2e8f0",
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
  },

  fieldFull: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
    gridColumn: "1 / -1",
  },

  label: {
    color: "#334155",
    fontSize: 13,
    fontWeight: 800,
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

  formActions: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 22,
  },

  filtersGrid: {
    display: "grid",
    gridTemplateColumns:
      "minmax(240px,1.7fr) repeat(2,minmax(170px,1fr))",
    gap: 12,
  },

  searchBox: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    borderRadius: 10,
    padding: "0 13px",
  },

  searchInput: {
    flex: 1,
    minWidth: 0,
    border: "none",
    outline: "none",
    padding: "12px 0",
    fontSize: 14,
    background: "transparent",
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 950,
  },

  personCell: {
    display: "flex",
    alignItems: "center",
    gap: 10,
  },

  personCellText: {
    display: "flex",
    flexDirection: "column",
  },

  avatar: {
    width: 42,
    height: 42,
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "50%",
    background: "#dbeafe",
    color: "#1d4ed8",
    fontWeight: 850,
  },

  typeBadge: {
    display: "inline-flex",
    padding: "5px 9px",
    borderRadius: 999,
    background: "#eff6ff",
    color: "#1d4ed8",
    fontSize: 11,
    fontWeight: 800,
  },

  statusSelect: {
    border: "1px solid #cbd5e1",
    borderRadius: 8,
    padding: "6px 8px",
    background: "#ffffff",
    fontSize: 12,
    cursor: "pointer",
  },

  actions: {
    display: "flex",
    gap: 5,
  },

  iconButton: {
    width: 34,
    height: 34,
    border: "1px solid #e2e8f0",
    background: "#ffffff",
    borderRadius: 8,
    cursor: "pointer",
  },

  empty: {
    padding: 45,
    textAlign: "center",
    color: "#64748b",
  },

  emptyIcon: {
    fontSize: 48,
    marginBottom: 8,
  },

  modalOverlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    background:
      "rgba(15,23,42,.55)",
  },

  modal: {
    width: "100%",
    maxWidth: 850,
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: 20,
    padding: 24,
    boxShadow:
      "0 25px 70px rgba(15,23,42,.25)",
  },

  modalHeader: {
    display: "flex",
    alignItems: "center",
    gap: 15,
    paddingBottom: 18,
    marginBottom: 20,
    borderBottom:
      "1px solid #e2e8f0",
  },

  modalAvatar: {
    width: 58,
    height: 58,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "50%",
    background: "#2563eb",
    color: "#ffffff",
    fontSize: 23,
    fontWeight: 850,
  },

  modalTitle: {
    margin: 0,
    fontSize: 21,
  },

  modalSubtitle: {
    margin: "4px 0 0",
    color: "#64748b",
  },

  closeModal: {
    border: "none",
    background: "#f1f5f9",
    width: 36,
    height: 36,
    borderRadius: 9,
    cursor: "pointer",
    fontSize: 23,
  },

  detailsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2,minmax(0,1fr))",
    gap: 12,
  },

  detailCard: {
    display: "flex",
    flexDirection: "column",
    gap: 5,
    padding: 13,
    border: "1px solid #e2e8f0",
    background: "#f8fafc",
    borderRadius: 10,
  },

  modalActions: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 22,
  },
}

// ============================================================
// RESPONSIVE CSS
// ============================================================

if (
  typeof document !== "undefined" &&
  !document.getElementById(
    "personnel-rh-responsive",
  )
) {
  const style =
    document.createElement("style")

  style.id =
    "personnel-rh-responsive"

  style.textContent = `
    @media (max-width: 850px) {
      .personnel-rh-page {
        padding: 14px;
      }
    }

    @media (max-width: 700px) {
      .personnel-rh-page {
        padding: 10px;
      }
    }
  `

  document.head.appendChild(style)
}