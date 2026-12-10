import { useCallback, useEffect, useMemo, useState, type FormEvent, type CSSProperties } from "react"
import { supabase } from "./lib/supabaseClient"

type OfficePage =
  | "office-dashboard" | "office-produits" | "office-categories"
  | "office-fournisseurs" | "office-achats" | "office-ventes"
  | "office-stock" | "office-caisse" | "office-paiements"
  | "office-depenses" | "office-rapports" | "office-taux"

type Props = { page: OfficePage; establishmentId: string; onBack: () => void }
type Row = Record<string, any>
type PurchaseLine = { produit_id: string; nom: string; unite: string; quantite: string; prix_unitaire: string }

const titles: Record<OfficePage, string> = {
  "office-dashboard": "Tableau de bord JM OFFICE",
  "office-produits": "Produits & tarifs",
  "office-categories": "Catégories de produits",
  "office-fournisseurs": "Fournisseurs",
  "office-achats": "Achats fournisseurs",
  "office-ventes": "Ventes",
  "office-stock": "Stock & mouvements",
  "office-caisse": "Caisses & sessions",
  "office-paiements": "Paiements & soldes",
  "office-depenses": "Dépenses",
  "office-rapports": "Rapports commerciaux",
  "office-taux": "Taux de change USD / CDF",
}

const money = (v: unknown) => Number(v ?? 0).toLocaleString("fr-FR", { maximumFractionDigits: 2 })
const styles: Record<string, CSSProperties> = {
  page: { padding: "24px 20px 40px", color: "#172033", minHeight: "70vh", background: "#f5f7fb" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap", marginBottom: 20 },
  title: { margin: 0, fontSize: 25, fontWeight: 850, color: "#172554" },
  muted: { color: "#64748b", fontSize: 13 },
  card: { background: "white", border: "1px solid #e2e8f0", borderRadius: 14, padding: 18, marginBottom: 16, boxShadow: "0 3px 12px rgba(15,23,42,.035)" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 12 },
  label: { display: "flex", flexDirection: "column", gap: 6, color: "#475569", fontSize: 12, fontWeight: 700 },
  input: { width: "100%", boxSizing: "border-box", padding: "10px 11px", border: "1px solid #cbd5e1", borderRadius: 8, background: "white", color: "#172033", minHeight: 40 },
  primary: { background: "#173b70", color: "white", border: 0, borderRadius: 8, padding: "10px 15px", fontWeight: 750, cursor: "pointer", minHeight: 40 },
  secondary: { background: "white", color: "#334155", border: "1px solid #cbd5e1", borderRadius: 8, padding: "9px 13px", fontWeight: 700, cursor: "pointer" },
  tableWrap: { overflowX: "auto" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  th: { background: "#eef2f8", color: "#334155", textAlign: "left", padding: "11px 10px", whiteSpace: "nowrap" },
  td: { padding: "11px 10px", borderBottom: "1px solid #edf0f5", whiteSpace: "nowrap" },
}

export default function JMOffice({ page, establishmentId, onBack }: Props) {
  const [rows, setRows] = useState<Row[]>([])
  const [categories, setCategories] = useState<Row[]>([])
  const [rate, setRate] = useState("2850")
  const [product, setProduct] = useState({ id: "", nom: "", reference: "", code_barres: "", categorie_id: "", unite: "pièce", prix_achat: "0", prix_achat_usd: "0", prix_vente: "0", prix_vente_usd: "0", quantite_stock: "0", seuil_alerte: "5" })
  const [name, setName] = useState("")
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [purchaseProducts, setPurchaseProducts] = useState<Row[]>([])
  const [suppliers, setSuppliers] = useState<Row[]>([])
  const [purchaseCurrency, setPurchaseCurrency] = useState<"CDF" | "USD">("CDF")
  const [purchaseSupplier, setPurchaseSupplier] = useState("")
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10))
  const [purchaseNotes, setPurchaseNotes] = useState("")
  const [purchaseLines, setPurchaseLines] = useState<PurchaseLine[]>([])
  const [selectedProduct, setSelectedProduct] = useState("")
  const [newLineQty, setNewLineQty] = useState("1")
  const [newLinePrice, setNewLinePrice] = useState("")
  const [draftPurchaseId, setDraftPurchaseId] = useState("")

  const tableConfig = useMemo(() => {
    const config: Partial<Record<OfficePage, { table: string; columns: string[]; heading: string }>> = {
      "office-fournisseurs": { table: "office_fournisseurs", columns: ["nom", "telephone", "email", "adresse", "actif"], heading: "Fournisseurs enregistrés" },
      "office-achats": { table: "office_achats", columns: ["numero_achat", "date_achat", "fournisseur_id", "montant_total", "montant_paye", "devise", "statut"], heading: "Historique des achats" },
      "office-ventes": { table: "office_ventes", columns: ["numero", "date_vente", "client_id", "total", "montant_paye", "devise", "statut"], heading: "Historique des ventes" },
      "office-stock": { table: "office_mouvements_stock", columns: ["created_at", "produit_id", "type_mouvement", "quantite", "ancienne_quantite", "nouvelle_quantite", "motif"], heading: "Mouvements de stock" },
      "office-caisse": { table: "office_sessions_caisse", columns: ["id", "caisse_id", "date_ouverture", "date_fermeture", "solde_ouverture", "solde_fermeture", "statut"], heading: "Sessions de caisse" },
      "office-paiements": { table: "office_paiements", columns: ["created_at", "type_paiement", "montant", "devise", "mode_paiement", "reference"], heading: "Historique des paiements" },
      "office-depenses": { table: "office_depenses", columns: ["date_depense", "libelle", "categorie", "montant", "devise", "mode_paiement"], heading: "Dépenses enregistrées" },
    }
    return config[page]
  }, [page])

  const load = useCallback(async () => {
    setLoading(true); setError(""); setSuccess("")
    try {
      if (page === "office-produits" || page === "office-dashboard" || page === "office-rapports") {
        const { data, error: e } = await supabase.from("office_produits").select("*").eq("etablissement_id", establishmentId).order("nom")
        if (e) throw e
        setRows(data ?? [])
      } else if (page === "office-categories") {
        const { data, error: e } = await supabase.from("office_categories").select("*").eq("etablissement_id", establishmentId).order("nom")
        if (e) throw e
        setRows(data ?? [])
      } else if (page === "office-taux" || page === "office-achats") {
        const { data, error: e } = await supabase.from("office_taux_change").select("taux_usd_vers_cdf").eq("etablissement_id", establishmentId).maybeSingle()
        if (e) throw e
        if (data?.taux_usd_vers_cdf) setRate(String(data.taux_usd_vers_cdf))
        if (page === "office-achats") {
          const [{ data: ps, error: pe }, { data: fs, error: fe }, { data: achats, error: ae }] = await Promise.all([
            supabase.from("office_produits").select("id,nom,unite,prix_achat,prix_achat_usd,quantite_stock,actif").eq("etablissement_id", establishmentId).eq("actif", true).order("nom"),
            supabase.from("office_fournisseurs").select("id,nom,telephone,actif").eq("etablissement_id", establishmentId).eq("actif", true).order("nom"),
            supabase.from("office_achats").select("*").eq("etablissement_id", establishmentId).order("created_at", { ascending: false }).limit(150),
          ])
          if (pe) throw pe; if (fe) throw fe; if (ae) throw ae
          setPurchaseProducts(ps ?? []); setSuppliers(fs ?? []); setRows(achats ?? [])
        }
      } else if (tableConfig) {
        const { data, error: e } = await supabase.from(tableConfig.table).select("*").eq("etablissement_id", establishmentId).order("created_at", { ascending: false }).limit(150)
        if (e) throw e
        setRows(data ?? [])
      } else if (page === "office-fournisseurs") {
        const { data, error: e } = await supabase.from("office_fournisseurs").select("*").eq("etablissement_id", establishmentId).order("nom")
        if (e) throw e
        setRows(data ?? [])
      }
      const { data: cats } = await supabase.from("office_categories").select("id,nom").eq("etablissement_id", establishmentId).order("nom")
      setCategories(cats ?? [])
    } catch (e: any) {
      setError(e?.message ?? "Impossible de charger les données JM OFFICE.")
    } finally { setLoading(false) }
  }, [page, establishmentId, tableConfig])

  useEffect(() => { void load() }, [load])

  const resetProduct = () => setProduct({ id: "", nom: "", reference: "", code_barres: "", categorie_id: "", unite: "pièce", prix_achat: "0", prix_achat_usd: "0", prix_vente: "0", prix_vente_usd: "0", quantite_stock: "0", seuil_alerte: "5" })

  const saveProduct = async (e: FormEvent) => {
    e.preventDefault(); setSaving(true); setError(""); setSuccess("")
    try {
      const payload = {
        etablissement_id: establishmentId,
        nom: product.nom.trim(), reference: product.reference.trim() || null,
        code_barres: product.code_barres.trim() || null,
        categorie_id: product.categorie_id || null, unite: product.unite.trim() || "pièce",
        prix_achat: Number(product.prix_achat || 0), prix_achat_usd: Number(product.prix_achat_usd || 0),
        prix_vente: Number(product.prix_vente || 0), prix_vente_usd: Number(product.prix_vente_usd || 0),
        seuil_alerte: Number(product.seuil_alerte || 0), actif: true,
      }
      if (!payload.nom) throw new Error("Le nom du produit est obligatoire.")
      const query = product.id ? supabase.from("office_produits").update(payload).eq("id", product.id).eq("etablissement_id", establishmentId) : supabase.from("office_produits").insert(payload)
      const { error: e2 } = await query
      if (e2) throw e2
      setSuccess(product.id ? "Produit modifié." : "Produit ajouté au catalogue.")
      resetProduct(); await load()
    } catch (e: any) { setError(e?.message ?? "Enregistrement impossible.") }
    finally { setSaving(false) }
  }

  const saveSimpleName = async (e: FormEvent) => {
    e.preventDefault(); setSaving(true); setError(""); setSuccess("")
    const table = page === "office-categories" ? "office_categories" : "office_fournisseurs"
    try {
      if (!name.trim()) throw new Error("Le nom est obligatoire.")
      const { error: e2 } = await supabase.from(table).insert({ etablissement_id: establishmentId, nom: name.trim() })
      if (e2) throw e2
      setName(""); setSuccess("Enregistrement effectué."); await load()
    } catch (e: any) { setError(e?.message ?? "Enregistrement impossible.") }
    finally { setSaving(false) }
  }

  const saveRate = async (e: FormEvent) => {
    e.preventDefault(); setSaving(true); setError(""); setSuccess("")
    try {
      const value = Number(rate)
      if (!Number.isFinite(value) || value <= 0) throw new Error("Saisis un taux supérieur à zéro.")
      const { data, error: e2 } = await supabase.rpc("office_modifier_taux_change", { p_etablissement_id: establishmentId, p_nouveau_taux: value })
      if (e2) throw e2
      if (data?.success === false) throw new Error(data?.message ?? "Modification refusée.")
      setSuccess("Taux USD/CDF enregistré."); await load()
    } catch (e: any) { setError(e?.message ?? "Impossible de modifier le taux.") }
    finally { setSaving(false) }
  }

  const purchaseTotal = purchaseLines.reduce((sum, line) => sum + Number(line.quantite || 0) * Number(line.prix_unitaire || 0), 0)

  const addPurchaseLine = () => {
    const p = purchaseProducts.find(x => x.id === selectedProduct)
    if (!p) { setError("Sélectionne d’abord un produit."); return }
    const qty = Number(newLineQty), price = Number(newLinePrice)
    if (!Number.isFinite(qty) || qty <= 0) { setError("La quantité doit être supérieure à zéro."); return }
    if (!Number.isFinite(price) || price < 0) { setError("Saisis un prix d’achat valide."); return }
    setPurchaseLines(current => {
      const existing = current.find(x => x.produit_id === p.id)
      if (existing) return current.map(x => x.produit_id === p.id ? { ...x, quantite: String(Number(x.quantite) + qty), prix_unitaire: String(price) } : x)
      return [...current, { produit_id: p.id, nom: p.nom, unite: p.unite || "pièce", quantite: String(qty), prix_unitaire: String(price) }]
    })
    setSelectedProduct(""); setNewLineQty("1"); setNewLinePrice(""); setError("")
  }

  const createPurchaseDraft = async () => {
    if (purchaseLines.length === 0) throw new Error("Ajoute au moins une fourniture à l’achat.")
    if (!Number.isFinite(purchaseTotal) || purchaseTotal <= 0) throw new Error("Le montant total doit être supérieur à zéro.")
    const { data: auth } = await supabase.auth.getUser()
    const number = `ACH-${new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14)}-${Math.floor(Math.random() * 900 + 100)}`
    const { data: achat, error: achatError } = await supabase.from("office_achats").insert({
      etablissement_id: establishmentId, fournisseur_id: purchaseSupplier || null,
      numero_achat: number, date_achat: purchaseDate, montant_total: purchaseTotal,
      montant_paye: 0, statut: "brouillon", notes: purchaseNotes.trim() || null,
      utilisateur_id: auth.user?.id ?? null, devise: purchaseCurrency,
      taux_usd_vers_cdf: Number(rate) || 2850,
    }).select("id").single()
    if (achatError) throw achatError
    const lines = purchaseLines.map(line => ({
      etablissement_id: establishmentId, achat_id: achat.id, produit_id: line.produit_id,
      quantite: Number(line.quantite), prix_unitaire: Number(line.prix_unitaire),
      sous_total: Number(line.quantite) * Number(line.prix_unitaire),
    }))
    const { error: linesError } = await supabase.from("office_achat_lignes").insert(lines)
    if (linesError) throw new Error(`Brouillon ${number} créé, mais les lignes n’ont pas été enregistrées : ${linesError.message}`)
    setDraftPurchaseId(achat.id)
    return { id: achat.id, number }
  }

  const validatePurchase = async (id: string) => {
    setSaving(true); setError(""); setSuccess("")
    try {
      const { data, error: e } = await supabase.rpc("office_valider_achat", { p_achat_id: id })
      if (e) throw e
      if (data?.success === false) throw new Error(data?.message || "La validation de l’achat a échoué.")
      setSuccess(data?.message || "Achat validé. Le stock a été mis à jour automatiquement.")
      setDraftPurchaseId(""); setPurchaseLines([]); setPurchaseSupplier(""); setPurchaseNotes("")
      await load()
    } catch (e: any) { setError(e?.message ?? "Impossible de valider l’achat.") }
    finally { setSaving(false) }
  }

  const saveAndValidatePurchase = async () => {
    setSaving(true); setError(""); setSuccess("")
    try {
      const created = await createPurchaseDraft()
      await validatePurchase(created.id)
    } catch (e: any) { setError(e?.message ?? "Impossible d’enregistrer l’achat.") ; setSaving(false) }
  }

  const editProduct = (r: Row) => setProduct({
    id: r.id, nom: r.nom ?? "", reference: r.reference ?? "", code_barres: r.code_barres ?? "", categorie_id: r.categorie_id ?? "", unite: r.unite ?? "pièce",
    prix_achat: String(r.prix_achat ?? 0), prix_achat_usd: String(r.prix_achat_usd ?? 0), prix_vente: String(r.prix_vente ?? 0), prix_vente_usd: String(r.prix_vente_usd ?? 0),
    quantite_stock: String(r.quantite_stock ?? 0), seuil_alerte: String(r.seuil_alerte ?? 5),
  })

  const deleteProduct = async (r: Row) => {
    if (!window.confirm(`Supprimer le produit « ${r.nom} » ?`)) return
    const { error: e } = await supabase.from("office_produits").delete().eq("id", r.id).eq("etablissement_id", establishmentId)
    if (e) setError(e.message); else { setSuccess("Produit supprimé."); await load() }
  }

  const renderTable = (data: Row[], columns: string[], empty: string) => (
    <div style={styles.tableWrap}><table style={styles.table}><thead><tr>{columns.map(c => <th key={c} style={styles.th}>{c.replaceAll("_", " ").toUpperCase()}</th>)}</tr></thead><tbody>
      {data.length === 0 ? <tr><td style={styles.td} colSpan={columns.length}>{empty}</td></tr> : data.map((r, i) => <tr key={r.id ?? i}>{columns.map(c => <td key={c} style={styles.td}>{c === "actif" ? (r[c] ? "Actif" : "Inactif") : c.includes("date") || c === "created_at" ? (r[c] ? new Date(r[c]).toLocaleString("fr-FR") : "—") : (r[c] == null ? "—" : typeof r[c] === "number" ? money(r[c]) : String(r[c]))}</td>)}</tr>)}
    </tbody></table></div>
  )

  const products = rows.filter(r => r.nom !== undefined)
  const lowStock = products.filter(r => Number(r.quantite_stock ?? 0) <= Number(r.seuil_alerte ?? 5))
  const stockValueCDF = products.reduce((n, r) => n + Number(r.quantite_stock ?? 0) * Number(r.prix_achat ?? 0), 0)

  return <main style={styles.page}>
    <header style={styles.header}>
      <div><div style={{ color: "#64748b", fontSize: 12, fontWeight: 800, letterSpacing: 1 }}>JM DIGITAL · JM GESTION</div><h1 style={styles.title}>{titles[page]}</h1><p style={styles.muted}>Gestion commerciale des fournitures de bureau · CDF et USD</p></div>
      <button style={styles.secondary} onClick={onBack}>← Retour au tableau de bord</button>
    </header>
    {error && <div style={{ ...styles.card, color: "#991b1b", background: "#fef2f2", borderColor: "#fecaca" }}>{error}</div>}
    {success && <div style={{ ...styles.card, color: "#166534", background: "#f0fdf4", borderColor: "#bbf7d0" }}>{success}</div>}
    {page === "office-dashboard" && <>
      <div style={styles.grid}>
        {[ ["Produits", products.length], ["Stock faible", lowStock.length], ["Valeur du stock (CDF)", money(stockValueCDF)], ["Catégories", categories.length] ].map(([label, value]) => <section key={String(label)} style={styles.card}><div style={styles.muted}>{label}</div><div style={{ fontSize: 27, fontWeight: 850, color: "#173b70", marginTop: 8 }}>{value}</div></section>)}
      </div>
      <section style={styles.card}><h3>Alertes de stock</h3>{lowStock.length ? renderTable(lowStock, ["nom", "reference", "quantite_stock", "seuil_alerte", "unite"], "Aucun produit en alerte.") : <p style={styles.muted}>Aucun produit sous le seuil d’alerte.</p>}</section>
      <section style={styles.card}><h3>Accès rapide</h3><p style={styles.muted}>Utilise le menu JM OFFICE à gauche pour gérer le catalogue, les fournisseurs, les achats, les ventes, la caisse et les rapports.</p></section>
    </>}
    {page === "office-produits" && <>
      <form style={styles.card} onSubmit={saveProduct}><h3>{product.id ? "Modifier un produit" : "Ajouter un produit"}</h3><div style={styles.grid}>
        <label style={styles.label}>Nom du produit<input style={styles.input} value={product.nom} onChange={e => setProduct(p => ({ ...p, nom: e.target.value }))} required /></label>
        <label style={styles.label}>Référence<input style={styles.input} value={product.reference} onChange={e => setProduct(p => ({ ...p, reference: e.target.value }))} /></label>
        <label style={styles.label}>Code-barres<input style={styles.input} value={product.code_barres} onChange={e => setProduct(p => ({ ...p, code_barres: e.target.value }))} /></label>
        <label style={styles.label}>Catégorie<select style={styles.input} value={product.categorie_id} onChange={e => setProduct(p => ({ ...p, categorie_id: e.target.value }))}><option value="">Sans catégorie</option>{categories.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
        <label style={styles.label}>Unité<input style={styles.input} value={product.unite} onChange={e => setProduct(p => ({ ...p, unite: e.target.value }))} /></label>
        <label style={styles.label}>Prix d’achat (CDF)<input type="number" min="0" step="0.01" style={styles.input} value={product.prix_achat} onChange={e => setProduct(p => ({ ...p, prix_achat: e.target.value }))} /></label>
        <label style={styles.label}>Prix d’achat (USD)<input type="number" min="0" step="0.01" style={styles.input} value={product.prix_achat_usd} onChange={e => setProduct(p => ({ ...p, prix_achat_usd: e.target.value }))} /></label>
        <label style={styles.label}>Prix de vente (CDF)<input type="number" min="0" step="0.01" style={styles.input} value={product.prix_vente} onChange={e => setProduct(p => ({ ...p, prix_vente: e.target.value }))} /></label>
        <label style={styles.label}>Prix de vente (USD)<input type="number" min="0" step="0.01" style={styles.input} value={product.prix_vente_usd} onChange={e => setProduct(p => ({ ...p, prix_vente_usd: e.target.value }))} /></label>
        <label style={styles.label}>Seuil d’alerte<input type="number" min="0" step="0.01" style={styles.input} value={product.seuil_alerte} onChange={e => setProduct(p => ({ ...p, seuil_alerte: e.target.value }))} /></label>
      </div><p style={styles.muted}>Le stock ne se modifie pas depuis cette fiche : il sera augmenté par la validation des achats et ajusté par les opérations de stock afin de conserver l’historique des mouvements.</p><div style={{ display: "flex", gap: 9, marginTop: 14 }}><button style={styles.primary} disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer le produit"}</button>{product.id && <button type="button" style={styles.secondary} onClick={resetProduct}>Annuler</button>}</div></form>
      <section style={styles.card}><h3>Catalogue ({rows.length})</h3>{loading ? "Chargement…" : <div style={styles.tableWrap}><table style={styles.table}><thead><tr>{["Produit", "Référence", "Stock", "Achat CDF", "Achat USD", "Vente CDF", "Vente USD", "Actions"].map(h => <th style={styles.th} key={h}>{h}</th>)}</tr></thead><tbody>{rows.map(r => <tr key={r.id}><td style={styles.td}><strong>{r.nom}</strong></td><td style={styles.td}>{r.reference || "—"}</td><td style={styles.td}>{money(r.quantite_stock)} {r.unite}</td><td style={styles.td}>{money(r.prix_achat)}</td><td style={styles.td}>{money(r.prix_achat_usd)}</td><td style={styles.td}>{money(r.prix_vente)}</td><td style={styles.td}>{money(r.prix_vente_usd)}</td><td style={styles.td}><button style={styles.secondary} onClick={() => editProduct(r)}>Modifier</button> <button style={{ ...styles.secondary, color: "#b91c1c" }} onClick={() => void deleteProduct(r)}>Supprimer</button></td></tr>)}</tbody></table></div>}</section>
    </>}
    {(page === "office-categories" || page === "office-fournisseurs") && <>
      <form style={styles.card} onSubmit={saveSimpleName}><h3>Ajouter {page === "office-categories" ? "une catégorie" : "un fournisseur"}</h3><div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><input style={{ ...styles.input, maxWidth: 360 }} placeholder={page === "office-categories" ? "Nom de la catégorie" : "Nom du fournisseur"} value={name} onChange={e => setName(e.target.value)} required /><button style={styles.primary} disabled={saving}>{saving ? "Enregistrement…" : "Ajouter"}</button></div><p style={styles.muted}>Pour le moment, cette fiche rapide enregistre le nom. Les coordonnées détaillées seront ajoutées dans l’écran de gestion correspondant.</p></form>
      <section style={styles.card}><h3>{page === "office-categories" ? "Catégories" : "Fournisseurs"} ({rows.length})</h3>{loading ? "Chargement…" : renderTable(rows, page === "office-categories" ? ["nom", "description", "actif"] : ["nom", "telephone", "email", "adresse", "actif"], "Aucun enregistrement.")}</section>
    </>}
    {page === "office-taux" && <form style={styles.card} onSubmit={saveRate}><h3>Taux de référence de l’établissement</h3><p style={styles.muted}>1 USD = taux saisi en CDF. La modification du taux ne recalcule pas les prix des produits ni les anciennes opérations.</p><label style={{ ...styles.label, maxWidth: 360 }}>Taux USD vers CDF<input type="number" min="0.01" step="0.01" style={styles.input} value={rate} onChange={e => setRate(e.target.value)} required /></label><button style={{ ...styles.primary, marginTop: 14 }} disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer le taux"}</button></form>}
    {page === "office-achats" && <>
      <section style={styles.card}>
        <h3>Nouvel achat fournisseur</h3>
        <div style={styles.grid}>
          <label style={styles.label}>Fournisseur<select style={styles.input} value={purchaseSupplier} onChange={e => setPurchaseSupplier(e.target.value)}><option value="">Fournisseur non précisé</option>{suppliers.map(f => <option key={f.id} value={f.id}>{f.nom}</option>)}</select></label>
          <label style={styles.label}>Date d’achat<input type="date" style={styles.input} value={purchaseDate} onChange={e => setPurchaseDate(e.target.value)} /></label>
          <label style={styles.label}>Devise<select style={styles.input} value={purchaseCurrency} onChange={e => { setPurchaseCurrency(e.target.value as "CDF" | "USD"); setNewLinePrice("") }}><option value="CDF">CDF</option><option value="USD">USD</option></select></label>
          <label style={styles.label}>Taux enregistré (1 USD = CDF)<input style={styles.input} value={rate} readOnly /></label>
        </div>
        <div style={{ ...styles.card, marginTop: 16, marginBottom: 12, background: "#f8fafc" }}>
          <h4 style={{ marginTop: 0 }}>Ajouter une fourniture</h4>
          <div style={styles.grid}>
            <label style={styles.label}>Produit<select style={styles.input} value={selectedProduct} onChange={e => { const id = e.target.value; setSelectedProduct(id); const p = purchaseProducts.find(x => x.id === id); setNewLinePrice(p ? String(purchaseCurrency === "USD" ? p.prix_achat_usd ?? 0 : p.prix_achat ?? 0) : "") }}><option value="">Choisir un produit</option>{purchaseProducts.map(p => <option key={p.id} value={p.id}>{p.nom} · Stock : {money(p.quantite_stock)} {p.unite}</option>)}</select></label>
            <label style={styles.label}>Quantité<input type="number" min="0.001" step="0.001" style={styles.input} value={newLineQty} onChange={e => setNewLineQty(e.target.value)} /></label>
            <label style={styles.label}>Prix unitaire ({purchaseCurrency})<input type="number" min="0" step="0.01" style={styles.input} value={newLinePrice} onChange={e => setNewLinePrice(e.target.value)} /></label>
          </div>
          <button type="button" style={{ ...styles.primary, marginTop: 12 }} onClick={addPurchaseLine}>+ Ajouter à l’achat</button>
        </div>
        <h4>Articles de l’achat ({purchaseLines.length})</h4>
        <div style={styles.tableWrap}><table style={styles.table}><thead><tr>{["Fourniture", "Quantité", `Prix unitaire (${purchaseCurrency})`, "Sous-total", "Action"].map(h => <th style={styles.th} key={h}>{h}</th>)}</tr></thead><tbody>
          {purchaseLines.length === 0 ? <tr><td style={styles.td} colSpan={5}>Aucune fourniture ajoutée.</td></tr> : purchaseLines.map(line => <tr key={line.produit_id}><td style={styles.td}>{line.nom}</td><td style={styles.td}><input aria-label="Quantité" type="number" min="0.001" step="0.001" style={{ ...styles.input, width: 100 }} value={line.quantite} onChange={e => setPurchaseLines(xs => xs.map(x => x.produit_id === line.produit_id ? { ...x, quantite: e.target.value } : x))} /></td><td style={styles.td}><input aria-label="Prix unitaire" type="number" min="0" step="0.01" style={{ ...styles.input, width: 130 }} value={line.prix_unitaire} onChange={e => setPurchaseLines(xs => xs.map(x => x.produit_id === line.produit_id ? { ...x, prix_unitaire: e.target.value } : x))} /></td><td style={styles.td}>{money(Number(line.quantite) * Number(line.prix_unitaire))} {purchaseCurrency}</td><td style={styles.td}><button type="button" style={styles.secondary} onClick={() => setPurchaseLines(xs => xs.filter(x => x.produit_id !== line.produit_id))}>Retirer</button></td></tr>)}
        </tbody></table></div>
        <label style={{ ...styles.label, marginTop: 14 }}>Notes<textarea style={{ ...styles.input, minHeight: 72 }} value={purchaseNotes} onChange={e => setPurchaseNotes(e.target.value)} /></label>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: 16 }}><strong style={{ fontSize: 20 }}>Total : {money(purchaseTotal)} {purchaseCurrency}</strong><button type="button" style={styles.primary} disabled={saving || purchaseLines.length === 0} onClick={() => void saveAndValidatePurchase()}>{saving ? "Traitement…" : "Enregistrer et valider l’achat"}</button></div>
        {draftPurchaseId && <div style={{ marginTop: 12 }}><p style={styles.muted}>Un brouillon a été créé (ID : {draftPurchaseId}). Si la validation a échoué, tu peux la relancer sans recréer l’achat.</p><button type="button" style={styles.secondary} disabled={saving} onClick={() => void validatePurchase(draftPurchaseId)}>Réessayer la validation</button></div>}
        <p style={styles.muted}>La validation augmente le stock et met à jour uniquement le prix d’achat correspondant à la devise choisie. Le prix d’achat dans l’autre devise reste inchangé.</p>
      </section>
      <section style={styles.card}><h3>Historique des achats</h3>{loading ? "Chargement…" : <div style={styles.tableWrap}><table style={styles.table}><thead><tr>{["N° achat", "Date", "Fournisseur", "Total", "Payé", "Devise", "Statut", "Action"].map(h => <th style={styles.th} key={h}>{h}</th>)}</tr></thead><tbody>{rows.length === 0 ? <tr><td style={styles.td} colSpan={8}>Aucun achat enregistré pour le moment.</td></tr> : rows.map(r => <tr key={r.id}><td style={styles.td}>{r.numero_achat}</td><td style={styles.td}>{r.date_achat}</td><td style={styles.td}>{suppliers.find(f => f.id === r.fournisseur_id)?.nom || "—"}</td><td style={styles.td}>{money(r.montant_total)} {r.devise}</td><td style={styles.td}>{money(r.montant_paye)} {r.devise}</td><td style={styles.td}>{r.devise}</td><td style={styles.td}>{r.statut}</td><td style={styles.td}>{r.statut === "brouillon" ? <button type="button" style={styles.secondary} disabled={saving} onClick={() => void validatePurchase(r.id)}>Valider</button> : "—"}</td></tr>)}</tbody></table></div>}</section>
    </>}
    {tableConfig && page !== "office-achats" && <section style={styles.card}><h3>{tableConfig.heading}</h3>{loading ? "Chargement…" : renderTable(rows, tableConfig.columns, "Aucune opération enregistrée pour le moment.")}<p style={styles.muted}>Les opérations sont affichées en lecture seule dans cette première intégration. La création et validation des achats/ventes, les paiements et la gestion de caisse seront raccordés aux formulaires métier dédiés.</p></section>}
    {page === "office-rapports" && <section style={styles.card}><h3>Indicateurs du catalogue</h3><div style={styles.grid}><div><div style={styles.muted}>Nombre de produits</div><strong>{products.length}</strong></div><div><div style={styles.muted}>Produits en alerte</div><strong>{lowStock.length}</strong></div><div><div style={styles.muted}>Valeur d’achat du stock (CDF)</div><strong>{money(stockValueCDF)} CDF</strong></div></div><p style={styles.muted}>Les rapports consolidés des ventes, marges, achats et paiements seront disponibles lorsque les formulaires d’opérations seront raccordés.</p></section>}
    {loading && page !== "office-produits" && <p style={styles.muted}>Chargement des données…</p>}
  </main>
}
