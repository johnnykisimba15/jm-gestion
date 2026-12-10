
import React, { useEffect, useMemo, useState } from "react"
import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type Props = {
  establishmentId: string
  personnel?: PersonnelPaie[]
  onBack: () => void
}

type PersonnelPaie = {
  id: string
  matricule?: string | null
  nom: string
  postnom?: string | null
  prenom?: string | null
  fonction?: string | null
  salaire_base?: number | null
  devise?: string | null
  statut?: string | null
}

type Periode = {
  id: string
  mois: number
  annee: number
  statut: string
}

type Bulletin = {
  id: string
  personnel_id: string
  periode_id: string
  numero_bulletin: string
  salaire_base: number
  total_primes: number
  total_indemnites: number
  heures_supplementaires: number
  total_retenues: number
  total_avances: number
  salaire_net: number
  montant_paye: number
  solde_restant: number
  devise: string
  statut: string
  observation?: string | null
  created_at: string
}

type Paiement = {
  id: string
  bulletin_id: string
  numero_recu: string
  montant: number
  devise: string
  date_paiement: string
  mode_paiement: string
  reference?: string | null
  observation?: string | null
}

type CategorieLignePaie =
  | "PRIME"
  | "INDEMNITE"
  | "HEURE_SUPPLEMENTAIRE"
  | "RETENUE"
  | "AVANCE"

type LignePaie = {
  libelle: string
  categorie: CategorieLignePaie
  montant: number
}

// ============================================================
// CONSTANTES ET UTILITAIRES
// ============================================================

const MOIS = [
  "Janvier", "Février", "Mars", "Avril",
  "Mai", "Juin", "Juillet", "Août",
  "Septembre", "Octobre", "Novembre", "Décembre",
]

const montant = (
  valeur: number | null | undefined,
  devise = "CDF"
): string =>
  new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(valeur || 0)) + " " + devise

const nomComplet = (p?: PersonnelPaie): string =>
  p
    ? [p.nom, p.postnom, p.prenom].filter(Boolean).join(" ")
    : "Employé inconnu"

const echapperHTML = (value: unknown): string => {
  const caracteres: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  }

  return String(value ?? "").replace(/[&<>"']/g, (caractere) => {
    return caracteres[caractere] || caractere
  })
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function SalairesRH({
  establishmentId,
  personnel: personnelInitial = [],
  onBack,
}: Props) {
  const maintenant = new Date()

  const [periodes, setPeriodes] = useState<Periode[]>([])
  const [periodeId, setPeriodeId] = useState("")
  const [bulletins, setBulletins] = useState<Bulletin[]>([])
  const [paiements, setPaiements] = useState<Paiement[]>([])
  const [personnelCharge, setPersonnelCharge] = useState<PersonnelPaie[]>(personnelInitial)

  const [chargement, setChargement] = useState(true)
  const [enregistrement, setEnregistrement] = useState(false)
  const [erreur, setErreur] = useState("")
  const [succes, setSucces] = useState("")

  const [recherche, setRecherche] = useState("")
  const [filtreStatut, setFiltreStatut] = useState("TOUS")

  const [moisNouveau, setMoisNouveau] = useState(
    maintenant.getMonth() + 1
  )
  const [anneeNouvelle, setAnneeNouvelle] = useState(
    maintenant.getFullYear()
  )

  const [employeId, setEmployeId] = useState("")
  const [prime, setPrime] = useState("0")
  const [indemnite, setIndemnite] = useState("0")
  const [heuresSup, setHeuresSup] = useState("0")
  const [retenue, setRetenue] = useState("0")
  const [avance, setAvance] = useState("0")
  const [observation, setObservation] = useState("")

  const [bulletinSelectionne, setBulletinSelectionne] =
    useState<Bulletin | null>(null)

  const [paiementOuvert, setPaiementOuvert] = useState(false)
  const [montantPaiement, setMontantPaiement] = useState("")
  const [datePaiement, setDatePaiement] = useState(
    new Date().toISOString().slice(0, 10)
  )
  const [modePaiement, setModePaiement] = useState("ESPECES")
  const [referencePaiement, setReferencePaiement] = useState("")
  const [observationPaiement, setObservationPaiement] = useState("")

  const [historiqueOuvert, setHistoriqueOuvert] = useState(false)
  const [bulletinHistorique, setBulletinHistorique] =
    useState<Bulletin | null>(null)

  // ==========================================================
  // EMPLOYÉS
  // ==========================================================

  const employesActifs = useMemo(
    () => personnelCharge.filter((p) => p.statut?.toUpperCase() !== "INACTIF"),
    [personnelCharge]
  )

  const employeSelectionne = employesActifs.find(
    (p) => p.id === employeId
  )

  const nombre = (valeur: string): number => {
    const resultat = Number(valeur || 0)
    return Number.isFinite(resultat) && resultat >= 0
      ? resultat
      : 0
  }

  const calcul = useMemo(() => {
    const base = Number(employeSelectionne?.salaire_base || 0)
    const primes = nombre(prime)
    const indemnites = nombre(indemnite)
    const supplementaires = nombre(heuresSup)
    const retenues = nombre(retenue)
    const avances = nombre(avance)

    return {
      base,
      primes,
      indemnites,
      supplementaires,
      retenues,
      avances,
      net:
        base +
        primes +
        indemnites +
        supplementaires -
        retenues -
        avances,
    }
  }, [
    employeSelectionne,
    prime,
    indemnite,
    heuresSup,
    retenue,
    avance,
  ])

  const deviseEmploye = employeSelectionne?.devise || "CDF"

  // ==========================================================
  // CHARGEMENT DES PÉRIODES
  // ==========================================================

  async function chargerPeriodes() {
    const { data, error } = await supabase
      .from("periodes_paie")
      .select("*")
      .eq("establishment_id", establishmentId)
      .order("annee", { ascending: false })
      .order("mois", { ascending: false })

    if (error) throw error

    const liste = (data || []) as Periode[]

    setPeriodes(liste)

    if (liste.length === 0) {
      setPeriodeId("")
    } else {
      setPeriodeId((ancienneValeur) =>
        liste.some((p) => p.id === ancienneValeur)
          ? ancienneValeur
          : liste[0].id
      )
    }
  }

  // ==========================================================
  // CHARGEMENT DES BULLETINS
  // ==========================================================

  async function chargerBulletins(idPeriode = periodeId) {
    if (!idPeriode) {
      setBulletins([])
      return
    }

    const { data, error } = await supabase
      .from("bulletins_paie")
      .select("*")
      .eq("establishment_id", establishmentId)
      .eq("periode_id", idPeriode)
      .order("created_at", { ascending: false })

    if (error) throw error

    setBulletins((data || []) as Bulletin[])
  }

  // ==========================================================
  // ACTUALISATION GÉNÉRALE
  // ==========================================================

  async function actualiser() {
    setErreur("")
    setChargement(true)

    try {
      const { data: personnelData, error: personnelError } = await supabase
        .from("personnel")
        .select("id, matricule, nom, postnom, prenom, poste, salaire_base, devise, statut")
        .eq("establishment_id", establishmentId)
        .order("nom", { ascending: true })

      if (personnelError) throw personnelError

      const listePersonnel: PersonnelPaie[] = (personnelData || []).map((item) => ({
        id: String(item.id),
        matricule: item.matricule ?? null,
        nom: String(item.nom || ""),
        postnom: item.postnom ?? null,
        prenom: item.prenom ?? null,
        fonction: item.poste ?? null,
        salaire_base: Number(item.salaire_base ?? 0),
        devise: item.devise ?? "CDF",
        statut: item.statut ?? "ACTIF",
      }))

      setPersonnelCharge(listePersonnel)
      await chargerPeriodes()
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Erreur de chargement des périodes."
      )
    } finally {
      setChargement(false)
    }
  }

  useEffect(() => {
    void actualiser()
  }, [establishmentId])

  useEffect(() => {
    if (!periodeId) {
      setBulletins([])
      return
    }

    void chargerBulletins(periodeId).catch((e) => {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger les bulletins."
      )
    })
  }, [periodeId, establishmentId])

  // ==========================================================
  // CRÉATION D'UNE PÉRIODE
  // ==========================================================

  async function creerPeriode() {
    setErreur("")
    setSucces("")
    setEnregistrement(true)

    try {
      const existante = periodes.find(
        (p) =>
          p.mois === moisNouveau &&
          p.annee === anneeNouvelle
      )

      if (existante) {
        setPeriodeId(existante.id)
        setSucces(
          "Cette période existe déjà. Elle a été sélectionnée."
        )
        return
      }

      const dernierJour = new Date(
        anneeNouvelle,
        moisNouveau,
        0
      ).getDate()

      const moisFormate = String(moisNouveau).padStart(2, "0")

      const { data, error } = await supabase
        .from("periodes_paie")
        .insert({
          establishment_id: establishmentId,
          mois: moisNouveau,
          annee: anneeNouvelle,
          date_debut: `${anneeNouvelle}-${moisFormate}-01`,
          date_fin: `${anneeNouvelle}-${moisFormate}-${String(
            dernierJour
          ).padStart(2, "0")}`,
          statut: "OUVERTE",
          observation: null,
        })
        .select()
        .single()

      if (error) throw error

      await chargerPeriodes()
      setPeriodeId(data.id)
      setSucces("Période de paie créée avec succès.")
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de créer la période."
      )
    } finally {
      setEnregistrement(false)
    }
  }

  // ==========================================================
  // CRÉATION D'UN BULLETIN
  // ==========================================================

  async function creerBulletin(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()
    setErreur("")
    setSucces("")

    if (!periodeId) {
      setErreur(
        "Crée ou sélectionne d'abord une période de paie."
      )
      return
    }

    if (!employeSelectionne) {
      setErreur("Sélectionne un employé.")
      return
    }

    if (calcul.net < 0) {
      setErreur(
        "Les retenues et avances dépassent le total de la rémunération."
      )
      return
    }

    if (bulletins.some((b) => b.personnel_id === employeId)) {
      setErreur(
        "Un bulletin existe déjà pour cet employé dans cette période."
      )
      return
    }

    const periodeSelectionnee = periodes.find(
      (p) => p.id === periodeId
    )

    if (!periodeSelectionnee) {
      setErreur("La période sélectionnée est introuvable.")
      return
    }

    if (periodeSelectionnee.statut === "CLOTUREE") {
      setErreur("Cette période est clôturée.")
      return
    }

    setEnregistrement(true)

    try {
      const numero =
        `BUL-${periodeSelectionnee.annee}-` +
        `${String(periodeSelectionnee.mois).padStart(2, "0")}-` +
        `${Date.now().toString().slice(-6)}`

      const { data, error } = await supabase
        .from("bulletins_paie")
        .insert({
          establishment_id: establishmentId,
          periode_id: periodeId,
          personnel_id: employeId,
          numero_bulletin: numero,
          salaire_base: calcul.base,
          total_primes: calcul.primes,
          total_indemnites: calcul.indemnites,
          heures_supplementaires: calcul.supplementaires,
          total_retenues: calcul.retenues,
          total_avances: calcul.avances,
          salaire_net: calcul.net,
          montant_paye: 0,
          solde_restant: calcul.net,
          devise: deviseEmploye,
          statut: "NON_PAYE",
          observation: observation.trim() || null,
        })
        .select()
        .single()

      if (error) throw error

      const lignesBase: LignePaie[] = [
        {
          libelle: "Primes",
          categorie: "PRIME",
          montant: calcul.primes,
        },
        {
          libelle: "Indemnités",
          categorie: "INDEMNITE",
          montant: calcul.indemnites,
        },
        {
          libelle: "Heures supplémentaires",
          categorie: "HEURE_SUPPLEMENTAIRE",
          montant: calcul.supplementaires,
        },
        {
          libelle: "Retenues",
          categorie: "RETENUE",
          montant: calcul.retenues,
        },
        {
          libelle: "Avances",
          categorie: "AVANCE",
          montant: calcul.avances,
        },
      ]

      const lignes = lignesBase.filter(
        (ligne) => ligne.montant > 0
      )

      if (lignes.length > 0) {
        const { error: erreurLignes } = await supabase
          .from("lignes_bulletin_paie")
          .insert(
            lignes.map((ligne) => ({
              bulletin_id: data.id,
              ...ligne,
            }))
          )

        if (erreurLignes) {
          setErreur(
            "Le bulletin a été créé, mais ses détails n'ont pas tous été enregistrés : " +
            erreurLignes.message
          )

          await chargerBulletins()
          return
        }
      }

      setEmployeId("")
      setPrime("0")
      setIndemnite("0")
      setHeuresSup("0")
      setRetenue("0")
      setAvance("0")
      setObservation("")

      setSucces("Bulletin de paie créé avec succès.")

      await chargerBulletins()
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Erreur lors de la création du bulletin."
      )
    } finally {
      setEnregistrement(false)
    }
  }

  // ==========================================================
  // HISTORIQUE DES PAIEMENTS
  // ==========================================================

  async function ouvrirHistorique(bulletin: Bulletin) {
    setBulletinHistorique(bulletin)
    setHistoriqueOuvert(true)
    setErreur("")
    setPaiements([])

    const { data, error } = await supabase
      .from("bulletin_paiements")
      .select("*")
      .eq("bulletin_id", bulletin.id)
      .order("date_paiement", { ascending: false })

    if (error) {
      setErreur(error.message)
      return
    }

    setPaiements((data || []) as Paiement[])
  }

  // ==========================================================
  // ENREGISTREMENT D'UN PAIEMENT
  // ==========================================================

  async function enregistrerPaiement(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()
    setErreur("")
    setSucces("")

    if (!bulletinSelectionne) return

    const montantSaisi = Number(montantPaiement)

    if (!Number.isFinite(montantSaisi) || montantSaisi <= 0) {
      setErreur("Saisis un montant valide.")
      return
    }

    if (
      montantSaisi >
      Number(bulletinSelectionne.solde_restant)
    ) {
      setErreur("Le paiement dépasse le solde restant.")
      return
    }

    setEnregistrement(true)

    try {
      const { error } = await supabase.rpc(
        "enregistrer_paiement_bulletin",
        {
          p_bulletin_id: bulletinSelectionne.id,
          p_montant: montantSaisi,
          p_date_paiement: datePaiement,
          p_mode_paiement: modePaiement,
          p_reference: referencePaiement.trim() || null,
          p_observation: observationPaiement.trim() || null,
        }
      )

      if (error) throw error

      setPaiementOuvert(false)
      setMontantPaiement("")
      setReferencePaiement("")
      setObservationPaiement("")

      setSucces(
        "Paiement enregistré. Le solde du bulletin a été actualisé."
      )

      await chargerBulletins()

      const { data: nouveauBulletin, error: erreurBulletin } =
        await supabase
          .from("bulletins_paie")
          .select("*")
          .eq("id", bulletinSelectionne.id)
          .single()

      if (erreurBulletin) throw erreurBulletin

      if (nouveauBulletin) {
        const bulletinActualise =
          nouveauBulletin as Bulletin

        setBulletinSelectionne(bulletinActualise)

        if (
          historiqueOuvert &&
          bulletinHistorique?.id === bulletinActualise.id
        ) {
          await ouvrirHistorique(bulletinActualise)
        }
      }
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible d'enregistrer le paiement."
      )
    } finally {
      setEnregistrement(false)
    }
  }

  // ==========================================================
  // IMPRESSION D'UN BULLETIN
  // ==========================================================

  function imprimerBulletin(b: Bulletin) {
    const p = personnelCharge.find(
      (personne) => personne.id === b.personnel_id
    )

    const periode = periodes.find(
      (x) => x.id === b.periode_id
    )

    imprimerDocument(
      `Fiche de paie ${b.numero_bulletin}`,
      `
        <h1>FICHE DE PAIE</h1>
        <p><strong>Bulletin :</strong> ${echapperHTML(b.numero_bulletin)}</p>
        <p><strong>Période :</strong> ${
          periode
            ? `${MOIS[periode.mois - 1]} ${periode.annee}`
            : "—"
        }</p>
        <hr>
        <h3>Informations de l'employé</h3>
        <p><strong>Nom :</strong> ${echapperHTML(nomComplet(p))}</p>
        <p><strong>Matricule :</strong> ${echapperHTML(p?.matricule || "—")}</p>
        <p><strong>Fonction :</strong> ${echapperHTML(p?.fonction || "—")}</p>
        <hr>
        <h3>Détail de la rémunération</h3>
        <table>
          <tr><td>Salaire de base</td><td>${montant(b.salaire_base, b.devise)}</td></tr>
          <tr><td>Primes</td><td>${montant(b.total_primes, b.devise)}</td></tr>
          <tr><td>Indemnités</td><td>${montant(b.total_indemnites, b.devise)}</td></tr>
          <tr><td>Heures supplémentaires</td><td>${montant(b.heures_supplementaires, b.devise)}</td></tr>
          <tr><td>Retenues</td><td>− ${montant(b.total_retenues, b.devise)}</td></tr>
          <tr><td>Avances</td><td>− ${montant(b.total_avances, b.devise)}</td></tr>
          <tr><th>SALAIRE NET</th><th>${montant(b.salaire_net, b.devise)}</th></tr>
          <tr><td>Déjà payé</td><td>${montant(b.montant_paye, b.devise)}</td></tr>
          <tr><th>RESTE À PAYER</th><th>${montant(b.solde_restant, b.devise)}</th></tr>
        </table>
        <p><strong>Statut :</strong> ${echapperHTML(b.statut)}</p>
        <p><strong>Observation :</strong> ${echapperHTML(b.observation || "—")}</p>
        <br><br>
        <p>Signature de l'employeur : ____________________</p>
        <p>Signature de l'employé : _____________________</p>
      `
    )
  }

  // ==========================================================
  // IMPRESSION D'UN REÇU
  // ==========================================================

  function imprimerRecu(p: Paiement) {
    const b = bulletins.find(
      (x) => x.id === p.bulletin_id
    )

    const employe = personnelCharge.find(
      (x) => x.id === b?.personnel_id
    )

    imprimerDocument(
      `Reçu de salaire ${p.numero_recu}`,
      `
        <h1>REÇU DE PAIEMENT DE SALAIRE</h1>
        <p><strong>Numéro du reçu :</strong> ${echapperHTML(p.numero_recu)}</p>
        <p><strong>Date :</strong> ${echapperHTML(p.date_paiement)}</p>
        <hr>
        <p><strong>Employé :</strong> ${echapperHTML(nomComplet(employe))}</p>
        <p><strong>Bulletin :</strong> ${echapperHTML(b?.numero_bulletin || "—")}</p>
        <h2>Montant reçu : ${montant(p.montant, p.devise)}</h2>
        <p><strong>Mode de paiement :</strong> ${echapperHTML(p.mode_paiement)}</p>
        <p><strong>Référence :</strong> ${echapperHTML(p.reference || "—")}</p>
        <p><strong>Observation :</strong> ${echapperHTML(p.observation || "—")}</p>
        <br><br>
        <p>Signature du bénéficiaire : ____________________</p>
        <p>Signature du responsable : _____________________</p>
      `
    )
  }

  // ==========================================================
  // IMPRESSION GÉNÉRALE
  // ==========================================================

  function imprimerDocument(
    titre: string,
    contenu: string
  ) {
    const fenetre = window.open(
      "",
      "_blank",
      "width=850,height=700"
    )

    if (!fenetre) {
      setErreur(
        "Autorise les fenêtres pop-up pour imprimer le document."
      )
      return
    }

    fenetre.document.write(`
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8">
        <title>${echapperHTML(titre)}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            color: #222;
            padding: 35px;
          }
          h1 {
            text-align: center;
            color: #8F1D1D;
          }
          h2 {
            color: #8F1D1D;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
          }
          td, th {
            border: 1px solid #ccc;
            padding: 10px;
            text-align: left;
          }
          td:last-child, th:last-child {
            text-align: right;
          }
          th {
            background: #f4e2e2;
          }
          @media print {
            body {
              padding: 10px;
            }
          }
        </style>
      </head>
      <body>${contenu}</body>
      </html>
    `)

    fenetre.document.close()
    fenetre.focus()
    fenetre.print()
  }

  // ==========================================================
  // RECHERCHE ET FILTRES
  // ==========================================================

  const bulletinsFiltres = useMemo(() => {
    const rechercheMin = recherche.trim().toLowerCase()

    return bulletins.filter((b) => {
      const p = personnelCharge.find(
        (x) => x.id === b.personnel_id
      )

      const correspondRecherche =
        !rechercheMin ||
        nomComplet(p).toLowerCase().includes(rechercheMin) ||
        b.numero_bulletin.toLowerCase().includes(rechercheMin)

      const correspondStatut =
        filtreStatut === "TOUS" ||
        b.statut === filtreStatut

      return correspondRecherche && correspondStatut
    })
  }, [bulletins, personnelCharge, recherche, filtreStatut])

  // ==========================================================
  // TOTAUX FINANCIERS
  // ==========================================================

  const totaux = useMemo(() => {
    const cdf = bulletins.filter(
      (b) => b.devise === "CDF"
    )

    const usd = bulletins.filter(
      (b) => b.devise === "USD"
    )

    return {
      effectif: bulletins.length,

      cdfNet: cdf.reduce(
        (s, b) => s + Number(b.salaire_net || 0),
        0
      ),
      cdfPaye: cdf.reduce(
        (s, b) => s + Number(b.montant_paye || 0),
        0
      ),
      cdfReste: cdf.reduce(
        (s, b) => s + Number(b.solde_restant || 0),
        0
      ),

      usdNet: usd.reduce(
        (s, b) => s + Number(b.salaire_net || 0),
        0
      ),
      usdPaye: usd.reduce(
        (s, b) => s + Number(b.montant_paye || 0),
        0
      ),
      usdReste: usd.reduce(
        (s, b) => s + Number(b.solde_restant || 0),
        0
      ),
    }
  }, [bulletins])

  const periodeActive = periodes.find(
    (p) => p.id === periodeId
  )

  // ==========================================================
  // AFFICHAGE
  // ==========================================================

  return (
    <div className="paie-page">
      <style>{`
        .paie-page {
          color: #252525;
          width: 100%;
        }

        .paie-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
          margin-bottom: 22px;
        }

        .paie-header h2 {
          margin: 0;
          color: #8F1D1D;
          font-size: 24px;
        }

        .paie-subtitle {
          color: #777;
          margin: 6px 0 0;
          font-size: 13px;
        }

        .paie-btn {
          border: 0;
          border-radius: 8px;
          padding: 10px 14px;
          cursor: pointer;
          font-weight: 600;
          background: #8F1D1D;
          color: white;
        }

        .paie-btn.secondary {
          background: #eee;
          color: #333;
        }

        .paie-btn:disabled {
          opacity: .55;
          cursor: not-allowed;
        }

        .paie-card {
          background: white;
          border: 1px solid #eee;
          border-radius: 12px;
          padding: 17px;
          margin-bottom: 16px;
          box-shadow: 0 3px 12px #00000008;
        }

        .paie-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
          gap: 12px;
        }

        .paie-stat {
          border-left: 4px solid #8F1D1D;
        }

        .paie-stat small {
          color: #777;
          display: block;
          margin-bottom: 8px;
        }

        .paie-stat strong {
          font-size: 19px;
        }

        .paie-form-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
          gap: 12px;
        }

        .paie-field label {
          display: block;
          font-size: 13px;
          font-weight: 600;
          margin-bottom: 6px;
        }

        .paie-field input,
        .paie-field select,
        .paie-field textarea {
          box-sizing: border-box;
          width: 100%;
          padding: 10px;
          border: 1px solid #ddd;
          border-radius: 7px;
          background: white;
          color: #222;
        }

        .paie-field textarea {
          min-height: 70px;
          resize: vertical;
        }

        .paie-table-wrap {
          overflow-x: auto;
        }

        .paie-table {
          width: 100%;
          border-collapse: collapse;
          min-width: 760px;
        }

        .paie-table th,
        .paie-table td {
          text-align: left;
          padding: 11px 9px;
          border-bottom: 1px solid #eee;
          font-size: 13px;
        }

        .paie-table th {
          color: #666;
          background: #fafafa;
        }

        .paie-status {
          display: inline-block;
          padding: 5px 8px;
          border-radius: 20px;
          font-size: 11px;
          font-weight: 700;
          background: #eee;
        }

        .paie-status.PAYE {
          color: #167342;
          background: #e3f5eb;
        }

        .paie-status.PARTIEL {
          color: #966000;
          background: #fff2d7;
        }

        .paie-status.NON_PAYE {
          color: #9a2828;
          background: #fbe7e7;
        }

        .paie-actions {
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
        }

        .paie-actions button {
          padding: 7px 9px;
          border: 1px solid #ddd;
          border-radius: 6px;
          background: white;
          cursor: pointer;
          font-size: 12px;
        }

        .paie-message {
          padding: 11px 13px;
          border-radius: 8px;
          margin-bottom: 12px;
          font-size: 13px;
        }

        .paie-error {
          background: #fdeaea;
          color: #9a2222;
        }

        .paie-success {
          background: #e8f6ed;
          color: #176b3a;
        }

        .paie-modal-bg {
          position: fixed;
          inset: 0;
          z-index: 1000;
          background: #0008;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 15px;
        }

        .paie-modal {
          width: min(600px, 100%);
          max-height: 90vh;
          overflow: auto;
          background: white;
          border-radius: 13px;
          padding: 20px;
        }

        .paie-modal h3 {
          margin-top: 0;
          color: #8F1D1D;
        }

        .paie-section-title {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
          margin-bottom: 13px;
        }

        @media(max-width: 600px) {
          .paie-header h2 {
            font-size: 20px;
          }

          .paie-card {
            padding: 13px;
          }
        }
      `}</style>

      {/* EN-TÊTE */}

      <div className="paie-header">
        <div>
          <h2>Salaires & fiches de paie</h2>
          <p className="paie-subtitle">
            Gestion des rémunérations, paiements, bulletins et reçus du personnel.
          </p>
        </div>

        <button
          className="paie-btn secondary"
          onClick={onBack}
        >
          ← Retour au personnel
        </button>
      </div>

      {erreur && (
        <div className="paie-message paie-error">
          {erreur}
        </div>
      )}

      {succes && (
        <div className="paie-message paie-success">
          {succes}
        </div>
      )}

      {/* PÉRIODE DE PAIE */}

      <div className="paie-card">
        <div className="paie-section-title">
          <strong>📅 Période de paie</strong>

          <span>
            {periodeActive
              ? `${MOIS[periodeActive.mois - 1]} ${periodeActive.annee}`
              : "Aucune période sélectionnée"}
          </span>
        </div>

        <div className="paie-form-grid">
          <div className="paie-field">
            <label>Période existante</label>

            <select
              value={periodeId}
              onChange={(e) => setPeriodeId(e.target.value)}
            >
              <option value="">
                Sélectionner une période
              </option>

              {periodes.map((p) => (
                <option key={p.id} value={p.id}>
                  {MOIS[p.mois - 1]} {p.annee} — {p.statut}
                </option>
              ))}
            </select>
          </div>

          <div className="paie-field">
            <label>Nouveau mois</label>

            <select
              value={moisNouveau}
              onChange={(e) =>
                setMoisNouveau(Number(e.target.value))
              }
            >
              {MOIS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="paie-field">
            <label>Année</label>

            <input
              type="number"
              min="2020"
              max="2100"
              value={anneeNouvelle}
              onChange={(e) =>
                setAnneeNouvelle(Number(e.target.value))
              }
            />
          </div>

          <div style={{ display: "flex", alignItems: "end" }}>
            <button
              className="paie-btn"
              onClick={() => void creerPeriode()}
              disabled={enregistrement}
            >
              + Créer la période
            </button>
          </div>
        </div>
      </div>

      {periodeId && (
        <>
          {/* STATISTIQUES */}

          <div className="paie-grid">
            <div className="paie-card paie-stat">
              <small>Bulletins créés</small>
              <strong>{totaux.effectif}</strong>
            </div>

            <div className="paie-card paie-stat">
              <small>Total net à payer — CDF</small>
              <strong>{montant(totaux.cdfNet, "CDF")}</strong>
            </div>

            <div className="paie-card paie-stat">
              <small>Déjà payé — CDF</small>
              <strong>{montant(totaux.cdfPaye, "CDF")}</strong>
            </div>

            <div className="paie-card paie-stat">
              <small>Solde restant — CDF</small>
              <strong>{montant(totaux.cdfReste, "CDF")}</strong>
            </div>

            <div className="paie-card paie-stat">
              <small>Total net à payer — USD</small>
              <strong>{montant(totaux.usdNet, "USD")}</strong>
            </div>

            <div className="paie-card paie-stat">
              <small>Déjà payé — USD</small>
              <strong>{montant(totaux.usdPaye, "USD")}</strong>
            </div>

            <div className="paie-card paie-stat">
              <small>Solde restant — USD</small>
              <strong>{montant(totaux.usdReste, "USD")}</strong>
            </div>
          </div>

          {/* CRÉATION BULLETIN */}

          <div className="paie-card">
            <div className="paie-section-title">
              <strong>➕ Créer un bulletin de paie</strong>
            </div>

            {periodeActive?.statut === "CLOTUREE" ? (
              <div className="paie-message paie-error">
                Cette période est clôturée. La création de nouveaux bulletins est désactivée.
              </div>
            ) : (
              <form onSubmit={creerBulletin}>
                <div className="paie-form-grid">
                  <div className="paie-field">
                    <label>Employé *</label>

                    <select
                      required
                      value={employeId}
                      onChange={(e) =>
                        setEmployeId(e.target.value)
                      }
                    >
                      <option value="">
                        Choisir un employé
                      </option>

                      {employesActifs.map((p) => (
                        <option key={p.id} value={p.id}>
                          {nomComplet(p)} — {p.matricule || "Sans matricule"}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="paie-field">
                    <label>Salaire de base</label>

                    <input
                      readOnly
                      value={
                        employeSelectionne
                          ? montant(calcul.base, deviseEmploye)
                          : ""
                      }
                    />
                  </div>

                  <div className="paie-field">
                    <label>Primes ({deviseEmploye})</label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={prime}
                      onChange={(e) => setPrime(e.target.value)}
                    />
                  </div>

                  <div className="paie-field">
                    <label>Indemnités ({deviseEmploye})</label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={indemnite}
                      onChange={(e) => setIndemnite(e.target.value)}
                    />
                  </div>

                  <div className="paie-field">
                    <label>Heures supplémentaires ({deviseEmploye})</label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={heuresSup}
                      onChange={(e) => setHeuresSup(e.target.value)}
                    />
                  </div>

                  <div className="paie-field">
                    <label>Retenues ({deviseEmploye})</label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={retenue}
                      onChange={(e) => setRetenue(e.target.value)}
                    />
                  </div>

                  <div className="paie-field">
                    <label>Avances ({deviseEmploye})</label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={avance}
                      onChange={(e) => setAvance(e.target.value)}
                    />
                  </div>

                  <div className="paie-field">
                    <label>Observation</label>

                    <input
                      value={observation}
                      onChange={(e) =>
                        setObservation(e.target.value)
                      }
                      placeholder="Observation facultative"
                    />
                  </div>
                </div>

                <div
                  className="paie-card"
                  style={{
                    background: "#faf6f6",
                    marginTop: 15,
                  }}
                >
                  <strong>Salaire net calculé : </strong>

                  <strong
                    style={{
                      color: "#8F1D1D",
                      fontSize: 20,
                    }}
                  >
                    {montant(calcul.net, deviseEmploye)}
                  </strong>
                </div>

                <button
                  className="paie-btn"
                  type="submit"
                  disabled={
                    enregistrement ||
                    !employeId ||
                    calcul.net < 0
                  }
                >
                  {enregistrement
                    ? "Enregistrement..."
                    : "Créer le bulletin"}
                </button>
              </form>
            )}
          </div>

          {/* LISTE DES BULLETINS */}

          <div className="paie-card">
            <div className="paie-section-title">
              <strong>📋 Bulletins de la période</strong>

              <button
                className="paie-btn secondary"
                onClick={() =>
                  void chargerBulletins().catch((e) =>
                    setErreur(
                      e instanceof Error
                        ? e.message
                        : "Erreur d'actualisation."
                    )
                  )
                }
              >
                Actualiser
              </button>
            </div>

            <div
              className="paie-form-grid"
              style={{ marginBottom: 15 }}
            >
              <div className="paie-field">
                <label>Rechercher un employé ou un bulletin</label>

                <input
                  value={recherche}
                  onChange={(e) =>
                    setRecherche(e.target.value)
                  }
                  placeholder="Nom, matricule ou numéro..."
                />
              </div>

              <div className="paie-field">
                <label>Filtrer par statut</label>

                <select
                  value={filtreStatut}
                  onChange={(e) =>
                    setFiltreStatut(e.target.value)
                  }
                >
                  <option value="TOUS">Tous les statuts</option>
                  <option value="NON_PAYE">Non payé</option>
                  <option value="PARTIEL">Partiellement payé</option>
                  <option value="PAYE">Payé</option>
                </select>
              </div>
            </div>

            {chargement ? (
              <p>Chargement des données...</p>
            ) : bulletinsFiltres.length === 0 ? (
              <p>Aucun bulletin trouvé pour cette période.</p>
            ) : (
              <div className="paie-table-wrap">
                <table className="paie-table">
                  <thead>
                    <tr>
                      <th>Employé</th>
                      <th>N° bulletin</th>
                      <th>Salaire net</th>
                      <th>Payé</th>
                      <th>Solde</th>
                      <th>Statut</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {bulletinsFiltres.map((b) => {
                      const p = personnelCharge.find(
                        (x) => x.id === b.personnel_id
                      )

                      return (
                        <tr key={b.id}>
                          <td>
                            <strong>{nomComplet(p)}</strong>
                            <br />
                            <small>
                              {p?.matricule || "Sans matricule"}
                            </small>
                          </td>

                          <td>{b.numero_bulletin}</td>

                          <td>
                            {montant(b.salaire_net, b.devise)}
                          </td>

                          <td>
                            {montant(b.montant_paye, b.devise)}
                          </td>

                          <td>
                            {montant(b.solde_restant, b.devise)}
                          </td>

                          <td>
                            <span
                              className={`paie-status ${b.statut}`}
                            >
                              {b.statut}
                            </span>
                          </td>

                          <td>
                            <div className="paie-actions">
                              <button
                                onClick={() =>
                                  imprimerBulletin(b)
                                }
                              >
                                Imprimer
                              </button>

                              <button
                                onClick={() => {
                                  setBulletinSelectionne(b)
                                  setMontantPaiement("")
                                  setPaiementOuvert(true)
                                }}
                                disabled={
                                  Number(b.solde_restant) <= 0
                                }
                              >
                                Payer
                              </button>

                              <button
                                onClick={() =>
                                  void ouvrirHistorique(b)
                                }
                              >
                                Historique
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* MODAL PAIEMENT */}

      {paiementOuvert && bulletinSelectionne && (
        <div
          className="paie-modal-bg"
          onClick={() => setPaiementOuvert(false)}
        >
          <div
            className="paie-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Enregistrer un paiement</h3>

            <p>
              Solde restant :{" "}
              <strong>
                {montant(
                  bulletinSelectionne.solde_restant,
                  bulletinSelectionne.devise
                )}
              </strong>
            </p>

            <form onSubmit={enregistrerPaiement}>
              <div className="paie-form-grid">
                <div className="paie-field">
                  <label>
                    Montant payé ({bulletinSelectionne.devise}) *
                  </label>

                  <input
                    type="number"
                    min="0.01"
                    max={bulletinSelectionne.solde_restant}
                    step="0.01"
                    required
                    value={montantPaiement}
                    onChange={(e) =>
                      setMontantPaiement(e.target.value)
                    }
                  />
                </div>

                <div className="paie-field">
                  <label>Date du paiement *</label>

                  <input
                    type="date"
                    required
                    value={datePaiement}
                    onChange={(e) =>
                      setDatePaiement(e.target.value)
                    }
                  />
                </div>

                <div className="paie-field">
                  <label>Mode de paiement</label>

                  <select
                    value={modePaiement}
                    onChange={(e) =>
                      setModePaiement(e.target.value)
                    }
                  >
                    <option value="ESPECES">Espèces</option>
                    <option value="MOBILE_MONEY">Mobile Money</option>
                    <option value="BANQUE">Virement bancaire</option>
                    <option value="CHEQUE">Chèque</option>
                    <option value="AUTRE">Autre</option>
                  </select>
                </div>

                <div className="paie-field">
                  <label>Référence</label>

                  <input
                    value={referencePaiement}
                    onChange={(e) =>
                      setReferencePaiement(e.target.value)
                    }
                    placeholder="Référence de transaction"
                  />
                </div>

                <div className="paie-field">
                  <label>Observation</label>

                  <textarea
                    value={observationPaiement}
                    onChange={(e) =>
                      setObservationPaiement(e.target.value)
                    }
                  />
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: 8,
                  marginTop: 15,
                  flexWrap: "wrap",
                }}
              >
                <button
                  className="paie-btn"
                  type="submit"
                  disabled={enregistrement}
                >
                  {enregistrement
                    ? "Enregistrement..."
                    : "Confirmer le paiement"}
                </button>

                <button
                  className="paie-btn secondary"
                  type="button"
                  onClick={() => setPaiementOuvert(false)}
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL HISTORIQUE */}

      {historiqueOuvert && bulletinHistorique && (
        <div
          className="paie-modal-bg"
          onClick={() => setHistoriqueOuvert(false)}
        >
          <div
            className="paie-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Historique des paiements</h3>

            <p>
              {nomComplet(
                personnelCharge.find(
                  (p) =>
                    p.id === bulletinHistorique.personnel_id
                )
              )}
            </p>

            {paiements.length === 0 ? (
              <p>
                Aucun paiement enregistré pour ce bulletin.
              </p>
            ) : (
              <div className="paie-table-wrap">
                <table className="paie-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Reçu</th>
                      <th>Montant</th>
                      <th>Mode</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {paiements.map((p) => (
                      <tr key={p.id}>
                        <td>{p.date_paiement}</td>
                        <td>{p.numero_recu}</td>
                        <td>
                          {montant(p.montant, p.devise)}
                        </td>
                        <td>{p.mode_paiement}</td>
                        <td>
                          <button
                            onClick={() => imprimerRecu(p)}
                          >
                            Imprimer reçu
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <button
              className="paie-btn secondary"
              style={{ marginTop: 15 }}
              onClick={() => setHistoriqueOuvert(false)}
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
