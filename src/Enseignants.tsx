import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { supabase } from "./lib/supabaseClient"
import { getActivityTheme } from "./activityTheme"

type Props = { establishmentId: string; onBack: () => void }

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

type Etablissement = {
  id: string
  nom: string | null
  ville: string | null
  telephone: string | null
  email: string | null
  logo_url: string | null
  adresse: string | null
}

const initialForm: EnseignantForm = {
  nom: "", postnom: "", prenom: "", sexe: "", telephone: "",
  email: "", adresse: "", specialite: "", matricule: "", actif: true,
}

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

export default function Enseignants({ establishmentId, onBack }: Props) {
  const theme = getActivityTheme("ecole")
  const [enseignants, setEnseignants] = useState<Enseignant[]>([])
  const [etablissement, setEtablissement] = useState<Etablissement | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [statusChangingId, setStatusChangingId] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [statutFilter, setStatutFilter] = useState("")
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<EnseignantForm>(initialForm)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (successTimerRef.current) clearTimeout(successTimerRef.current)
  }, [])

  const chargerEtablissement = useCallback(async () => {
    if (!establishmentId) return
    const { data, error: loadError } = await supabase
      .from("etablissements")
      .select("id, nom, ville, telephone, email, logo_url, adresse")
      .eq("id", establishmentId)
      .maybeSingle()
    if (loadError) {
      console.error("Erreur chargement établissement:", loadError)
      return
    }
    setEtablissement(data as Etablissement | null)
  }, [establishmentId])

  const chargerEnseignants = useCallback(async (afficherChargement = true) => {
    if (!establishmentId) {
      setEnseignants([])
      setLoading(false)
      setError("L'identifiant de l'établissement est manquant.")
      return
    }
    if (afficherChargement) setLoading(true)
    setError("")
    const { data, error: supabaseError } = await supabase
      .from("enseignants")
      .select("id, establishment_id, nom, postnom, prenom, sexe, telephone, email, adresse, specialite, matricule, actif, created_at")
      .eq("establishment_id", establishmentId)
      .order("nom", { ascending: true })
      .order("prenom", { ascending: true })
    if (supabaseError) {
      console.error("Erreur chargement enseignants:", supabaseError)
      setError("Impossible de charger les enseignants : " + supabaseError.message)
      setEnseignants([])
      setLoading(false)
      return
    }
    setEnseignants(((data || []) as Enseignant[]).map(e => ({ ...e, actif: e.actif ?? true })))
    setLoading(false)
  }, [establishmentId])

  useEffect(() => { void chargerEnseignants() }, [chargerEnseignants])
  useEffect(() => { void chargerEtablissement() }, [chargerEtablissement])

  function modifierChamp(champ: keyof EnseignantForm, valeur: string | boolean) {
    setForm(ancien => ({ ...ancien, [champ]: valeur }))
  }

  function afficherMessage(message: string) {
    if (successTimerRef.current) clearTimeout(successTimerRef.current)
    setSuccess(message)
    successTimerRef.current = setTimeout(() => setSuccess(""), 3500)
  }

  function ouvrirAjout() {
    setEditingId(null); setForm({ ...initialForm }); setError(""); setSuccess(""); setShowForm(true)
  }

  function ouvrirModification(e: Enseignant) {
    setEditingId(e.id)
    setForm({
      nom: e.nom || "", postnom: e.postnom || "", prenom: e.prenom || "",
      sexe: e.sexe || "", telephone: e.telephone || "", email: e.email || "",
      adresse: e.adresse || "", specialite: e.specialite || "",
      matricule: e.matricule || "", actif: e.actif ?? true,
    })
    setError(""); setSuccess(""); setShowForm(true)
  }

  function fermerFormulaire() {
    if (saving) return
    setShowForm(false); setEditingId(null); setForm({ ...initialForm }); setError("")
  }

  function validerFormulaire(): string | null {
    if (!form.nom.trim()) return "Le nom de l'enseignant est obligatoire."
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      return "Veuillez saisir une adresse e-mail valide."
    if (form.telephone.trim() && form.telephone.trim().length < 8)
      return "Le numéro de téléphone semble trop court."
    return null
  }

  async function enregistrerEnseignant(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setError(""); setSuccess("")
    const validation = validerFormulaire()
    if (validation) { setError(validation); return }
    if (!establishmentId) { setError("Impossible d'enregistrer : établissement introuvable."); return }
    setSaving(true)
    const donnees = {
      establishment_id: establishmentId,
      nom: form.nom.trim(), postnom: form.postnom.trim() || null,
      prenom: form.prenom.trim() || null, sexe: form.sexe || null,
      telephone: form.telephone.trim() || null, email: form.email.trim() || null,
      adresse: form.adresse.trim() || null, specialite: form.specialite.trim() || null,
      matricule: form.matricule.trim() || null, actif: form.actif,
    }
    try {
      if (editingId) {
        const { error: updateError } = await supabase.from("enseignants").update(donnees)
          .eq("id", editingId).eq("establishment_id", establishmentId)
        if (updateError) throw updateError
        afficherMessage("Enseignant modifié avec succès.")
      } else {
        const { error: insertError } = await supabase.from("enseignants").insert(donnees)
        if (insertError) throw insertError
        afficherMessage("Enseignant ajouté avec succès.")
      }
      setShowForm(false); setEditingId(null); setForm({ ...initialForm })
      await chargerEnseignants(false)
    } catch (err) {
      console.error("Erreur enregistrement enseignant:", err)
      setError("Erreur lors de l'enregistrement : " + (err instanceof Error ? err.message : "Veuillez réessayer."))
    } finally { setSaving(false) }
  }

  async function supprimerEnseignant(e: Enseignant) {
    if (deletingId || saving) return
    const fullName = [e.nom, e.postnom, e.prenom].filter(Boolean).join(" ")
    if (!window.confirm(`Voulez-vous vraiment supprimer l'enseignant "${fullName}" ?\n\nCette action est définitive.`)) return
    setError(""); setSuccess(""); setDeletingId(e.id)
    try {
      const { error: deleteError } = await supabase.from("enseignants").delete()
        .eq("id", e.id).eq("establishment_id", establishmentId)
      if (deleteError) throw deleteError
      afficherMessage("Enseignant supprimé avec succès.")
      await chargerEnseignants(false)
    } catch (err) {
      console.error("Erreur suppression enseignant:", err)
      setError("Impossible de supprimer l'enseignant : " + (err instanceof Error ? err.message : "Erreur inconnue."))
    } finally { setDeletingId(null) }
  }

  async function changerStatut(e: Enseignant) {
    if (statusChangingId || deletingId || saving) return
    setError(""); setSuccess(""); setStatusChangingId(e.id)
    try {
      const nextStatus = !e.actif
      const { error: updateError } = await supabase.from("enseignants").update({ actif: nextStatus })
        .eq("id", e.id).eq("establishment_id", establishmentId)
      if (updateError) throw updateError
      afficherMessage(nextStatus ? "Enseignant activé." : "Enseignant désactivé.")
      await chargerEnseignants(false)
    } catch (err) {
      console.error("Erreur changement statut:", err)
      setError("Impossible de modifier le statut : " + (err instanceof Error ? err.message : "Erreur inconnue."))
    } finally { setStatusChangingId(null) }
  }

  const enseignantsFiltres = useMemo(() => {
    const term = search.trim().toLowerCase()
    return enseignants.filter(e => {
      const content = [e.nom, e.postnom, e.prenom, e.matricule, e.telephone, e.email, e.specialite]
        .filter(Boolean).join(" ").toLowerCase()
      const matchesSearch = !term || content.includes(term)
      const matchesStatus = statutFilter === "" ||
        (statutFilter === "actif" && e.actif) ||
        (statutFilter === "inactif" && !e.actif)
      return matchesSearch && matchesStatus
    })
  }, [enseignants, search, statutFilter])

  const statistiques = useMemo(() => {
    const total = enseignants.length
    const actifs = enseignants.filter(e => e.actif).length
    const hommes = enseignants.filter(e => ["masculin", "m"].includes(e.sexe?.toLowerCase() || "")).length
    const femmes = enseignants.filter(e => ["féminin", "feminin", "f"].includes(e.sexe?.toLowerCase() || "")).length
    return { total, actifs, inactifs: total - actifs, hommes, femmes }
  }, [enseignants])

  function nomComplet(e: Enseignant) {
    return [e.nom, e.postnom, e.prenom].filter(Boolean).join(" ")
  }

  function imprimerListe() {
    if (enseignantsFiltres.length === 0) {
      setError("Aucun enseignant à imprimer.")
      return
    }
    setError("")
    window.print()
  }

  const dateImpression = new Date().toLocaleDateString("fr-FR", {
    day: "2-digit", month: "long", year: "numeric",
  })

  return (
    <div className="enseignants-page" style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #FFFDF8 0%, #F7F8FA 48%, #FFF5F5 100%)",
      color: TEXT, padding: "24px", boxSizing: "border-box", position: "relative",
    }}>
      <style>{`
        .enseignants-print-only { display: none; }
        @page { size: A4 landscape; margin: 12mm; }
        @media print {
          html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; }
          body * { visibility: hidden !important; }
          #enseignants-print-area, #enseignants-print-area * { visibility: visible !important; }
          #enseignants-print-area {
            display: block !important; position: absolute !important; left: 0 !important; top: 0 !important;
            width: 100% !important; max-width: none !important; margin: 0 !important; padding: 0 !important;
            border: 0 !important; border-radius: 0 !important; box-shadow: none !important; overflow: visible !important;
            background: #fff !important;
          }
          .enseignants-print-only { display: block !important; }
          .enseignants-no-print { display: none !important; }
          #enseignants-print-area .enseignants-table-wrap { overflow: visible !important; }
          #enseignants-print-area table { width: 100% !important; min-width: 0 !important; border-collapse: collapse !important; table-layout: auto !important; }
          #enseignants-print-area thead { display: table-header-group; }
          #enseignants-print-area tr { break-inside: avoid; page-break-inside: avoid; }
          #enseignants-print-area th, #enseignants-print-area td {
            border: 1px solid #9CA3AF !important; color: #111827 !important;
            padding: 6px 7px !important; font-size: 9px !important; white-space: normal !important;
          }
          #enseignants-print-area th { background: #F3F4F6 !important; font-weight: 700 !important; }
          #enseignants-print-area .enseignants-actions-col { display: none !important; }
          #enseignants-print-area .enseignants-print-header { margin-bottom: 16px !important; }
          #enseignants-print-area .enseignants-print-signature { display: flex !important; justify-content: flex-end !important; margin-top: 35px !important; }
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        }
      `}</style>

      <div className="enseignants-no-print" style={{
        position: "fixed", width: 280, height: 280, borderRadius: "50%",
        background: "rgba(201,162,39,0.08)", top: -100, right: -80, pointerEvents: "none",
      }} />
      <div className="enseignants-no-print" style={{
        maxWidth: 1500, margin: "0 auto", position: "relative", zIndex: 1,
      }}>
        <div style={{ background: "rgba(255,255,255,0.94)", border: `1px solid ${BORDER}`, borderRadius: 20, padding: 22, marginBottom: 22, boxShadow: "0 12px 35px rgba(15,23,42,0.07)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 18, flexWrap: "wrap" }}>
            <div>
              <button type="button" onClick={onBack} disabled={saving} style={buttonStyle(GOLD_LIGHT, GOLD_DARK)}>
                ← Retour au tableau de bord
              </button>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 12 }}>
                <div style={{ width: 54, height: 54, borderRadius: 15, background: `linear-gradient(135deg, ${GOLD}, ${GOLD_DARK})`, display: "grid", placeItems: "center", fontSize: 25 }}>👨‍🏫</div>
                <div>
                  <h1 style={{ margin: 0, fontSize: "clamp(23px, 3vw, 30px)", fontWeight: 850 }}>Gestion des enseignants</h1>
                  <p style={{ margin: "5px 0 0", color: MUTED, fontSize: 14 }}>Gérez les enseignants et leurs informations professionnelles.</p>
                </div>
              </div>
            </div>
            <button type="button" onClick={ouvrirAjout} disabled={saving} style={buttonStyle(`linear-gradient(135deg, ${RED}, ${RED_DARK})`, WHITE)}>
              + Nouvel enseignant
            </button>
          </div>
        </div>

        {error && <div role="alert" style={{ background: RED_LIGHT, border: "1px solid #F3B5B5", color: RED_DARK, padding: 13, borderRadius: 11, marginBottom: 16, fontWeight: 600 }}>⚠️ {error}</div>}
        {success && <div role="status" style={{ background: "#ECFDF3", border: "1px solid #B7E4C7", color: "#166534", padding: 13, borderRadius: 11, marginBottom: 16, fontWeight: 600 }}>✅ {success}</div>}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 15, marginBottom: 22 }}>
          <StatCard icon="👨‍🏫" title="Total enseignants" value={statistiques.total} theme={theme} />
          <StatCard icon="✅" title="Actifs" value={statistiques.actifs} theme={theme} />
          <StatCard icon="⏸️" title="Inactifs" value={statistiques.inactifs} theme={theme} />
          <StatCard icon="👨" title="Hommes" value={statistiques.hommes} theme={theme} />
          <StatCard icon="👩" title="Femmes" value={statistiques.femmes} theme={theme} />
        </div>

        <div style={{ background: "rgba(255,255,255,0.94)", border: `1px solid ${BORDER}`, borderRadius: 16, padding: 16, marginBottom: 20, boxShadow: "0 7px 22px rgba(15,23,42,0.05)" }}>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(250px,1fr) 220px auto", gap: 12 }}>
            <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="🔎 Rechercher un enseignant..." aria-label="Rechercher un enseignant" style={inputStyle()} />
            <select value={statutFilter} onChange={e => setStatutFilter(e.target.value)} aria-label="Filtrer par statut" style={inputStyle()}>
              <option value="">Tous les statuts</option><option value="actif">Actifs</option><option value="inactif">Inactifs</option>
            </select>
            <button type="button" onClick={() => void chargerEnseignants()} disabled={loading} style={buttonStyle(GOLD_LIGHT, GOLD_DARK)}>↻ Actualiser</button>
          </div>
        </div>

        {showForm && <div style={{ background: "rgba(255,255,255,0.97)", border: `1px solid ${BORDER}`, borderRadius: 18, padding: 22, marginBottom: 24, boxShadow: "0 12px 32px rgba(15,23,42,0.08)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 20 }}>
            <h2 style={{ margin: 0 }}>{editingId ? "✏️ Modifier l'enseignant" : "➕ Ajouter un enseignant"}</h2>
            <button type="button" onClick={fermerFormulaire} disabled={saving}>×</button>
          </div>
          <form onSubmit={enregistrerEnseignant}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 16 }}>
              <Field label="Nom *" value={form.nom} onChange={v => modifierChamp("nom", v)} required theme={theme} />
              <Field label="Postnom" value={form.postnom} onChange={v => modifierChamp("postnom", v)} theme={theme} />
              <Field label="Prénom" value={form.prenom} onChange={v => modifierChamp("prenom", v)} theme={theme} />
              <SelectField label="Sexe" value={form.sexe} onChange={v => modifierChamp("sexe", v)} options={["Masculin", "Féminin"]} placeholder="Sélectionner" theme={theme} />
              <Field label="Matricule" value={form.matricule} onChange={v => modifierChamp("matricule", v)} theme={theme} />
              <Field label="Téléphone" value={form.telephone} onChange={v => modifierChamp("telephone", v)} type="tel" theme={theme} />
              <Field label="Email" value={form.email} onChange={v => modifierChamp("email", v)} type="email" theme={theme} />
              <Field label="Spécialité" value={form.specialite} onChange={v => modifierChamp("specialite", v)} theme={theme} />
              <Field label="Adresse" value={form.adresse} onChange={v => modifierChamp("adresse", v)} theme={theme} />
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 9, marginTop: 18 }}>
              <input type="checkbox" checked={form.actif} disabled={saving} onChange={e => modifierChamp("actif", e.target.checked)} /> Enseignant actif
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 22 }}>
              <button type="button" onClick={fermerFormulaire} disabled={saving} style={buttonStyle(WHITE, TEXT)}>Annuler</button>
              <button type="submit" disabled={saving} style={buttonStyle(`linear-gradient(135deg, ${GOLD}, ${GOLD_DARK})`, WHITE)}>{saving ? "Enregistrement..." : editingId ? "Enregistrer les modifications" : "Ajouter l'enseignant"}</button>
            </div>
          </form>
        </div>}
      </div>

      <section id="enseignants-print-area" style={{
        maxWidth: 1500, margin: "0 auto", position: "relative", zIndex: 1,
        background: "rgba(255,255,255,0.96)", border: `1px solid ${BORDER}`,
        borderRadius: 18, overflow: "hidden", boxShadow: "0 10px 28px rgba(15,23,42,0.06)",
      }}>
        <div className="enseignants-print-only enseignants-print-header">
          <div style={{ display: "flex", alignItems: "center", gap: 16, borderBottom: "2px solid #991B1B", paddingBottom: 12 }}>
            {etablissement?.logo_url ? <img src={etablissement.logo_url} alt="Logo de l'établissement" style={{ width: 82, height: 82, objectFit: "contain" }} /> : <div style={{ width: 82, height: 82, border: "1px solid #9CA3AF", display: "grid", placeItems: "center", fontWeight: 800 }}>LOGO</div>}
            <div style={{ flex: 1, textAlign: "center" }}>
              <div style={{ fontSize: 19, fontWeight: 800, textTransform: "uppercase" }}>{etablissement?.nom || "ÉTABLISSEMENT SCOLAIRE"}</div>
              {etablissement?.adresse && <div>{etablissement.adresse}</div>}
              <div>{[etablissement?.ville, etablissement?.telephone, etablissement?.email].filter(Boolean).join(" • ")}</div>
              <div style={{ fontSize: 16, fontWeight: 800, marginTop: 9 }}>LISTE DES ENSEIGNANTS</div>
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 9, fontSize: 10 }}>
            <span>Nombre d'enseignants : <strong>{enseignantsFiltres.length}</strong></span>
            <span>Date d'impression : {dateImpression}</span>
          </div>
          <div style={{ marginTop: 5, fontSize: 10 }}>
            Filtre : {statutFilter === "actif" ? "Enseignants actifs" : statutFilter === "inactif" ? "Enseignants inactifs" : "Tous les statuts"}
            {search.trim() ? ` • Recherche : ${search.trim()}` : ""}
          </div>
        </div>

        <div className="enseignants-no-print" style={{ padding: "18px 20px", borderBottom: `1px solid ${BORDER}`, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 19 }}>📋 Liste des enseignants</h2>
            <p style={{ margin: "4px 0 0", color: MUTED, fontSize: 13 }}>
              {enseignantsFiltres.length} enseignant(s) affiché(s){enseignantsFiltres.length !== enseignants.length && ` sur ${enseignants.length}`}
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span style={{ background: GOLD_LIGHT, color: GOLD_DARK, padding: "7px 11px", borderRadius: 999, fontSize: 12, fontWeight: 800 }}>{statistiques.actifs} actifs</span>
            <button type="button" onClick={imprimerListe} disabled={loading || enseignantsFiltres.length === 0} style={{
              border: 0, background: `linear-gradient(135deg, ${RED}, ${RED_DARK})`,
              color: WHITE, padding: "10px 16px", borderRadius: 9, fontWeight: 800,
              cursor: loading || enseignantsFiltres.length === 0 ? "not-allowed" : "pointer",
              opacity: loading || enseignantsFiltres.length === 0 ? 0.55 : 1,
            }}>🖨️ Imprimer la liste</button>
          </div>
        </div>

        {loading ? <div className="enseignants-no-print" style={{ padding: 50, textAlign: "center", color: MUTED }}>⏳ Chargement des enseignants...</div>
          : enseignantsFiltres.length === 0 ? <div className="enseignants-no-print" style={{ padding: 55, textAlign: "center" }}>
            <div style={{ fontSize: 42 }}>👨‍🏫</div><h3>Aucun enseignant trouvé</h3>
            <p style={{ color: MUTED }}>{search || statutFilter ? "Aucun enseignant ne correspond aux filtres." : "Commencez par ajouter votre premier enseignant."}</p>
            {!search && !statutFilter && <button type="button" onClick={ouvrirAjout}>+ Ajouter un enseignant</button>}
          </div> : <div className="enseignants-table-wrap" style={{ overflowX: "auto" }}>
            <table className="enseignants-table" style={{ width: "100%", borderCollapse: "collapse", minWidth: 1050 }}>
              <thead><tr style={{ background: "linear-gradient(90deg, #FBF6E6, #FFF9F0)" }}>
                <Th>Matricule</Th><Th>Enseignant</Th><Th>Sexe</Th><Th>Spécialité</Th><Th>Téléphone</Th><Th>Email</Th><Th>Adresse</Th><Th>Statut</Th><Th className="enseignants-actions-col">Actions</Th>
              </tr></thead>
              <tbody>{enseignantsFiltres.map(e => {
                const deleting = deletingId === e.id
                const changing = statusChangingId === e.id
                const blocked = saving || deleting || changing
                return <tr key={e.id} style={{ borderTop: `1px solid ${BORDER}` }}>
                  <Td><strong style={{ color: GOLD_DARK }}>{e.matricule || "—"}</strong></Td>
                  <Td><strong>{nomComplet(e)}</strong></Td><Td>{e.sexe || "—"}</Td><Td>{e.specialite || "—"}</Td>
                  <Td>{e.telephone || "—"}</Td><Td>{e.email || "—"}</Td><Td>{e.adresse || "—"}</Td>
                  <Td><span style={{ display: "inline-flex", padding: "5px 9px", borderRadius: 999, fontSize: 12, fontWeight: 800, background: e.actif ? "#DCFCE7" : "#F1F5F9", color: e.actif ? "#166534" : "#64748B" }}>{e.actif ? "Actif" : "Inactif"}</span></Td>
                  <Td className="enseignants-actions-col"><div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                    <ActionButton label="Modifier" onClick={() => ouvrirModification(e)} disabled={blocked} theme={theme} />
                    <ActionButton label={changing ? "Traitement..." : e.actif ? "Désactiver" : "Activer"} onClick={() => void changerStatut(e)} disabled={blocked} theme={theme} />
                    <ActionButton label={deleting ? "Suppression..." : "Supprimer"} onClick={() => void supprimerEnseignant(e)} disabled={blocked} danger theme={theme} />
                  </div></Td>
                </tr>
              })}</tbody>
            </table>
          </div>}

        <div className="enseignants-print-only enseignants-print-signature">
          <div style={{ width: 230, textAlign: "center", fontSize: 11 }}>
            <div>Le Chef d'établissement</div>
            <div style={{ height: 65 }} />
            <div>Signature et cachet</div>
          </div>
        </div>
      </section>
    </div>
  )
}

function buttonStyle(background: string, color: string): React.CSSProperties {
  return { border: "none", background, color, padding: "10px 14px", borderRadius: 9, fontWeight: 800, cursor: "pointer" }
}
function inputStyle(): React.CSSProperties {
  return { width: "100%", boxSizing: "border-box", padding: "12px 14px", borderRadius: 10, border: `1px solid ${BORDER}`, outline: "none", fontSize: 14, background: WHITE, color: TEXT }
}
function StatCard({ icon, title, value, theme }: {
  icon: string; title: string; value: number; theme: ReturnType<typeof getActivityTheme>
}) {
  const accent = theme?.primary || GOLD
  return <div style={{ background: "rgba(255,255,255,0.96)", border: `1px solid ${BORDER}`, borderRadius: 16, padding: 18, display: "flex", alignItems: "center", gap: 14, boxShadow: "0 7px 20px rgba(15,23,42,0.05)" }}>
    <div style={{ width: 50, height: 50, borderRadius: 14, background: `linear-gradient(135deg, ${GOLD_LIGHT}, #FFF9E8)`, border: "1px solid #EBDFAE", display: "grid", placeItems: "center", fontSize: 22, flexShrink: 0, boxShadow: `inset 0 0 0 2px ${accent}12` }}>{icon}</div>
    <div><div style={{ fontSize: 13, color: MUTED, marginBottom: 4 }}>{title}</div><div style={{ fontSize: 25, fontWeight: 850, color: TEXT }}>{value}</div></div>
  </div>
}
function Field({ label, value, onChange, placeholder, type = "text", required = false, autoFocus = false, theme }: {
  label: string; value: string; onChange: (value: string) => void; placeholder?: string;
  type?: string; required?: boolean; autoFocus?: boolean; theme: ReturnType<typeof getActivityTheme>
}) {
  const accent = theme?.primary || GOLD
  return <div><label style={{ display: "block", fontSize: 13, fontWeight: 800, marginBottom: 7, color: TEXT }}>{label}</label>
    <input type={type} value={value} required={required} autoFocus={autoFocus} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      style={{ width: "100%", boxSizing: "border-box", padding: "11px 12px", borderRadius: 9, border: `1px solid ${BORDER}`, outline: "none", fontSize: 14, background: WHITE, color: TEXT }}
      onFocus={e => { e.currentTarget.style.borderColor = accent; e.currentTarget.style.boxShadow = `0 0 0 3px ${accent}18` }}
      onBlur={e => { e.currentTarget.style.borderColor = BORDER; e.currentTarget.style.boxShadow = "none" }} /></div>
}
function SelectField({ label, value, onChange, options, placeholder, theme }: {
  label: string; value: string; onChange: (value: string) => void; options: string[];
  placeholder: string; theme: ReturnType<typeof getActivityTheme>
}) {
  const accent = theme?.primary || GOLD
  return <div><label style={{ display: "block", fontSize: 13, fontWeight: 800, marginBottom: 7, color: TEXT }}>{label}</label>
    <select value={value} onChange={e => onChange(e.target.value)} style={{ width: "100%", boxSizing: "border-box", padding: "11px 12px", borderRadius: 9, border: `1px solid ${BORDER}`, outline: "none", fontSize: 14, background: WHITE, color: TEXT, boxShadow: value ? `0 0 0 2px ${accent}08` : "none" }}>
      <option value="">{placeholder}</option>{options.map(option => <option key={option} value={option}>{option}</option>)}
    </select></div>
}
function Th({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <th scope="col" className={className} style={{ textAlign: "left", padding: "13px 12px", fontSize: 12, fontWeight: 850, whiteSpace: "nowrap", color: "#5B4A0B" }}>{children}</th>
}
function Td({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <td className={className} style={{ padding: "13px 12px", fontSize: 13, verticalAlign: "middle", color: TEXT }}>{children}</td>
}
function ActionButton({ label, onClick, theme, danger = false, disabled = false }: {
  label: string; onClick: () => void; theme: ReturnType<typeof getActivityTheme>; danger?: boolean; disabled?: boolean
}) {
  const accent = theme?.primary || GOLD
  return <button type="button" onClick={onClick} disabled={disabled} style={{
    border: `1px solid ${danger ? "#F3B5B5" : "#E6D99F"}`,
    background: danger ? RED_LIGHT : GOLD_LIGHT, color: danger ? RED_DARK : accent,
    padding: "7px 9px", borderRadius: 7, cursor: disabled ? "not-allowed" : "pointer",
    fontSize: 11, fontWeight: 800, opacity: disabled ? 0.55 : 1,
  }}>{label}</button>
}
