
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react"

import ExcelJS from "exceljs"
import { supabase } from "./lib/supabaseClient"

type ParentsProps = {
  establishmentId: string
  onBack: () => void
}

type Parent = {
  id: string
  establishment_id: string
  nom: string
  postnom: string
  prenom: string
  telephone: string
  email: string
  adresse: string
  profession: string
  created_at: string
  auth_user_id: string | null
  statut_compte: string
}

type Eleve = {
  id: string
  nom: string
  postnom: string
  prenom: string
  matricule: string
  classe: string
  parentId: string
}

type ParentForm = {
  nom: string
  postnom: string
  prenom: string
  telephone: string
  email: string
  adresse: string
  profession: string
}

type RawRecord = Record<string, unknown>

type Invitation = {
  invitation_token: string
  expires_at: string
}

const formulaireVide: ParentForm = {
  nom: "",
  postnom: "",
  prenom: "",
  telephone: "",
  email: "",
  adresse: "",
  profession: "",
}

function texte(value: unknown): string {
  return value == null ? "" : String(value)
}

function nomComplet(parent: {
  nom: string
  postnom: string
  prenom: string
}): string {
  return [parent.nom, parent.postnom, parent.prenom]
    .filter(Boolean)
    .join(" ")
    .trim()
}

function dateCourte(value: string): string {
  if (!value) return "—"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleDateString("fr-FR")
}

function normaliserParent(row: RawRecord): Parent {
  return {
    id: texte(row.id),
    establishment_id: texte(row.establishment_id),
    nom: texte(row.nom),
    postnom: texte(row.postnom),
    prenom: texte(row.prenom),
    telephone: texte(row.telephone),
    email: texte(row.email),
    adresse: texte(row.adresse),
    profession: texte(row.profession),
    created_at: texte(row.created_at),
    auth_user_id: texte(row.auth_user_id) || null,
    statut_compte: texte(row.statut_compte) || "non_invite",
  }
}

function normaliserEleve(row: RawRecord): Eleve {
  return {
    id: texte(row.id),
    nom: texte(row.nom),
    postnom: texte(row.postnom),
    prenom: texte(row.prenom),
    matricule: texte(row.matricule ?? row.numero_matricule),
    classe: texte(row.classe ?? row.nom_classe),
    parentId: texte(
      row.parent_id ?? row.id_parent ?? row.tuteur_id ?? row.parent,
    ),
  }
}

export default function Parents({
  establishmentId,
  onBack,
}: ParentsProps) {
  const [parents, setParents] = useState<Parent[]>([])
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [search, setSearch] = useState("")
  const [showForm, setShowForm] = useState(false)
  const [editingParent, setEditingParent] = useState<Parent | null>(null)
  const [selectedParent, setSelectedParent] = useState<Parent | null>(null)
  const [form, setForm] = useState<ParentForm>(formulaireVide)
  const [etablissement, setEtablissement] = useState<RawRecord | null>(null)

  useEffect(() => {
    let actif = true

    async function chargerEtablissement() {
      const { data, error: erreur } = await supabase
        .from("etablissements")
        .select("nom, ville, telephone, email, responsable_nom")
        .eq("id", establishmentId)
        .maybeSingle()

      if (!actif) return
      if (!erreur && data) setEtablissement(data as RawRecord)
    }

    void chargerEtablissement()
    return () => {
      actif = false
    }
  }, [establishmentId])

  const [invitingParentId, setInvitingParentId] = useState<string | null>(null)
  const [invitationUrl, setInvitationUrl] = useState("")
  const [invitationParent, setInvitationParent] = useState<Parent | null>(null)
  const [invitationExpiry, setInvitationExpiry] = useState("")

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setError("Identifiant de l'établissement manquant.")
      setLoading(false)
      return
    }

    setLoading(true)
    setError("")

    try {
      const [parentsResponse, elevesResponse] = await Promise.all([
        supabase
          .from("parents")
          .select(
            "id, establishment_id, nom, postnom, prenom, telephone, email, adresse, profession, created_at, auth_user_id, statut_compte",
          )
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),

        supabase
          .from("eleves")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),
      ])

      if (parentsResponse.error) {
        throw new Error(
          `Chargement des parents : ${parentsResponse.error.message}`,
        )
      }

      if (elevesResponse.error) {
        throw new Error(
          `Chargement des élèves : ${elevesResponse.error.message}`,
        )
      }

      setParents(
        ((parentsResponse.data ?? []) as RawRecord[]).map(normaliserParent),
      )

      setEleves(
        ((elevesResponse.data ?? []) as RawRecord[]).map(normaliserEleve),
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les données.",
      )
    } finally {
      setLoading(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void chargerDonnees()
  }, [chargerDonnees])

  const parentsFiltres = useMemo(() => {
    const recherche = search.trim().toLocaleLowerCase("fr")

    if (!recherche) return parents

    return parents.filter((parent) =>
      [
        nomComplet(parent),
        parent.telephone,
        parent.email,
        parent.adresse,
        parent.profession,
      ].some((valeur) =>
        valeur.toLocaleLowerCase("fr").includes(recherche),
      ),
    )
  }, [parents, search])

  function ouvrirAjout() {
    setEditingParent(null)
    setForm({ ...formulaireVide })
    setError("")
    setMessage("")
    setShowForm(true)
  }

  function ouvrirModification(parent: Parent) {
    setEditingParent(parent)

    setForm({
      nom: parent.nom,
      postnom: parent.postnom,
      prenom: parent.prenom,
      telephone: parent.telephone,
      email: parent.email,
      adresse: parent.adresse,
      profession: parent.profession,
    })

    setError("")
    setMessage("")
    setShowForm(true)
  }

  function fermerFormulaire() {
    if (saving) return
    setShowForm(false)
    setEditingParent(null)
  }

  function modifierChamp(
    champ: keyof ParentForm,
    valeur: string,
  ) {
    setForm((ancien) => ({ ...ancien, [champ]: valeur }))
  }

  async function enregistrerParent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setMessage("")

    if (!form.nom.trim()) {
      setError("Le nom du parent est obligatoire.")
      return
    }

    if (!form.telephone.trim() && !form.email.trim()) {
      setError("Renseigne au moins un numéro de téléphone ou une adresse e-mail.")
      return
    }

    setSaving(true)

    try {
      const payload = {
        establishment_id: establishmentId,
        nom: form.nom.trim(),
        postnom: form.postnom.trim(),
        prenom: form.prenom.trim(),
        telephone: form.telephone.trim(),
        email: form.email.trim(),
        adresse: form.adresse.trim(),
        profession: form.profession.trim(),
      }

      if (editingParent) {
        const { error: updateError } = await supabase
          .from("parents")
          .update(payload)
          .eq("id", editingParent.id)
          .eq("establishment_id", establishmentId)

        if (updateError) throw new Error(updateError.message)

        setMessage("Parent modifié avec succès.")
      } else {
        const { error: insertError } = await supabase
          .from("parents")
          .insert(payload)

        if (insertError) throw new Error(insertError.message)

        setMessage("Parent ajouté avec succès.")
      }

      setShowForm(false)
      setEditingParent(null)
      setForm({ ...formulaireVide })

      await chargerDonnees()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer le parent.",
      )
    } finally {
      setSaving(false)
    }
  }

  function enfantsDuParent(parentId: string) {
    return eleves.filter((eleve) => eleve.parentId === parentId)
  }

  async function inviterParent(parent: Parent) {
    setError("")
    setMessage("")
    setInvitationUrl("")

    if (!parent.email.trim()) {
      setError("Ajoute d'abord une adresse e-mail à la fiche de ce parent.")
      return
    }

    if (parent.auth_user_id) {
      setError("Ce parent possède déjà un compte actif.")
      return
    }

    setInvitingParentId(parent.id)

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "jm_creer_invitation_parent",
        {
          p_parent_id: parent.id,
        },
      )

      if (rpcError) {
        throw new Error(rpcError.message)
      }

      const invitation = (
        Array.isArray(data) ? data[0] : data
      ) as Invitation | null

      if (!invitation?.invitation_token) {
        throw new Error("Supabase n'a pas retourné de jeton d'invitation.")
      }

      const url = new URL(
        "/espace-parent/inscription",
        window.location.origin,
      )

      url.searchParams.set("token", invitation.invitation_token)

      setInvitationUrl(url.toString())
      setInvitationParent(parent)
      setInvitationExpiry(invitation.expires_at)

      setMessage(
        `Invitation créée pour ${nomComplet(parent)}.`,
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de créer l'invitation.",
      )
    } finally {
      setInvitingParentId(null)
    }
  }

  async function copierInvitation() {
    if (!invitationUrl) return

    try {
      await navigator.clipboard.writeText(invitationUrl)
      setMessage("Lien d'inscription copié avec succès.")
    } catch {
      setError(
        "Impossible de copier automatiquement le lien. Sélectionne le lien pour le copier manuellement.",
      )
    }
  }

  function partagerInvitationWhatsApp() {
    if (!invitationUrl || !invitationParent) return

    const telephone = invitationParent.telephone.replace(/\D/g, "")

    if (!telephone) {
      setError("Aucun numéro de téléphone n'est renseigné.")
      return
    }

    const texteWhatsApp =
      `Bonjour ${nomComplet(invitationParent)}, voici votre lien personnel ` +
      `pour créer votre compte parent JM SCHOOL : ${invitationUrl}. ` +
      `Ce lien est valable pendant 7 jours.`

    const urlWhatsApp =
      `https://wa.me/${telephone}?text=${encodeURIComponent(texteWhatsApp)}`

    window.open(urlWhatsApp, "_blank", "noopener,noreferrer")
  }

  async function supprimerParent(parent: Parent) {
    const nom = nomComplet(parent) || "ce parent"

    if (
      !window.confirm(
        `Voulez-vous vraiment supprimer ${nom} ? Cette action est irréversible.`,
      )
    ) {
      return
    }

    setError("")
    setMessage("")

    try {
      const enfants = enfantsDuParent(parent.id)

      if (enfants.length > 0) {
        setError(
          "Ce parent semble lié à un ou plusieurs élèves. Il ne sera pas supprimé. Vérifie la liaison dans la fiche de l'élève.",
        )
        return
      }

      if (parent.auth_user_id) {
        setError(
          "Ce parent possède un compte actif. Désactive d'abord son accès avant de supprimer sa fiche.",
        )
        return
      }

      const { data, error: deleteError } = await supabase
        .from("parents")
        .delete()
        .eq("id", parent.id)
        .eq("establishment_id", establishmentId)
        .select("id")

      if (deleteError) throw new Error(deleteError.message)

      if (!data || data.length === 0) {
        throw new Error(
          "Aucun parent supprimé. Vérifie les droits d'accès Supabase et l'établissement sélectionné.",
        )
      }

      if (selectedParent?.id === parent.id) {
        setSelectedParent(null)
      }

      setMessage("Parent supprimé avec succès.")
      await chargerDonnees()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer le parent.",
      )
    }
  }

  async function exporterExcel() {
    try {
      setError("")
      setMessage("")

      const workbook = new ExcelJS.Workbook()
      workbook.creator = "JM DIGITAL - JM GESTION"
      workbook.subject = "Liste des parents et tuteurs"
      workbook.title = "Liste des parents - JM SCHOOL"
      workbook.created = new Date()

      const sheet = workbook.addWorksheet("Liste des parents", {
        views: [{ state: "frozen", ySplit: 6 }],
        pageSetup: {
          paperSize: 9,
          orientation: "landscape",
          fitToPage: true,
          fitToWidth: 1,
          fitToHeight: 0,
          margins: { left: 0.25, right: 0.25, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
        },
      })

      sheet.columns = [
        { key: "numero", width: 8 },
        { key: "nom", width: 28 },
        { key: "telephone", width: 20 },
        { key: "email", width: 32 },
        { key: "profession", width: 22 },
        { key: "eleves", width: 14 },
        { key: "compte", width: 19 },
        { key: "date", width: 17 },
        { key: "adresse", width: 42 },
      ]

      const nomEtablissement = texte(etablissement?.nom) || "ÉTABLISSEMENT SCOLAIRE"
      sheet.mergeCells("A1:I1")
      sheet.getCell("A1").value = nomEtablissement.toUpperCase()
      sheet.getCell("A1").font = { name: "Arial", size: 16, bold: true, color: { argb: "FF5F0F0F" } }
      sheet.getCell("A1").alignment = { horizontal: "center" }

      sheet.mergeCells("A2:I2")
      sheet.getCell("A2").value = [texte(etablissement?.ville), texte(etablissement?.telephone), texte(etablissement?.email)].filter(Boolean).join("  |  ")
      sheet.getCell("A2").font = { name: "Arial", size: 10, color: { argb: "FF555555" } }
      sheet.getCell("A2").alignment = { horizontal: "center" }

      sheet.mergeCells("A3:I3")
      sheet.getCell("A3").value = "LISTE OFFICIELLE DES PARENTS ET TUTEURS"
      sheet.getCell("A3").font = { name: "Arial", size: 14, bold: true, color: { argb: "FF5F0F0F" } }
      sheet.getCell("A3").alignment = { horizontal: "center" }

      sheet.mergeCells("A4:I4")
      sheet.getCell("A4").value = `Date d'édition : ${new Date().toLocaleDateString("fr-FR")} | Nombre de parents : ${parentsFiltres.length}`
      sheet.getCell("A4").font = { name: "Arial", size: 10, italic: true }
      sheet.getCell("A4").alignment = { horizontal: "center" }

      const entetes = ["N°", "Nom complet", "Téléphone", "E-mail", "Profession", "Élèves liés", "Compte parent", "Date d'ajout", "Adresse"]
      const headerRow = sheet.getRow(6)
      entetes.forEach((entete, index) => {
        const cell = headerRow.getCell(index + 1)
        cell.value = entete
        cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 }
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF8F1D1D" } }
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true }
        cell.border = {
          top: { style: "thin", color: { argb: "FF6B1717" } },
          bottom: { style: "thin", color: { argb: "FF6B1717" } },
          left: { style: "thin", color: { argb: "FFDDDDDD" } },
          right: { style: "thin", color: { argb: "FFDDDDDD" } },
        }
      })
      headerRow.height = 28

      parentsFiltres.forEach((parent, index) => {
        const row = sheet.addRow([
          index + 1,
          nomComplet(parent) || "Sans nom",
          parent.telephone || "—",
          parent.email || "—",
          parent.profession || "—",
          enfantsDuParent(parent.id).length,
          libelleStatut(parent),
          dateCourte(parent.created_at),
          parent.adresse || "—",
        ])
        row.height = 25
        row.eachCell((cell) => {
          cell.font = { name: "Arial", size: 10 }
          cell.alignment = { vertical: "middle", wrapText: true }
          cell.border = { bottom: { style: "thin", color: { argb: "FFE2E2E2" } } }
          if (index % 2 === 1) {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8EEEE" } }
          }
        })
        row.getCell(1).alignment = { horizontal: "center", vertical: "middle" }
        row.getCell(6).alignment = { horizontal: "center", vertical: "middle" }
        row.getCell(7).alignment = { horizontal: "center", vertical: "middle" }
      })

      const derniereLigne = Math.max(6, sheet.rowCount)
      if (parentsFiltres.length > 0) sheet.autoFilter = { from: "A6", to: `I${derniereLigne}` }
      sheet.pageSetup.printArea = `A1:I${derniereLigne}`
      sheet.pageSetup.printTitlesRow = "1:6"
      sheet.headerFooter.oddFooter = "&LJM GESTION - JM DIGITAL&CPage &P sur &N&RDocument scolaire"

      const stats = workbook.addWorksheet("Statistiques")
      stats.columns = [
        { key: "indicateur", width: 35 },
        { key: "nombre", width: 20 },
      ]
      stats.mergeCells("A1:B1")
      stats.getCell("A1").value = "STATISTIQUES DES PARENTS"
      stats.getCell("A1").font = { bold: true, size: 15, color: { argb: "FF5F0F0F" } }
      stats.getCell("A1").alignment = { horizontal: "center" }
      stats.addRow(["Indicateur", "Nombre"])
      const statistiques: Array<[string, number]> = [
        ["Total des parents", parents.length],
        ["Parents avec téléphone", parents.filter((p) => Boolean(p.telephone)).length],
        ["Parents avec e-mail", parents.filter((p) => Boolean(p.email)).length],
        ["Comptes parents actifs", parents.filter((p) => Boolean(p.auth_user_id)).length],
        ["Parents invités", parents.filter((p) => p.statut_compte === "invite" && !p.auth_user_id).length],
        ["Parents non invités", parents.filter((p) => !p.auth_user_id && p.statut_compte !== "invite").length],
        ["Parents affichés après recherche", parentsFiltres.length],
      ]
      statistiques.forEach((item) => stats.addRow(item))
      stats.getRow(2).eachCell((cell) => {
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } }
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF8F1D1D" } }
      })
      stats.eachRow((row, rowNumber) => {
        if (rowNumber >= 3) row.eachCell((cell) => {
          cell.font = { name: "Arial", size: 11 }
          cell.border = { bottom: { style: "thin", color: { argb: "FFE2E2E2" } } }
        })
      })

      const buffer = await workbook.xlsx.writeBuffer()
      const blob = new Blob([buffer as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
      const url = URL.createObjectURL(blob)
      const lien = document.createElement("a")
      lien.href = url
      lien.download = `JM_SCHOOL_Liste_Parents_${new Date().toISOString().slice(0, 10)}.xlsx`
      document.body.appendChild(lien)
      lien.click()
      lien.remove()
      URL.revokeObjectURL(url)
      setMessage("Le fichier Excel des parents a été téléchargé.")
    } catch (err) {
      setError(err instanceof Error ? `Erreur lors de l'export Excel : ${err.message}` : "Impossible de télécharger le fichier Excel.")
    }
  }

  function imprimerListe() {
    window.print()
  }

  const styles: Record<string, CSSProperties> = {
    page: {
      minHeight: "100vh",
      background: "#f3f5f9",
      color: "#172033",
      padding: 24,
      fontFamily: "Inter, Arial, sans-serif",
    },
    container: {
      maxWidth: 1400,
      margin: "0 auto",
    },
    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 16,
      flexWrap: "wrap",
      marginBottom: 22,
    },
    title: {
      margin: "6px 0",
      fontSize: 29,
      fontWeight: 800,
    },
    muted: {
      color: "#64748b",
      fontSize: 13,
    },
    button: {
      border: "1px solid #d8deea",
      background: "#fff",
      color: "#243047",
      borderRadius: 9,
      padding: "10px 14px",
      cursor: "pointer",
      fontWeight: 700,
    },
    primary: {
      border: 0,
      background: "#b91c1c",
      color: "#fff",
      borderRadius: 9,
      padding: "11px 15px",
      cursor: "pointer",
      fontWeight: 750,
    },
    card: {
      background: "#fff",
      border: "1px solid #e2e8f0",
      borderRadius: 13,
      padding: 18,
      marginBottom: 18,
      boxShadow: "0 3px 12px rgba(15,23,42,.04)",
    },
    stats: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))",
      gap: 12,
      marginBottom: 18,
    },
    stat: {
      background: "#fff",
      border: "1px solid #e2e8f0",
      borderRadius: 12,
      padding: 17,
    },
    statValue: {
      fontSize: 26,
      fontWeight: 800,
      marginTop: 7,
    },
    input: {
      width: "100%",
      border: "1px solid #cbd5e1",
      borderRadius: 8,
      padding: "11px 12px",
      background: "#fff",
      color: "#172033",
      font: "inherit",
      boxSizing: "border-box",
    },
    label: {
      display: "block",
      fontSize: 13,
      fontWeight: 700,
      marginBottom: 6,
    },
    grid: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
      gap: 14,
    },
    tableWrap: {
      width: "100%",
      overflowX: "auto",
    },
    table: {
      width: "100%",
      minWidth: 850,
      borderCollapse: "collapse",
    },
    th: {
      background: "#f8fafc",
      color: "#475569",
      textAlign: "left",
      padding: 12,
      fontSize: 12,
      borderBottom: "1px solid #e2e8f0",
    },
    td: {
      padding: 12,
      borderBottom: "1px solid #edf0f5",
      fontSize: 13,
      verticalAlign: "top",
    },
    overlay: {
      position: "fixed",
      inset: 0,
      zIndex: 1000,
      background: "rgba(15,23,42,.6)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 16,
    },
    modal: {
      background: "#fff",
      borderRadius: 15,
      width: "min(760px,100%)",
      maxHeight: "90vh",
      overflowY: "auto",
      padding: 22,
      boxShadow: "0 20px 60px rgba(0,0,0,.25)",
    },
    field: {
      marginBottom: 14,
    },
    messageError: {
      padding: 13,
      borderRadius: 9,
      background: "#fff1f2",
      color: "#9f1239",
      border: "1px solid #fecdd3",
      marginBottom: 15,
      whiteSpace: "pre-wrap",
    },
    messageSuccess: {
      padding: 13,
      borderRadius: 9,
      background: "#f0fdf4",
      color: "#166534",
      border: "1px solid #bbf7d0",
      marginBottom: 15,
    },
    status: {
      display: "inline-block",
      padding: "4px 8px",
      borderRadius: 20,
      fontSize: 11,
      fontWeight: 750,
      background: "#f1f5f9",
      color: "#475569",
    },
  }

  function libelleStatut(parent: Parent) {
    if (parent.auth_user_id) return "Compte actif"
    if (parent.statut_compte === "invite") return "Invité"
    return "Non invité"
  }

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <header style={styles.header}>
          <div>
            <button
              type="button"
              style={styles.button}
              onClick={onBack}
              className="no-print"
            >
              ← Retour
            </button>

            <div style={{ ...styles.muted, marginTop: 14 }}>
              JM GESTION • ÉCOLE
            </div>

            <h1 style={styles.title}>👨‍👩‍👧 Parents et tuteurs</h1>

            <div style={styles.muted}>
              Gestion des coordonnées et des accès à l'espace parent
            </div>
          </div>

          <div
            style={{ display: "flex", gap: 9, flexWrap: "wrap" }}
            className="no-print"
          >
            <button
              type="button"
              style={styles.button}
              onClick={() => void exporterExcel()}
              className="no-print"
            >
              Télécharger Excel
            </button>

            <button
              type="button"
              style={styles.button}
              onClick={imprimerListe}
            >
              🖨️ Imprimer
            </button>

            <button
              type="button"
              style={styles.primary}
              onClick={ouvrirAjout}
            >
              ＋ Nouveau parent
            </button>
          </div>
        </header>

        {error && (
          <div style={styles.messageError} role="alert">
            <strong>Erreur : </strong>{error}

            <button
              type="button"
              style={{ ...styles.button, float: "right", padding: "2px 8px" }}
              onClick={() => setError("")}
              className="no-print"
            >
              ×
            </button>
          </div>
        )}

        {message && (
          <div style={styles.messageSuccess} role="status">
            {message}

            <button
              type="button"
              style={{ ...styles.button, float: "right", padding: "2px 8px" }}
              onClick={() => setMessage("")}
              className="no-print"
            >
              ×
            </button>
          </div>
        )}

        <div className="print-school-header">
          <div className="print-school-brand">
            <strong>{texte(etablissement?.nom) || "ÉTABLISSEMENT SCOLAIRE"}</strong>
            <div>
              {[
                texte(etablissement?.ville),
                texte(etablissement?.telephone),
                texte(etablissement?.email),
              ].filter(Boolean).join(" | ")}
            </div>
            {texte(etablissement?.responsable_nom) && (
              <div>Responsable : {texte(etablissement?.responsable_nom)}</div>
            )}
          </div>
          <div className="print-document-title">LISTE OFFICIELLE DES PARENTS ET TUTEURS</div>
          <div className="print-document-meta">
            Date d'impression : {new Date().toLocaleDateString("fr-FR")}
            {" | "}Nombre de parents : {parentsFiltres.length}
          </div>
        </div>

        <section style={styles.stats} className="stats">
          <div style={styles.stat}>
            <div style={styles.muted}>Total des parents</div>
            <div style={styles.statValue}>{parents.length}</div>
          </div>

          <div style={styles.stat}>
            <div style={styles.muted}>Avec téléphone</div>
            <div style={styles.statValue}>
              {parents.filter((p) => Boolean(p.telephone)).length}
            </div>
          </div>

          <div style={styles.stat}>
            <div style={styles.muted}>Avec e-mail</div>
            <div style={styles.statValue}>
              {parents.filter((p) => Boolean(p.email)).length}
            </div>
          </div>

          <div style={styles.stat}>
            <div style={styles.muted}>Comptes parents actifs</div>
            <div style={styles.statValue}>
              {parents.filter((p) => Boolean(p.auth_user_id)).length}
            </div>
          </div>
        </section>

        <section style={styles.card} className="no-print">
          <label style={styles.label} htmlFor="recherche-parent">
            Rechercher un parent
          </label>

          <input
            id="recherche-parent"
            style={styles.input}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Nom, téléphone, e-mail, adresse ou profession..."
          />

          {search && (
            <button
              type="button"
              style={{ ...styles.button, marginTop: 10 }}
              onClick={() => setSearch("")}
            >
              Effacer la recherche
            </button>
          )}
        </section>

        <section style={styles.card} className="table-card">
          <h2 style={{ fontSize: 18, marginTop: 0 }}>
            Liste des parents
          </h2>

          {loading ? (
            <p>Chargement des parents...</p>
          ) : parentsFiltres.length === 0 ? (
            <div style={{ padding: "28px 8px", textAlign: "center" }}>
              <p>Aucun parent trouvé.</p>

              <button
                type="button"
                style={styles.primary}
                onClick={ouvrirAjout}
                className="no-print"
              >
                ＋ Ajouter un parent
              </button>
            </div>
          ) : (
            <div style={styles.tableWrap} className="table-wrapper">
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Nom complet</th>
                    <th style={styles.th}>Téléphone</th>
                    <th style={styles.th}>E-mail</th>
                    <th style={styles.th}>Profession</th>
                    <th style={styles.th}>Élèves liés</th>
                    <th style={styles.th}>Compte parent</th>
                    <th style={styles.th}>Date d'ajout</th>
                    <th style={styles.th} className="no-print">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {parentsFiltres.map((parent) => (
                    <tr key={parent.id}>
                      <td style={styles.td}>
                        <strong>{nomComplet(parent) || "Sans nom"}</strong>

                        {parent.adresse && (
                          <div style={{ ...styles.muted, marginTop: 4 }}>
                            {parent.adresse}
                          </div>
                        )}
                      </td>

                      <td style={styles.td}>
                        {parent.telephone || "—"}
                      </td>

                      <td style={styles.td}>
                        {parent.email || "—"}
                      </td>

                      <td style={styles.td}>
                        {parent.profession || "—"}
                      </td>

                      <td style={styles.td}>
                        {enfantsDuParent(parent.id).length}
                      </td>

                      <td style={styles.td}>
                        <span style={styles.status}>
                          {libelleStatut(parent)}
                        </span>
                      </td>

                      <td style={styles.td}>
                        {dateCourte(parent.created_at)}
                      </td>

                      <td style={styles.td} className="no-print">
                        <div
                          style={{
                            display: "flex",
                            gap: 6,
                            flexWrap: "wrap",
                          }}
                        >
                          <button
                            type="button"
                            style={{
                              ...styles.button,
                              background: "#fef2f2",
                              color: "#b91c1c",
                              borderColor: "#fecaca",
                            }}
                            disabled={
                              invitingParentId === parent.id ||
                              Boolean(parent.auth_user_id)
                            }
                            onClick={() => void inviterParent(parent)}
                          >
                            {invitingParentId === parent.id
                              ? "Création..."
                              : parent.auth_user_id
                                ? "Compte actif"
                                : "✉ Inviter"}
                          </button>

                          <button
                            type="button"
                            style={styles.button}
                            onClick={() => setSelectedParent(parent)}
                          >
                            Voir
                          </button>

                          <button
                            type="button"
                            style={styles.button}
                            onClick={() => ouvrirModification(parent)}
                          >
                            Modifier
                          </button>

                          <button
                            type="button"
                            style={{
                              ...styles.button,
                              color: "#b91c1c",
                            }}
                            onClick={() => void supprimerParent(parent)}
                          >
                            Supprimer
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

        <div className="print-signatures">
          <div>Le responsable de l'établissement</div>
          <div>La direction</div>
        </div>
        <div className="print-footer">
          JM GESTION • JM DIGITAL — Document généré le {new Date().toLocaleDateString("fr-FR")}
        </div>

        {invitationUrl && invitationParent && (
          <div style={styles.overlay} className="no-print">
            <section style={styles.modal}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                  alignItems: "center",
                }}
              >
                <h2 style={{ marginTop: 0 }}>
                  Invitation de {nomComplet(invitationParent)}
                </h2>

                <button
                  type="button"
                  style={styles.button}
                  onClick={() => {
                    setInvitationUrl("")
                    setInvitationParent(null)
                  }}
                >
                  ×
                </button>
              </div>

              <p style={styles.muted}>
                Le lien personnel a été créé. Transmets-le uniquement au
                parent concerné.
              </p>

              <div style={styles.field}>
                <label style={styles.label}>
                  Lien d'inscription
                </label>

                <input
                  style={styles.input}
                  value={invitationUrl}
                  readOnly
                  onFocus={(event) => event.currentTarget.select()}
                />
              </div>

              <p style={styles.muted}>
                Expiration : {dateCourte(invitationExpiry)}
              </p>

              <div
                style={{
                  display: "flex",
                  gap: 10,
                  flexWrap: "wrap",
                  marginTop: 18,
                }}
              >
                <button
                  type="button"
                  style={styles.primary}
                  onClick={() => void copierInvitation()}
                >
                  📋 Copier le lien
                </button>

                <button
                  type="button"
                  style={{
                    ...styles.primary,
                    background: "#15803d",
                  }}
                  onClick={partagerInvitationWhatsApp}
                  disabled={!invitationParent.telephone}
                >
                  WhatsApp
                </button>

                <button
                  type="button"
                  style={styles.button}
                  onClick={() => {
                    setInvitationUrl("")
                    setInvitationParent(null)
                  }}
                >
                  Fermer
                </button>
              </div>
            </section>
          </div>
        )}

        {showForm && (
          <div
            style={styles.overlay}
            className="no-print"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) fermerFormulaire()
            }}
          >
            <section style={styles.modal}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <div>
                  <h2 style={{ marginTop: 0 }}>
                    {editingParent
                      ? "Modifier le parent"
                      : "Ajouter un parent"}
                  </h2>

                  <p style={styles.muted}>
                    Les champs correspondent aux colonnes disponibles dans
                    Supabase.
                  </p>
                </div>

                <button
                  type="button"
                  style={styles.button}
                  onClick={fermerFormulaire}
                  disabled={saving}
                >
                  ×
                </button>
              </div>

              <form onSubmit={enregistrerParent}>
                <div style={styles.grid}>
                  <div style={styles.field}>
                    <label style={styles.label}>Nom *</label>

                    <input
                      style={styles.input}
                      value={form.nom}
                      onChange={(e) =>
                        modifierChamp("nom", e.target.value)
                      }
                      required
                      autoFocus
                    />
                  </div>

                  <div style={styles.field}>
                    <label style={styles.label}>Postnom</label>

                    <input
                      style={styles.input}
                      value={form.postnom}
                      onChange={(e) =>
                        modifierChamp("postnom", e.target.value)
                      }
                    />
                  </div>

                  <div style={styles.field}>
                    <label style={styles.label}>Prénom</label>

                    <input
                      style={styles.input}
                      value={form.prenom}
                      onChange={(e) =>
                        modifierChamp("prenom", e.target.value)
                      }
                    />
                  </div>

                  <div style={styles.field}>
                    <label style={styles.label}>Téléphone</label>

                    <input
                      type="tel"
                      style={styles.input}
                      value={form.telephone}
                      onChange={(e) =>
                        modifierChamp("telephone", e.target.value)
                      }
                      placeholder="+243..."
                    />
                  </div>

                  <div style={styles.field}>
                    <label style={styles.label}>E-mail</label>

                    <input
                      type="email"
                      style={styles.input}
                      value={form.email}
                      onChange={(e) =>
                        modifierChamp("email", e.target.value)
                      }
                      placeholder="parent@email.com"
                    />
                  </div>

                  <div style={styles.field}>
                    <label style={styles.label}>Profession</label>

                    <input
                      style={styles.input}
                      value={form.profession}
                      onChange={(e) =>
                        modifierChamp("profession", e.target.value)
                      }
                      placeholder="Ex. Commerçant"
                    />
                  </div>

                  <div
                    style={{
                      ...styles.field,
                      gridColumn: "1 / -1",
                    }}
                  >
                    <label style={styles.label}>Adresse</label>

                    <textarea
                      style={{
                        ...styles.input,
                        minHeight: 85,
                        resize: "vertical",
                      }}
                      value={form.adresse}
                      onChange={(e) =>
                        modifierChamp("adresse", e.target.value)
                      }
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: 10,
                    marginTop: 12,
                  }}
                >
                  <button
                    type="button"
                    style={styles.button}
                    onClick={fermerFormulaire}
                    disabled={saving}
                  >
                    Annuler
                  </button>

                  <button
                    type="submit"
                    style={styles.primary}
                    disabled={saving}
                  >
                    {saving
                      ? "Enregistrement..."
                      : editingParent
                        ? "Enregistrer les modifications"
                        : "Ajouter le parent"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        {selectedParent && (
          <div
            style={styles.overlay}
            className="no-print"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setSelectedParent(null)
              }
            }}
          >
            <section style={styles.modal}>
              <h2 style={{ marginTop: 0 }}>
                {nomComplet(selectedParent)}
              </h2>

              <div style={styles.grid}>
                <div style={styles.field}>
                  <label style={styles.label}>Téléphone</label>
                  <div>{selectedParent.telephone || "Non renseigné"}</div>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>E-mail</label>
                  <div>{selectedParent.email || "Non renseigné"}</div>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Profession</label>
                  <div>{selectedParent.profession || "Non renseignée"}</div>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Compte parent</label>
                  <div>{libelleStatut(selectedParent)}</div>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Date d'ajout</label>
                  <div>{dateCourte(selectedParent.created_at)}</div>
                </div>

                <div
                  style={{
                    ...styles.field,
                    gridColumn: "1 / -1",
                  }}
                >
                  <label style={styles.label}>Adresse</label>
                  <div>
                    {selectedParent.adresse || "Non renseignée"}
                  </div>
                </div>
              </div>

              <h3>Élèves associés</h3>

              {enfantsDuParent(selectedParent.id).length === 0 ? (
                <p style={styles.muted}>
                  Aucun élève associé par une colonne de liaison reconnue
                  dans la table des élèves.
                </p>
              ) : (
                <ul>
                  {enfantsDuParent(selectedParent.id).map((eleve) => (
                    <li key={eleve.id}>
                      {[eleve.nom, eleve.postnom, eleve.prenom]
                        .filter(Boolean)
                        .join(" ")}
                      {eleve.matricule ? ` — ${eleve.matricule}` : ""}
                      {eleve.classe ? ` — ${eleve.classe}` : ""}
                    </li>
                  ))}
                </ul>
              )}

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: 10,
                  flexWrap: "wrap",
                  marginTop: 20,
                }}
              >
                {!selectedParent.auth_user_id && (
                  <button
                    type="button"
                    style={styles.primary}
                    disabled={invitingParentId === selectedParent.id}
                    onClick={() => void inviterParent(selectedParent)}
                  >
                    {invitingParentId === selectedParent.id
                      ? "Création..."
                      : "✉ Inviter ce parent"}
                  </button>
                )}

                <button
                  type="button"
                  style={styles.button}
                  onClick={() => setSelectedParent(null)}
                >
                  Fermer
                </button>

                <button
                  type="button"
                  style={styles.button}
                  onClick={() => {
                    const parent = selectedParent
                    setSelectedParent(null)
                    ouvrirModification(parent)
                  }}
                >
                  Modifier
                </button>
              </div>
            </section>
          </div>
        )}
      </div>

      <style>{`
        .print-school-header,
        .print-signatures,
        .print-footer {
          display: none;
        }

        @media (max-width: 600px) {
          .table-wrapper { overflow-x: auto; }
        }

        @page {
          size: A4 landscape;
          margin: 12mm 10mm 14mm;
        }

        @media print {
          html, body {
            background: #fff !important;
            margin: 0 !important;
            padding: 0 !important;
            color: #222 !important;
            print-color-adjust: exact !important;
            -webkit-print-color-adjust: exact !important;
          }

          .no-print, button, input, textarea {
            display: none !important;
          }

          .print-school-header {
            display: block !important;
            border-bottom: 3px solid #8F1D1D;
            padding-bottom: 9px;
            margin-bottom: 12px;
            color: #222;
          }

          .print-school-brand {
            text-align: center;
            font-size: 9px;
            line-height: 1.6;
          }

          .print-school-brand strong {
            display: block;
            color: #5F0F0F;
            font-size: 16px;
            font-weight: 800;
            text-transform: uppercase;
          }

          .print-document-title {
            text-align: center;
            font-size: 14px;
            font-weight: 800;
            color: #5F0F0F;
            margin-top: 9px;
            letter-spacing: .5px;
          }

          .print-document-meta {
            text-align: right;
            font-size: 8px;
            color: #555;
            margin-top: 7px;
          }

          .stats {
            display: grid !important;
            grid-template-columns: repeat(4, 1fr) !important;
            gap: 7px !important;
            margin-bottom: 12px !important;
          }

          .stats > div {
            border: 1px solid #ddd !important;
            border-radius: 3px !important;
            padding: 7px !important;
            box-shadow: none !important;
            background: #fff !important;
          }

          .stats > div > div:first-child {
            font-size: 8px !important;
            color: #555 !important;
          }

          .stats > div > div:last-child {
            font-size: 16px !important;
            color: #5F0F0F !important;
            font-weight: 800 !important;
          }

          .table-card {
            border: 0 !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            padding: 0 !important;
            margin: 0 !important;
          }

          .table-card h2 {
            font-size: 12px !important;
            color: #5F0F0F !important;
            border-bottom: 1px solid #ddd;
            padding-bottom: 6px;
          }

          .table-wrapper { overflow: visible !important; }

          table {
            width: 100% !important;
            min-width: 0 !important;
            border-collapse: collapse !important;
            table-layout: auto !important;
            font-size: 8px !important;
          }

          thead { display: table-header-group !important; }
          tfoot { display: table-footer-group !important; }
          tr { break-inside: avoid !important; page-break-inside: avoid !important; }

          th {
            background: #8F1D1D !important;
            color: #fff !important;
            font-size: 8px !important;
            padding: 7px 5px !important;
            border: 1px solid #6B1717 !important;
            text-align: left !important;
          }

          td {
            font-size: 8px !important;
            padding: 6px 5px !important;
            border: 1px solid #ddd !important;
            color: #222 !important;
            vertical-align: top !important;
            overflow-wrap: anywhere !important;
          }

          tbody tr:nth-child(even) { background: #FAF4F4 !important; }

          .print-signatures {
            display: grid !important;
            grid-template-columns: repeat(2, 1fr);
            gap: 40px;
            margin-top: 35px;
            font-size: 9px;
            text-align: center;
            page-break-inside: avoid;
          }

          .print-signatures div {
            border-top: 1px solid #777;
            padding-top: 7px;
            min-height: 35px;
          }

          .print-footer {
            display: block !important;
            border-top: 1px solid #aaa;
            margin-top: 15px;
            padding-top: 6px;
            font-size: 8px;
            text-align: center;
            color: #555;
          }
        }
      `}</style>
    </div>
  )
}
