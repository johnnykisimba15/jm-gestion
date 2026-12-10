
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react"
import { supabase } from "./lib/supabaseClient"

interface Props {
  establishmentId: string
  onBack: () => void
}

interface Succursale {
  id: string
  establishment_id: string
  nom: string
  code: string | null
  ville: string | null
  adresse: string | null
  telephone: string | null
  email: string | null
  responsable: string | null
  description: string | null
  actif: boolean
}

interface SiteScolaire {
  id: string
  establishment_id: string
  nom: string
  code: string
  prefixe_matricule: string
  adresse: string | null
  telephone: string | null
  est_principal: boolean
  actif: boolean
}

interface Parametres {
  establishment_id: string
  devise_principale: string
  devise_secondaire: string
  taux_change: number | null
  fuseau_horaire: string
  format_date: string
  langue: string
  theme: string
  couleur_primaire: string
  notifications_email: boolean
  notifications_systeme: boolean
  confirmation_suppression: boolean
  session_timeout: number
  mode_maintenance: boolean
}

interface Mouvement {
  id: string
  establishment_id: string
  succursale_id: string
  type: string
  montant: number
  devise: string
  libelle: string | null
  date_mouvement: string
}

type Onglet = "succursales" | "sites" | "parametres" | "finances"

const parametresDefaut = (establishmentId: string): Parametres => ({
  establishment_id: establishmentId,
  devise_principale: "USD",
  devise_secondaire: "CDF",
  taux_change: null,
  fuseau_horaire: "Africa/Lubumbashi",
  format_date: "DD/MM/YYYY",
  langue: "fr",
  theme: "clair",
  couleur_primaire: "#2563eb",
  notifications_email: true,
  notifications_systeme: true,
  confirmation_suppression: true,
  session_timeout: 60,
  mode_maintenance: false,
})

const styles: Record<string, CSSProperties> = {
  page: {
    padding: "24px",
    background: "#f8fafc",
    minHeight: "100%",
    color: "#172033",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 16,
    marginBottom: 24,
  },
  title: { fontSize: 25, fontWeight: 800, margin: 0 },
  subtitle: { color: "#64748b", fontSize: 13, marginTop: 6 },
  button: {
    border: "1px solid #dbe3ef",
    borderRadius: 9,
    padding: "10px 14px",
    background: "#fff",
    color: "#334155",
    cursor: "pointer",
    fontWeight: 600,
  },
  primary: {
    border: 0,
    borderRadius: 9,
    padding: "11px 16px",
    background: "#2563eb",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 700,
  },
  danger: {
    border: "1px solid #fecaca",
    borderRadius: 8,
    padding: "8px 11px",
    background: "#fff1f2",
    color: "#be123c",
    cursor: "pointer",
    fontWeight: 600,
  },
  tabs: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 20,
  },
  tab: {
    padding: "11px 15px",
    border: "1px solid #e2e8f0",
    borderRadius: 9,
    background: "#fff",
    color: "#475569",
    cursor: "pointer",
    fontWeight: 600,
  },
  activeTab: {
    padding: "11px 15px",
    border: "1px solid #2563eb",
    borderRadius: 9,
    background: "#eff6ff",
    color: "#1d4ed8",
    cursor: "pointer",
    fontWeight: 700,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 14,
    marginBottom: 20,
  },
  stat: {
    background: "#fff",
    border: "1px solid #e5eaf2",
    borderRadius: 13,
    padding: 18,
  },
  statLabel: { color: "#64748b", fontSize: 13 },
  statValue: { fontSize: 25, fontWeight: 800, marginTop: 7 },
  card: {
    background: "#fff",
    border: "1px solid #e5eaf2",
    borderRadius: 13,
    padding: 20,
    marginBottom: 18,
  },
  cardTitle: { fontSize: 17, fontWeight: 750, margin: "0 0 16px" },
  tableWrap: { overflowX: "auto", width: "100%" },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 650,
    fontSize: 13,
  },
  th: {
    textAlign: "left",
    padding: 12,
    background: "#f8fafc",
    color: "#64748b",
    borderBottom: "1px solid #e2e8f0",
    whiteSpace: "nowrap",
  },
  td: {
    padding: 12,
    borderBottom: "1px solid #edf0f5",
    verticalAlign: "middle",
  },
  inputGroup: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    minWidth: 0,
  },
  label: { fontSize: 13, color: "#475569", fontWeight: 650 },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "11px 12px",
    border: "1px solid #dbe3ef",
    borderRadius: 8,
    background: "#fff",
    color: "#172033",
    outlineColor: "#2563eb",
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: 14,
  },
  checkbox: {
    display: "flex",
    alignItems: "center",
    gap: 9,
    color: "#475569",
    fontSize: 13,
    marginTop: 12,
  },
  badge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: 20,
    background: "#dcfce7",
    color: "#166534",
    fontSize: 11,
    fontWeight: 700,
  },
  inactiveBadge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: 20,
    background: "#f1f5f9",
    color: "#64748b",
    fontSize: 11,
    fontWeight: 700,
  },
  modalOverlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(15, 23, 42, .55)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
    zIndex: 1000,
  },
  modal: {
    background: "#fff",
    borderRadius: 15,
    padding: 23,
    width: "100%",
    maxWidth: 650,
    maxHeight: "90vh",
    overflowY: "auto",
    boxShadow: "0 20px 60px rgba(0,0,0,.2)",
  },
  message: {
    padding: 13,
    borderRadius: 9,
    marginBottom: 15,
    fontSize: 13,
  },
}

const champ = (
  label: string,
  value: string,
  onChange: (value: string) => void,
  placeholder = "",
  required = false
) => (
  <div style={styles.inputGroup}>
    <label style={styles.label}>{label}</label>
    <input
      style={styles.input}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      required={required}
    />
  </div>
)

export default function OptionsSuccursale({
  establishmentId,
  onBack,
}: Props) {
  const [onglet, setOnglet] = useState<Onglet>("succursales")
  const [succursales, setSuccursales] = useState<Succursale[]>([])
  const [sites, setSites] = useState<SiteScolaire[]>([])
  const [mouvements, setMouvements] = useState<Mouvement[]>([])
  const [parametres, setParametres] = useState<Parametres>(
    parametresDefaut(establishmentId)
  )

  const [chargement, setChargement] = useState(true)
  const [enregistrement, setEnregistrement] = useState(false)
  const [erreur, setErreur] = useState("")
  const [succes, setSucces] = useState("")

  const [modalSuccursale, setModalSuccursale] = useState(false)
  const [modalSite, setModalSite] = useState(false)
  const [editionSuccursale, setEditionSuccursale] =
    useState<Succursale | null>(null)
  const [editionSite, setEditionSite] = useState<SiteScolaire | null>(null)

  const [formSuccursale, setFormSuccursale] = useState({
    nom: "",
    code: "",
    ville: "",
    adresse: "",
    telephone: "",
    email: "",
    responsable: "",
    description: "",
  })

  const [formSite, setFormSite] = useState({
    nom: "",
    code: "",
    prefixe_matricule: "",
    adresse: "",
    telephone: "",
    est_principal: false,
  })

  const [formMouvement, setFormMouvement] = useState({
    succursale_id: "",
    type: "vente",
    montant: "",
    devise: "USD",
    libelle: "",
    date_mouvement: new Date().toISOString().slice(0, 10),
  })

  const [filtreMouvement, setFiltreMouvement] = useState("tous")

  const afficherSucces = (message: string) => {
    setSucces(message)
    setErreur("")
  }

  const afficherErreur = (message: string) => {
    setErreur(message)
    setSucces("")
  }

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) return

    setChargement(true)
    setErreur("")

    try {
      const [succursalesResult, sitesResult, parametresResult, mouvementsResult] =
        await Promise.all([
          supabase
            .from("succursales")
            .select("*")
            .eq("establishment_id", establishmentId)
            .order("created_at", { ascending: false }),

          supabase
            .from("sites_scolaires")
            .select("*")
            .eq("establishment_id", establishmentId)
            .order("created_at", { ascending: true }),

          supabase
            .from("parametres_etablissement")
            .select("*")
            .eq("establishment_id", establishmentId)
            .maybeSingle(),

          supabase
            .from("succursales_mouvements")
            .select("*")
            .eq("establishment_id", establishmentId)
            .order("date_mouvement", { ascending: false }),
        ])

      if (succursalesResult.error) throw succursalesResult.error
      if (sitesResult.error) throw sitesResult.error
      if (parametresResult.error) throw parametresResult.error
      if (mouvementsResult.error) throw mouvementsResult.error

      setSuccursales((succursalesResult.data || []) as Succursale[])
      setSites((sitesResult.data || []) as SiteScolaire[])
      setMouvements((mouvementsResult.data || []) as Mouvement[])

      if (parametresResult.data) {
        setParametres(parametresResult.data as Parametres)
      } else {
        setParametres(parametresDefaut(establishmentId))
      }
    } catch (error) {
      console.error("Erreur chargement options succursale :", error)
      afficherErreur(
        error instanceof Error
          ? error.message
          : "Impossible de charger les données."
      )
    } finally {
      setChargement(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void chargerDonnees()
  }, [chargerDonnees])

  const statistiques = useMemo(() => {
    const succursalesActives = succursales.filter((s) => s.actif).length
    const sitesActifs = sites.filter((s) => s.actif).length
    const totalMouvements = mouvements.length
    const totalFinancier = mouvements.reduce(
      (total, mouvement) => total + Number(mouvement.montant || 0),
      0
    )

    return {
      succursalesActives,
      sitesActifs,
      totalMouvements,
      totalFinancier,
    }
  }, [succursales, sites, mouvements])

  const ouvrirNouvelleSuccursale = () => {
    setEditionSuccursale(null)
    setFormSuccursale({
      nom: "",
      code: "",
      ville: "",
      adresse: "",
      telephone: "",
      email: "",
      responsable: "",
      description: "",
    })
    setModalSuccursale(true)
  }

  const ouvrirEditionSuccursale = (item: Succursale) => {
    setEditionSuccursale(item)
    setFormSuccursale({
      nom: item.nom || "",
      code: item.code || "",
      ville: item.ville || "",
      adresse: item.adresse || "",
      telephone: item.telephone || "",
      email: item.email || "",
      responsable: item.responsable || "",
      description: item.description || "",
    })
    setModalSuccursale(true)
  }

  const enregistrerSuccursale = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setEnregistrement(true)
    setErreur("")
    setSucces("")

    try {
      const donnees = {
        establishment_id: establishmentId,
        nom: formSuccursale.nom.trim(),
        code: formSuccursale.code.trim() || null,
        ville: formSuccursale.ville.trim() || null,
        adresse: formSuccursale.adresse.trim() || null,
        telephone: formSuccursale.telephone.trim() || null,
        email: formSuccursale.email.trim() || null,
        responsable: formSuccursale.responsable.trim() || null,
        description: formSuccursale.description.trim() || null,
      }

      const resultat = editionSuccursale
        ? await supabase
            .from("succursales")
            .update(donnees)
            .eq("id", editionSuccursale.id)
            .eq("establishment_id", establishmentId)
        : await supabase.from("succursales").insert(donnees)

      if (resultat.error) throw resultat.error

      setModalSuccursale(false)
      afficherSucces(
        editionSuccursale
          ? "Succursale modifiée avec succès."
          : "Succursale créée avec succès."
      )
      await chargerDonnees()
    } catch (error) {
      console.error(error)
      afficherErreur(
        error instanceof Error ? error.message : "Erreur d'enregistrement."
      )
    } finally {
      setEnregistrement(false)
    }
  }

  const changerStatutSuccursale = async (item: Succursale) => {
    const confirmation = window.confirm(
      `${item.actif ? "Désactiver" : "Activer"} la succursale « ${item.nom} » ?`
    )
    if (!confirmation) return

    try {
      const { error } = await supabase
        .from("succursales")
        .update({ actif: !item.actif })
        .eq("id", item.id)
        .eq("establishment_id", establishmentId)

      if (error) throw error

      afficherSucces("Statut de la succursale mis à jour.")
      await chargerDonnees()
    } catch (error) {
      afficherErreur(
        error instanceof Error ? error.message : "Modification impossible."
      )
    }
  }

  const ouvrirNouveauSite = () => {
    setEditionSite(null)
    setFormSite({
      nom: "",
      code: "",
      prefixe_matricule: "",
      adresse: "",
      telephone: "",
      est_principal: sites.length === 0,
    })
    setModalSite(true)
  }

  const ouvrirEditionSite = (item: SiteScolaire) => {
    setEditionSite(item)
    setFormSite({
      nom: item.nom,
      code: item.code,
      prefixe_matricule: item.prefixe_matricule,
      adresse: item.adresse || "",
      telephone: item.telephone || "",
      est_principal: item.est_principal,
    })
    setModalSite(true)
  }

  const enregistrerSite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setEnregistrement(true)

    try {
      if (formSite.est_principal) {
        const { error: principalError } = await supabase
          .from("sites_scolaires")
          .update({ est_principal: false })
          .eq("establishment_id", establishmentId)

        if (principalError) throw principalError
      }

      const donnees = {
        establishment_id: establishmentId,
        nom: formSite.nom.trim(),
        code: formSite.code.trim(),
        prefixe_matricule: formSite.prefixe_matricule.trim(),
        adresse: formSite.adresse.trim() || null,
        telephone: formSite.telephone.trim() || null,
        est_principal: formSite.est_principal,
      }

      const resultat = editionSite
        ? await supabase
            .from("sites_scolaires")
            .update(donnees)
            .eq("id", editionSite.id)
            .eq("establishment_id", establishmentId)
        : await supabase.from("sites_scolaires").insert(donnees)

      if (resultat.error) throw resultat.error

      setModalSite(false)
      afficherSucces(
        editionSite
          ? "Site scolaire modifié."
          : "Site scolaire créé."
      )
      await chargerDonnees()
    } catch (error) {
      afficherErreur(
        error instanceof Error ? error.message : "Erreur d'enregistrement."
      )
    } finally {
      setEnregistrement(false)
    }
  }

  const changerStatutSite = async (item: SiteScolaire) => {
    if (item.est_principal && item.actif) {
      afficherErreur(
        "Le site principal actif ne peut pas être désactivé."
      )
      return
    }

    if (!window.confirm(
      `${item.actif ? "Désactiver" : "Activer"} le site « ${item.nom} » ?`
    )) return

    try {
      const { error } = await supabase
        .from("sites_scolaires")
        .update({ actif: !item.actif })
        .eq("id", item.id)
        .eq("establishment_id", establishmentId)

      if (error) throw error

      afficherSucces("Statut du site mis à jour.")
      await chargerDonnees()
    } catch (error) {
      afficherErreur(
        error instanceof Error ? error.message : "Modification impossible."
      )
    }
  }

  const enregistrerParametres = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setEnregistrement(true)

    try {
      const donnees = {
        ...parametres,
        establishment_id: establishmentId,
        taux_change:
          parametres.taux_change === null ||
          Number.isNaN(Number(parametres.taux_change))
            ? null
            : Number(parametres.taux_change),
        session_timeout: Number(parametres.session_timeout),
        updated_at: new Date().toISOString(),
      }

      const { error } = await supabase
        .from("parametres_etablissement")
        .upsert(donnees, { onConflict: "establishment_id" })

      if (error) throw error

      afficherSucces("Paramètres enregistrés avec succès.")
      await chargerDonnees()
    } catch (error) {
      afficherErreur(
        error instanceof Error ? error.message : "Erreur de sauvegarde."
      )
    } finally {
      setEnregistrement(false)
    }
  }

  const enregistrerMouvement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setEnregistrement(true)

    try {
      const montant = Number(formMouvement.montant)

      if (!Number.isFinite(montant) || montant <= 0) {
        throw new Error("Le montant doit être supérieur à zéro.")
      }

      const succursale = succursales.find(
        (item) =>
          item.id === formMouvement.succursale_id &&
          item.actif
      )

      if (!succursale) {
        throw new Error("Choisissez une succursale active.")
      }

      const { error } = await supabase
        .from("succursales_mouvements")
        .insert({
          establishment_id: establishmentId,
          succursale_id: succursale.id,
          type: formMouvement.type,
          montant,
          devise: formMouvement.devise,
          libelle: formMouvement.libelle.trim() || null,
          date_mouvement: formMouvement.date_mouvement,
        })

      if (error) throw error

      setFormMouvement((ancien) => ({
        ...ancien,
        montant: "",
        libelle: "",
      }))

      afficherSucces("Mouvement financier enregistré.")
      await chargerDonnees()
    } catch (error) {
      afficherErreur(
        error instanceof Error ? error.message : "Erreur d'enregistrement."
      )
    } finally {
      setEnregistrement(false)
    }
  }

  const formatMontant = (montant: number, devise: string) =>
    `${Number(montant || 0).toLocaleString("fr-FR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} ${devise}`

  const nomSuccursale = (id: string) =>
    succursales.find((item) => item.id === id)?.nom || "Succursale inconnue"

  const mouvementsFiltres = mouvements.filter(
    (item) =>
      filtreMouvement === "tous" || item.type === filtreMouvement
  )

  const modifierParametre = <K extends keyof Parametres>(
    cle: K,
    valeur: Parametres[K]
  ) => {
    setParametres((ancien) => ({ ...ancien, [cle]: valeur }))
  }

  if (chargement) {
    return (
      <div style={styles.page}>
        <p>Chargement des options de votre établissement...</p>
      </div>
    )
  }

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>⚙️ Options par succursale</h1>
          <p style={styles.subtitle}>
            Gérez vos succursales, sites scolaires, paramètres et finances.
          </p>
        </div>

        <button style={styles.button} onClick={onBack}>
          ← Retour
        </button>
      </div>

      {erreur && (
        <div style={{
          ...styles.message,
          background: "#fff1f2",
          color: "#be123c",
        }}>
          {erreur}
        </div>
      )}

      {succes && (
        <div style={{
          ...styles.message,
          background: "#dcfce7",
          color: "#166534",
        }}>
          {succes}
        </div>
      )}

      <div style={styles.grid}>
        <div style={styles.stat}>
          <div style={styles.statLabel}>Succursales actives</div>
          <div style={styles.statValue}>{statistiques.succursalesActives}</div>
        </div>
        <div style={styles.stat}>
          <div style={styles.statLabel}>Sites scolaires actifs</div>
          <div style={styles.statValue}>{statistiques.sitesActifs}</div>
        </div>
        <div style={styles.stat}>
          <div style={styles.statLabel}>Mouvements enregistrés</div>
          <div style={styles.statValue}>{statistiques.totalMouvements}</div>
        </div>
        <div style={styles.stat}>
          <div style={styles.statLabel}>Mouvements cumulés</div>
          <div style={styles.statValue}>
            {statistiques.totalFinancier.toLocaleString("fr-FR", {
              maximumFractionDigits: 2,
            })}
          </div>
          <small style={{ color: "#64748b" }}>
            Devises mélangées : total indicatif uniquement
          </small>
        </div>
      </div>

      <div style={styles.tabs}>
        {([
          ["succursales", "🏢 Succursales"],
          ["sites", "🏫 Sites scolaires"],
          ["parametres", "⚙️ Paramètres"],
          ["finances", "💰 Mouvements financiers"],
        ] as [Onglet, string][]).map(([id, label]) => (
          <button
            key={id}
            style={onglet === id ? styles.activeTab : styles.tab}
            onClick={() => setOnglet(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {onglet === "succursales" && (
        <>
          <div style={styles.card}>
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
            }}>
              <div>
                <h2 style={styles.cardTitle}>Gestion des succursales</h2>
                <p style={styles.subtitle}>
                  Créez et gérez les différentes succursales de votre établissement.
                </p>
              </div>
              <button style={styles.primary} onClick={ouvrirNouvelleSuccursale}>
                + Nouvelle succursale
              </button>
            </div>
          </div>

          <div style={styles.card}>
            {succursales.length === 0 ? (
              <p style={{ color: "#64748b" }}>
                Aucune succursale enregistrée pour cet établissement.
              </p>
            ) : (
              <div style={styles.tableWrap}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>Nom</th>
                      <th style={styles.th}>Code</th>
                      <th style={styles.th}>Ville</th>
                      <th style={styles.th}>Responsable</th>
                      <th style={styles.th}>Contact</th>
                      <th style={styles.th}>Statut</th>
                      <th style={styles.th}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {succursales.map((item) => (
                      <tr key={item.id}>
                        <td style={styles.td}>
                          <strong>{item.nom}</strong>
                        </td>
                        <td style={styles.td}>{item.code || "—"}</td>
                        <td style={styles.td}>{item.ville || "—"}</td>
                        <td style={styles.td}>{item.responsable || "—"}</td>
                        <td style={styles.td}>
                          {item.telephone || item.email || "—"}
                        </td>
                        <td style={styles.td}>
                          <span style={item.actif ? styles.badge : styles.inactiveBadge}>
                            {item.actif ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td style={styles.td}>
                          <div style={{ display: "flex", gap: 6 }}>
                            <button
                              style={styles.button}
                              onClick={() => ouvrirEditionSuccursale(item)}
                            >
                              Modifier
                            </button>
                            <button
                              style={styles.button}
                              onClick={() => void changerStatutSuccursale(item)}
                            >
                              {item.actif ? "Désactiver" : "Activer"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {onglet === "sites" && (
        <>
          <div style={styles.card}>
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
            }}>
              <div>
                <h2 style={styles.cardTitle}>Sites scolaires</h2>
                <p style={styles.subtitle}>
                  Configurez les sites, leurs codes et leurs préfixes de matricule.
                </p>
              </div>
              <button style={styles.primary} onClick={ouvrirNouveauSite}>
                + Nouveau site
              </button>
            </div>
          </div>

          <div style={styles.card}>
            {sites.length === 0 ? (
              <p style={{ color: "#64748b" }}>
                Aucun site scolaire enregistré.
              </p>
            ) : (
              <div style={styles.tableWrap}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>Nom</th>
                      <th style={styles.th}>Code</th>
                      <th style={styles.th}>Préfixe matricule</th>
                      <th style={styles.th}>Type</th>
                      <th style={styles.th}>Statut</th>
                      <th style={styles.th}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sites.map((item) => (
                      <tr key={item.id}>
                        <td style={styles.td}>
                          <strong>{item.nom}</strong>
                        </td>
                        <td style={styles.td}>{item.code}</td>
                        <td style={styles.td}>{item.prefixe_matricule}</td>
                        <td style={styles.td}>
                          {item.est_principal ? "Siège principal" : "Site secondaire"}
                        </td>
                        <td style={styles.td}>
                          <span style={item.actif ? styles.badge : styles.inactiveBadge}>
                            {item.actif ? "Actif" : "Inactif"}
                          </span>
                        </td>
                        <td style={styles.td}>
                          <div style={{ display: "flex", gap: 6 }}>
                            <button
                              style={styles.button}
                              onClick={() => ouvrirEditionSite(item)}
                            >
                              Modifier
                            </button>
                            <button
                              style={styles.button}
                              onClick={() => void changerStatutSite(item)}
                            >
                              {item.actif ? "Désactiver" : "Activer"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {onglet === "parametres" && (
        <form onSubmit={enregistrerParametres}>
          <div style={styles.card}>
            <h2 style={styles.cardTitle}>Paramètres généraux</h2>
            <div style={styles.formGrid}>
              <div style={styles.inputGroup}>
                <label style={styles.label}>Devise principale</label>
                <select
                  style={styles.input}
                  value={parametres.devise_principale}
                  onChange={(e) => modifierParametre("devise_principale", e.target.value)}
                >
                  <option value="USD">USD - Dollar américain</option>
                  <option value="CDF">CDF - Franc congolais</option>
                  <option value="EUR">EUR - Euro</option>
                </select>
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>Devise secondaire</label>
                <select
                  style={styles.input}
                  value={parametres.devise_secondaire}
                  onChange={(e) => modifierParametre("devise_secondaire", e.target.value)}
                >
                  <option value="CDF">CDF - Franc congolais</option>
                  <option value="USD">USD - Dollar américain</option>
                  <option value="EUR">EUR - Euro</option>
                </select>
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>Taux de change</label>
                <input
                  style={styles.input}
                  type="number"
                  min="0"
                  step="0.0001"
                  value={parametres.taux_change ?? ""}
                  onChange={(e) =>
                    modifierParametre(
                      "taux_change",
                      e.target.value === "" ? null : Number(e.target.value)
                    )
                  }
                  placeholder="Ex. 2850"
                />
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>Fuseau horaire</label>
                <select
                  style={styles.input}
                  value={parametres.fuseau_horaire}
                  onChange={(e) => modifierParametre("fuseau_horaire", e.target.value)}
                >
                  <option value="Africa/Lubumbashi">Africa/Lubumbashi</option>
                  <option value="Africa/Kinshasa">Africa/Kinshasa</option>
                  <option value="UTC">UTC</option>
                </select>
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>Format de date</label>
                <select
                  style={styles.input}
                  value={parametres.format_date}
                  onChange={(e) => modifierParametre("format_date", e.target.value)}
                >
                  <option value="DD/MM/YYYY">JJ/MM/AAAA</option>
                  <option value="MM/DD/YYYY">MM/JJ/AAAA</option>
                  <option value="YYYY-MM-DD">AAAA-MM-JJ</option>
                </select>
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>Langue</label>
                <select
                  style={styles.input}
                  value={parametres.langue}
                  onChange={(e) => modifierParametre("langue", e.target.value)}
                >
                  <option value="fr">Français</option>
                  <option value="en">English</option>
                </select>
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>Thème</label>
                <select
                  style={styles.input}
                  value={parametres.theme}
                  onChange={(e) => modifierParametre("theme", e.target.value)}
                >
                  <option value="clair">Clair</option>
                  <option value="sombre">Sombre</option>
                </select>
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>Couleur principale</label>
                <input
                  style={{ ...styles.input, height: 43, padding: 4 }}
                  type="color"
                  value={parametres.couleur_primaire}
                  onChange={(e) => modifierParametre("couleur_primaire", e.target.value)}
                />
              </div>
            </div>
          </div>

          <div style={styles.card}>
            <h2 style={styles.cardTitle}>Notifications et sécurité</h2>

            {([
              ["notifications_email", "Activer les notifications par e-mail"],
              ["notifications_systeme", "Activer les notifications système"],
              ["confirmation_suppression", "Demander confirmation avant suppression"],
              ["mode_maintenance", "Activer le mode maintenance"],
            ] as [keyof Parametres, string][]).map(([cle, label]) => (
              <label key={cle} style={styles.checkbox}>
                <input
                  type="checkbox"
                  checked={Boolean(parametres[cle])}
                  onChange={(e) =>
                    modifierParametre(cle, e.target.checked as never)
                  }
                />
                {label}
              </label>
            ))}

            <div style={{ ...styles.inputGroup, maxWidth: 300, marginTop: 18 }}>
              <label style={styles.label}>Durée de session (minutes)</label>
              <input
                style={styles.input}
                type="number"
                min="5"
                max="1440"
                value={parametres.session_timeout}
                onChange={(e) =>
                  modifierParametre("session_timeout", Number(e.target.value))
                }
              />
            </div>

            <p style={{ color: "#64748b", fontSize: 12, marginTop: 15 }}>
              Ces paramètres sont enregistrés dans la base de données. Leur application
              aux autres modules de JM SCHOOL devra être raccordée séparément.
            </p>

            <button
              type="submit"
              style={{ ...styles.primary, marginTop: 12 }}
              disabled={enregistrement}
            >
              {enregistrement ? "Enregistrement..." : "Enregistrer les paramètres"}
            </button>
          </div>
        </form>
      )}

      {onglet === "finances" && (
        <>
          <div style={styles.card}>
            <h2 style={styles.cardTitle}>Enregistrer un mouvement financier</h2>

            {succursales.filter((item) => item.actif).length === 0 ? (
              <p style={{ color: "#b45309" }}>
                Créez ou activez une succursale avant d'enregistrer un mouvement.
              </p>
            ) : (
              <form onSubmit={enregistrerMouvement}>
                <div style={styles.formGrid}>
                  <div style={styles.inputGroup}>
                    <label style={styles.label}>Succursale</label>
                    <select
                      style={styles.input}
                      required
                      value={formMouvement.succursale_id}
                      onChange={(e) =>
                        setFormMouvement({
                          ...formMouvement,
                          succursale_id: e.target.value,
                        })
                      }
                    >
                      <option value="">Sélectionner une succursale</option>
                      {succursales
                        .filter((item) => item.actif)
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.nom}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div style={styles.inputGroup}>
                    <label style={styles.label}>Type de mouvement</label>
                    <select
                      style={styles.input}
                      value={formMouvement.type}
                      onChange={(e) =>
                        setFormMouvement({
                          ...formMouvement,
                          type: e.target.value,
                        })
                      }
                    >
                      <option value="vente">Vente</option>
                      <option value="depense">Dépense</option>
                      <option value="paiement">Paiement</option>
                      <option value="autre">Autre</option>
                    </select>
                  </div>

                  <div style={styles.inputGroup}>
                    <label style={styles.label}>Montant</label>
                    <input
                      style={styles.input}
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={formMouvement.montant}
                      onChange={(e) =>
                        setFormMouvement({
                          ...formMouvement,
                          montant: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div style={styles.inputGroup}>
                    <label style={styles.label}>Devise</label>
                    <select
                      style={styles.input}
                      value={formMouvement.devise}
                      onChange={(e) =>
                        setFormMouvement({
                          ...formMouvement,
                          devise: e.target.value,
                        })
                      }
                    >
                      <option value="USD">USD</option>
                      <option value="CDF">CDF</option>
                      <option value="EUR">EUR</option>
                    </select>
                  </div>

                  <div style={styles.inputGroup}>
                    <label style={styles.label}>Date du mouvement</label>
                    <input
                      style={styles.input}
                      type="date"
                      required
                      value={formMouvement.date_mouvement}
                      onChange={(e) =>
                        setFormMouvement({
                          ...formMouvement,
                          date_mouvement: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div style={styles.inputGroup}>
                    <label style={styles.label}>Libellé</label>
                    <input
                      style={styles.input}
                      value={formMouvement.libelle}
                      onChange={(e) =>
                        setFormMouvement({
                          ...formMouvement,
                          libelle: e.target.value,
                        })
                      }
                      placeholder="Description du mouvement"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  style={{ ...styles.primary, marginTop: 16 }}
                  disabled={enregistrement}
                >
                  {enregistrement ? "Enregistrement..." : "Enregistrer le mouvement"}
                </button>
              </form>
            )}
          </div>

          <div style={styles.card}>
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
            }}>
              <h2 style={styles.cardTitle}>Historique des mouvements</h2>
              <select
                style={{ ...styles.input, width: 180 }}
                value={filtreMouvement}
                onChange={(e) => setFiltreMouvement(e.target.value)}
              >
                <option value="tous">Tous les mouvements</option>
                <option value="vente">Ventes</option>
                <option value="depense">Dépenses</option>
                <option value="paiement">Paiements</option>
                <option value="autre">Autres</option>
              </select>
            </div>

            {mouvementsFiltres.length === 0 ? (
              <p style={{ color: "#64748b" }}>
                Aucun mouvement pour ce filtre.
              </p>
            ) : (
              <div style={styles.tableWrap}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>Date</th>
                      <th style={styles.th}>Succursale</th>
                      <th style={styles.th}>Type</th>
                      <th style={styles.th}>Libellé</th>
                      <th style={styles.th}>Montant</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mouvementsFiltres.map((item) => (
                      <tr key={item.id}>
                        <td style={styles.td}>
                          {new Date(`${item.date_mouvement}T00:00:00`).toLocaleDateString("fr-FR")}
                        </td>
                        <td style={styles.td}>{nomSuccursale(item.succursale_id)}</td>
                        <td style={styles.td}>{item.type}</td>
                        <td style={styles.td}>{item.libelle || "—"}</td>
                        <td style={styles.td}>
                          <strong>{formatMontant(item.montant, item.devise)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {modalSuccursale && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 18,
            }}>
              <h2 style={{ ...styles.cardTitle, margin: 0 }}>
                {editionSuccursale ? "Modifier la succursale" : "Nouvelle succursale"}
              </h2>
              <button
                style={styles.button}
                type="button"
                onClick={() => setModalSuccursale(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={enregistrerSuccursale}>
              <div style={styles.formGrid}>
                {champ("Nom de la succursale *", formSuccursale.nom,
                  (v) => setFormSuccursale({ ...formSuccursale, nom: v }),
                  "Nom de la succursale", true)}
                {champ("Code", formSuccursale.code,
                  (v) => setFormSuccursale({ ...formSuccursale, code: v }),
                  "Ex. SUC-001")}
                {champ("Ville", formSuccursale.ville,
                  (v) => setFormSuccursale({ ...formSuccursale, ville: v }))}
                {champ("Adresse", formSuccursale.adresse,
                  (v) => setFormSuccursale({ ...formSuccursale, adresse: v }))}
                {champ("Téléphone", formSuccursale.telephone,
                  (v) => setFormSuccursale({ ...formSuccursale, telephone: v }))}
                {champ("E-mail", formSuccursale.email,
                  (v) => setFormSuccursale({ ...formSuccursale, email: v }))}
                {champ("Responsable", formSuccursale.responsable,
                  (v) => setFormSuccursale({ ...formSuccursale, responsable: v }))}
                {champ("Description", formSuccursale.description,
                  (v) => setFormSuccursale({ ...formSuccursale, description: v }))}
              </div>

              <div style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 9,
                marginTop: 22,
              }}>
                <button
                  type="button"
                  style={styles.button}
                  onClick={() => setModalSuccursale(false)}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  style={styles.primary}
                  disabled={enregistrement}
                >
                  {enregistrement ? "Enregistrement..." : "Enregistrer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalSite && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 18,
            }}>
              <h2 style={{ ...styles.cardTitle, margin: 0 }}>
                {editionSite ? "Modifier le site scolaire" : "Nouveau site scolaire"}
              </h2>
              <button
                style={styles.button}
                type="button"
                onClick={() => setModalSite(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={enregistrerSite}>
              <div style={styles.formGrid}>
                {champ("Nom du site *", formSite.nom,
                  (v) => setFormSite({ ...formSite, nom: v }),
                  "Nom du site", true)}
                {champ("Code du site *", formSite.code,
                  (v) => setFormSite({ ...formSite, code: v }),
                  "Ex. SITE-01", true)}
                {champ("Préfixe matricule *", formSite.prefixe_matricule,
                  (v) => setFormSite({ ...formSite, prefixe_matricule: v }),
                  "Ex. JM", true)}
                {champ("Adresse", formSite.adresse,
                  (v) => setFormSite({ ...formSite, adresse: v }))}
                {champ("Téléphone", formSite.telephone,
                  (v) => setFormSite({ ...formSite, telephone: v }))}
              </div>

              <label style={styles.checkbox}>
                <input
                  type="checkbox"
                  checked={formSite.est_principal}
                  onChange={(e) =>
                    setFormSite({
                      ...formSite,
                      est_principal: e.target.checked,
                    })
                  }
                />
                Définir comme siège principal
              </label>

              <p style={{ fontSize: 12, color: "#64748b" }}>
                Si ce site devient principal, le site principal précédent sera désigné comme secondaire.
              </p>

              <div style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 9,
                marginTop: 22,
              }}>
                <button
                  type="button"
                  style={styles.button}
                  onClick={() => setModalSite(false)}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  style={styles.primary}
                  disabled={enregistrement}
                >
                  {enregistrement ? "Enregistrement..." : "Enregistrer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
