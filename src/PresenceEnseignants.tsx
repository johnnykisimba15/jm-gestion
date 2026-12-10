import { useEffect, useMemo, useState, type CSSProperties } from "react"
import ExcelJS from "exceljs"
import { supabase } from "./lib/supabaseClient"

type PresenceEnseignantsProps = { establishmentId: string; onBack: () => void }
type Enseignant = { id: string; nom: string; postnom: string | null; prenom: string | null; matricule: string | null; actif: boolean }
type Etablissement = { id: string; nom: string; ville: string | null; telephone: string | null; email: string | null; responsable_nom: string | null; responsable_fonction: string | null }
type StatutPresence = "present" | "absent" | "retard"
type PresenceEnseignant = { id: string; establishment_id: string; enseignant_id: string; date_presence: string; statut: StatutPresence; observation: string | null; created_at: string }
type LignePresence = { enseignantId: string; statut: StatutPresence; observation: string }

const statutLabels: Record<StatutPresence, string> = { present: "Présent", absent: "Absent", retard: "Retard" }
const statutIcons: Record<StatutPresence, string> = { present: "✓", absent: "✕", retard: "⏰" }
const RED = "#8F1D1D"
const DARK_RED = "#5F0F0F"

function getToday() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}
function formatDate(date: string) {
  if (!date) return "-"
  const parts = date.split("-")
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : date
}
function getNomComplet(enseignant: Enseignant) {
  return [enseignant.nom, enseignant.postnom, enseignant.prenom].filter(Boolean).join(" ").trim()
}

export default function PresenceEnseignants({ establishmentId, onBack }: PresenceEnseignantsProps) {
  const [enseignants, setEnseignants] = useState<Enseignant[]>([])
  const [presences, setPresences] = useState<PresenceEnseignant[]>([])
  const [etablissement, setEtablissement] = useState<Etablissement | null>(null)
  const [datePresence, setDatePresence] = useState(getToday())
  const [lignes, setLignes] = useState<LignePresence[]>([])
  const [recherche, setRecherche] = useState("")
  const [filtreStatut, setFiltreStatut] = useState<"tous" | StatutPresence>("tous")
  const [dateDebut, setDateDebut] = useState(getToday())
  const [dateFin, setDateFin] = useState(getToday())
  const [chargement, setChargement] = useState(true)
  const [sauvegarde, setSauvegarde] = useState(false)
  const [actualisation, setActualisation] = useState(false)
  const [exportEnCours, setExportEnCours] = useState(false)
  const [erreur, setErreur] = useState("")
  const [message, setMessage] = useState("")
  const [modeModification, setModeModification] = useState(false)

  async function chargerEtablissement() {
    const { data, error } = await supabase.from("etablissements")
      .select("id, nom, ville, telephone, email, responsable_nom, responsable_fonction")
      .eq("id", establishmentId).maybeSingle()
    if (error) throw new Error(`Erreur établissement : ${error.message}`)
    setEtablissement(data as Etablissement | null)
  }

  async function chargerEnseignants() {
    const { data, error } = await supabase.from("enseignants")
      .select("id, nom, postnom, prenom, matricule, actif")
      .eq("establishment_id", establishmentId).eq("actif", true).order("nom")
    if (error) throw new Error(`Erreur enseignants : ${error.message}`)
    setEnseignants((data ?? []) as Enseignant[])
  }

  async function chargerPresences() {
    const { data, error } = await supabase.from("presence_enseignants")
      .select("id, establishment_id, enseignant_id, date_presence, statut, observation, created_at")
      .eq("establishment_id", establishmentId).order("date_presence", { ascending: false })
    if (error) throw new Error(`Erreur présences enseignants : ${error.message}`)
    setPresences((data ?? []) as PresenceEnseignant[])
  }

  async function chargerDonnees() {
    try {
      setChargement(true); setErreur(""); setMessage("")
      await Promise.all([chargerEtablissement(), chargerEnseignants(), chargerPresences()])
    } catch (error) {
      console.error(error)
      setErreur(error instanceof Error ? error.message : "Impossible de charger les données.")
    } finally { setChargement(false); setActualisation(false) }
  }

  useEffect(() => { void chargerDonnees() }, [establishmentId])

  useEffect(() => {
    if (enseignants.length === 0) { setLignes([]); return }
    const existantes = presences.filter(p => p.date_presence === datePresence)
    setLignes(enseignants.map(enseignant => {
      const existante = existantes.find(p => p.enseignant_id === enseignant.id)
      return { enseignantId: enseignant.id, statut: existante?.statut ?? "present", observation: existante?.observation ?? "" }
    }))
    setModeModification(existantes.length > 0)
  }, [datePresence, enseignants, presences])

  const enseignantsMap = useMemo(() => {
    const map = new Map<string, Enseignant>()
    enseignants.forEach(e => map.set(e.id, e))
    return map
  }, [enseignants])

  const lignesFiltrees = useMemo(() => lignes.filter(ligne => {
    const enseignant = enseignantsMap.get(ligne.enseignantId)
    if (!enseignant) return false
    const texte = [enseignant.nom, enseignant.postnom ?? "", enseignant.prenom ?? "", enseignant.matricule ?? ""].join(" ").toLowerCase()
    const rechercheOK = !recherche.trim() || texte.includes(recherche.trim().toLowerCase())
    const statutOK = filtreStatut === "tous" || ligne.statut === filtreStatut
    return rechercheOK && statutOK
  }), [lignes, enseignantsMap, recherche, filtreStatut])

  const statistiquesJour = useMemo(() => {
    const total = lignes.length
    const presents = lignes.filter(l => l.statut === "present").length
    const absents = lignes.filter(l => l.statut === "absent").length
    const retards = lignes.filter(l => l.statut === "retard").length
    return { total, presents, absents, retards, taux: total === 0 ? 0 : Math.round(presents / total * 100) }
  }, [lignes])

  const statistiquesPeriode = useMemo(() => {
    const debut = dateDebut <= dateFin ? dateDebut : dateFin
    const fin = dateDebut <= dateFin ? dateFin : dateDebut
    const donnees = presences.filter(p => p.date_presence >= debut && p.date_presence <= fin)
    const presents = donnees.filter(p => p.statut === "present").length
    const absents = donnees.filter(p => p.statut === "absent").length
    const retards = donnees.filter(p => p.statut === "retard").length
    const total = donnees.length
    return { total, presents, absents, retards, taux: total === 0 ? 0 : Math.round(presents / total * 100) }
  }, [presences, dateDebut, dateFin])

  function modifierStatut(enseignantId: string, statut: StatutPresence) {
    setLignes(old => old.map(l => l.enseignantId === enseignantId ? { ...l, statut } : l))
  }
  function modifierObservation(enseignantId: string, observation: string) {
    setLignes(old => old.map(l => l.enseignantId === enseignantId ? { ...l, observation } : l))
  }
  function marquerTous(statut: StatutPresence) {
    setLignes(old => old.map(l => ({ ...l, statut })))
  }

  async function sauvegarder() {
    if (!establishmentId) { setErreur("Identifiant de l'établissement manquant."); return }
    if (!datePresence) { setErreur("Veuillez sélectionner une date."); return }
    if (lignes.length === 0) { setErreur("Aucun enseignant à enregistrer."); return }
    try {
      setSauvegarde(true); setErreur(""); setMessage("")
      const donnees = lignes.map(ligne => ({
        establishment_id: establishmentId, enseignant_id: ligne.enseignantId,
        date_presence: datePresence, statut: ligne.statut,
        observation: ligne.observation.trim() || null,
      }))
      const { error } = await supabase.from("presence_enseignants").upsert(donnees, { onConflict: "enseignant_id,date_presence" })
      if (error) throw new Error(error.message)
      setMessage(`Présences du ${formatDate(datePresence)} enregistrées avec succès.`)
      await chargerPresences()
      setModeModification(true)
    } catch (error) {
      console.error(error)
      setErreur(error instanceof Error ? `Erreur d'enregistrement : ${error.message}` : "Impossible d'enregistrer les présences.")
    } finally { setSauvegarde(false) }
  }

  async function actualiser() { setActualisation(true); await chargerDonnees() }

  async function telechargerExcel() {
    try {
      setExportEnCours(true); setErreur(""); setMessage("")
      const workbook = new ExcelJS.Workbook()
      workbook.creator = "JM DIGITAL - JM Gestion"
      workbook.subject = "Présence des enseignants"
      workbook.title = "Feuille de présence des enseignants"
      workbook.created = new Date()
      const sheet = workbook.addWorksheet("Présences enseignants", {
        pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
      })
      sheet.columns = [{ width: 9 }, { width: 35 }, { width: 20 }, { width: 18 }, { width: 38 }]
      const nomEtablissement = etablissement?.nom || "Établissement scolaire"
      sheet.mergeCells("A1:E1"); sheet.getCell("A1").value = nomEtablissement
      sheet.getCell("A1").font = { name: "Arial", size: 16, bold: true, color: { argb: "FF8F1D1D" } }
      sheet.getCell("A1").alignment = { horizontal: "center", vertical: "middle" }; sheet.getRow(1).height = 30
      sheet.mergeCells("A2:E2")
      sheet.getCell("A2").value = [etablissement?.ville, etablissement?.telephone ? `Tél. : ${etablissement.telephone}` : null, etablissement?.email].filter(Boolean).join(" | ")
      sheet.getCell("A2").alignment = { horizontal: "center" }
      sheet.getCell("A2").font = { name: "Arial", size: 10, color: { argb: "FF555555" } }
      sheet.mergeCells("A4:E4"); sheet.getCell("A4").value = "FEUILLE DE PRÉSENCE DES ENSEIGNANTS"
      sheet.getCell("A4").font = { name: "Arial", size: 14, bold: true, color: { argb: "FFFFFFFF" } }
      sheet.getCell("A4").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF8F1D1D" } }
      sheet.getCell("A4").alignment = { horizontal: "center", vertical: "middle" }; sheet.getRow(4).height = 27
      sheet.mergeCells("A5:E5"); sheet.getCell("A5").value = `Date de présence : ${formatDate(datePresence)}`
      sheet.getCell("A5").font = { name: "Arial", size: 11, bold: true }
      sheet.addRow([])
      const header = sheet.addRow(["N°", "Nom complet", "Matricule", "Statut", "Observation"])
      header.height = 25
      header.eachCell(cell => {
        cell.font = { name: "Arial", bold: true, color: { argb: "FFFFFFFF" } }
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF333333" } }
        cell.alignment = { horizontal: "center", vertical: "middle" }
        cell.border = { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } }
      })
      lignesFiltrees.forEach((ligne, index) => {
        const enseignant = enseignantsMap.get(ligne.enseignantId)
        if (!enseignant) return
        const row = sheet.addRow([index + 1, getNomComplet(enseignant), enseignant.matricule || "-", statutLabels[ligne.statut], ligne.observation || "-"])
        row.height = 23
        row.eachCell(cell => {
          cell.font = { name: "Arial", size: 10 }
          cell.alignment = { vertical: "middle", wrapText: true }
          cell.border = { top: { style: "thin", color: { argb: "FFDDDDDD" } }, bottom: { style: "thin", color: { argb: "FFDDDDDD" } }, left: { style: "thin", color: { argb: "FFDDDDDD" } }, right: { style: "thin", color: { argb: "FFDDDDDD" } } }
        })
        const statutCell = row.getCell(4)
        statutCell.font = { bold: true, color: { argb: ligne.statut === "present" ? "FF166534" : ligne.statut === "absent" ? "FF991B1B" : "FF92400E" } }
      })
      const totalRow = sheet.addRow(["", "TOTAL", "", `${lignesFiltrees.length} enseignant(s)`, ""])
      totalRow.font = { bold: true, color: { argb: "FF8F1D1D" } }
      sheet.addRow([])
      sheet.addRow(["", "Présents :", statistiquesJour.presents, "Absents :", statistiquesJour.absents])
      sheet.addRow(["", "Retards :", statistiquesJour.retards, "Taux de présence :", `${statistiquesJour.taux}%`])
      sheet.views = [{ state: "frozen", ySplit: 7 }]
      sheet.autoFilter = { from: "A7", to: "E7" }
      sheet.pageSetup.printArea = `A1:E${sheet.rowCount}`
      const buffer = await workbook.xlsx.writeBuffer()
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
      const url = URL.createObjectURL(blob)
      const lien = document.createElement("a")
      lien.href = url; lien.download = `Presences_Enseignants_${datePresence}.xlsx`
      document.body.appendChild(lien); lien.click(); lien.remove(); URL.revokeObjectURL(url)
      setMessage("Le fichier Excel a été téléchargé avec succès.")
    } catch (error) {
      console.error(error)
      setErreur(error instanceof Error ? `Erreur de téléchargement : ${error.message}` : "Impossible de télécharger le fichier Excel.")
    } finally { setExportEnCours(false) }
  }

  function imprimer() { window.print() }

  return (
    <div style={styles.page}>
      <style>{`
        * { box-sizing: border-box; }
        .print-only { display: none; }
        @media (max-width: 1000px) {
          .enseignants-stats { grid-template-columns: repeat(2, 1fr) !important; }
          .enseignants-filters { grid-template-columns: 1fr 1fr !important; }
        }
        @media (max-width: 650px) {
          .enseignants-filters { grid-template-columns: 1fr !important; }
          .enseignants-stats { grid-template-columns: 1fr 1fr !important; }
          .enseignants-header { flex-direction: column !important; align-items: stretch !important; }
          .enseignants-actions { width: 100% !important; flex-wrap: wrap !important; }
          .enseignants-actions button { flex: 1 1 140px !important; }
          .enseignants-table-wrapper { overflow-x: auto !important; }
          .enseignants-table { min-width: 900px !important; }
          .enseignants-date-card { flex-direction: column !important; align-items: stretch !important; }
          .enseignants-period { flex-direction: column !important; align-items: flex-start !important; }
        }
        @page { size: A4 landscape; margin: 14mm 12mm 16mm 12mm; }
        @media print {
          html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; color: #111 !important; font-family: Arial, sans-serif !important; print-color-adjust: exact !important; -webkit-print-color-adjust: exact !important; }
          body * { visibility: hidden; }
          .print-area, .print-area * { visibility: visible; }
          .print-area { position: absolute !important; left: 0 !important; top: 0 !important; width: 100% !important; padding: 0 !important; margin: 0 !important; border: none !important; border-radius: 0 !important; box-shadow: none !important; background: #fff !important; }
          .no-print { display: none !important; }
          .print-only { display: inline !important; }
          .enseignants-table-wrapper { overflow: visible !important; border: 1px solid #999 !important; border-radius: 0 !important; }
          .enseignants-table { width: 100% !important; min-width: 0 !important; border-collapse: collapse !important; font-size: 10px !important; }
          .enseignants-table thead { display: table-header-group !important; }
          .enseignants-table tr { break-inside: avoid !important; page-break-inside: avoid !important; }
          .enseignants-table th { background: #eee !important; color: #111 !important; border: 1px solid #777 !important; padding: 8px 6px !important; }
          .enseignants-table td { border: 1px solid #bbb !important; padding: 7px 6px !important; color: #111 !important; }
          .enseignants-stats { grid-template-columns: repeat(5, 1fr) !important; }
          .stat-card-print { border: 1px solid #bbb !important; break-inside: avoid !important; }
          .print-signatures { display: flex !important; justify-content: space-between !important; gap: 40px !important; margin-top: 35px !important; text-align: center !important; font-size: 11px !important; break-inside: avoid !important; }
          .signature-line { width: 210px; border-bottom: 1px solid #333; margin-top: 55px; }
          .print-footer { display: block !important; margin-top: 20px !important; padding-top: 8px !important; border-top: 1px solid #bbb !important; text-align: center !important; font-size: 9px !important; color: #555 !important; }
          .print-header-block { break-inside: avoid !important; }
        }
        @media screen { .print-signatures, .print-footer { display: none; } }
      `}</style>

      <div style={styles.container}>
        <div className="enseignants-header" style={styles.header}>
          <div>
            <button className="no-print" onClick={onBack} style={styles.backButton}>← Retour</button>
            <div style={styles.titleRow}>
              <div style={styles.titleIcon}>👨‍🏫</div>
              <div><h1 style={styles.title}>Présence des enseignants</h1><p style={styles.subtitle}>Gestion quotidienne de la présence du personnel enseignant</p></div>
            </div>
          </div>
          <div className="enseignants-actions no-print" style={styles.actions}>
            <button type="button" onClick={actualiser} disabled={actualisation} style={styles.secondaryButton}>🔄 {actualisation ? "Actualisation..." : "Actualiser"}</button>
            <button type="button" onClick={telechargerExcel} disabled={exportEnCours} style={styles.downloadButton}>📥 {exportEnCours ? "Préparation..." : "Télécharger Excel"}</button>
            <button type="button" onClick={imprimer} style={styles.printButton}>🖨️ Imprimer le document</button>
          </div>
        </div>

        {erreur && <div className="no-print" style={styles.error}>⚠️ <strong>{erreur}</strong></div>}
        {message && <div className="no-print" style={styles.success}>✅ {message}</div>}

        <div className="print-area" style={styles.card}>
          <div className="no-print enseignants-date-card" style={styles.dateCard}>
            <div style={styles.dateInfo}><div style={styles.dateIcon}>📅</div><div><div style={styles.dateLabel}>Date de présence</div><div style={styles.dateDescription}>Sélectionnez la journée à enregistrer.</div></div></div>
            <input type="date" value={datePresence} onChange={e => setDatePresence(e.target.value)} style={styles.dateInput} />
          </div>

          <div className="print-header-block" style={styles.printHeader}>
            <div style={{ flex: 1 }}>
              <div style={styles.logoText}>{etablissement?.nom || "ÉTABLISSEMENT SCOLAIRE"}</div>
              <div style={styles.schoolDetails}>
                {etablissement?.ville && <div>Ville : {etablissement.ville}</div>}
                {etablissement?.telephone && <div>Téléphone : {etablissement.telephone}</div>}
                {etablissement?.email && <div>Email : {etablissement.email}</div>}
                {etablissement?.responsable_nom && <div>{etablissement.responsable_fonction || "Responsable"} : {etablissement.responsable_nom}</div>}
              </div>
              <div style={styles.printDivider} />
              <h2 style={styles.printTitle}>FEUILLE DE PRÉSENCE DES ENSEIGNANTS</h2>
              <p style={styles.printSubtitle}>Date de présence : <strong>{formatDate(datePresence)}</strong></p>
            </div>
            <div style={styles.printDate}><strong>JM GESTION</strong><br />Document généré le<br /><strong>{formatDate(getToday())}</strong></div>
          </div>

          <div className="enseignants-stats" style={styles.statsGrid}>
            <StatCard icon="👨‍🏫" title="Enseignants" value={statistiquesJour.total} description="à enregistrer" />
            <StatCard icon="✓" title="Présents" value={statistiquesJour.presents} description="présents" />
            <StatCard icon="✕" title="Absents" value={statistiquesJour.absents} description="absents" />
            <StatCard icon="⏰" title="Retards" value={statistiquesJour.retards} description="retards" />
            <StatCard icon="📈" title="Taux" value={`${statistiquesJour.taux}%`} description="présence" />
          </div>

          <div className="no-print" style={styles.quickActions}>
            <div><div style={styles.quickTitle}>Marquage rapide</div><div style={styles.quickDescription}>Appliquer le même statut à tous les enseignants.</div></div>
            <div style={styles.quickButtons}>
              <button onClick={() => marquerTous("present")} style={styles.presentButton}>✓ Tous présents</button>
              <button onClick={() => marquerTous("absent")} style={styles.absentButton}>✕ Tous absents</button>
              <button onClick={() => marquerTous("retard")} style={styles.retardButton}>⏰ Tous en retard</button>
            </div>
          </div>

          <div className="no-print" style={styles.filterCard}>
            <div style={styles.filterTitle}>🔎 Rechercher / filtrer</div>
            <div className="enseignants-filters" style={styles.filterGrid}>
              <div><label style={styles.label}>Rechercher</label><input type="text" value={recherche} onChange={e => setRecherche(e.target.value)} placeholder="Nom, prénom, matricule..." style={styles.input} /></div>
              <div><label style={styles.label}>Statut</label><select value={filtreStatut} onChange={e => setFiltreStatut(e.target.value as "tous" | StatutPresence)} style={styles.input}><option value="tous">Tous les statuts</option><option value="present">Présent</option><option value="absent">Absent</option><option value="retard">Retard</option></select></div>
              <div><label style={styles.label}>Date début — statistiques</label><input type="date" value={dateDebut} onChange={e => setDateDebut(e.target.value)} style={styles.input} /></div>
              <div><label style={styles.label}>Date fin — statistiques</label><input type="date" value={dateFin} onChange={e => setDateFin(e.target.value)} style={styles.input} /></div>
            </div>
          </div>

          {chargement ? <div style={styles.loading}><div style={styles.loadingIcon}>⏳</div><strong>Chargement des enseignants...</strong></div> : enseignants.length === 0 ? <div style={styles.empty}><div style={styles.emptyIcon}>👨‍🏫</div><h3 style={styles.emptyTitle}>Aucun enseignant</h3><p style={styles.emptyText}>Aucun enseignant actif n'a été trouvé pour cet établissement.</p></div> : (
            <div className="enseignants-table-wrapper" style={styles.tableWrapper}>
              <table className="enseignants-table" style={styles.table}>
                <thead><tr><th style={styles.th}>N°</th><th style={{ ...styles.th, textAlign: "left" }}>Enseignant</th><th style={styles.th}>Matricule</th><th style={styles.th}>Statut</th><th style={{ ...styles.th, minWidth: "260px" }}>Observation</th></tr></thead>
                <tbody>{lignesFiltrees.map((ligne, index) => {
                  const enseignant = enseignantsMap.get(ligne.enseignantId)
                  if (!enseignant) return null
                  return <tr key={ligne.enseignantId}>
                    <td style={styles.td}>{index + 1}</td>
                    <td style={{ ...styles.td, textAlign: "left" }}><div style={styles.name}>{getNomComplet(enseignant)}</div></td>
                    <td style={styles.td}>{enseignant.matricule ?? "-"}</td>
                    <td style={styles.td}>
                      <select value={ligne.statut} onChange={e => modifierStatut(ligne.enseignantId, e.target.value as StatutPresence)} className="no-print" style={{ ...styles.statusSelect, ...(ligne.statut === "present" ? styles.statusPresent : ligne.statut === "absent" ? styles.statusAbsent : styles.statusRetard) }}>
                        <option value="present">Présent</option><option value="absent">Absent</option><option value="retard">Retard</option>
                      </select>
                      <span className="print-only" style={styles.printStatus}>{statutIcons[ligne.statut]} {statutLabels[ligne.statut]}</span>
                    </td>
                    <td style={styles.td}><input type="text" value={ligne.observation} onChange={e => modifierObservation(ligne.enseignantId, e.target.value)} placeholder="Ajouter une observation..." className="no-print" style={styles.observationInput} /><span className="print-only">{ligne.observation || "-"}</span></td>
                  </tr>
                })}</tbody>
              </table>
            </div>
          )}

          <div className="no-print" style={styles.saveArea}>
            <div>{modeModification ? <span style={styles.editInfo}>✏️ Une présence existe déjà pour cette date. L'enregistrement mettra les données à jour.</span> : <span style={styles.saveInfo}>💾 Vérifiez les statuts avant d'enregistrer.</span>}</div>
            <button onClick={sauvegarder} disabled={sauvegarde || lignes.length === 0} style={{ ...styles.saveButton, opacity: sauvegarde || lignes.length === 0 ? 0.6 : 1 }}>{sauvegarde ? "Enregistrement..." : modeModification ? "Mettre à jour" : "Enregistrer les présences"}</button>
          </div>

          <div className="enseignants-period" style={styles.periodCard}>
            <div><div style={styles.periodTitle}>📊 Résumé de la période</div><div style={styles.periodDescription}>Du <strong>{formatDate(dateDebut)}</strong> au <strong>{formatDate(dateFin)}</strong></div></div>
            <div style={styles.periodStats}><span>Présents : <strong>{statistiquesPeriode.presents}</strong></span><span>Absents : <strong>{statistiquesPeriode.absents}</strong></span><span>Retards : <strong>{statistiquesPeriode.retards}</strong></span><span style={styles.periodRate}>Taux : <strong>{statistiquesPeriode.taux}%</strong></span></div>
          </div>

          <div className="print-signatures">
            <div><strong>Le responsable du personnel</strong><div className="signature-line" /></div>
            <div><strong>La direction</strong><div className="signature-line" /></div>
          </div>
          <div className="print-footer">Document généré par JM Gestion — JM DIGITAL</div>
        </div>
      </div>
    </div>
  )
}

function StatCard({ icon, title, value, description }: { icon: string; title: string; value: number | string; description: string }) {
  return <div className="stat-card-print" style={styles.statCard}><div style={styles.statIcon}>{icon}</div><div><div style={styles.statTitle}>{title}</div><div style={styles.statValue}>{value}</div><div style={styles.statDescription}>{description}</div></div></div>
}

const styles: Record<string, CSSProperties> = {
  page: { minHeight: "100vh", padding: "24px", background: "linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)", color: "#0f172a", fontFamily: "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" },
  container: { maxWidth: "1500px", margin: "0 auto" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "20px", marginBottom: "22px" },
  backButton: { border: "none", background: "transparent", color: "#475569", cursor: "pointer", padding: 0, marginBottom: "12px", fontSize: "14px", fontWeight: 700 },
  titleRow: { display: "flex", alignItems: "center", gap: "14px" },
  titleIcon: { width: "58px", height: "58px", borderRadius: "16px", background: `linear-gradient(135deg, ${RED}, ${DARK_RED})`, color: "white", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "28px", boxShadow: "0 10px 25px rgba(95,15,15,.18)" },
  title: { margin: 0, fontSize: "29px", fontWeight: 900 },
  subtitle: { margin: "5px 0 0", color: "#64748b", fontSize: "14px" },
  actions: { display: "flex", gap: "10px", flexWrap: "wrap" },
  primaryButton: { border: "none", borderRadius: "11px", padding: "12px 17px", background: `linear-gradient(135deg, ${RED}, ${DARK_RED})`, color: "#fff", cursor: "pointer", fontWeight: 800 },
  secondaryButton: { border: "1px solid #cbd5e1", borderRadius: "11px", padding: "12px 17px", background: "#fff", color: "#334155", cursor: "pointer", fontWeight: 800 },
  downloadButton: { border: "1px solid #166534", borderRadius: "11px", padding: "12px 17px", background: "linear-gradient(135deg, #15803d, #166534)", color: "#fff", cursor: "pointer", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", gap: "9px", boxShadow: "0 5px 12px rgba(22,101,52,.16)" },
  printButton: { border: `1px solid ${DARK_RED}`, borderRadius: "11px", padding: "12px 17px", background: `linear-gradient(135deg, ${RED}, ${DARK_RED})`, color: "#fff", cursor: "pointer", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", gap: "9px", boxShadow: "0 5px 12px rgba(95,15,15,.20)" },
  error: { background: "#fef2f2", border: "1px solid #fecaca", color: "#991b1b", padding: "14px", borderRadius: "12px", marginBottom: "16px" },
  success: { background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#166534", padding: "14px", borderRadius: "12px", marginBottom: "16px" },
  card: { background: "#fff", border: "1px solid #e2e8f0", borderRadius: "20px", padding: "24px", boxShadow: "0 15px 45px rgba(15,23,42,.08)" },
  dateCard: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "20px", padding: "17px", borderRadius: "14px", background: "#f8fafc", border: "1px solid #e2e8f0", marginBottom: "20px" },
  dateInfo: { display: "flex", alignItems: "center", gap: "12px" }, dateIcon: { width: "43px", height: "43px", borderRadius: "11px", background: "#f4e2e2", color: RED, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px" },
  dateLabel: { fontWeight: 800, fontSize: "14px" }, dateDescription: { color: "#64748b", fontSize: "12px", marginTop: "3px" }, dateInput: { height: "43px", border: "1px solid #cbd5e1", borderRadius: "10px", padding: "0 12px", background: "#fff", fontSize: "14px", fontWeight: 700 },
  printHeader: { display: "flex", justifyContent: "space-between", gap: "20px", paddingBottom: "18px", borderBottom: "2px solid #8F1D1D", marginBottom: "20px" },
  logoText: { color: RED, fontWeight: 900, fontSize: "17px", letterSpacing: ".4px", textTransform: "uppercase" },
  schoolDetails: { color: "#444", fontSize: "11px", lineHeight: 1.7, marginTop: "7px" }, printDivider: { height: "2px", background: RED, marginTop: "10px", marginBottom: "10px" },
  printTitle: { margin: "5px 0 0", fontSize: "19px", fontWeight: 900, color: "#111" }, printSubtitle: { margin: "7px 0 0", color: "#475569", fontSize: "12px" }, printDate: { textAlign: "right", color: "#64748b", fontSize: "11px", lineHeight: 1.7, minWidth: "125px" },
  statsGrid: { display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "12px", marginBottom: "20px" }, statCard: { display: "flex", alignItems: "center", gap: "10px", padding: "14px", border: "1px solid #e2e8f0", borderRadius: "13px", background: "#fff" }, statIcon: { width: "40px", height: "40px", minWidth: "40px", borderRadius: "10px", background: "#f4e2e2", color: RED, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "19px" }, statTitle: { fontSize: "11px", color: "#64748b", fontWeight: 700 }, statValue: { fontSize: "21px", fontWeight: 900, marginTop: "2px" }, statDescription: { fontSize: "10px", color: "#94a3b8" },
  quickActions: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "15px", padding: "15px", borderRadius: "13px", background: "#f8fafc", border: "1px solid #e2e8f0", marginBottom: "18px" }, quickTitle: { fontWeight: 800, fontSize: "13px" }, quickDescription: { color: "#64748b", fontSize: "11px", marginTop: "3px" }, quickButtons: { display: "flex", flexWrap: "wrap", gap: "8px" },
  presentButton: { border: "1px solid #bbf7d0", background: "#dcfce7", color: "#166534", borderRadius: "8px", padding: "8px 11px", cursor: "pointer", fontWeight: 700, fontSize: "11px" }, absentButton: { border: "1px solid #fecaca", background: "#fee2e2", color: "#991b1b", borderRadius: "8px", padding: "8px 11px", cursor: "pointer", fontWeight: 700, fontSize: "11px" }, retardButton: { border: "1px solid #fde68a", background: "#fef3c7", color: "#92400e", borderRadius: "8px", padding: "8px 11px", cursor: "pointer", fontWeight: 700, fontSize: "11px" },
  filterCard: { padding: "17px", borderRadius: "14px", border: "1px solid #e2e8f0", background: "#fff", marginBottom: "18px" }, filterTitle: { fontWeight: 800, fontSize: "14px", marginBottom: "13px" }, filterGrid: { display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "12px" }, label: { display: "block", fontSize: "11px", fontWeight: 800, color: "#475569", marginBottom: "6px" }, input: { width: "100%", height: "40px", border: "1px solid #cbd5e1", borderRadius: "9px", padding: "0 10px", background: "#fff", color: "#0f172a", fontSize: "12px", outline: "none" },
  tableWrapper: { width: "100%", overflow: "hidden", border: "1px solid #e2e8f0", borderRadius: "14px" }, table: { width: "100%", borderCollapse: "collapse", fontSize: "12px" }, th: { padding: "12px 9px", background: "#f8fafc", color: "#475569", borderBottom: "1px solid #e2e8f0", fontWeight: 800, textAlign: "center", whiteSpace: "nowrap" }, td: { padding: "11px 9px", borderBottom: "1px solid #f1f5f9", textAlign: "center", color: "#334155", verticalAlign: "middle" }, name: { fontWeight: 800, color: "#0f172a" }, statusSelect: { minWidth: "125px", height: "35px", borderRadius: "8px", padding: "0 8px", fontWeight: 800, cursor: "pointer", outline: "none" }, statusPresent: { background: "#dcfce7", color: "#166534", border: "1px solid #bbf7d0" }, statusAbsent: { background: "#fee2e2", color: "#991b1b", border: "1px solid #fecaca" }, statusRetard: { background: "#fef3c7", color: "#92400e", border: "1px solid #fde68a" }, printStatus: { fontWeight: 700 }, observationInput: { width: "100%", minWidth: "220px", height: "35px", border: "1px solid #cbd5e1", borderRadius: "8px", padding: "0 9px", fontSize: "11px" },
  saveArea: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "15px", marginTop: "18px", paddingTop: "18px", borderTop: "1px solid #e2e8f0" }, saveInfo: { color: "#64748b", fontSize: "12px" }, editInfo: { color: "#92400e", fontSize: "12px" }, saveButton: { border: "none", borderRadius: "11px", padding: "12px 18px", background: "linear-gradient(135deg, #15803d, #166534)", color: "#fff", cursor: "pointer", fontWeight: 800 },
  periodCard: { marginTop: "20px", padding: "17px", borderRadius: "14px", background: "#f8fafc", border: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "20px" }, periodTitle: { fontWeight: 900, fontSize: "14px" }, periodDescription: { color: "#64748b", fontSize: "11px", marginTop: "4px" }, periodStats: { display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: "12px", fontSize: "12px", color: "#475569" }, periodRate: { color: RED },
  loading: { textAlign: "center", padding: "60px 20px", color: "#64748b" }, loadingIcon: { fontSize: "35px", marginBottom: "10px" }, empty: { textAlign: "center", padding: "60px 20px", background: "#f8fafc", border: "1px dashed #cbd5e1", borderRadius: "14px" }, emptyIcon: { fontSize: "40px" }, emptyTitle: { margin: "10px 0 5px", fontSize: "18px", fontWeight: 900 }, emptyText: { margin: 0, color: "#64748b", fontSize: "13px" },
}
