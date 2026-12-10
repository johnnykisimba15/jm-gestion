import { useEffect, useState } from "react"
import type { CSSProperties } from "react"
import { supabase } from "./lib/supabaseClient"

type Props = {
  establishmentId: string
  onBack: () => void
}

type Facture = {
  id: string
  vente_id: string
  numero_facture: string
  client_id: string | null
  devise: "CDF" | "USD"
  sous_total: number
  remise: number
  total: number
  montant_paye: number
  reste_a_payer: number
  date_facture: string
  client?: {
    nom: string
    postnom: string | null
    prenom: string | null
    telephone: string | null
  } | null
  vente?: {
    mode_paiement: string
    numero_vente: string
  } | null
}

type Ligne = {
  id: string
  nom_produit: string
  unite: string
  quantite: number
  prix_unitaire: number
  total_ligne: number
}

type Etablissement = {
  id: string
  nom: string
  adresse?: string | null
  ville?: string | null
  telephone?: string | null
  email?: string | null
  email_facture?: string | null
  logo_url?: string | null
  pied_facture?: string | null
  rccm?: string | null
  numero_rccm?: string | null
  nif?: string | null
  numero_impot?: string | null
  id_nat?: string | null
  identification_nationale?: string | null
  [key: string]: unknown
}

type FormatFacture = "A4" | "A5" | "THERMIQUE_80" | "THERMIQUE_58" | "PERSONNALISE"

const formatOptions: { value: FormatFacture; label: string }[] = [
  { value: "A4", label: "A4 — 210 × 297 mm" },
  { value: "A5", label: "A5 — 148 × 210 mm" },
  { value: "THERMIQUE_80", label: "Thermique — 80 mm" },
  { value: "THERMIQUE_58", label: "Thermique — 58 mm" },
  { value: "PERSONNALISE", label: "Dimensions personnalisées" },
]

export default function Factures({ establishmentId, onBack }: Props) {
  const [factures, setFactures] = useState<Facture[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState<Facture | null>(null)
  const [lignes, setLignes] = useState<Ligne[]>([])
  const [etablissement, setEtablissement] = useState<Etablissement | null>(null)
  const [formatFacture, setFormatFacture] = useState<FormatFacture>("A4")
  const [largeurPersonnalisee, setLargeurPersonnalisee] = useState(80)
  const [hauteurPersonnalisee, setHauteurPersonnalisee] = useState(200)

  useEffect(() => {
    void charger()
  }, [establishmentId])

  async function charger() {
    setLoading(true)
    try {
      // SELECT * évite de supposer que les colonnes fiscales existent toutes.
      const { data: establishment, error: establishmentError } = await supabase
        .from("etablissements")
        .select("*")
        .eq("id", establishmentId)
        .single()

      if (establishmentError) {
        console.error("Erreur établissement :", establishmentError)
      } else {
        setEtablissement(establishment as Etablissement)
      }

      const { data, error } = await supabase
        .from("factures")
        .select(`
          *,
          client:clients(nom, postnom, prenom, telephone),
          vente:ventes(mode_paiement, numero_vente)
        `)
        .eq("etablissement_id", establishmentId)
        .order("date_facture", { ascending: false })

      if (error) {
        console.error(error)
        alert(`Erreur de chargement des factures : ${error.message}`)
      } else {
        setFactures((data || []) as Facture[])
      }
    } catch (error) {
      console.error(error)
      alert("Une erreur est survenue lors du chargement des factures.")
    } finally {
      setLoading(false)
    }
  }

  async function ouvrirFacture(facture: Facture) {
    setSelected(facture)
    setLignes([])
    const { data, error } = await supabase
      .from("lignes_vente")
      .select("id, nom_produit, unite, quantite, prix_unitaire, total_ligne")
      .eq("vente_id", facture.vente_id)
      .order("id", { ascending: true })

    if (error) {
      console.error(error)
      alert("Impossible de charger les produits de cette facture.")
      return
    }
    setLignes((data || []) as Ligne[])
  }

  function dimensionsImpression() {
    if (formatFacture === "A4") return { largeur: 210, hauteur: 297 }
    if (formatFacture === "A5") return { largeur: 148, hauteur: 210 }
    if (formatFacture === "THERMIQUE_80") {
      return { largeur: 80, hauteur: Math.max(180, 120 + lignes.length * 9) }
    }
    if (formatFacture === "THERMIQUE_58") {
      return { largeur: 58, hauteur: Math.max(180, 120 + lignes.length * 10) }
    }
    return {
      largeur: Math.max(40, Math.min(500, Number(largeurPersonnalisee) || 80)),
      hauteur: Math.max(60, Math.min(1000, Number(hauteurPersonnalisee) || 200)),
    }
  }

  function imprimer() {
    if (!selected) {
      alert("Ouvrez d'abord une facture.")
      return
    }
    window.print()
  }

  function montant(value: number | null | undefined, devise: string) {
    return `${Number(value || 0).toLocaleString("fr-FR", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })} ${devise}`
  }

  function nomClient(client: Facture["client"]) {
    if (!client) return "Client comptoir"
    return [client.prenom, client.postnom, client.nom].filter(Boolean).join(" ")
  }

  function statutFacture(facture: Facture) {
    const total = Number(facture.total || 0)
    const paye = Number(facture.montant_paye || 0)
    const reste = Number(facture.reste_a_payer || 0)
    if (total <= 0) return { label: "N/A", background: "#e2e8f0", color: "#334155" }
    if (reste <= 0 || paye >= total) return { label: "PAYÉ", background: "#dcfce7", color: "#166534" }
    if (paye > 0 && reste > 0) return { label: "PARTIEL", background: "#fef3c7", color: "#92400e" }
    return { label: "CRÉDIT", background: "#fee2e2", color: "#991b1b" }
  }

  function valeurEtablissement(...cles: string[]) {
    if (!etablissement) return ""
    for (const cle of cles) {
      const valeur = etablissement[cle]
      if (typeof valeur === "string" && valeur.trim()) return valeur.trim()
    }
    return ""
  }

  const filtrées = factures.filter((f) => {
    const texte = search.toLowerCase().trim()
    if (!texte) return true
    return [
      f.numero_facture,
      f.client?.nom,
      f.client?.postnom,
      f.client?.prenom,
      f.client?.telephone,
      f.vente?.numero_vente,
    ].some((v) => String(v || "").toLowerCase().includes(texte))
  })

  const dimensions = dimensionsImpression()
  const largeurZone = Math.max(40, dimensions.largeur - 8)
  const thermal = formatFacture === "THERMIQUE_80" || formatFacture === "THERMIQUE_58"
  const factureCompacte = thermal || formatFacture === "PERSONNALISE" && dimensions.largeur < 100

  return (
    <div style={pageStyle}>
      <style>{`
        @media print {
          @page {
            size: ${dimensions.largeur}mm ${dimensions.hauteur}mm;
            margin: 3mm;
          }
          html, body, #root {
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            min-height: 0 !important;
            background: #fff !important;
            overflow: visible !important;
          }
          body * { visibility: hidden !important; }
          .no-print { display: none !important; }
          .modal-overlay, .modal-overlay * { visibility: visible !important; }
          .modal-overlay {
            position: static !important;
            display: block !important;
            inset: auto !important;
            width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            padding: 0 !important;
            margin: 0 !important;
            overflow: visible !important;
            background: #fff !important;
          }
          .print-zone {
            display: block !important;
            position: static !important;
            width: ${largeurZone}mm !important;
            max-width: ${largeurZone}mm !important;
            min-width: 0 !important;
            margin: 0 auto !important;
            padding: ${thermal ? "1mm" : "4mm"} !important;
            border: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            overflow: visible !important;
            color: #000 !important;
            background: #fff !important;
            font-size: ${factureCompacte ? "9px" : "12px"} !important;
          }
          .print-zone * {
            visibility: visible !important;
            box-sizing: border-box !important;
            overflow-wrap: anywhere !important;
            color: #000 !important;
            box-shadow: none !important;
          }
          .invoice-header {
            display: ${thermal ? "block" : "flex"} !important;
            gap: 3mm !important;
          }
          .invoice-header h1 { font-size: ${thermal ? "14px" : "20px"} !important; }
          .invoice-logo { display: ${thermal ? "none" : "flex"} !important; }
          .invoice-number-box {
            min-width: 0 !important;
            text-align: ${thermal ? "left" : "right"} !important;
            margin-top: 3mm !important;
          }
          .client-box {
            display: block !important;
            padding: 2mm !important;
            margin: 3mm 0 !important;
            background: #fff !important;
          }
          .client-status { margin: 2mm 0 0 !important; text-align: left !important; }
          .invoice-items-wrap { overflow: visible !important; }
          .invoice-items {
            width: 100% !important;
            min-width: 0 !important;
            table-layout: fixed !important;
            font-size: ${factureCompacte ? "8px" : "11px"} !important;
          }
          .invoice-items th, .invoice-items td {
            padding: ${thermal ? "2px" : "6px"} !important;
            white-space: normal !important;
            overflow-wrap: anywhere !important;
          }
          .invoice-items th:nth-child(2),
          .invoice-items td:nth-child(2) { display: ${thermal ? "none" : "table-cell"} !important; }
          .invoice-bottom { display: block !important; margin-top: 4mm !important; }
          .invoice-payment { margin-bottom: 4mm !important; }
          .invoice-totals { width: 100% !important; max-width: 100% !important; }
          .invoice-total-line { gap: 2mm !important; font-size: ${factureCompacte ? "9px" : "12px"} !important; }
          .invoice-footer { margin-top: 5mm !important; padding-top: 3mm !important; }
          .invoice-footer div { font-size: ${factureCompacte ? "8px" : "11px"} !important; }
          table { page-break-inside: auto; }
          tr { page-break-inside: avoid; page-break-after: auto; }
        }
      `}</style>

      <header style={headerStyle} className="no-print">
        <div>
          <h1 style={titleStyle}>🧾 Factures</h1>
          <p style={subtitleStyle}>Gestion, recherche et impression des factures</p>
        </div>
        <button onClick={onBack} style={secondaryButton}>← Retour</button>
      </header>

      <main style={mainStyle} className="no-print">
        <div style={toolbar}>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔎 Rechercher facture, client, téléphone..."
            style={inputStyle}
          />
          <button onClick={() => void charger()} style={secondaryButton}>🔄 Actualiser</button>
        </div>

        <div style={statsGrid}>
          <StatCard icon="🧾" label="Factures" value={factures.length} />
          <StatCard icon="✅" label="Payées" value={factures.filter((f) => statutFacture(f).label === "PAYÉ").length} />
          <StatCard icon="🟠" label="Partiellement payées" value={factures.filter((f) => statutFacture(f).label === "PARTIEL").length} />
          <StatCard icon="🔴" label="Crédits" value={factures.filter((f) => statutFacture(f).label === "CRÉDIT").length} />
        </div>

        {loading ? (
          <div style={loadingBox}><div style={loadingIcon}>⏳</div><p>Chargement des factures...</p></div>
        ) : filtrées.length === 0 ? (
          <div style={emptyBox}>
            <div style={emptyIcon}>🧾</div>
            <h3>Aucune facture trouvée</h3>
            <p>Aucune facture ne correspond à votre recherche.</p>
          </div>
        ) : (
          <div style={tableWrapper}>
            <table style={tableStyle}>
              <thead><tr>
                {["N° Facture", "Date", "Client", "Vente", "Total", "Payé", "Reste", "Statut", "Action"].map((label) => <th key={label} style={th}>{label}</th>)}
              </tr></thead>
              <tbody>
                {filtrées.map((facture) => {
                  const statut = statutFacture(facture)
                  return (
                    <tr key={facture.id} style={rowStyle}>
                      <td style={td}><strong style={{ color: "#8f1d1d" }}>{facture.numero_facture}</strong></td>
                      <td style={td}>{new Date(facture.date_facture).toLocaleDateString("fr-FR")}</td>
                      <td style={td}>
                        <strong>{nomClient(facture.client)}</strong>
                        {facture.client?.telephone && <div style={{ color: "#64748b", fontSize: 12, marginTop: 3 }}>{facture.client.telephone}</div>}
                      </td>
                      <td style={td}>{facture.vente?.numero_vente || "-"}</td>
                      <td style={td}><strong>{montant(facture.total, facture.devise)}</strong></td>
                      <td style={td}>{montant(facture.montant_paye, facture.devise)}</td>
                      <td style={td}><strong style={{ color: Number(facture.reste_a_payer) > 0 ? "#dc2626" : "#16a34a" }}>{montant(facture.reste_a_payer, facture.devise)}</strong></td>
                      <td style={td}><span style={{ ...statusBadge, background: statut.background, color: statut.color }}>{statut.label}</span></td>
                      <td style={td}><button onClick={() => void ouvrirFacture(facture)} style={primaryButton}>👁️ Voir</button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {selected && (
        <div className="modal-overlay" style={modalOverlay} onClick={() => setSelected(null)}>
          <div className="print-zone" onClick={(e) => e.stopPropagation()} style={invoiceStyle}>
            <div className="invoice-header" style={invoiceHeader}>
              <div className="invoice-logo" style={logoContainer}>
                {etablissement?.logo_url ? (
                  <img src={etablissement.logo_url} alt="Logo de l'établissement" style={logoStyle} />
                ) : (
                  <div style={logoPlaceholder}>JM</div>
                )}
              </div>

              <div style={companyInfo}>
                <h1 style={{ margin: 0, fontSize: 24, color: "#111827" }}>{etablissement?.nom || "JM GESTION"}</h1>
                {etablissement?.adresse && <div style={companyLine}>Adresse : {etablissement.adresse}</div>}
                {etablissement?.ville && <div style={companyLine}>Ville : {etablissement.ville}</div>}
                {etablissement?.telephone && <div style={companyLine}>Tél. : {etablissement.telephone}</div>}
                {(etablissement?.email_facture || etablissement?.email) && <div style={companyLine}>E-mail : {etablissement.email_facture || etablissement.email}</div>}
                {valeurEtablissement("rccm", "numero_rccm", "RCCM") && <div style={companyLine}>RCCM : {valeurEtablissement("rccm", "numero_rccm", "RCCM")}</div>}
                {valeurEtablissement("numero_impot", "nif", "numero_fiscal", "NIF") && <div style={companyLine}>N° fiscal / NIF : {valeurEtablissement("numero_impot", "nif", "numero_fiscal", "NIF")}</div>}
                {valeurEtablissement("id_nat", "identification_nationale", "numero_identification_nationale") && <div style={companyLine}>ID Nat. : {valeurEtablissement("id_nat", "identification_nationale", "numero_identification_nationale")}</div>}
              </div>

              <div className="invoice-number-box" style={invoiceNumberBox}>
                <div style={{ fontSize: 14, color: "#64748b", fontWeight: "bold", letterSpacing: 1 }}>FACTURE</div>
                <div style={{ fontSize: 23, fontWeight: "bold", color: "#8f1d1d", marginTop: 5 }}>{selected.numero_facture}</div>
                <div style={{ marginTop: 8, color: "#475569" }}>Date : {new Date(selected.date_facture).toLocaleDateString("fr-FR")}</div>
                {selected.vente?.numero_vente && <div style={{ marginTop: 4, color: "#475569" }}>Vente : {selected.vente.numero_vente}</div>}
              </div>
            </div>

            <div style={separator} />

            <div className="client-box" style={clientBox}>
              <div>
                <div style={sectionLabel}>FACTURÉ À</div>
                <div style={{ fontSize: 17, fontWeight: "bold", marginTop: 5 }}>{nomClient(selected.client)}</div>
                {selected.client?.telephone && <div style={{ marginTop: 4, color: "#64748b" }}>Téléphone : {selected.client.telephone}</div>}
              </div>
              <div className="client-status" style={{ marginLeft: "auto", textAlign: "right" }}>
                <div style={sectionLabel}>STATUT</div>
                <div style={{ marginTop: 7 }}>
                  {(() => {
                    const statut = statutFacture(selected)
                    return <span style={{ ...statusBadgeLarge, background: statut.background, color: statut.color }}>{statut.label}</span>
                  })()}
                </div>
              </div>
            </div>

            <div className="invoice-items-wrap" style={{ overflowX: "auto" }}>
              <table className="invoice-items" style={{ ...tableStyle, marginTop: 10, minWidth: 650 }}>
                <thead><tr>
                  <th style={th}>Produit / Service</th>
                  <th style={th}>Unité</th>
                  <th style={{ ...th, textAlign: "center" }}>Qté</th>
                  <th style={{ ...th, textAlign: "right" }}>Prix unitaire</th>
                  <th style={{ ...th, textAlign: "right" }}>Total</th>
                </tr></thead>
                <tbody>
                  {lignes.length === 0 ? (
                    <tr><td colSpan={5} style={{ ...td, textAlign: "center", padding: 25, color: "#64748b" }}>Aucune ligne trouvée</td></tr>
                  ) : lignes.map((ligne) => (
                    <tr key={ligne.id}>
                      <td style={td}><strong>{ligne.nom_produit}</strong></td>
                      <td style={td}>{ligne.unite || "-"}</td>
                      <td style={{ ...td, textAlign: "center" }}>{ligne.quantite}</td>
                      <td style={{ ...td, textAlign: "right" }}>{montant(ligne.prix_unitaire, selected.devise)}</td>
                      <td style={{ ...td, textAlign: "right", fontWeight: "bold" }}>{montant(ligne.total_ligne, selected.devise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="invoice-bottom" style={bottomSection}>
              <div className="invoice-payment" style={paymentInfo}>
                <div style={sectionLabel}>PAIEMENT</div>
                <div style={{ marginTop: 8 }}>Mode de paiement : <strong style={{ marginLeft: 5 }}>{selected.vente?.mode_paiement || "-"}</strong></div>
                <div style={{ marginTop: 8 }}>Devise : <strong style={{ marginLeft: 5 }}>{selected.devise}</strong></div>
              </div>
              <div className="invoice-totals" style={totals}>
                <div className="invoice-total-line" style={totalLine}><span>Sous-total</span><strong>{montant(selected.sous_total, selected.devise)}</strong></div>
                <div className="invoice-total-line" style={totalLine}><span>Remise</span><strong>{montant(selected.remise, selected.devise)}</strong></div>
                <div className="invoice-total-line" style={{ ...totalLine, fontSize: 20, borderTop: "2px solid #111827", paddingTop: 10, marginTop: 8 }}><span>TOTAL</span><strong>{montant(selected.total, selected.devise)}</strong></div>
                <div className="invoice-total-line" style={totalLine}><span>Montant payé</span><strong style={{ color: "#16a34a" }}>{montant(selected.montant_paye, selected.devise)}</strong></div>
                <div className="invoice-total-line" style={{ ...totalLine, color: Number(selected.reste_a_payer) > 0 ? "#dc2626" : "#16a34a" }}><span>Reste à payer</span><strong>{montant(selected.reste_a_payer, selected.devise)}</strong></div>
              </div>
            </div>

            <div className="invoice-footer" style={invoiceFooter}>
              <div style={{ fontWeight: "bold", marginBottom: 8 }}>{etablissement?.pied_facture || "Merci pour votre confiance."}</div>
              <div style={{ fontSize: 12, color: "#94a3b8" }}>Facture générée par JM GESTION</div>
            </div>

            <div className="no-print" style={printSettings}>
              <div style={settingField}>
                <label style={settingLabel}>Format d’impression</label>
                <select value={formatFacture} onChange={(e) => setFormatFacture(e.target.value as FormatFacture)} style={settingInput}>
                  {formatOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </div>
              {formatFacture === "PERSONNALISE" && (
                <>
                  <div style={settingField}>
                    <label style={settingLabel}>Largeur (mm)</label>
                    <input type="number" min={40} max={500} value={largeurPersonnalisee} onChange={(e) => setLargeurPersonnalisee(Number(e.target.value))} style={settingInput} />
                  </div>
                  <div style={settingField}>
                    <label style={settingLabel}>Hauteur (mm)</label>
                    <input type="number" min={60} max={1000} value={hauteurPersonnalisee} onChange={(e) => setHauteurPersonnalisee(Number(e.target.value))} style={settingInput} />
                  </div>
                </>
              )}
              <p style={printHint}>
                {thermal
                  ? "Pour une imprimante thermique, sélectionnez aussi le rouleau 58 mm ou 80 mm dans les préférences d’impression de Windows. La hauteur estimée dépend du nombre d’articles."
                  : "Le format choisi est transmis à la fenêtre d’impression. Le pilote de l’imprimante peut proposer ses propres formats papier."}
              </p>
            </div>

            <div className="no-print" style={printButtons}>
              <button onClick={imprimer} style={primaryButton}>🖨️ Imprimer</button>
              <button onClick={() => setSelected(null)} style={secondaryButton}>Fermer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({ icon, label, value }: { icon: string; label: string; value: number }) {
  return (
    <div style={statCard}>
      <div style={statIcon}>{icon}</div>
      <div><div style={statLabel}>{label}</div><div style={statValue}>{value}</div></div>
    </div>
  )
}

// STYLES
const pageStyle: CSSProperties = { minHeight: "100vh", background: "#f8fafc", fontFamily: "Arial, Helvetica, sans-serif", color: "#0f172a" }
const headerStyle: CSSProperties = { background: "#fff", borderBottom: "1px solid #e5e7eb", padding: "20px 30px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 20 }
const titleStyle: CSSProperties = { margin: 0, fontSize: 28, color: "#111827" }
const subtitleStyle: CSSProperties = { margin: "5px 0 0", color: "#64748b" }
const mainStyle: CSSProperties = { maxWidth: 1400, margin: "auto", padding: 30 }
const toolbar: CSSProperties = { display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap" }
const inputStyle: CSSProperties = { flex: 1, minWidth: 250, padding: "13px 15px", border: "1px solid #cbd5e1", borderRadius: 9, fontSize: 15, outline: "none", background: "#fff" }
const statsGrid: CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 15, marginBottom: 25 }
const statCard: CSSProperties = { background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12, padding: 18, display: "flex", alignItems: "center", gap: 15, boxShadow: "0 2px 8px rgba(15,23,42,.04)" }
const statIcon: CSSProperties = { fontSize: 28 }
const statLabel: CSSProperties = { color: "#64748b", fontSize: 13 }
const statValue: CSSProperties = { fontSize: 24, fontWeight: "bold", marginTop: 3 }
const tableWrapper: CSSProperties = { overflowX: "auto", background: "#fff", borderRadius: 12, border: "1px solid #e5e7eb", boxShadow: "0 2px 10px rgba(15,23,42,.04)" }
const tableStyle: CSSProperties = { width: "100%", borderCollapse: "collapse", minWidth: 900 }
const th: CSSProperties = { padding: 13, textAlign: "left", background: "#f1f5f9", borderBottom: "1px solid #e2e8f0", fontSize: 13, color: "#334155", whiteSpace: "nowrap" }
const td: CSSProperties = { padding: 13, borderBottom: "1px solid #e5e7eb", verticalAlign: "middle" }
const rowStyle: CSSProperties = { background: "#fff" }
const primaryButton: CSSProperties = { border: "none", background: "#8f1d1d", color: "#fff", padding: "10px 15px", borderRadius: 8, cursor: "pointer", fontWeight: "bold", whiteSpace: "nowrap" }
const secondaryButton: CSSProperties = { border: "1px solid #cbd5e1", background: "#fff", color: "#334155", padding: "10px 15px", borderRadius: 8, cursor: "pointer", fontWeight: 600, whiteSpace: "nowrap" }
const statusBadge: CSSProperties = { display: "inline-block", padding: "5px 9px", borderRadius: 999, fontSize: 11, fontWeight: "bold", whiteSpace: "nowrap" }
const statusBadgeLarge: CSSProperties = { display: "inline-block", padding: "7px 13px", borderRadius: 999, fontSize: 12, fontWeight: "bold" }
const loadingBox: CSSProperties = { background: "#fff", borderRadius: 12, padding: 50, textAlign: "center", border: "1px solid #e5e7eb" }
const loadingIcon: CSSProperties = { fontSize: 35 }
const emptyBox: CSSProperties = { background: "#fff", borderRadius: 12, padding: 60, textAlign: "center", border: "1px solid #e5e7eb" }
const emptyIcon: CSSProperties = { fontSize: 45 }
const modalOverlay: CSSProperties = { position: "fixed", inset: 0, background: "rgba(15,23,42,.65)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, overflowY: "auto", zIndex: 1000 }
const invoiceStyle: CSSProperties = { background: "#fff", padding: 35, maxWidth: 950, width: "100%", borderRadius: 10, boxShadow: "0 20px 60px rgba(0,0,0,.25)", margin: "30px auto" }
const invoiceHeader: CSSProperties = { display: "flex", gap: 20, alignItems: "flex-start" }
const logoContainer: CSSProperties = { width: 90, minWidth: 90, height: 90, display: "flex", alignItems: "center", justifyContent: "center" }
const logoStyle: CSSProperties = { width: 90, height: 90, objectFit: "contain" }
const logoPlaceholder: CSSProperties = { width: 75, height: 75, borderRadius: 12, background: "#f4e2e2", color: "#8f1d1d", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, fontWeight: "bold" }
const companyInfo: CSSProperties = { flex: 1, minWidth: 0 }
const companyLine: CSSProperties = { marginTop: 5, color: "#64748b", fontSize: 13 }
const invoiceNumberBox: CSSProperties = { textAlign: "right", minWidth: 210 }
const separator: CSSProperties = { borderTop: "1px solid #e2e8f0", margin: "25px 0" }
const clientBox: CSSProperties = { padding: 17, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 9, marginBottom: 20, display: "flex", justifyContent: "space-between", gap: 20 }
const sectionLabel: CSSProperties = { fontSize: 11, fontWeight: "bold", color: "#64748b", letterSpacing: 1 }
const bottomSection: CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 30, marginTop: 25 }
const paymentInfo: CSSProperties = { flex: 1, color: "#475569", minWidth: 0 }
const totals: CSSProperties = { width: 360, maxWidth: "100%" }
const totalLine: CSSProperties = { display: "flex", justifyContent: "space-between", gap: 20, lineHeight: 1.8, marginBottom: 5 }
const invoiceFooter: CSSProperties = { textAlign: "center", marginTop: 45, paddingTop: 20, borderTop: "1px solid #e2e8f0", color: "#64748b" }
const printButtons: CSSProperties = { display: "flex", justifyContent: "center", gap: 10, marginTop: 25, paddingTop: 20, borderTop: "1px solid #e2e8f0", flexWrap: "wrap" }
const printSettings: CSSProperties = { display: "flex", alignItems: "end", gap: 12, flexWrap: "wrap", marginTop: 25, padding: 15, border: "1px solid #e2e8f0", borderRadius: 9, background: "#f8fafc" }
const settingField: CSSProperties = { display: "flex", flexDirection: "column", gap: 6, minWidth: 150 }
const settingLabel: CSSProperties = { fontSize: 12, fontWeight: "bold", color: "#475569" }
const settingInput: CSSProperties = { padding: "9px 10px", border: "1px solid #cbd5e1", borderRadius: 7, background: "#fff", fontSize: 13, maxWidth: 240 }
const printHint: CSSProperties = { width: "100%", margin: 0, color: "#64748b", fontSize: 12, lineHeight: 1.5 }
