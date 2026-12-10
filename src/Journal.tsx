import { useCallback, useEffect, useMemo, useState } from "react"
import type { CSSProperties } from "react"
import { supabase } from "./lib/supabaseClient"

type Props = {
  establishmentId: string
  onBack: () => void
}

type Activite = {
  id: string
  module: string
  action: string
  description: string
  created_at: string
  utilisateur_id: string | null
}

type ProfilUtilisateur = {
  id: string
  nom: string | null
}

const formatDate = (value: string) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Date inconnue"
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

const formatAction = (action: string, module: string) => {
  const valeur = (action || "Action non précisée").trim()
  const nomModule = (module || "").trim()
  if (!nomModule) return valeur

  // Certains anciens déclencheurs concaténaient le module à l'action.
  // Exemple : MODIFICATIONSCOLARITE devient MODIFICATION.
  if (valeur.toLocaleUpperCase("fr").endsWith(nomModule.toLocaleUpperCase("fr"))) {
    const resultat = valeur.slice(0, valeur.length - nomModule.length).trim()
    if (resultat) return resultat
  }
  return valeur
}

const libelleModule = (module: string) => {
  const noms: Record<string, string> = {
    ETABLISSEMENT: "ÉTABLISSEMENT",
    SCOLARITE: "SCOLARITÉ",
    PEDAGOGIE: "PÉDAGOGIE",
    FINANCE: "FINANCE",
    VENTES: "VENTES",
    VENTE: "VENTES",
    ACHATS: "ACHATS",
    DEPENSES: "DÉPENSES",
    PAIEMENTS: "PAIEMENTS",
    CAISSE: "CAISSE",
    STOCK: "STOCK",
    PERSONNEL: "PERSONNEL",
  }
  const cle = (module || "").trim().toUpperCase()
  return noms[cle] || module || "Module inconnu"
}

export default function Journal({ establishmentId, onBack }: Props) {
  const [activites, setActivites] = useState<Activite[]>([])
  const [nomsUtilisateurs, setNomsUtilisateurs] = useState<Record<string, string>>({})
  const [search, setSearch] = useState("")
  const [moduleFiltre, setModuleFiltre] = useState("tous")
  const [loading, setLoading] = useState(true)
  const [actualisation, setActualisation] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")

  const charger = useCallback(async (manuel = false) => {
    if (!establishmentId) {
      setActivites([])
      setNomsUtilisateurs({})
      setErrorMessage("Aucun établissement sélectionné.")
      setLoading(false)
      return
    }

    if (manuel) setActualisation(true)
    else setLoading(true)
    setErrorMessage("")

    try {
      const { data, error } = await supabase
        .from("journal_activites")
        .select("id, module, action, description, created_at, utilisateur_id")
        .eq("etablissement_id", establishmentId)
        .order("created_at", { ascending: false })

      if (error) throw error

      const lignes = (data ?? []) as Activite[]
      setActivites(lignes)

      // La recherche des profils est indépendante : une erreur ici ne doit
      // jamais empêcher l'affichage du journal.
      const ids = Array.from(
        new Set(lignes.map((item) => item.utilisateur_id).filter((id): id is string => Boolean(id)))
      )

      if (ids.length === 0) {
        setNomsUtilisateurs({})
      } else {
        const { data: profils, error: profilsError } = await supabase
          .from("profils")
          .select("id, nom")
          .in("id", ids)

        if (profilsError) {
          console.warn("Impossible de récupérer les noms des utilisateurs :", profilsError)
          setNomsUtilisateurs({})
        } else {
          const correspondances: Record<string, string> = {}
          ;((profils ?? []) as ProfilUtilisateur[]).forEach((profil) => {
            if (profil.id && profil.nom?.trim()) {
              correspondances[profil.id] = profil.nom.trim()
            }
          })
          setNomsUtilisateurs(correspondances)
        }
      }
    } catch (error) {
      console.error("Erreur de chargement du journal :", error)
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Impossible de charger les activités. Vérifiez la connexion et les autorisations Supabase."
      )
    } finally {
      setLoading(false)
      setActualisation(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void charger()
  }, [charger])

  const modules = useMemo(() => {
    return Array.from(
      new Set(activites.map((item) => item.module?.trim()).filter((module): module is string => Boolean(module)))
    ).sort((a, b) => a.localeCompare(b, "fr"))
  }, [activites])

  const filtres = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("fr")
    return activites.filter((activite) => {
      const correspondAuModule = moduleFiltre === "tous" || activite.module === moduleFiltre
      const nomUtilisateur = activite.utilisateur_id
        ? nomsUtilisateurs[activite.utilisateur_id] || activite.utilisateur_id
        : "Non renseigné"
      const texte = [
        activite.module,
        activite.action,
        formatAction(activite.action, activite.module),
        activite.description,
        nomUtilisateur,
        activite.utilisateur_id ?? "",
      ].filter(Boolean).join(" ").toLocaleLowerCase("fr")
      return correspondAuModule && texte.includes(q)
    })
  }, [activites, search, moduleFiltre, nomsUtilisateurs])

  return (
    <div style={pageStyle}>
      <header style={headerStyle}>
        <div>
          <div style={eyebrowStyle}>JM GESTION</div>
          <h1 style={titleStyle}>Journal des activités</h1>
          <p style={subtitleStyle}>Consultez les opérations enregistrées dans votre établissement.</p>
        </div>
        <button onClick={onBack} style={secondaryButton}>← Retour</button>
      </header>

      <main style={mainStyle}>
        <div style={statsGrid}>
          <div style={statCard}>
            <span style={statLabel}>Activités enregistrées</span>
            <strong style={statNumber}>{activites.length}</strong>
          </div>
          <div style={statCard}>
            <span style={statLabel}>Résultats affichés</span>
            <strong style={statNumber}>{filtres.length}</strong>
          </div>
          <div style={statCard}>
            <span style={statLabel}>Modules concernés</span>
            <strong style={statNumber}>{modules.length}</strong>
          </div>
        </div>

        <section style={panelStyle}>
          <div style={toolbar}>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher une action, un utilisateur..."
              aria-label="Rechercher dans le journal"
              style={inputStyle}
            />
            <select
              value={moduleFiltre}
              onChange={(event) => setModuleFiltre(event.target.value)}
              aria-label="Filtrer par module"
              style={selectStyle}
            >
              <option value="tous">Tous les modules</option>
              {modules.map((module) => <option key={module} value={module}>{libelleModule(module)}</option>)}
            </select>
            <button
              onClick={() => void charger(true)}
              disabled={loading || actualisation}
              style={{ ...primaryButton, opacity: loading || actualisation ? 0.65 : 1 }}
            >
              {actualisation ? "Actualisation..." : "↻ Actualiser"}
            </button>
          </div>

          {errorMessage && (
            <div role="alert" style={errorStyle}>
              <strong>Erreur de chargement</strong>
              <p style={{ margin: "6px 0 0" }}>{errorMessage}</p>
              <p style={{ margin: "8px 0 0", fontSize: 12 }}>
                Vérifiez que la table journal_activites contient les colonnes utilisées et que les règles d'accès Supabase autorisent sa lecture.
              </p>
              <button onClick={() => void charger(true)} style={retryButton}>Réessayer</button>
            </div>
          )}

          {loading ? (
            <div style={emptyStyle}><div style={{ fontSize: 28 }}>⏳</div><p>Chargement des activités...</p></div>
          ) : !errorMessage && filtres.length === 0 ? (
            <div style={emptyStyle}>
              <div style={{ fontSize: 38 }}>📝</div>
              <h3 style={{ margin: "12px 0 6px" }}>
                {activites.length === 0 ? "Aucune activité enregistrée" : "Aucun résultat trouvé"}
              </h3>
              <p style={{ color: "#64748b", margin: 0 }}>
                {activites.length === 0
                  ? "Les opérations apparaîtront ici lorsqu'elles seront enregistrées dans le journal."
                  : "Modifiez votre recherche ou choisissez un autre module."}
              </p>
            </div>
          ) : (
            <div>
              {filtres.map((activite) => {
                const nomUtilisateur = activite.utilisateur_id
                  ? nomsUtilisateurs[activite.utilisateur_id] || activite.utilisateur_id
                  : "Non renseigné"
                return (
                  <article key={activite.id} style={activityStyle}>
                    <div style={iconStyle}>📝</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={activityHeader}>
                        <strong style={actionStyle}>{formatAction(activite.action, activite.module)}</strong>
                        <span style={moduleBadge}>{libelleModule(activite.module)}</span>
                      </div>
                      <p style={descriptionStyle}>{activite.description || "Aucune description disponible."}</p>
                      <div style={metadataStyle}>
                        <span>📅 {formatDate(activite.created_at)}</span>
                        <span>👤 Utilisateur : {nomUtilisateur}</span>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        <p style={footerNote}>
          Le journal présente les opérations enregistrées dans la base de données. La couverture automatique dépend des déclencheurs configurés sur les tables de chaque module.
        </p>
      </main>
    </div>
  )
}

const pageStyle: CSSProperties = { minHeight: "100vh", background: "#f8fafc", color: "#0f172a", fontFamily: "Arial, sans-serif" }
const headerStyle: CSSProperties = { background: "#ffffff", padding: "22px 30px", borderBottom: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 20, flexWrap: "wrap" }
const eyebrowStyle: CSSProperties = { color: "#dc2626", fontSize: 12, fontWeight: 800, letterSpacing: 1.5, marginBottom: 7 }
const titleStyle: CSSProperties = { margin: 0, fontSize: 26, fontWeight: 800 }
const subtitleStyle: CSSProperties = { margin: "8px 0 0", color: "#64748b", fontSize: 14 }
const mainStyle: CSSProperties = { maxWidth: 1200, margin: "0 auto", padding: 24 }
const statsGrid: CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16, marginBottom: 22 }
const statCard: CSSProperties = { background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 12, padding: 20 }
const statLabel: CSSProperties = { display: "block", color: "#64748b", fontSize: 13, marginBottom: 10 }
const statNumber: CSSProperties = { fontSize: 28, fontWeight: 800, color: "#b91c1c" }
const panelStyle: CSSProperties = { background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 12, overflow: "hidden" }
const toolbar: CSSProperties = { display: "flex", flexWrap: "wrap", gap: 10, padding: 18, borderBottom: "1px solid #e2e8f0" }
const inputStyle: CSSProperties = { flex: "1 1 240px", minWidth: 0, padding: 12, border: "1px solid #cbd5e1", borderRadius: 8, fontSize: 14, boxSizing: "border-box" }
const selectStyle: CSSProperties = { flex: "0 1 190px", minWidth: 150, padding: 12, border: "1px solid #cbd5e1", borderRadius: 8, background: "#ffffff", fontSize: 14 }
const primaryButton: CSSProperties = { border: "1px solid #b91c1c", background: "#b91c1c", color: "#ffffff", padding: "11px 15px", borderRadius: 8, cursor: "pointer", fontWeight: 700 }
const secondaryButton: CSSProperties = { border: "1px solid #cbd5e1", background: "#ffffff", color: "#0f172a", padding: "10px 15px", borderRadius: 8, cursor: "pointer", fontWeight: 600 }
const retryButton: CSSProperties = { ...secondaryButton, marginTop: 12 }
const errorStyle: CSSProperties = { margin: 18, padding: 16, border: "1px solid #fecaca", borderRadius: 8, background: "#fef2f2", color: "#991b1b", overflowWrap: "anywhere" }
const emptyStyle: CSSProperties = { padding: "55px 20px", textAlign: "center" }
const activityStyle: CSSProperties = { display: "flex", gap: 15, padding: 20, borderBottom: "1px solid #e2e8f0", alignItems: "flex-start" }
const iconStyle: CSSProperties = { width: 44, height: 44, flexShrink: 0, borderRadius: 10, background: "#fef2f2", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }
const activityHeader: CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }
const actionStyle: CSSProperties = { fontSize: 15, overflowWrap: "anywhere" }
const moduleBadge: CSSProperties = { display: "inline-block", padding: "5px 9px", borderRadius: 20, background: "#f1f5f9", color: "#475569", fontSize: 12, fontWeight: 700 }
const descriptionStyle: CSSProperties = { margin: "9px 0", color: "#334155", fontSize: 14, lineHeight: 1.5, overflowWrap: "anywhere" }
const metadataStyle: CSSProperties = { display: "flex", flexWrap: "wrap", gap: "8px 18px", color: "#64748b", fontSize: 12 }
const footerNote: CSSProperties = { color: "#64748b", fontSize: 12, lineHeight: 1.5, marginTop: 16 }
