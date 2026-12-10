
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react"

import { supabase } from "./lib/supabaseClient"

type Section = {
  id: string
  nom: string
}

type Classe = {
  id: string
  nom: string
  section: string | null
  annee_scolaire: string | null
}

type AnneeScolaire = {
  id: string
  nom: string
  actif: boolean
  statut?: string | null
}

type SiteScolaire = {
  id: string
  nom: string
}

type Etablissement = {
  nom: string | null
  adresse: string | null
  ville: string | null
  telephone: string | null
  email: string | null
  logo_url: string | null
}

type FraisInscription = {
  id: string
  nom: string
  categorie: string
  montant: number | string
  devise: string
  niveau: string | null
  actif: boolean | null
}

type Eleve = {
  id: string
  establishment_id: string
  site_id: string | null
  matricule: string
  nom: string
  postnom: string | null
  prenom: string
  sexe: string | null
  date_naissance: string | null
  lieu_naissance: string | null
  nationalite: string | null
  adresse: string | null
  nom_pere: string | null
  telephone_pere: string | null
  nom_mere: string | null
  telephone_mere: string | null
  personne_contact: string | null
  telephone_contact: string | null
  email: string | null
  profession_responsable: string | null
  whatsapp: string | null
  section_id: string | null
  classe_id: string | null
  annee_scolaire_id: string | null
  option_id: string | null
  classe: string | null
  date_inscription: string | null
  statut: string | null
  observation: string | null
  ecole_provenance: string | null
  numero_permanent_serni: string | null
  classe_provenance: string | null
  photo_url: string | null
  actif: boolean
  created_at: string
  updated_at: string | null
}

type InscriptionEleveProps = {
  establishmentId: string
  onBack: () => void
}

type FormData = {
  matricule: string
  site_id: string
  nom: string
  postnom: string
  prenom: string
  sexe: string
  date_naissance: string
  lieu_naissance: string
  nationalite: string
  adresse: string
  nom_pere: string
  telephone_pere: string
  nom_mere: string
  telephone_mere: string
  personne_contact: string
  telephone_contact: string
  email: string
  profession_responsable: string
  whatsapp: string
  section_id: string
  classe_id: string
  annee_scolaire_id: string
  option_id: string
  classe: string
  date_inscription: string
  statut: string
  observation: string
  ecole_provenance: string
  numero_permanent_serni: string
  classe_provenance: string
  photo_url: string
}

const today = () => new Date().toISOString().slice(0, 10)

const emptyForm: FormData = {
  matricule: "",
  site_id: "",
  nom: "",
  postnom: "",
  prenom: "",
  sexe: "",
  date_naissance: "",
  lieu_naissance: "",
  nationalite: "Congolaise",
  adresse: "",
  nom_pere: "",
  telephone_pere: "",
  nom_mere: "",
  telephone_mere: "",
  personne_contact: "",
  telephone_contact: "",
  email: "",
  profession_responsable: "",
  whatsapp: "",
  section_id: "",
  classe_id: "",
  annee_scolaire_id: "",
  option_id: "",
  classe: "",
  date_inscription: today(),
  statut: "Inscrit",
  observation: "",
  ecole_provenance: "",
  numero_permanent_serni: "",
  classe_provenance: "",
  photo_url: "",
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#f5f6f8",
    padding: "24px",
    color: "#202124",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 16,
    marginBottom: 24,
  },
  heading: {
    margin: 0,
    fontSize: 25,
    fontWeight: 800,
  },
  subtitle: {
    marginTop: 7,
    color: "#667085",
    fontSize: 14,
  },
  primary: {
    border: 0,
    borderRadius: 8,
    background: "#c62828",
    color: "#fff",
    padding: "12px 18px",
    fontWeight: 700,
    cursor: "pointer",
  },
  secondary: {
    border: "1px solid #d0d5dd",
    borderRadius: 8,
    background: "#fff",
    color: "#344054",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 600,
  },
  stats: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))",
    gap: 14,
    marginBottom: 20,
  },
  stat: {
    background: "#fff",
    border: "1px solid #eaecf0",
    borderRadius: 10,
    padding: 18,
  },
  statLabel: {
    color: "#667085",
    fontSize: 13,
  },
  statValue: {
    fontSize: 25,
    fontWeight: 800,
    marginTop: 8,
  },
  panel: {
    background: "#fff",
    border: "1px solid #eaecf0",
    borderRadius: 10,
    padding: 18,
    marginBottom: 20,
  },
  toolbar: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 16,
  },
  search: {
    flex: 1,
    minWidth: 220,
    padding: 12,
    border: "1px solid #d0d5dd",
    borderRadius: 8,
    fontSize: 14,
  },
  select: {
    padding: 11,
    border: "1px solid #d0d5dd",
    borderRadius: 8,
    background: "#fff",
    fontSize: 14,
    minWidth: 130,
  },
  tableWrap: {
    width: "100%",
    overflowX: "auto",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 850,
  },
  th: {
    padding: 13,
    textAlign: "left",
    background: "#f9fafb",
    color: "#475467",
    fontSize: 12,
    borderBottom: "1px solid #eaecf0",
    whiteSpace: "nowrap",
  },
  td: {
    padding: 13,
    borderBottom: "1px solid #eaecf0",
    fontSize: 13,
  },
  badge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: 20,
    background: "#fff1f1",
    color: "#b42318",
    fontWeight: 700,
    fontSize: 12,
  },
  activeBadge: {
    background: "#ecfdf3",
    color: "#027a48",
  },
  inactiveBadge: {
    background: "#f2f4f7",
    color: "#667085",
  },
  actions: {
    display: "flex",
    gap: 5,
    whiteSpace: "nowrap",
  },
  action: {
    border: "1px solid #eaecf0",
    background: "#fff",
    borderRadius: 6,
    padding: "7px 9px",
    cursor: "pointer",
  },
  message: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 15,
    fontSize: 14,
  },
  error: {
    background: "#fef3f2",
    color: "#b42318",
    border: "1px solid #fecdca",
  },
  success: {
    background: "#ecfdf3",
    color: "#027a48",
    border: "1px solid #abefc6",
  },
  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(16,24,40,.6)",
    zIndex: 1000,
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    padding: 15,
  },
  modal: {
    width: "min(100%,950px)",
    maxHeight: "94vh",
    overflowY: "auto",
    background: "#fff",
    borderRadius: 12,
    padding: 22,
  },
  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 21,
    fontWeight: 800,
    margin: 0,
  },
  close: {
    border: 0,
    background: "#f2f4f7",
    borderRadius: 8,
    width: 35,
    height: 35,
    fontSize: 23,
    cursor: "pointer",
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: 800,
    color: "#b42318",
    borderBottom: "1px solid #eaecf0",
    paddingBottom: 9,
    margin: "22px 0 14px",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))",
    gap: 14,
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: 700,
    color: "#344054",
  },
  input: {
    width: "100%",
    padding: 11,
    border: "1px solid #d0d5dd",
    borderRadius: 7,
    fontSize: 14,
    boxSizing: "border-box",
  },
  textarea: {
    width: "100%",
    padding: 11,
    border: "1px solid #d0d5dd",
    borderRadius: 7,
    fontSize: 14,
    minHeight: 85,
    boxSizing: "border-box",
  },
  modalFooter: {
    display: "flex",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    gap: 10,
    borderTop: "1px solid #eaecf0",
    paddingTop: 18,
    marginTop: 20,
  },
  detailsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))",
    gap: 12,
  },
  detail: {
    background: "#f9fafb",
    border: "1px solid #eaecf0",
    borderRadius: 8,
    padding: 12,
  },
  detailLabel: {
    fontSize: 11,
    color: "#667085",
    marginBottom: 6,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: 700,
    overflowWrap: "anywhere",
  },
}

function normaliserTexte(value: string | null | undefined) {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

function identifierNiveau(section: string, classe: string): string | null {
  const texte = normaliserTexte(`${section} ${classe}`)

  if (texte.includes("maternelle") || texte.includes("maternel")) {
    return "Maternelle"
  }

  if (
    texte.includes("humanite") ||
    texte.includes("humanites") ||
    texte.includes("cycle long") ||
    texte.includes("cycle secondaire superieur")
  ) {
    return "Humanités"
  }

  if (
    texte.includes("secondaire") ||
    texte.includes("cycle secondaire")
  ) {
    return "Secondaire"
  }

  if (
    texte.includes("primaire") ||
    texte.includes("cycle primaire")
  ) {
    return "Primaire"
  }

  return null
}

const unites = [
  "",
  "un",
  "deux",
  "trois",
  "quatre",
  "cinq",
  "six",
  "sept",
  "huit",
  "neuf",
  "dix",
  "onze",
  "douze",
  "treize",
  "quatorze",
  "quinze",
  "seize",
]

function nombreEnLettresMoinsCent(nombre: number): string {
  if (nombre <= 16) return unites[nombre]

  if (nombre < 20) {
    return `dix-${unites[nombre - 10]}`
  }

  const dizaines = Math.floor(nombre / 10)
  const unite = nombre % 10

  const nomsDizaines = [
    "",
    "",
    "vingt",
    "trente",
    "quarante",
    "cinquante",
    "soixante",
    "soixante",
    "quatre-vingt",
    "quatre-vingt",
  ]

  if (nombre < 70) {
    if (unite === 0) return nomsDizaines[dizaines]
    if (unite === 1) return `${nomsDizaines[dizaines]} et un`
    return `${nomsDizaines[dizaines]}-${unites[unite]}`
  }

  if (nombre < 80) {
    if (nombre === 71) return "soixante et onze"
    return `soixante-${nombreEnLettresMoinsCent(nombre - 60)}`
  }

  if (nombre === 80) return "quatre-vingts"

  return `quatre-vingt-${nombreEnLettresMoinsCent(nombre - 80)}`
}

function nombreEnLettresEntier(nombre: number): string {
  if (nombre === 0) return "zéro"

  if (nombre < 100) {
    return nombreEnLettresMoinsCent(nombre)
  }

  if (nombre < 1000) {
    const centaines = Math.floor(nombre / 100)
    const reste = nombre % 100

    let resultat =
      centaines === 1
        ? "cent"
        : `${unites[centaines]} cent`

    if (centaines > 1 && reste === 0) {
      resultat += "s"
    }

    if (reste > 0) {
      resultat += ` ${nombreEnLettresEntier(reste)}`
    }

    return resultat
  }

  if (nombre < 1000000) {
    const milliers = Math.floor(nombre / 1000)
    const reste = nombre % 1000

    let resultat =
      milliers === 1
        ? "mille"
        : `${nombreEnLettresEntier(milliers)} mille`

    if (reste > 0) {
      resultat += ` ${nombreEnLettresEntier(reste)}`
    }

    return resultat
  }

  if (nombre < 1000000000) {
    const millions = Math.floor(nombre / 1000000)
    const reste = nombre % 1000000

    let resultat =
      millions === 1
        ? "un million"
        : `${nombreEnLettresEntier(millions)} millions`

    if (reste > 0) {
      resultat += ` ${nombreEnLettresEntier(reste)}`
    }

    return resultat
  }

  return nombre.toLocaleString("fr-FR")
}

function nombreEnLettres(nombre: number): string {
  if (!Number.isFinite(nombre) || nombre < 0) return ""

  const valeur = Math.round(nombre * 100) / 100
  const entier = Math.floor(valeur)
  const centimes = Math.round((valeur - entier) * 100)

  let resultat = nombreEnLettresEntier(entier)

  if (centimes > 0) {
    resultat += ` et ${nombreEnLettresEntier(centimes)} centime${centimes > 1 ? "s" : ""}`
  }

  return resultat
}

export default function InscriptionEleve({
  establishmentId,
  onBack,
}: InscriptionEleveProps) {
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [annees, setAnnees] = useState<AnneeScolaire[]>([])
  const [sites, setSites] = useState<SiteScolaire[]>([])
  const [etablissement, setEtablissement] = useState<Etablissement | null>(null)
  const [fraisInscription, setFraisInscription] = useState<FraisInscription[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState("tous")

  const [showForm, setShowForm] = useState(false)
  const [showDetails, setShowDetails] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [selectedEleve, setSelectedEleve] = useState<Eleve | null>(null)
  const [form, setForm] = useState<FormData>(emptyForm)

  const loadData = useCallback(async () => {
    if (!establishmentId) {
      setError("L'identifiant de l'établissement est manquant.")
      setLoading(false)
      return
    }

    setLoading(true)
    setError("")

    try {
      const [
        elevesResult,
        sectionsResult,
        classesResult,
        anneesResult,
        sitesResult,
        etablissementResult,
        fraisResult,
      ] = await Promise.all([
        supabase
          .from("eleves")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("created_at", { ascending: false }),

        supabase
          .from("sections")
          .select("id, nom")
          .eq("establishment_id", establishmentId)
          .eq("actif", true)
          .order("nom"),

        supabase
          .from("classes")
          .select("id, nom, section, annee_scolaire")
          .eq("establishment_id", establishmentId)
          .order("nom"),

        supabase
          .from("annees_scolaires")
          .select("id, nom, actif, statut")
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: false }),

        supabase
          .from("sites_scolaires")
          .select("id, nom")
          .eq("establishment_id", establishmentId)
          .order("nom"),

        supabase
          .from("etablissements")
          .select("nom, adresse, ville, telephone, email, logo_url")
          .eq("id", establishmentId)
          .maybeSingle(),

        supabase
          .from("frais_scolaires")
          .select("id, nom, categorie, montant, devise, niveau, actif")
          .eq("establishment_id", establishmentId)
          .eq("categorie", "Inscription")
          .eq("actif", true),
      ])

      if (elevesResult.error) throw elevesResult.error
      setEleves((elevesResult.data ?? []) as Eleve[])

      if (sectionsResult.error) {
        console.warn("Chargement des sections :", sectionsResult.error.message)
      } else {
        setSections((sectionsResult.data ?? []) as Section[])
      }

      if (classesResult.error) {
        console.warn("Chargement des classes :", classesResult.error.message)
      } else {
        setClasses((classesResult.data ?? []) as Classe[])
      }

      if (anneesResult.error) {
        console.warn("Chargement des années :", anneesResult.error.message)
      } else {
        setAnnees((anneesResult.data ?? []) as AnneeScolaire[])
      }

      if (sitesResult.error) {
        console.warn("Chargement des sites :", sitesResult.error.message)
      } else {
        setSites((sitesResult.data ?? []) as SiteScolaire[])
      }

      if (etablissementResult.error) {
        console.warn(
          "Chargement de l'identité de l'établissement :",
          etablissementResult.error.message
        )
      } else {
        setEtablissement((etablissementResult.data ?? null) as Etablissement | null)
      }

      if (fraisResult.error) {
        console.warn(
          "Chargement des frais d'inscription :",
          fraisResult.error.message
        )
        setFraisInscription([])
      } else {
        setFraisInscription((fraisResult.data ?? []) as FraisInscription[])
      }
    } catch (err) {
      console.error(err)
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les élèves."
      )
    } finally {
      setLoading(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void loadData()
  }, [loadData])

  useEffect(() => {
    if (form.annee_scolaire_id || annees.length === 0) return

    const activeYear =
      annees.find((item) => item.actif && item.statut === "En cours") ??
      annees.find((item) => item.actif)

    if (activeYear) {
      setForm((previous) => ({
        ...previous,
        annee_scolaire_id: activeYear.id,
      }))
    }
  }, [annees, form.annee_scolaire_id])

  const selectedSectionName = useMemo(
    () =>
      sections.find((item) => item.id === form.section_id)?.nom
        ?.trim()
        .toLowerCase() ?? "",
    [sections, form.section_id]
  )

  const selectedYearName = useMemo(
    () =>
      annees.find((item) => item.id === form.annee_scolaire_id)?.nom
        ?.trim()
        .toLowerCase() ?? "",
    [annees, form.annee_scolaire_id]
  )

  const availableClasses = useMemo(
    () =>
      classes.filter((item) => {
        const sectionName = (item.section ?? "").trim().toLowerCase()
        const yearName = (item.annee_scolaire ?? "").trim().toLowerCase()

        const matchesSection =
          !selectedSectionName ||
          !sectionName ||
          sectionName === selectedSectionName

        const matchesYear =
          !selectedYearName ||
          !yearName ||
          yearName === selectedYearName

        return matchesSection && matchesYear
      }),
    [classes, selectedSectionName, selectedYearName]
  )

  const filteredEleves = useMemo(() => {
    const query = search.trim().toLowerCase()

    return eleves.filter((item) => {
      const searchable = [
        item.matricule,
        item.nom,
        item.postnom,
        item.prenom,
        item.nom_pere,
        item.telephone_pere,
        item.nom_mere,
        item.telephone_mere,
        item.personne_contact,
        item.telephone_contact,
        item.numero_permanent_serni,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()

      const matchesSearch = !query || searchable.includes(query)

      const matchesFilter =
        filter === "tous" ||
        (filter === "actifs" && item.actif) ||
        (filter === "inactifs" && !item.actif)

      return matchesSearch && matchesFilter
    })
  }, [eleves, search, filter])

  const totalEleves = eleves.length
  const activeEleves = eleves.filter((item) => item.actif).length
  const filles = eleves.filter(
    (item) => item.sexe?.toLowerCase() === "féminin"
  ).length
  const garcons = eleves.filter(
    (item) => item.sexe?.toLowerCase() === "masculin"
  ).length

  function fullName(eleve: Eleve) {
    return [eleve.nom, eleve.postnom, eleve.prenom]
      .filter(Boolean)
      .join(" ")
  }

  function sectionName(id: string | null) {
    return sections.find((item) => item.id === id)?.nom ?? "Non affectée"
  }

  function classeName(id: string | null) {
    return classes.find((item) => item.id === id)?.nom ?? "Non affectée"
  }

  function anneeName(id: string | null) {
    return annees.find((item) => item.id === id)?.nom ?? "Non définie"
  }

  function siteName(id: string | null) {
    return sites.find((item) => item.id === id)?.nom ?? "Non défini"
  }

  function trouverFraisInscription(eleve: Eleve) {
    const niveau = identifierNiveau(
      sectionName(eleve.section_id),
      classeName(eleve.classe_id)
    )

    if (!niveau) return null

    const fraisDuNiveau = fraisInscription.find(
      (item) =>
        normaliserTexte(item.niveau) === normaliserTexte(niveau)
    )

    if (fraisDuNiveau) return fraisDuNiveau

    return (
      fraisInscription.find((item) => !item.niveau || !item.niveau.trim()) ??
      null
    )
  }

  function formatMontant(montant: number, devise: string) {
    return `${new Intl.NumberFormat("fr-FR", {
      maximumFractionDigits: 2,
    }).format(montant)} ${devise || ""}`.trim()
  }

  function formatDate(value: string | null) {
    if (!value) return "Non renseignée"

    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return "Non renseignée"

    return new Intl.DateTimeFormat("fr-FR").format(date)
  }

  function generateMatricule() {
    const year = new Date().getFullYear()
    const prefix = `JM-${year}-`

    const numbers = eleves.map((item) => {
      if (!item.matricule?.startsWith(prefix)) return 0
      return Number(item.matricule.slice(prefix.length)) || 0
    })

    const nextNumber = Math.max(0, ...numbers) + 1

    return `${prefix}${String(nextNumber).padStart(4, "0")}`
  }

  async function getUniqueMatricule() {
    const year = new Date().getFullYear()
    const prefix = `JM-${year}-`

    let number =
      Math.max(
        0,
        ...eleves.map((item) => {
          if (!item.matricule?.startsWith(prefix)) return 0
          return Number(item.matricule.slice(prefix.length)) || 0
        })
      ) + 1

    for (let attempt = 0; attempt < 100; attempt += 1) {
      const candidate = `${prefix}${String(number).padStart(4, "0")}`

      const { data, error: queryError } = await supabase
        .from("eleves")
        .select("id")
        .eq("establishment_id", establishmentId)
        .eq("matricule", candidate)
        .maybeSingle()

      if (queryError) throw queryError

      if (!data) return candidate

      number += 1
    }

    throw new Error("Impossible de générer un matricule unique.")
  }

  function openCreateForm() {
    setEditingId(null)
    setForm({
      ...emptyForm,
      matricule: generateMatricule(),
      date_inscription: today(),
    })
    setError("")
    setSuccess("")
    setShowForm(true)
  }

  function openEditForm(eleve: Eleve) {
    setEditingId(eleve.id)

    setForm({
      matricule: eleve.matricule ?? "",
      site_id: eleve.site_id ?? "",
      nom: eleve.nom ?? "",
      postnom: eleve.postnom ?? "",
      prenom: eleve.prenom ?? "",
      sexe: eleve.sexe ?? "",
      date_naissance: eleve.date_naissance ?? "",
      lieu_naissance: eleve.lieu_naissance ?? "",
      nationalite: eleve.nationalite ?? "Congolaise",
      adresse: eleve.adresse ?? "",
      nom_pere: eleve.nom_pere ?? "",
      telephone_pere: eleve.telephone_pere ?? "",
      nom_mere: eleve.nom_mere ?? "",
      telephone_mere: eleve.telephone_mere ?? "",
      personne_contact: eleve.personne_contact ?? "",
      telephone_contact: eleve.telephone_contact ?? "",
      email: eleve.email ?? "",
      profession_responsable: eleve.profession_responsable ?? "",
      whatsapp: eleve.whatsapp ?? "",
      section_id: eleve.section_id ?? "",
      classe_id: eleve.classe_id ?? "",
      annee_scolaire_id: eleve.annee_scolaire_id ?? "",
      option_id: eleve.option_id ?? "",
      classe: eleve.classe ?? "",
      date_inscription: eleve.date_inscription ?? today(),
      statut: eleve.statut ?? "Inscrit",
      observation: eleve.observation ?? "",
      ecole_provenance: eleve.ecole_provenance ?? "",
      numero_permanent_serni: eleve.numero_permanent_serni ?? "",
      classe_provenance: eleve.classe_provenance ?? "",
      photo_url: eleve.photo_url ?? "",
    })

    setError("")
    setSuccess("")
    setShowForm(true)
  }

  function closeForm() {
    if (saving) return
    setShowForm(false)
    setEditingId(null)
    setForm(emptyForm)
  }

  function updateField(field: keyof FormData, value: string) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }


  async function handlePhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    if (!file.type.startsWith("image/")) {
      setError("Veuillez sélectionner un fichier image.")
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      setError("La photo ne doit pas dépasser 8 Mo.")
      return
    }

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onerror = () => reject(new Error("Lecture de la photo impossible."))
        reader.onload = () => {
          const image = new Image()
          image.onerror = () => reject(new Error("Image non reconnue."))
          image.onload = () => {
            const maxWidth = 600
            const maxHeight = 800
            const ratio = Math.min(1, maxWidth / image.width, maxHeight / image.height)
            const canvas = document.createElement("canvas")
            canvas.width = Math.max(1, Math.round(image.width * ratio))
            canvas.height = Math.max(1, Math.round(image.height * ratio))
            const context = canvas.getContext("2d")
            if (!context) {
              reject(new Error("Impossible de traiter cette photo."))
              return
            }
            context.fillStyle = "#ffffff"
            context.fillRect(0, 0, canvas.width, canvas.height)
            context.drawImage(image, 0, 0, canvas.width, canvas.height)
            resolve(canvas.toDataURL("image/jpeg", 0.78))
          }
          image.src = String(reader.result)
        }
        reader.readAsDataURL(file)
      })
      updateField("photo_url", dataUrl)
      setError("")
      setSuccess("Photo passeport ajoutée. Enregistrez l'inscription pour la conserver.")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de charger la photo.")
    }
  }

  function supprimerPhoto() {
    updateField("photo_url", "")
    setSuccess("La photo a été retirée du formulaire. Enregistrez pour confirmer.")
  }

  function escapeHtml(value: string | null | undefined) {
    return (value ?? "").replace(/[&<>"']/g, (character) => {
      const entities: Record<string, string> = {
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
      }
      return entities[character]
    })
  }

  function exporterExcel() {
    const headers = [
      "N°", "Matricule", "Nom", "Postnom", "Prénom", "Sexe",
      "Date de naissance", "Lieu de naissance", "Nationalité", "Adresse",
      "Section", "Classe", "Année scolaire", "Site scolaire",
      "Nom du père", "Téléphone du père", "Nom de la mère",
      "Téléphone de la mère", "Personne à contacter", "Téléphone contact",
      "WhatsApp", "E-mail", "Date d'inscription", "Statut", "État",
    ]
    const rows = filteredEleves.map((eleve, index) => [
      index + 1, eleve.matricule, eleve.nom, eleve.postnom ?? "", eleve.prenom,
      eleve.sexe ?? "", eleve.date_naissance ?? "", eleve.lieu_naissance ?? "",
      eleve.nationalite ?? "", eleve.adresse ?? "", sectionName(eleve.section_id),
      classeName(eleve.classe_id), anneeName(eleve.annee_scolaire_id),
      siteName(eleve.site_id), eleve.nom_pere ?? "", eleve.telephone_pere ?? "",
      eleve.nom_mere ?? "", eleve.telephone_mere ?? "", eleve.personne_contact ?? "",
      eleve.telephone_contact ?? "", eleve.whatsapp ?? "", eleve.email ?? "",
      eleve.date_inscription ?? "", eleve.statut ?? "", eleve.actif ? "Actif" : "Archivé",
    ])
    const csvCell = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`
    const csv = "\uFEFF" + [headers, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `JM_SCHOOL_Inscriptions_${today()}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  function imprimerListeEleves() {
    if (filteredEleves.length === 0) {
      setError("Aucun élève à imprimer.")
      return
    }
    const printWindow = window.open("", "_blank", "width=1200,height=800")
    if (!printWindow) {
      setError("Autorisez les fenêtres pop-up pour imprimer la liste.")
      return
    }
    const schoolName = etablissement?.nom?.trim() || "Établissement scolaire"
    const rows = filteredEleves.map((eleve, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${escapeHtml(eleve.matricule)}</td>
        <td>${escapeHtml(fullName(eleve))}</td>
        <td>${escapeHtml(sectionName(eleve.section_id))}</td>
        <td>${escapeHtml(classeName(eleve.classe_id))}</td>
        <td>${escapeHtml(anneeName(eleve.annee_scolaire_id))}</td>
        <td>${escapeHtml(eleve.telephone_contact || eleve.telephone_pere || eleve.telephone_mere || "")}</td>
        <td>${eleve.actif ? "Actif" : "Archivé"}</td>
      </tr>`).join("")
    printWindow.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8">
      <title>Liste des élèves</title><style>
      body{font-family:Arial,sans-serif;color:#222;padding:18px}
      h1{text-align:center;color:#8F1D1D;font-size:20px;margin-bottom:4px}
      p{text-align:center;margin:4px 0 18px;color:#555}
      table{width:100%;border-collapse:collapse;font-size:10px}
      th,td{border:1px solid #999;padding:7px;text-align:left}
      th{background:#8F1D1D;color:white}
      tr:nth-child(even){background:#f7eeee}
      @page{size:A4 landscape;margin:12mm}
      </style></head><body>
      <h1>${escapeHtml(schoolName)}</h1>
      <p>Liste des élèves — ${filteredEleves.length} élève(s) — ${escapeHtml(formatDate(today()))}</p>
      <table><thead><tr><th>N°</th><th>Matricule</th><th>Nom complet</th><th>Section</th><th>Classe</th><th>Année</th><th>Téléphone</th><th>État</th></tr></thead>
      <tbody>${rows}</tbody></table>
      <script>window.onload=()=>window.print()</script></body></html>`)
    printWindow.document.close()
  }

  function validateForm() {
    if (!form.nom.trim()) return "Le nom de l'élève est obligatoire."
    if (!form.prenom.trim()) return "Le prénom de l'élève est obligatoire."
    if (!form.sexe) return "Veuillez sélectionner le sexe de l'élève."
    if (!form.annee_scolaire_id) {
      return "Veuillez sélectionner une année scolaire."
    }

    if (form.email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(form.email.trim())) {
        return "L'adresse e-mail est invalide."
      }
    }

    if (form.date_naissance && form.date_naissance > today()) {
      return "La date de naissance ne peut pas être dans le futur."
    }

    return ""
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setSuccess("")

    const validationError = validateForm()

    if (validationError) {
      setError(validationError)
      return
    }

    if (!establishmentId) {
      setError("Établissement non identifié.")
      return
    }

    try {
      setSaving(true)

      const matricule = editingId
        ? form.matricule
        : await getUniqueMatricule()

      const selectedClass = classes.find(
        (item) => item.id === form.classe_id
      )

      const payload = {
        matricule,
        site_id: form.site_id || null,
        nom: form.nom.trim(),
        postnom: form.postnom.trim() || null,
        prenom: form.prenom.trim(),
        sexe: form.sexe || null,
        date_naissance: form.date_naissance || null,
        lieu_naissance: form.lieu_naissance.trim() || null,
        nationalite: form.nationalite.trim() || null,
        adresse: form.adresse.trim() || null,
        nom_pere: form.nom_pere.trim() || null,
        telephone_pere: form.telephone_pere.trim() || null,
        nom_mere: form.nom_mere.trim() || null,
        telephone_mere: form.telephone_mere.trim() || null,
        personne_contact: form.personne_contact.trim() || null,
        telephone_contact: form.telephone_contact.trim() || null,
        email: form.email.trim() || null,
        profession_responsable: form.profession_responsable.trim() || null,
        whatsapp: form.whatsapp.trim() || null,
        section_id: form.section_id || null,
        classe_id: form.classe_id || null,
        annee_scolaire_id: form.annee_scolaire_id || null,
        option_id: form.option_id || null,
        classe: selectedClass?.nom ?? form.classe ?? null,
        date_inscription: form.date_inscription || today(),
        statut: form.statut || "Inscrit",
        observation: form.observation.trim() || null,
        ecole_provenance: form.ecole_provenance.trim() || null,
        numero_permanent_serni: form.numero_permanent_serni.trim() || null,
        classe_provenance: form.classe_provenance.trim() || null,
        photo_url: form.photo_url.trim() || null,
        updated_at: new Date().toISOString(),
      }

      if (editingId) {
        const { error: updateError } = await supabase
          .from("eleves")
          .update(payload)
          .eq("id", editingId)
          .eq("establishment_id", establishmentId)

        if (updateError) throw updateError

        setSuccess("Les informations de l'élève ont été modifiées.")
      } else {
        const { error: insertError } = await supabase
          .from("eleves")
          .insert({
            establishment_id: establishmentId,
            ...payload,
            actif: true,
          })

        if (insertError) throw insertError

        setSuccess("L'élève a été inscrit avec succès.")
      }

      await loadData()
      setShowForm(false)
      setEditingId(null)
      setForm(emptyForm)
    } catch (err) {
      console.error(err)
      setError(
        err instanceof Error
          ? `Erreur d'enregistrement : ${err.message}`
          : "Impossible d'enregistrer l'élève."
      )
    } finally {
      setSaving(false)
    }
  }

  async function toggleEleve(eleve: Eleve) {
    const newStatus = !eleve.actif

    try {
      setError("")
      setSuccess("")

      const { error: updateError } = await supabase
        .from("eleves")
        .update({
          actif: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq("id", eleve.id)
        .eq("establishment_id", establishmentId)

      if (updateError) throw updateError

      setEleves((previous) =>
        previous.map((item) =>
          item.id === eleve.id
            ? { ...item, actif: newStatus }
            : item
        )
      )

      setSuccess(
        newStatus
          ? "L'élève a été réactivé."
          : "L'élève a été archivé."
      )
    } catch (err) {
      console.error(err)
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de modifier le statut de l'élève."
      )
    }
  }

  function openDetails(eleve: Eleve) {
    setSelectedEleve(eleve)
    setShowDetails(true)
  }

  function printEleve(eleve: Eleve) {
    const printWindow = window.open("", "_blank", "width=1000,height=800")

    if (!printWindow) {
      setError("Autorisez les fenêtres pop-up pour imprimer la fiche.")
      return
    }

    const escapeHtml = (value: string | null | undefined) =>
      (value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;")

    const schoolName = etablissement?.nom?.trim() || "Établissement scolaire"
    const schoolAddress = [etablissement?.adresse, etablissement?.ville]
      .filter(Boolean)
      .join(" — ")
    const schoolContacts = [
      etablissement?.telephone ? `Tél. : ${etablissement.telephone}` : "",
      etablissement?.email ? `E-mail : ${etablissement.email}` : "",
    ].filter(Boolean).join(" | ")

    const tarifInscription = trouverFraisInscription(eleve)
    const tarifMontant = tarifInscription
      ? Number(tarifInscription.montant)
      : null

    const tarifValide =
      tarifMontant !== null && Number.isFinite(tarifMontant)

    const tarifEnLettres = tarifValide
      ? `${nombreEnLettres(tarifMontant)} ${tarifInscription?.devise ?? ""}`.trim()
      : ""

    const niveauEleve = identifierNiveau(
      sectionName(eleve.section_id),
      classeName(eleve.classe_id)
    )

    const fraisAffichage = tarifValide
      ? formatMontant(tarifMontant, tarifInscription?.devise ?? "")
      : "Tarif non configuré pour ce niveau"

    const rows: [string, string | null | undefined][] = [
      ["Nom complet", fullName(eleve)],
      ["Matricule", eleve.matricule],
      ["Sexe", eleve.sexe],
      ["Date de naissance", formatDate(eleve.date_naissance)],
      ["Lieu de naissance", eleve.lieu_naissance],
      ["Nationalité", eleve.nationalite],
      ["Adresse", eleve.adresse],
      ["Nom du père", eleve.nom_pere],
      ["Téléphone du père", eleve.telephone_pere],
      ["Nom de la mère", eleve.nom_mere],
      ["Téléphone de la mère", eleve.telephone_mere],
      ["Personne à contacter", eleve.personne_contact],
      ["Téléphone du contact", eleve.telephone_contact],
      ["Section", sectionName(eleve.section_id)],
      ["Classe", classeName(eleve.classe_id)],
      ["Année scolaire", anneeName(eleve.annee_scolaire_id)],
      ["Site scolaire", siteName(eleve.site_id)],
      ["Date d'inscription", formatDate(eleve.date_inscription)],
      ["Statut", eleve.statut],
    ]

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Fiche d'inscription - ${escapeHtml(fullName(eleve))}</title>
        <style>
          * { box-sizing: border-box; }
          body {
            font-family: Arial, Helvetica, sans-serif;
            color: #202124;
            margin: 0;
            padding: 18mm 16mm;
            font-size: 11pt;
          }
          .school-header {
            display: grid;
            grid-template-columns: 105px 1fr 105px;
            align-items: center;
            gap: 12px;
            border-bottom: 3px double #263b53;
            padding-bottom: 13px;
            margin-bottom: 20px;
            text-align: center;
          }
          .school-logo {
            width: 92px;
            height: 92px;
            object-fit: contain;
            margin: auto;
          }
          .school-name {
            margin: 0 0 6px;
            color: #172b4d;
            font-size: 18pt;
            font-weight: 800;
            text-transform: uppercase;
          }
          .school-meta { margin: 3px 0; font-size: 9pt; color: #444; }
          .header-placeholder { width: 92px; }
          .document-title {
            text-align: center;
            margin: 18px 0 5px;
            font-size: 16pt;
            font-weight: 800;
            letter-spacing: .5px;
            color: #172b4d;
          }
          .document-subtitle {
            text-align: center;
            margin: 0 0 18px;
            color: #555;
            font-size: 10pt;
          }
          .student-top {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 18px;
            margin: 12px 0;
          }
          .student-photo {
            width: 105px;
            height: 120px;
            object-fit: cover;
            border: 1px solid #777;
            padding: 3px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 12px;
          }
          td {
            border: 1px solid #777;
            padding: 8px 9px;
            vertical-align: top;
          }
          td:first-child {
            width: 34%;
            font-weight: 700;
            background: #f1f3f5;
          }
          .fees-box {
            margin-top: 18px;
            border: 2px solid #263b53;
            padding: 13px 15px;
            page-break-inside: avoid;
          }
          .fees-title {
            margin: 0 0 10px;
            color: #172b4d;
            font-size: 12pt;
            text-transform: uppercase;
          }
          .fees-line {
            margin: 6px 0;
            font-size: 10.5pt;
          }
          .fees-amount {
            font-size: 15pt;
            font-weight: 800;
            color: #172b4d;
          }
          .fees-words {
            font-style: italic;
            font-weight: 600;
          }
          .signatures {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 35px;
            margin-top: 48px;
            text-align: center;
          }
          .signature {
            min-height: 75px;
            page-break-inside: avoid;
          }
          .signature strong {
            display: block;
            margin-bottom: 58px;
          }
          .footer {
            border-top: 1px solid #aaa;
            margin-top: 25px;
            padding-top: 7px;
            text-align: center;
            color: #666;
            font-size: 8pt;
          }
          @page { size: A4; margin: 12mm; }
          @media print {
            body { padding: 0; }
            .no-print { display: none !important; }
          }
        </style>
      </head>
      <body>
        <header class="school-header">
          ${
            etablissement?.logo_url
              ? `<img class="school-logo" src="${escapeHtml(etablissement.logo_url)}" alt="Logo de l'établissement">`
              : `<div class="header-placeholder"></div>`
          }
          <div>
            <h1 class="school-name">${escapeHtml(schoolName)}</h1>
            <p class="school-meta">${escapeHtml(schoolAddress || "Établissement scolaire")}</p>
            <p class="school-meta">${escapeHtml(schoolContacts)}</p>
          </div>
          <div class="header-placeholder"></div>
        </header>

        <h2 class="document-title">FICHE D'INSCRIPTION DE L'ÉLÈVE</h2>
        <p class="document-subtitle">
          Document administratif — Année scolaire :
          ${escapeHtml(anneeName(eleve.annee_scolaire_id))}
        </p>

        <div class="student-top">
          <div>
            <p><strong>Matricule :</strong> ${escapeHtml(eleve.matricule)}</p>
            <p><strong>Nom complet :</strong> ${escapeHtml(fullName(eleve))}</p>
            <p><strong>Classe :</strong> ${escapeHtml(classeName(eleve.classe_id))}</p>
          </div>
          ${
            eleve.photo_url
              ? `<img class="student-photo" src="${escapeHtml(eleve.photo_url)}" alt="Photo de l'élève">`
              : `<div class="student-photo"></div>`
          }
        </div>

        <table>
          <tbody>
            ${rows.map(([label, value]) =>
              `<tr><td>${escapeHtml(label)}</td><td>${escapeHtml(value || "Non renseigné")}</td></tr>`
            ).join("")}
          </tbody>
        </table>

        <section class="fees-box">
          <h3 class="fees-title">Frais d'inscription</h3>
          <p class="fees-line">
            <strong>Niveau scolaire :</strong>
            ${escapeHtml(niveauEleve || "Niveau non identifié")}
          </p>
          <p class="fees-line">
            <strong>Intitulé :</strong>
            ${escapeHtml(tarifInscription?.nom || "Frais d'inscription")}
          </p>
          <p class="fees-line">
            <strong>Montant prévu :</strong>
            <span class="fees-amount">${escapeHtml(fraisAffichage)}</span>
          </p>
          ${
            tarifValide
              ? `<p class="fees-line">
                  <strong>Montant en lettres :</strong>
                  <span class="fees-words">${escapeHtml(tarifEnLettres)}</span>
                </p>`
              : `<p class="fees-line">
                  <em>Veuillez configurer le tarif d'inscription pour ce niveau dans le module Frais scolaires.</em>
                </p>`
          }
        </section>

        <div class="signatures">
          <div class="signature">
            <strong>Signature du parent / responsable</strong>
            Nom et signature
          </div>
          <div class="signature">
            <strong>Pour la direction</strong>
            Signature et cachet de l'établissement
          </div>
        </div>

        <div class="footer">
          ${escapeHtml(schoolName)}${schoolAddress ? ` — ${escapeHtml(schoolAddress)}` : ""}
          <br>Fiche générée le ${escapeHtml(formatDate(today()))}
        </div>

        <script>
          window.onload = () => {
            const images = Array.from(document.images)
            Promise.all(images.map((img) => img.complete
              ? Promise.resolve()
              : new Promise((resolve) => {
                  img.onload = resolve
                  img.onerror = resolve
                })
            )).then(() => window.print())
          }
        </script>
      </body>
      </html>
    `)

    printWindow.document.close()
  }

  const inputField = (
    label: string,
    field: keyof FormData,
    options?: {
      type?: string
      placeholder?: string
      required?: boolean
      disabled?: boolean
    }
  ) => (
    <div style={styles.field}>
      <label style={styles.label}>
        {label}
        {options?.required ? " *" : ""}
      </label>
      <input
        type={options?.type ?? "text"}
        value={form[field]}
        onChange={(event) => updateField(field, event.target.value)}
        placeholder={options?.placeholder ?? ""}
        required={options?.required}
        disabled={options?.disabled}
        style={styles.input}
      />
    </div>
  )

  const selectField = (
    label: string,
    field: keyof FormData,
    options: { value: string; label: string }[],
    required = false
  ) => (
    <div style={styles.field}>
      <label style={styles.label}>
        {label}
        {required ? " *" : ""}
      </label>
      <select
        value={form[field]}
        onChange={(event) => updateField(field, event.target.value)}
        required={required}
        style={styles.input}
      >
        <option value="">Sélectionner</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )

  const detailItem = (label: string, value: string | null | undefined) => (
    <div style={styles.detail}>
      <div style={styles.detailLabel}>{label}</div>
      <div style={styles.detailValue}>{value || "Non renseigné"}</div>
    </div>
  )

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.heading}>Gestion des élèves</h1>
          <p style={styles.subtitle}>
            Inscription, suivi et gestion des dossiers des élèves.
          </p>
        </div>

        <div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}>
          <button type="button" onClick={onBack} style={styles.secondary}>
            ← Retour
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            style={styles.primary}
          >
            + Inscrire un élève
          </button>
        </div>
      </header>

      {error && (
        <div style={{ ...styles.message, ...styles.error }}>
          {error}
        </div>
      )}

      {success && (
        <div style={{ ...styles.message, ...styles.success }}>
          {success}
        </div>
      )}

      <section style={styles.stats}>
        <div style={styles.stat}>
          <div style={styles.statLabel}>Total des élèves</div>
          <div style={styles.statValue}>{totalEleves}</div>
        </div>
        <div style={styles.stat}>
          <div style={styles.statLabel}>Élèves actifs</div>
          <div style={styles.statValue}>{activeEleves}</div>
        </div>
        <div style={styles.stat}>
          <div style={styles.statLabel}>Filles</div>
          <div style={styles.statValue}>{filles}</div>
        </div>
        <div style={styles.stat}>
          <div style={styles.statLabel}>Garçons</div>
          <div style={styles.statValue}>{garcons}</div>
        </div>
      </section>

      <section style={styles.panel}>
        <div style={styles.toolbar}>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher par nom, matricule, parent, téléphone..."
            style={styles.search}
          />

          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            style={styles.select}
          >
            <option value="tous">Tous les élèves</option>
            <option value="actifs">Élèves actifs</option>
            <option value="inactifs">Élèves archivés</option>
          </select>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            style={styles.secondary}
          >
            ↻ Actualiser
          </button>
          <button type="button" onClick={exporterExcel} style={styles.secondary}>
            ⬇ Exporter Excel
          </button>
          <button type="button" onClick={imprimerListeEleves} style={styles.secondary}>
            🖨️ Imprimer la liste
          </button>
        </div>

        {loading ? (
          <p>Chargement des élèves...</p>
        ) : filteredEleves.length === 0 ? (
          <div style={{ textAlign: "center", padding: 35 }}>
            <h3>Aucun élève trouvé</h3>
            <p style={{ color: "#667085" }}>
              {search || filter !== "tous"
                ? "Aucun résultat ne correspond à votre recherche."
                : "Commencez par inscrire le premier élève."}
            </p>
            {!search && filter === "tous" && (
              <button
                type="button"
                onClick={openCreateForm}
                style={styles.primary}
              >
                + Inscrire un élève
              </button>
            )}
          </div>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Élève</th>
                  <th style={styles.th}>Matricule</th>
                  <th style={styles.th}>Section</th>
                  <th style={styles.th}>Classe</th>
                  <th style={styles.th}>Année scolaire</th>
                  <th style={styles.th}>État</th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredEleves.map((eleve) => (
                  <tr key={eleve.id}>
                    <td style={styles.td}>
                      <strong>{fullName(eleve)}</strong>
                      <div style={{ color: "#667085", marginTop: 4 }}>
                        {eleve.telephone_contact ||
                          eleve.telephone_pere ||
                          eleve.telephone_mere ||
                          "Téléphone non renseigné"}
                      </div>
                    </td>
                    <td style={styles.td}>
                      <span style={styles.badge}>{eleve.matricule}</span>
                    </td>
                    <td style={styles.td}>{sectionName(eleve.section_id)}</td>
                    <td style={styles.td}>{classeName(eleve.classe_id)}</td>
                    <td style={styles.td}>{anneeName(eleve.annee_scolaire_id)}</td>
                    <td style={styles.td}>
                      <span
                        style={{
                          ...styles.badge,
                          ...(eleve.actif
                            ? styles.activeBadge
                            : styles.inactiveBadge),
                        }}
                      >
                        {eleve.actif ? "Actif" : "Archivé"}
                      </span>
                    </td>
                    <td style={styles.td}>
                      <div style={styles.actions}>
                        <button
                          type="button"
                          title="Voir la fiche"
                          style={styles.action}
                          onClick={() => openDetails(eleve)}
                        >
                          👁️
                        </button>
                        <button
                          type="button"
                          title="Modifier"
                          style={styles.action}
                          onClick={() => openEditForm(eleve)}
                        >
                          ✏️
                        </button>
                        <button
                          type="button"
                          title="Imprimer"
                          style={styles.action}
                          onClick={() => printEleve(eleve)}
                        >
                          🖨️
                        </button>
                        <button
                          type="button"
                          title={eleve.actif ? "Archiver" : "Réactiver"}
                          style={styles.action}
                          onClick={() => void toggleEleve(eleve)}
                        >
                          {eleve.actif ? "⏸️" : "▶️"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showForm && (
        <div style={styles.overlay}>
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <div>
                <h2 style={styles.modalTitle}>
                  {editingId ? "Modifier l'élève" : "Nouvelle inscription"}
                </h2>
                <p style={styles.subtitle}>
                  Les champs marqués d'un astérisque sont obligatoires.
                </p>
              </div>
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                style={styles.close}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <h3 style={styles.sectionTitle}>1. Identification de l'élève</h3>

              <div style={styles.grid}>
                {inputField("Matricule", "matricule", {
                  disabled: true,
                })}
                {inputField("Nom", "nom", { required: true })}
                {inputField("Postnom", "postnom")}
                {inputField("Prénom", "prenom", { required: true })}

                {selectField(
                  "Sexe",
                  "sexe",
                  [
                    { value: "Masculin", label: "Masculin" },
                    { value: "Féminin", label: "Féminin" },
                  ],
                  true
                )}

                {inputField("Date de naissance", "date_naissance", {
                  type: "date",
                })}
                {inputField("Lieu de naissance", "lieu_naissance")}
                {inputField("Nationalité", "nationalite")}
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Adresse de l'élève</label>
                <textarea
                  value={form.adresse}
                  onChange={(event) => updateField("adresse", event.target.value)}
                  style={styles.textarea}
                  placeholder="Adresse complète"
                />
              </div>

              <h3 style={styles.sectionTitle}>2. Informations scolaires</h3>

              <div style={styles.grid}>
                {selectField(
                  "Site scolaire",
                  "site_id",
                  sites.map((item) => ({
                    value: item.id,
                    label: item.nom,
                  }))
                )}

                {selectField(
                  "Section",
                  "section_id",
                  sections.map((item) => ({
                    value: item.id,
                    label: item.nom,
                  }))
                )}

                {selectField(
                  "Année scolaire",
                  "annee_scolaire_id",
                  annees.map((item) => ({
                    value: item.id,
                    label: item.nom,
                  })),
                  true
                )}

                {selectField(
                  "Classe",
                  "classe_id",
                  availableClasses.map((item) => ({
                    value: item.id,
                    label: item.nom,
                  }))
                )}

                {inputField("Date d'inscription", "date_inscription", {
                  type: "date",
                })}

                {selectField(
                  "Statut de l'inscription",
                  "statut",
                  [
                    { value: "Inscrit", label: "Inscrit" },
                    { value: "Réinscrit", label: "Réinscrit" },
                    { value: "Transféré", label: "Transféré" },
                    { value: "En attente", label: "En attente" },
                  ]
                )}
              </div>

              <h3 style={styles.sectionTitle}>3. Informations du père</h3>
              <div style={styles.grid}>
                {inputField("Nom du père", "nom_pere")}
                {inputField("Téléphone du père", "telephone_pere", {
                  type: "tel",
                })}
              </div>

              <h3 style={styles.sectionTitle}>4. Informations de la mère</h3>
              <div style={styles.grid}>
                {inputField("Nom de la mère", "nom_mere")}
                {inputField("Téléphone de la mère", "telephone_mere", {
                  type: "tel",
                })}
              </div>

              <h3 style={styles.sectionTitle}>5. Responsable et contact</h3>
              <div style={styles.grid}>
                {inputField("Personne à contacter", "personne_contact")}
                {inputField("Téléphone du contact", "telephone_contact", {
                  type: "tel",
                })}
                {inputField("Profession du responsable", "profession_responsable")}
                {inputField("Numéro WhatsApp", "whatsapp", { type: "tel" })}
                {inputField("Adresse e-mail", "email", { type: "email" })}
              </div>

              <h3 style={styles.sectionTitle}>6. Informations complémentaires</h3>
              <div style={styles.grid}>
                {inputField("École de provenance", "ecole_provenance")}
                {inputField("Classe de provenance", "classe_provenance")}
                {inputField("Numéro permanent SERNI", "numero_permanent_serni")}
                {inputField("URL de la photo (facultatif)", "photo_url", {
                  placeholder: "https://...",
                })}
              </div>

              <div style={{ ...styles.field, padding: 14, border: "1px dashed #c98b8b", borderRadius: 8 }}>
                <label style={styles.label}>Photo passeport de l'élève</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  style={styles.input}
                />
                <small style={{ color: "#667085" }}>Formats image acceptés — maximum 8 Mo. La photo est compressée avant enregistrement.</small>
                {form.photo_url && (
                  <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 12, flexWrap: "wrap" }}>
                    <img
                      src={form.photo_url}
                      alt="Aperçu de la photo passeport"
                      style={{ width: 105, height: 135, objectFit: "cover", border: "1px solid #ddd", borderRadius: 5 }}
                    />
                    <button type="button" onClick={supprimerPhoto} style={styles.secondary}>
                      Supprimer la photo
                    </button>
                  </div>
                )}
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Observations</label>
                <textarea
                  value={form.observation}
                  onChange={(event) =>
                    updateField("observation", event.target.value)
                  }
                  style={styles.textarea}
                  placeholder="Informations complémentaires..."
                />
              </div>

              <div style={styles.modalFooter}>
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  style={styles.secondary}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    ...styles.primary,
                    opacity: saving ? 0.6 : 1,
                  }}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                      ? "Enregistrer les modifications"
                      : "Enregistrer l'inscription"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showDetails && selectedEleve && (
        <div style={styles.overlay}>
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <div>
                <h2 style={styles.modalTitle}>Fiche de l'élève</h2>
                <p style={styles.subtitle}>{fullName(selectedEleve)}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowDetails(false)}
                style={styles.close}
              >
                ×
              </button>
            </div>

            {selectedEleve.photo_url && (
              <div style={{ textAlign: "center", marginBottom: 20 }}>
                <img
                  src={selectedEleve.photo_url}
                  alt={fullName(selectedEleve)}
                  style={{
                    width: 105,
                    height: 135,
                    objectFit: "cover",
                    borderRadius: 5,
                    border: "2px solid #8F1D1D",
                  }}
                />
              </div>
            )}

            <h3 style={styles.sectionTitle}>Identification</h3>
            <div style={styles.detailsGrid}>
              {detailItem("Matricule", selectedEleve.matricule)}
              {detailItem("Nom complet", fullName(selectedEleve))}
              {detailItem("Sexe", selectedEleve.sexe)}
              {detailItem("Date de naissance", formatDate(selectedEleve.date_naissance))}
              {detailItem("Lieu de naissance", selectedEleve.lieu_naissance)}
              {detailItem("Nationalité", selectedEleve.nationalite)}
              {detailItem("Adresse", selectedEleve.adresse)}
            </div>

            <h3 style={styles.sectionTitle}>Scolarité</h3>
            <div style={styles.detailsGrid}>
              {detailItem("Site", siteName(selectedEleve.site_id))}
              {detailItem("Section", sectionName(selectedEleve.section_id))}
              {detailItem("Classe", classeName(selectedEleve.classe_id))}
              {detailItem("Année scolaire", anneeName(selectedEleve.annee_scolaire_id))}
              {detailItem("Date d'inscription", formatDate(selectedEleve.date_inscription))}
              {detailItem("Statut", selectedEleve.statut)}
            </div>

            <h3 style={styles.sectionTitle}>Parents et responsable</h3>
            <div style={styles.detailsGrid}>
              {detailItem("Père", selectedEleve.nom_pere)}
              {detailItem("Téléphone du père", selectedEleve.telephone_pere)}
              {detailItem("Mère", selectedEleve.nom_mere)}
              {detailItem("Téléphone de la mère", selectedEleve.telephone_mere)}
              {detailItem("Personne à contacter", selectedEleve.personne_contact)}
              {detailItem("Téléphone du contact", selectedEleve.telephone_contact)}
              {detailItem("E-mail", selectedEleve.email)}
              {detailItem("WhatsApp", selectedEleve.whatsapp)}
              {detailItem("Profession", selectedEleve.profession_responsable)}
            </div>

            <h3 style={styles.sectionTitle}>Autres informations</h3>
            <div style={styles.detailsGrid}>
              {detailItem("École de provenance", selectedEleve.ecole_provenance)}
              {detailItem("Classe de provenance", selectedEleve.classe_provenance)}
              {detailItem("Numéro permanent SERNI", selectedEleve.numero_permanent_serni)}
              {detailItem("Observations", selectedEleve.observation)}
            </div>

            <div style={styles.modalFooter}>
              <button
                type="button"
                onClick={() => printEleve(selectedEleve)}
                style={styles.secondary}
              >
                🖨️ Imprimer
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDetails(false)
                  openEditForm(selectedEleve)
                }}
                style={styles.primary}
              >
                ✏️ Modifier
              </button>
              <button
                type="button"
                onClick={() => setShowDetails(false)}
                style={styles.secondary}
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
