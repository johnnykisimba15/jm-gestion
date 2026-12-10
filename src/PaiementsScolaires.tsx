
import React, { useCallback, useEffect, useMemo, useState } from "react"
import ExcelJS from "exceljs"
import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type Props = {
  establishmentId: string
  onBack: () => void
}

type Frequence =
  | "Mensuelle"
  | "Par période"
  | "Par semestre"
  | "Annuelle"
  | "Ponctuelle"

type Eleve = {
  id: string
  nom: string
  matricule: string
  classe: string
  niveau: string
  anneeScolaire: string
  actif: boolean
}

type Classe = {
  id: string
  nom: string
  niveau: string
  section: string
  annee_scolaire: string
}

type Frais = {
  id: string
  nom: string
  categorie: string
  montant: number
  devise: string
  niveau: string
  periode: string
  frequence: string | null
  obligatoire: boolean
  actif: boolean
}

type Paiement = {
  id: string
  eleve_id: string
  frais_id: string
  montant: number
  devise: string
  periode: string
  mode_paiement: string
  reference: string
  observation: string
  date_paiement: string
  created_at: string
}

type Situation = {
  eleve: Eleve
  frais: Frais
  echeance: string
  montantDu: number
  montantPaye: number
  solde: number
  statut: "Payé" | "Partiel" | "Impayé"
}

type Onglet = "dashboard" | "saisie" | "situation" | "historique"

type FormulairePaiement = {
  eleveId: string
  fraisId: string
  echeance: string
  montant: string
  mode: string
  reference: string
  observation: string
  date: string
}

const MOIS = [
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
]

const MODES_PAIEMENT = [
  "Espèces",
  "Mobile Money",
  "Virement bancaire",
  "Carte bancaire",
  "Chèque",
  "Autre",
]

const EMPTY_FORM: FormulairePaiement = {
  eleveId: "",
  fraisId: "",
  echeance: "",
  montant: "",
  mode: "Espèces",
  reference: "",
  observation: "",
  date: new Date().toISOString().slice(0, 10),
}

// ============================================================
// FONCTIONS UTILITAIRES
// ============================================================

function nombre(value: unknown): number {
  const result = Number(value)
  return Number.isFinite(result) ? result : 0
}

function texte(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback
}

function normaliserFrequence(value: string | null): Frequence | null {
  if (!value) return null

  const v = value.trim().toLowerCase()

  if (v === "mensuelle") return "Mensuelle"
  if (v === "par période" || v === "par periode") return "Par période"
  if (v === "par semestre") return "Par semestre"
  if (v === "annuelle") return "Annuelle"
  if (v === "ponctuelle") return "Ponctuelle"

  // Compatibilité avec les anciens frais trimestriels.
  if (v === "trimestrielle" || v === "trimestriel") {
    return "Par période"
  }

  return null
}

function anneeScolaireActuelle(): string {
  const maintenant = new Date()
  const annee = maintenant.getFullYear()
  const mois = maintenant.getMonth()

  const debut = mois >= 8 ? annee : annee - 1
  return `${debut}-${debut + 1}`
}

function moisAvecAnnee(): string[] {
  const annee = new Date().getFullYear()
  const moisActuel = new Date().getMonth()

  const debut = moisActuel >= 8 ? annee : annee - 1

  return MOIS.map((mois, index) => {
    const anneeMois = index <= 3 ? debut : debut + 1
    return `${mois} ${anneeMois}`
  })
}

function obtenirEcheances(frais: Frais, anneeScolaire: string): string[] {
  const frequence = normaliserFrequence(frais.frequence)

  if (!frequence) {
    return [frais.periode || "Toute l'année"]
  }

  if (frequence === "Mensuelle") {
    const mois = moisAvecAnnee()
    const periode = frais.periode.toLowerCase()

    if (
      frais.periode &&
      frais.periode !== "Toute l'année" &&
      frais.periode !== "Ponctuel"
    ) {
      const moisAutorise = mois.filter((item) =>
        periode.includes(item.split(" ")[0].toLowerCase()),
      )

      if (moisAutorise.length > 0) return moisAutorise
    }

    return mois
  }

  if (frequence === "Par période") {
    return [
      "1re période",
      "2e période",
      "3e période",
    ]
  }

  if (frequence === "Par semestre") {
    return ["1er semestre", "2e semestre"]
  }

  if (frequence === "Annuelle") {
    return [`Année scolaire ${anneeScolaire}`]
  }

  return [frais.periode && frais.periode !== "Toute l'année"
    ? frais.periode
    : `Paiement ponctuel ${anneeScolaire}`]
}

function formaterMontant(value: number, devise: string): string {
  return `${value.toLocaleString("fr-FR", {
    maximumFractionDigits: 2,
  })} ${devise}`
}

function formaterDate(value: string): string {
  if (!value) return "—"

  const date = new Date(`${value.slice(0, 10)}T00:00:00`)

  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleDateString("fr-FR")
}

function nomEleve(item: Record<string, unknown>): string {
  const prenom = texte(item.prenom)
  const nom = texte(item.nom)
  const postnom = texte(item.postnom)

  const complet = [prenom, nom, postnom].filter(Boolean).join(" ")

  return complet || texte(item.nom_complet) || "Élève sans nom"
}

function statutPaiement(
  montantDu: number,
  montantPaye: number,
): "Payé" | "Partiel" | "Impayé" {
  if (montantPaye >= montantDu && montantDu > 0) return "Payé"
  if (montantPaye > 0) return "Partiel"
  return "Impayé"
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function PaiementsScolaires({
  establishmentId,
  onBack,
}: Props) {
  // Le cast permet de garder la compatibilité avec les schémas
  // Supabase dont les types générés ne sont pas complets.
  const db = supabase as any

  const [eleves, setEleves] = useState<Eleve[]>([])
 const [, setClasses] = useState<Classe[]>([])
  const [frais, setFrais] = useState<Frais[]>([])
  const [paiements, setPaiements] = useState<Paiement[]>([])

  const [onglet, setOnglet] = useState<Onglet>("dashboard")
  const [form, setForm] = useState<FormulairePaiement>({ ...EMPTY_FORM })

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [exporting, setExporting] = useState(false)

  const [erreur, setErreur] = useState("")
  const [succes, setSucces] = useState("")

  const [recherche, setRecherche] = useState("")
  const [filtreClasse, setFiltreClasse] = useState("Toutes")
  const [filtreDevise, setFiltreDevise] = useState("Toutes")
  const [filtreStatut, setFiltreStatut] = useState("Tous")
  const [filtreDate, setFiltreDate] = useState("")

  // ----------------------------------------------------------
  // CHARGEMENT DES DONNÉES
  // ----------------------------------------------------------

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Identifiant de l'établissement introuvable.")
      setLoading(false)
      return
    }

    setLoading(true)
    setErreur("")

    try {
      const [
        resultatEleves,
        resultatClasses,
        resultatFrais,
        resultatPaiements,
      ] = await Promise.all([
        db
          .from("eleves")
          .select("*")
          .eq("establishment_id", establishmentId),

        db
          .from("classes")
          .select("*")
          .eq("establishment_id", establishmentId),

        db
          .from("frais_scolaires")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),

        db
          .from("paiements_scolaires")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("date_paiement", { ascending: false }),
      ])

      if (resultatEleves.error) throw resultatEleves.error
      if (resultatClasses.error) throw resultatClasses.error
      if (resultatFrais.error) throw resultatFrais.error
      if (resultatPaiements.error) throw resultatPaiements.error

      const classesBrutes = (resultatClasses.data || []) as Record<string, unknown>[]

      const classesMap = new Map<string, Classe>()

      const classesNormalisees: Classe[] = classesBrutes.map((item) => {
        const classe: Classe = {
          id: texte(item.id),
          nom: texte(item.nom, "Classe non définie"),
          niveau: texte(item.niveau),
          section: texte(item.section),
          annee_scolaire: texte(item.annee_scolaire),
        }

        classesMap.set(classe.id, classe)
        return classe
      })

      const elevesNormalises: Eleve[] = (
        (resultatEleves.data || []) as Record<string, unknown>[]
      ).map((item) => {
        const classeId = texte(item.classe_id)
        const classe = classesMap.get(classeId)

        return {
          id: texte(item.id),
          nom: nomEleve(item),
          matricule: texte(item.matricule, "—"),
          classe: classe?.nom || texte(item.classe) || "Non classé",
          niveau:
            classe?.niveau ||
            texte(item.niveau) ||
            texte(item.section) ||
            "",
          anneeScolaire:
            classe?.annee_scolaire ||
            texte(item.annee_scolaire) ||
            anneeScolaireActuelle(),
          actif: item.actif !== false && item.statut !== "inactif",
        }
      })

      const fraisNormalises: Frais[] = (
        (resultatFrais.data || []) as Record<string, unknown>[]
      ).map((item) => ({
        id: texte(item.id),
        nom: texte(item.nom, "Frais sans nom"),
        categorie: texte(item.categorie, "Autre"),
        montant: nombre(item.montant),
        devise: texte(item.devise, "CDF"),
        niveau: texte(item.niveau),
        periode: texte(item.periode, "Toute l'année"),
        frequence: item.frequence ? texte(item.frequence) : null,
        obligatoire: item.obligatoire === true,
        actif: item.actif !== false,
      }))

      const paiementsNormalises: Paiement[] = (
        (resultatPaiements.data || []) as Record<string, unknown>[]
      ).map((item) => ({
        id: texte(item.id),
        eleve_id: texte(item.eleve_id),
        frais_id: texte(item.frais_id),
        montant: nombre(item.montant),
        devise: texte(item.devise, "CDF"),
        periode: texte(item.periode),
        mode_paiement: texte(item.mode_paiement, "Espèces"),
        reference: texte(item.reference),
        observation: texte(item.observation),
        date_paiement: texte(item.date_paiement),
        created_at: texte(item.created_at),
      }))

      setClasses(classesNormalisees)
      setEleves(elevesNormalises)
      setFrais(fraisNormalises)
      setPaiements(paiementsNormalises)
    } catch (error: unknown) {
      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible de charger les données scolaires.",
      )
    } finally {
      setLoading(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void chargerDonnees()
  }, [chargerDonnees])

  // ----------------------------------------------------------
  // DONNÉES DÉRIVÉES
  // ----------------------------------------------------------

  const eleveSelectionne = useMemo(
    () => eleves.find((item) => item.id === form.eleveId) || null,
    [eleves, form.eleveId],
  )

  const fraisDisponibles = useMemo(() => {
    if (!eleveSelectionne) return frais.filter((item) => item.actif)

    return frais.filter((item) => {
      if (!item.actif) return false

      if (!item.niveau || item.niveau === "Tous les niveaux") {
        return true
      }

      return (
        item.niveau.toLowerCase() ===
        eleveSelectionne.niveau.toLowerCase()
      )
    })
  }, [frais, eleveSelectionne])

  const fraisSelectionne = useMemo(
    () => frais.find((item) => item.id === form.fraisId) || null,
    [frais, form.fraisId],
  )

  const echeancesDisponibles = useMemo(() => {
    if (!fraisSelectionne) return []

    const annee =
      eleveSelectionne?.anneeScolaire || anneeScolaireActuelle()

    return obtenirEcheances(fraisSelectionne, annee)
  }, [fraisSelectionne, eleveSelectionne])

  const paiementsEcheance = useMemo(() => {
    if (!form.eleveId || !form.fraisId || !form.echeance) return []

    return paiements.filter(
      (item) =>
        item.eleve_id === form.eleveId &&
        item.frais_id === form.fraisId &&
        item.periode === form.echeance,
    )
  }, [paiements, form.eleveId, form.fraisId, form.echeance])

  const dejaPaye = useMemo(
    () =>
      paiementsEcheance.reduce(
        (total, item) => total + item.montant,
        0,
      ),
    [paiementsEcheance],
  )

  const soldeEcheance = Math.max(
    0,
    (fraisSelectionne?.montant || 0) - dejaPaye,
  )

  // ----------------------------------------------------------
  // SITUATIONS FINANCIÈRES PAR ÉCHÉANCE
  // ----------------------------------------------------------

  const situations = useMemo(() => {
    const resultats: Situation[] = []

    const elevesActifs = eleves.filter((item) => item.actif)
    const fraisActifs = frais.filter(
      (item) => item.actif && normaliserFrequence(item.frequence),
    )

    for (const eleve of elevesActifs) {
      const fraisEleve = fraisActifs.filter((item) => {
        if (!item.niveau || item.niveau === "Tous les niveaux") {
          return true
        }

        return item.niveau.toLowerCase() === eleve.niveau.toLowerCase()
      })

      for (const itemFrais of fraisEleve) {
        const echeances = obtenirEcheances(
          itemFrais,
          eleve.anneeScolaire || anneeScolaireActuelle(),
        )

        for (const echeance of echeances) {
          const montantPaye = paiements
            .filter(
              (item) =>
                item.eleve_id === eleve.id &&
                item.frais_id === itemFrais.id &&
                item.periode === echeance,
            )
            .reduce((total, item) => total + item.montant, 0)

          const montantDu = itemFrais.montant

          resultats.push({
            eleve,
            frais: itemFrais,
            echeance,
            montantDu,
            montantPaye,
            solde: Math.max(0, montantDu - montantPaye),
            statut: statutPaiement(montantDu, montantPaye),
          })
        }
      }
    }

    return resultats
  }, [eleves, frais, paiements])

  const situationsFiltrees = useMemo(() => {
    const rechercheMin = recherche.trim().toLowerCase()

    return situations.filter((item) => {
      const correspondRecherche =
        !rechercheMin ||
        item.eleve.nom.toLowerCase().includes(rechercheMin) ||
        item.eleve.matricule.toLowerCase().includes(rechercheMin) ||
        item.frais.nom.toLowerCase().includes(rechercheMin)

      const correspondClasse =
        filtreClasse === "Toutes" ||
        item.eleve.classe === filtreClasse

      const correspondDevise =
        filtreDevise === "Toutes" ||
        item.frais.devise === filtreDevise

      const correspondStatut =
        filtreStatut === "Tous" ||
        item.statut === filtreStatut

      return (
        correspondRecherche &&
        correspondClasse &&
        correspondDevise &&
        correspondStatut
      )
    })
  }, [
    situations,
    recherche,
    filtreClasse,
    filtreDevise,
    filtreStatut,
  ])

  const historiqueFiltre = useMemo(() => {
    const rechercheMin = recherche.trim().toLowerCase()

    return paiements.filter((paiement) => {
      const eleve = eleves.find(
        (item) => item.id === paiement.eleve_id,
      )
      const itemFrais = frais.find(
        (item) => item.id === paiement.frais_id,
      )

      const correspondRecherche =
        !rechercheMin ||
        (eleve?.nom || "").toLowerCase().includes(rechercheMin) ||
        (eleve?.matricule || "").toLowerCase().includes(rechercheMin) ||
        (itemFrais?.nom || "").toLowerCase().includes(rechercheMin) ||
        paiement.reference.toLowerCase().includes(rechercheMin)

      const correspondClasse =
        filtreClasse === "Toutes" ||
        eleve?.classe === filtreClasse

      const correspondDevise =
        filtreDevise === "Toutes" ||
        paiement.devise === filtreDevise

      const correspondDate =
        !filtreDate ||
        paiement.date_paiement.slice(0, 10) === filtreDate

      return (
        correspondRecherche &&
        correspondClasse &&
        correspondDevise &&
        correspondDate
      )
    })
  }, [
    paiements,
    eleves,
    frais,
    recherche,
    filtreClasse,
    filtreDevise,
    filtreDate,
  ])

  // ----------------------------------------------------------
  // STATISTIQUES
  // ----------------------------------------------------------

  const statistiques = useMemo(() => {
    const totalCDF = paiements
      .filter((item) => item.devise === "CDF")
      .reduce((total, item) => total + item.montant, 0)

    const totalUSD = paiements
      .filter((item) => item.devise === "USD")
      .reduce((total, item) => total + item.montant, 0)

    const aujourdHui = new Date().toISOString().slice(0, 10)

    const paiementsJour = paiements.filter(
      (item) => item.date_paiement.slice(0, 10) === aujourdHui,
    )

    const jourCDF = paiementsJour
      .filter((item) => item.devise === "CDF")
      .reduce((total, item) => total + item.montant, 0)

    const jourUSD = paiementsJour
      .filter((item) => item.devise === "USD")
      .reduce((total, item) => total + item.montant, 0)

    const totalDuCDF = situations
      .filter((item) => item.frais.devise === "CDF")
      .reduce((total, item) => total + item.montantDu, 0)

    const totalDuUSD = situations
      .filter((item) => item.frais.devise === "USD")
      .reduce((total, item) => total + item.montantDu, 0)

    const soldeCDF = situations
      .filter((item) => item.frais.devise === "CDF")
      .reduce((total, item) => total + item.solde, 0)

    const soldeUSD = situations
      .filter((item) => item.frais.devise === "USD")
      .reduce((total, item) => total + item.solde, 0)

    return {
      totalCDF,
      totalUSD,
      jourCDF,
      jourUSD,
      totalDuCDF,
      totalDuUSD,
      soldeCDF,
      soldeUSD,
      nombrePaiements: paiements.length,
      nombreEleves: eleves.filter((item) => item.actif).length,
      nombrePayes: situations.filter((item) => item.statut === "Payé").length,
      nombrePartiels: situations.filter((item) => item.statut === "Partiel").length,
      nombreImpayes: situations.filter((item) => item.statut === "Impayé").length,
    }
  }, [paiements, situations, eleves])

  // ----------------------------------------------------------
  // FORMULAIRE
  // ----------------------------------------------------------

  function changerEleve(eleveId: string) {
    setForm({
      ...EMPTY_FORM,
      eleveId,
      date: new Date().toISOString().slice(0, 10),
    })
    setErreur("")
    setSucces("")
  }

  function changerFrais(fraisId: string) {
    const item = frais.find((f) => f.id === fraisId)

    if (!item) {
      setForm((ancien) => ({
        ...ancien,
        fraisId: "",
        echeance: "",
        montant: "",
      }))
      return
    }

    const annee =
      eleveSelectionne?.anneeScolaire || anneeScolaireActuelle()

    const echeances = obtenirEcheances(item, annee)

    setForm((ancien) => ({
      ...ancien,
      fraisId,
      echeance: echeances[0] || "",
      montant: String(item.montant),
    }))
  }

  function changerEcheance(echeance: string) {
    setForm((ancien) => ({
      ...ancien,
      echeance,
      montant: fraisSelectionne
        ? String(
            Math.max(
              0,
              fraisSelectionne.montant -
                paiements
                  .filter(
                    (item) =>
                      item.eleve_id === ancien.eleveId &&
                      item.frais_id === ancien.fraisId &&
                      item.periode === echeance,
                  )
                  .reduce((total, item) => total + item.montant, 0),
            ),
          )
        : "",
    }))
  }

  function reinitialiserFormulaire() {
    setForm({ ...EMPTY_FORM })
    setErreur("")
    setSucces("")
  }

  async function enregistrerPaiement(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()
    setErreur("")
    setSucces("")

    if (!establishmentId) {
      setErreur("Identifiant de l'établissement introuvable.")
      return
    }

    if (!form.eleveId || !form.fraisId || !form.echeance) {
      setErreur("Veuillez sélectionner l'élève, le frais et l'échéance.")
      return
    }

    if (!fraisSelectionne) {
      setErreur("Le frais sélectionné est introuvable.")
      return
    }

    const montant = Number(form.montant)

    if (!Number.isFinite(montant) || montant <= 0) {
      setErreur("Veuillez saisir un montant valide supérieur à zéro.")
      return
    }

    if (montant > soldeEcheance + 0.000001) {
      setErreur(
        `Le montant dépasse le solde de cette échéance (${formaterMontant(
          soldeEcheance,
          fraisSelectionne.devise,
        )}).`,
      )
      return
    }

    if (!form.date) {
      setErreur("Veuillez sélectionner la date du paiement.")
      return
    }

    if (!MODES_PAIEMENT.includes(form.mode)) {
      setErreur("Veuillez sélectionner un mode de paiement valide.")
      return
    }

    setSaving(true)

    try {
      const payload = {
        establishment_id: establishmentId,
        eleve_id: form.eleveId,
        frais_id: form.fraisId,
        montant,
        devise: fraisSelectionne.devise,
        periode: form.echeance,
        mode_paiement: form.mode,
        reference: form.reference.trim() || null,
        observation: form.observation.trim() || null,
        date_paiement: form.date,
      }

      const { error } = await db
        .from("paiements_scolaires")
        .insert(payload)

      if (error) throw error

      await chargerDonnees()

      setSucces(
        `Paiement enregistré : ${formaterMontant(
          montant,
          fraisSelectionne.devise,
        )} pour ${form.echeance}.`,
      )

      setForm((ancien) => ({
        ...ancien,
        montant: "",
        reference: "",
        observation: "",
      }))
    } catch (error: unknown) {
      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible d'enregistrer le paiement.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ----------------------------------------------------------
  // EXPORT EXCEL
  // ----------------------------------------------------------

  async function exporterExcel() {
    setExporting(true)
    setErreur("")

    try {
      const workbook = new ExcelJS.Workbook()
      workbook.creator = "JM SCHOOL"
      workbook.created = new Date()

      const feuille = workbook.addWorksheet("Situations scolaires")

      feuille.columns = [
        { header: "Élève", key: "eleve", width: 28 },
        { header: "Matricule", key: "matricule", width: 18 },
        { header: "Classe", key: "classe", width: 18 },
        { header: "Frais", key: "frais", width: 25 },
        { header: "Échéance", key: "echeance", width: 22 },
        { header: "Montant dû", key: "du", width: 18 },
        { header: "Montant payé", key: "paye", width: 18 },
        { header: "Solde", key: "solde", width: 18 },
        { header: "Devise", key: "devise", width: 12 },
        { header: "Statut", key: "statut", width: 15 },
      ]

      feuille.addRows(
        situationsFiltrees.map((item) => ({
          eleve: item.eleve.nom,
          matricule: item.eleve.matricule,
          classe: item.eleve.classe,
          frais: item.frais.nom,
          echeance: item.echeance,
          du: item.montantDu,
          paye: item.montantPaye,
          solde: item.solde,
          devise: item.frais.devise,
          statut: item.statut,
        })),
      )

      feuille.insertRow(1, ["JM SCHOOL — SITUATION DES PAIEMENTS"])
      feuille.mergeCells("A1:J1")
      feuille.getRow(1).font = {
        bold: true,
        size: 16,
        color: { argb: "FFFFFFFF" },
      }
      feuille.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF8F1D1D" },
      }
      feuille.getRow(1).height = 30

      const entete = feuille.getRow(2)
      entete.font = { bold: true, color: { argb: "FFFFFFFF" } }
      entete.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF5F0F0F" },
      }

      feuille.eachRow((row, rowNumber) => {
        if (rowNumber > 2) {
          row.eachCell((cell) => {
            cell.border = {
              bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
            }
          })
        }
      })

      const historique = workbook.addWorksheet("Historique")
      historique.columns = [
        { header: "Date", key: "date", width: 16 },
        { header: "Élève", key: "eleve", width: 28 },
        { header: "Frais", key: "frais", width: 25 },
        { header: "Échéance", key: "echeance", width: 22 },
        { header: "Montant", key: "montant", width: 18 },
        { header: "Devise", key: "devise", width: 12 },
        { header: "Mode", key: "mode", width: 20 },
        { header: "Référence", key: "reference", width: 20 },
      ]

      historique.addRows(
        historiqueFiltre.map((item) => ({
          date: formaterDate(item.date_paiement),
          eleve:
            eleves.find((e) => e.id === item.eleve_id)?.nom || "Élève inconnu",
          frais:
            frais.find((f) => f.id === item.frais_id)?.nom || "Frais inconnu",
          echeance: item.periode,
          montant: item.montant,
          devise: item.devise,
          mode: item.mode_paiement,
          reference: item.reference,
        })),
      )

      historique.getRow(1).font = { bold: true }
      historique.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF4E2E2" },
      }

      const buffer = await workbook.xlsx.writeBuffer()
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      })

      const url = URL.createObjectURL(blob)
      const lien = document.createElement("a")
      lien.href = url
      lien.download = `JM-SCHOOL-paiements-${new Date()
        .toISOString()
        .slice(0, 10)}.xlsx`
      lien.click()
      URL.revokeObjectURL(url)

      setSucces("Le fichier Excel a été préparé.")
    } catch (error: unknown) {
      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible de générer le fichier Excel.",
      )
    } finally {
      setExporting(false)
    }
  }

  // ----------------------------------------------------------
  // IMPRESSION
  // ----------------------------------------------------------

  function imprimer() {
    window.print()
  }

  // ----------------------------------------------------------
  // AFFICHAGE
  // ----------------------------------------------------------

  if (loading) {
    return (
      <div style={styles.loading}>
        <div style={styles.loader} />
        <strong>Chargement des paiements scolaires...</strong>
        <span>Veuillez patienter.</span>
      </div>
    )
  }

  return (
    <div style={styles.page}>
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm;
          }

          body {
            background: white !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          .no-print {
            display: none !important;
          }

          .print-area {
            display: block !important;
            width: 100% !important;
            color: #111827 !important;
          }

          .print-table {
            width: 100% !important;
            border-collapse: collapse !important;
            font-size: 9px !important;
          }

          .print-table th,
          .print-table td {
            border: 1px solid #cbd5e1 !important;
            padding: 6px !important;
          }

          .print-table th {
            background: #8F1D1D !important;
            color: white !important;
          }

          tr {
            break-inside: avoid;
          }
        }
      `}</style>

      <div className="no-print">
        <header style={styles.header}>
          <div>
            <button type="button" onClick={onBack} style={styles.back}>
              ← Retour au tableau de bord
            </button>

            <div style={styles.brandLine}>
              <span style={styles.brandMark}>JM</span>
              <span style={styles.brandName}>JM SCHOOL</span>
            </div>

            <h1 style={styles.title}>Paiements scolaires</h1>
            <p style={styles.subtitle}>
              Suivi des paiements, échéances, soldes et historique financier.
            </p>
          </div>

          <div style={styles.headerActions}>
            <button
              type="button"
              onClick={() => void chargerDonnees()}
              style={styles.secondaryButton}
            >
              ↻ Actualiser
            </button>
            <button
              type="button"
              onClick={() => void exporterExcel()}
              disabled={exporting}
              style={styles.secondaryButton}
            >
              {exporting ? "Export..." : "↓ Exporter Excel"}
            </button>
            <button type="button" onClick={imprimer} style={styles.primaryButton}>
              Imprimer
            </button>
          </div>
        </header>

        {erreur && <div style={styles.error}>{erreur}</div>}
        {succes && <div style={styles.success}>{succes}</div>}

        <nav style={styles.tabs}>
          {([
            ["dashboard", "Tableau de bord"],
            ["saisie", "Nouveau paiement"],
            ["situation", "Situation des élèves"],
            ["historique", "Historique"],
          ] as [Onglet, string][]).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setOnglet(key)
                setErreur("")
                setSucces("")
              }}
              style={{
                ...styles.tab,
                ...(onglet === key ? styles.activeTab : {}),
              }}
            >
              {label}
            </button>
          ))}
        </nav>
      </div>

      {/* ================================================== */}
      {/* TABLEAU DE BORD */}
      {/* ================================================== */}

      {onglet === "dashboard" && (
        <section className="print-area">
          <div style={styles.sectionHeading}>
            <div>
              <h2 style={styles.sectionTitle}>Vue générale des finances</h2>
              <p style={styles.muted}>
                Synthèse des paiements et des échéances scolaires.
              </p>
            </div>
            <span style={styles.dateBadge}>
              Année scolaire {anneeScolaireActuelle()}
            </span>
          </div>

          <div style={styles.statsGrid}>
            <StatCard
              label="Élèves actifs"
              value={String(statistiques.nombreEleves)}
              icon="👨‍🎓"
            />
            <StatCard
              label="Paiements enregistrés"
              value={String(statistiques.nombrePaiements)}
              icon="🧾"
            />
            <StatCard
              label="Total encaissé en CDF"
              value={formaterMontant(statistiques.totalCDF, "CDF")}
              icon="🇨🇩"
            />
            <StatCard
              label="Total encaissé en USD"
              value={formaterMontant(statistiques.totalUSD, "USD")}
              icon="💵"
            />
            <StatCard
              label="Encaissé aujourd'hui CDF"
              value={formaterMontant(statistiques.jourCDF, "CDF")}
              icon="📅"
            />
            <StatCard
              label="Encaissé aujourd'hui USD"
              value={formaterMontant(statistiques.jourUSD, "USD")}
              icon="💰"
            />
          </div>

          <div style={styles.twoColumns}>
            <div style={styles.panel}>
              <h3 style={styles.panelTitle}>Situation des échéances</h3>
              <div style={styles.summaryRow}>
                <span>Échéances payées</span>
                <strong style={{ color: "#15803d" }}>
                  {statistiques.nombrePayes}
                </strong>
              </div>
              <div style={styles.summaryRow}>
                <span>Échéances partiellement payées</span>
                <strong style={{ color: "#b45309" }}>
                  {statistiques.nombrePartiels}
                </strong>
              </div>
              <div style={styles.summaryRow}>
                <span>Échéances impayées</span>
                <strong style={{ color: "#b91c1c" }}>
                  {statistiques.nombreImpayes}
                </strong>
              </div>
            </div>

            <div style={styles.panel}>
              <h3 style={styles.panelTitle}>Soldes restant à percevoir</h3>
              <div style={styles.balanceLine}>
                <span>CDF</span>
                <strong>{formaterMontant(statistiques.soldeCDF, "CDF")}</strong>
              </div>
              <div style={styles.balanceLine}>
                <span>USD</span>
                <strong>{formaterMontant(statistiques.soldeUSD, "USD")}</strong>
              </div>
              <p style={styles.smallNote}>
                Les soldes sont calculés séparément pour chaque échéance.
                Les devises ne sont jamais converties entre elles.
              </p>
            </div>
          </div>

          <div style={styles.panel}>
            <div style={styles.panelHeader}>
              <h3 style={styles.panelTitle}>Derniers paiements</h3>
              <button
                type="button"
                onClick={() => setOnglet("historique")}
                style={styles.textButton}
              >
                Voir tout l'historique →
              </button>
            </div>

            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Date</th>
                    <th style={styles.th}>Élève</th>
                    <th style={styles.th}>Frais</th>
                    <th style={styles.th}>Échéance</th>
                    <th style={styles.th}>Montant</th>
                    <th style={styles.th}>Mode</th>
                  </tr>
                </thead>
                <tbody>
                  {paiements.slice(0, 8).map((item) => (
                    <tr key={item.id}>
                      <td style={styles.td}>
                        {formaterDate(item.date_paiement)}
                      </td>
                      <td style={styles.td}>
                        {eleves.find((e) => e.id === item.eleve_id)?.nom ||
                          "Élève inconnu"}
                      </td>
                      <td style={styles.td}>
                        {frais.find((f) => f.id === item.frais_id)?.nom ||
                          "Frais inconnu"}
                      </td>
                      <td style={styles.td}>{item.periode || "—"}</td>
                      <td style={styles.tdStrong}>
                        {formaterMontant(item.montant, item.devise)}
                      </td>
                      <td style={styles.td}>{item.mode_paiement}</td>
                    </tr>
                  ))}
                  {paiements.length === 0 && (
                    <tr>
                      <td colSpan={6} style={styles.empty}>
                        Aucun paiement enregistré pour le moment.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* ================================================== */}
      {/* SAISIE D'UN PAIEMENT */}
      {/* ================================================== */}

      {onglet === "saisie" && (
        <section style={styles.formSection}>
          <div style={styles.sectionHeading}>
            <div>
              <h2 style={styles.sectionTitle}>Enregistrer un paiement</h2>
              <p style={styles.muted}>
                Sélectionnez l'élève, le frais et l'échéance concernée.
              </p>
            </div>
          </div>

          <form onSubmit={enregistrerPaiement} style={styles.panel}>
            <div style={styles.formGrid}>
              <FormField label="Élève *">
                <select
                  value={form.eleveId}
                  onChange={(e) => changerEleve(e.target.value)}
                  style={styles.input}
                  required
                >
                  <option value="">Sélectionner un élève</option>
                  {eleves
                    .filter((item) => item.actif)
                    .sort((a, b) => a.nom.localeCompare(b.nom))
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nom} — {item.classe}
                      </option>
                    ))}
                </select>
              </FormField>

              <FormField label="Frais scolaire *">
                <select
                  value={form.fraisId}
                  onChange={(e) => changerFrais(e.target.value)}
                  style={styles.input}
                  required
                  disabled={!form.eleveId}
                >
                  <option value="">Sélectionner un frais</option>
                  {fraisDisponibles.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nom} — {formaterMontant(item.montant, item.devise)}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Échéance à payer *">
                <select
                  value={form.echeance}
                  onChange={(e) => changerEcheance(e.target.value)}
                  style={styles.input}
                  required
                  disabled={!form.fraisId}
                >
                  <option value="">Sélectionner une échéance</option>
                  {echeancesDisponibles.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Montant du paiement *">
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  value={form.montant}
                  onChange={(e) =>
                    setForm({ ...form, montant: e.target.value })
                  }
                  style={styles.input}
                  placeholder="Saisir le montant"
                  required
                />
              </FormField>

              <FormField label="Mode de paiement *">
                <select
                  value={form.mode}
                  onChange={(e) =>
                    setForm({ ...form, mode: e.target.value })
                  }
                  style={styles.input}
                  required
                >
                  {MODES_PAIEMENT.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Date du paiement *">
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) =>
                    setForm({ ...form, date: e.target.value })
                  }
                  style={styles.input}
                  required
                />
              </FormField>

              <FormField label="Référence / numéro de transaction">
                <input
                  value={form.reference}
                  onChange={(e) =>
                    setForm({ ...form, reference: e.target.value })
                  }
                  style={styles.input}
                  placeholder="Ex. Référence Mobile Money"
                />
              </FormField>

              <FormField label="Observation">
                <input
                  value={form.observation}
                  onChange={(e) =>
                    setForm({ ...form, observation: e.target.value })
                  }
                  style={styles.input}
                  placeholder="Information complémentaire"
                />
              </FormField>
            </div>

            {fraisSelectionne && form.echeance && (
              <div style={styles.paymentSummary}>
                <div>
                  <span>Montant prévu pour cette échéance</span>
                  <strong>
                    {formaterMontant(
                      fraisSelectionne.montant,
                      fraisSelectionne.devise,
                    )}
                  </strong>
                </div>
                <div>
                  <span>Déjà payé pour cette échéance</span>
                  <strong>
                    {formaterMontant(dejaPaye, fraisSelectionne.devise)}
                  </strong>
                </div>
                <div>
                  <span>Solde restant</span>
                  <strong style={{ color: "#991b1b" }}>
                    {formaterMontant(
                      soldeEcheance,
                      fraisSelectionne.devise,
                    )}
                  </strong>
                </div>
              </div>
            )}

            {fraisSelectionne && form.echeance && soldeEcheance <= 0 && (
              <div style={styles.success}>
                Cette échéance est déjà entièrement payée.
              </div>
            )}

            {fraisSelectionne && (
              <div style={styles.info}>
                <strong>Échéance sélectionnée :</strong> {form.echeance}.
                Le paiement sera affecté uniquement à cette échéance.
              </div>
            )}

            <div style={styles.formActions}>
              <button
                type="button"
                onClick={reinitialiserFormulaire}
                style={styles.secondaryButton}
              >
                Réinitialiser
              </button>
              <button
                type="submit"
                disabled={saving || soldeEcheance <= 0}
                style={{
                  ...styles.primaryButton,
                  opacity: saving || soldeEcheance <= 0 ? 0.55 : 1,
                }}
              >
                {saving ? "Enregistrement..." : "Enregistrer le paiement"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* ================================================== */}
      {/* SITUATION DES ÉLÈVES */}
      {/* ================================================== */}

      {onglet === "situation" && (
        <section className="print-area">
          <div style={styles.sectionHeading}>
            <div>
              <h2 style={styles.sectionTitle}>Situation financière des élèves</h2>
              <p style={styles.muted}>
                Chaque ligne correspond à une échéance indépendante.
              </p>
            </div>
          </div>

          <div className="no-print" style={styles.filters}>
            <input
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher un élève, matricule ou frais..."
              style={styles.input}
            />
            <select
              value={filtreClasse}
              onChange={(e) => setFiltreClasse(e.target.value)}
              style={styles.input}
            >
              <option value="Toutes">Toutes les classes</option>
              {Array.from(new Set(eleves.map((e) => e.classe))).map((nom) => (
                <option key={nom} value={nom}>{nom}</option>
              ))}
            </select>
            <select
              value={filtreDevise}
              onChange={(e) => setFiltreDevise(e.target.value)}
              style={styles.input}
            >
              <option value="Toutes">Toutes les devises</option>
              <option value="CDF">CDF</option>
              <option value="USD">USD</option>
            </select>
            <select
              value={filtreStatut}
              onChange={(e) => setFiltreStatut(e.target.value)}
              style={styles.input}
            >
              <option value="Tous">Tous les statuts</option>
              <option value="Payé">Payé</option>
              <option value="Partiel">Partiel</option>
              <option value="Impayé">Impayé</option>
            </select>
          </div>

          <div style={styles.panel}>
            <div style={styles.tableWrapper}>
              <table className="print-table" style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Élève</th>
                    <th style={styles.th}>Classe</th>
                    <th style={styles.th}>Frais</th>
                    <th style={styles.th}>Échéance</th>
                    <th style={styles.th}>Montant dû</th>
                    <th style={styles.th}>Payé</th>
                    <th style={styles.th}>Solde</th>
                    <th style={styles.th}>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {situationsFiltrees.map((item, index) => (
                    <tr key={`${item.eleve.id}-${item.frais.id}-${item.echeance}-${index}`}>
                      <td style={styles.td}>
                        <strong>{item.eleve.nom}</strong>
                        <small style={styles.cellSmall}>
                          {item.eleve.matricule}
                        </small>
                      </td>
                      <td style={styles.td}>{item.eleve.classe}</td>
                      <td style={styles.td}>{item.frais.nom}</td>
                      <td style={styles.td}>{item.echeance}</td>
                      <td style={styles.td}>
                        {formaterMontant(item.montantDu, item.frais.devise)}
                      </td>
                      <td style={styles.td}>
                        {formaterMontant(item.montantPaye, item.frais.devise)}
                      </td>
                      <td style={styles.tdStrong}>
                        {formaterMontant(item.solde, item.frais.devise)}
                      </td>
                      <td style={styles.td}>
                        <StatusBadge statut={item.statut} />
                      </td>
                    </tr>
                  ))}
                  {situationsFiltrees.length === 0 && (
                    <tr>
                      <td colSpan={8} style={styles.empty}>
                        Aucune situation ne correspond aux filtres.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div style={styles.tableFooter}>
              {situationsFiltrees.length} échéance(s) affichée(s)
            </div>
          </div>
        </section>
      )}

      {/* ================================================== */}
      {/* HISTORIQUE */}
      {/* ================================================== */}

      {onglet === "historique" && (
        <section className="print-area">
          <div style={styles.sectionHeading}>
            <div>
              <h2 style={styles.sectionTitle}>Historique des paiements</h2>
              <p style={styles.muted}>
                Retrouvez les opérations financières enregistrées.
              </p>
            </div>
          </div>

          <div className="no-print" style={styles.filters}>
            <input
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher un élève, frais ou référence..."
              style={styles.input}
            />
            <select
              value={filtreClasse}
              onChange={(e) => setFiltreClasse(e.target.value)}
              style={styles.input}
            >
              <option value="Toutes">Toutes les classes</option>
              {Array.from(new Set(eleves.map((e) => e.classe))).map((nom) => (
                <option key={nom} value={nom}>{nom}</option>
              ))}
            </select>
            <select
              value={filtreDevise}
              onChange={(e) => setFiltreDevise(e.target.value)}
              style={styles.input}
            >
              <option value="Toutes">Toutes les devises</option>
              <option value="CDF">CDF</option>
              <option value="USD">USD</option>
            </select>
            <input
              type="date"
              value={filtreDate}
              onChange={(e) => setFiltreDate(e.target.value)}
              style={styles.input}
            />
          </div>

          <div style={styles.panel}>
            <div style={styles.tableWrapper}>
              <table className="print-table" style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Date</th>
                    <th style={styles.th}>Élève</th>
                    <th style={styles.th}>Classe</th>
                    <th style={styles.th}>Frais</th>
                    <th style={styles.th}>Échéance</th>
                    <th style={styles.th}>Montant</th>
                    <th style={styles.th}>Mode</th>
                    <th style={styles.th}>Référence</th>
                  </tr>
                </thead>
                <tbody>
                  {historiqueFiltre.map((item) => {
                    const eleve = eleves.find(
                      (e) => e.id === item.eleve_id,
                    )
                    const itemFrais = frais.find(
                      (f) => f.id === item.frais_id,
                    )

                    return (
                      <tr key={item.id}>
                        <td style={styles.td}>
                          {formaterDate(item.date_paiement)}
                        </td>
                        <td style={styles.td}>
                          {eleve?.nom || "Élève inconnu"}
                        </td>
                        <td style={styles.td}>
                          {eleve?.classe || "—"}
                        </td>
                        <td style={styles.td}>
                          {itemFrais?.nom || "Frais inconnu"}
                        </td>
                        <td style={styles.td}>{item.periode || "—"}</td>
                        <td style={styles.tdStrong}>
                          {formaterMontant(item.montant, item.devise)}
                        </td>
                        <td style={styles.td}>{item.mode_paiement}</td>
                        <td style={styles.td}>{item.reference || "—"}</td>
                      </tr>
                    )
                  })}
                  {historiqueFiltre.length === 0 && (
                    <tr>
                      <td colSpan={8} style={styles.empty}>
                        Aucun paiement trouvé.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div style={styles.tableFooter}>
              {historiqueFiltre.length} paiement(s) affiché(s)
            </div>
          </div>
        </section>
      )}

      <footer className="no-print" style={styles.footer}>
        <strong>JM SCHOOL</strong>
        <span>Gestion scolaire • Paiements et finances</span>
      </footer>
    </div>
  )
}

// ============================================================
// COMPOSANTS D'AFFICHAGE
// ============================================================

function StatCard({
  label,
  value,
  icon,
}: {
  label: string
  value: string
  icon: string
}) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statIcon}>{icon}</div>
      <div style={styles.statLabel}>{label}</div>
      <div style={styles.statValue}>{value}</div>
    </div>
  )
}

function FormField({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <label style={styles.formField}>
      <span style={styles.label}>{label}</span>
      {children}
    </label>
  )
}

function StatusBadge({
  statut,
}: {
  statut: "Payé" | "Partiel" | "Impayé"
}) {
  const couleurs = {
    Payé: { background: "#dcfce7", color: "#166534" },
    Partiel: { background: "#fef3c7", color: "#92400e" },
    Impayé: { background: "#fee2e2", color: "#991b1b" },
  }

  return (
    <span
      style={{
        ...styles.statusBadge,
        ...couleurs[statut],
      }}
    >
      {statut}
    </span>
  )
}

// ============================================================
// STYLES JM SCHOOL
// ============================================================

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    padding: 24,
    background: "#f8fafc",
    color: "#1f2937",
    fontFamily: "Arial, sans-serif",
    boxSizing: "border-box",
  },

  loading: {
    minHeight: "70vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    color: "#475569",
  },

  loader: {
    width: 35,
    height: 35,
    border: "4px solid #fee2e2",
    borderTopColor: "#8F1D1D",
    borderRadius: "50%",
    animation: "spin 1s linear infinite",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: 20,
    marginBottom: 22,
  },

  back: {
    display: "block",
    padding: 0,
    marginBottom: 14,
    border: "none",
    background: "transparent",
    color: "#8F1D1D",
    fontWeight: 700,
    cursor: "pointer",
  },

  brandLine: {
    display: "flex",
    alignItems: "center",
    gap: 9,
    marginBottom: 7,
  },

  brandMark: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 34,
    height: 34,
    borderRadius: 9,
    background: "#8F1D1D",
    color: "white",
    fontWeight: 900,
  },

  brandName: {
    fontWeight: 900,
    letterSpacing: 1.5,
    color: "#5F0F0F",
    fontSize: 13,
  },

  title: {
    margin: 0,
    fontSize: 28,
    fontWeight: 900,
    color: "#1f2937",
  },

  subtitle: {
    margin: "7px 0 0",
    color: "#64748b",
    fontSize: 14,
  },

  headerActions: {
    display: "flex",
    flexWrap: "wrap",
    gap: 9,
    alignItems: "center",
  },

  primaryButton: {
    border: "none",
    borderRadius: 9,
    padding: "11px 16px",
    background: "#8F1D1D",
    color: "white",
    fontWeight: 700,
    cursor: "pointer",
    fontSize: 13,
  },

  secondaryButton: {
    border: "1px solid #e2e8f0",
    borderRadius: 9,
    padding: "10px 14px",
    background: "white",
    color: "#334155",
    fontWeight: 700,
    cursor: "pointer",
    fontSize: 13,
  },

  tabs: {
    display: "flex",
    flexWrap: "wrap",
    gap: 7,
    padding: 6,
    marginBottom: 22,
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: 12,
  },

  tab: {
    border: "none",
    borderRadius: 8,
    padding: "11px 15px",
    background: "transparent",
    color: "#64748b",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: 13,
  },

  activeTab: {
    background: "#8F1D1D",
    color: "white",
  },

  error: {
    padding: 13,
    marginBottom: 15,
    borderRadius: 9,
    color: "#991b1b",
    background: "#fee2e2",
    border: "1px solid #fecaca",
    fontSize: 13,
  },

  success: {
    padding: 13,
    marginBottom: 15,
    borderRadius: 9,
    color: "#166534",
    background: "#dcfce7",
    border: "1px solid #bbf7d0",
    fontSize: 13,
  },

  sectionHeading: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 17,
  },

  sectionTitle: {
    margin: 0,
    fontSize: 20,
    fontWeight: 800,
    color: "#1f2937",
  },

  muted: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: 13,
  },

  dateBadge: {
    padding: "8px 12px",
    borderRadius: 20,
    background: "#fff1f2",
    color: "#881337",
    fontWeight: 700,
    fontSize: 12,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 14,
    marginBottom: 18,
  },

  statCard: {
    padding: 17,
    border: "1px solid #e2e8f0",
    borderRadius: 13,
    background: "white",
    boxShadow: "0 3px 12px rgba(15,23,42,0.035)",
    minWidth: 0,
  },

  statIcon: {
    fontSize: 23,
    marginBottom: 9,
  },

  statLabel: {
    color: "#64748b",
    fontSize: 12,
    fontWeight: 600,
  },

  statValue: {
    marginTop: 7,
    color: "#8F1D1D",
    fontSize: 19,
    fontWeight: 900,
    overflowWrap: "anywhere",
  },

  twoColumns: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
    gap: 15,
    marginBottom: 18,
  },

  panel: {
    padding: 18,
    marginBottom: 17,
    border: "1px solid #e2e8f0",
    borderRadius: 13,
    background: "white",
    boxShadow: "0 3px 12px rgba(15,23,42,0.025)",
    minWidth: 0,
  },

  panelTitle: {
    margin: "0 0 15px",
    color: "#1f2937",
    fontSize: 15,
    fontWeight: 800,
  },

  panelHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
  },

  summaryRow: {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    padding: "11px 0",
    borderBottom: "1px solid #f1f5f9",
    fontSize: 13,
    color: "#475569",
  },

  balanceLine: {
    display: "flex",
    justifyContent: "space-between",
    gap: 10,
    padding: "12px 0",
    borderBottom: "1px solid #f1f5f9",
    fontSize: 14,
  },

  smallNote: {
    color: "#64748b",
    fontSize: 11,
    lineHeight: 1.6,
    margin: "12px 0 0",
  },

  textButton: {
    border: "none",
    background: "transparent",
    color: "#8F1D1D",
    fontWeight: 700,
    cursor: "pointer",
    fontSize: 12,
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    minWidth: 760,
    borderCollapse: "collapse",
    textAlign: "left",
  },

  th: {
    padding: "12px 10px",
    background: "#8F1D1D",
    color: "white",
    fontSize: 11,
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  td: {
    padding: "11px 10px",
    borderBottom: "1px solid #e2e8f0",
    color: "#334155",
    fontSize: 12,
    verticalAlign: "middle",
  },

  tdStrong: {
    padding: "11px 10px",
    borderBottom: "1px solid #e2e8f0",
    color: "#7f1d1d",
    fontSize: 12,
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  cellSmall: {
    display: "block",
    marginTop: 3,
    color: "#94a3b8",
    fontSize: 10,
  },

  empty: {
    padding: 30,
    textAlign: "center",
    color: "#94a3b8",
    fontSize: 13,
  },

  tableFooter: {
    paddingTop: 12,
    color: "#64748b",
    fontSize: 11,
    textAlign: "right",
  },

  statusBadge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: 20,
    fontWeight: 800,
    fontSize: 10,
    whiteSpace: "nowrap",
  },

  formSection: {
    maxWidth: 1050,
    margin: "0 auto",
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
    gap: 17,
  },

  formField: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
    minWidth: 0,
  },

  label: {
    fontSize: 12,
    fontWeight: 800,
    color: "#374151",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "11px 12px",
    border: "1px solid #cbd5e1",
    borderRadius: 8,
    background: "white",
    color: "#1f2937",
    fontSize: 13,
    outline: "none",
    minWidth: 0,
  },

  paymentSummary: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 12,
    marginTop: 22,
    padding: 15,
    borderRadius: 10,
    background: "#fff1f2",
    border: "1px solid #fecdd3",
  },

  info: {
    padding: 13,
    marginTop: 15,
    borderRadius: 9,
    background: "#fef2f2",
    color: "#881337",
    fontSize: 12,
    lineHeight: 1.6,
  },

  formActions: {
    display: "flex",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 24,
    paddingTop: 17,
    borderTop: "1px solid #e2e8f0",
  },

  filters: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 10,
    padding: 14,
    marginBottom: 15,
    border: "1px solid #e2e8f0",
    borderRadius: 12,
    background: "white",
  },

  footer: {
    display: "flex",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 30,
    paddingTop: 16,
    borderTop: "1px solid #e2e8f0",
    color: "#94a3b8",
    fontSize: 11,
  },
}
