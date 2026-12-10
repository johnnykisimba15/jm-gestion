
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

// ============================================================
// TYPES
// ============================================================

type WhatsAppParentsProps = {
  establishmentId: string
  onBack: () => void
}

type Parent = {
  id: string
  establishment_id?: string | null
  nom: string
  postnom: string
  prenom: string
  sexe?: string | null
  telephone?: string | null
  telephone_secondaire?: string | null
  whatsapp?: string | null
  email?: string | null
  adresse?: string | null
  profession?: string | null
  lien_parente?: string | null
  actif?: boolean | null
}

type Eleve = {
  id: string
  establishment_id?: string | null
  parent_id?: string | null
  nom: string
  postnom: string
  prenom: string
  classe_id?: string | null
  classe?: string | null
}

type Classe = {
  id: string
  nom: string
  niveau?: string | null
}

type MessageWhatsApp = {
  id: string
  establishment_id?: string | null
  parent_id?: string | null
  eleve_id?: string | null
  classe_id?: string | null
  objet: string
  message: string
  telephone?: string | null
  statut: string
  date_envoi?: string | null
  created_at?: string | null
  parent_nom?: string | null
  eleve_nom?: string | null
  classe_nom?: string | null
}

type Etablissement = {
  nom: string
  ville?: string | null
  telephone?: string | null
  email?: string | null
  responsable_nom?: string | null
}

type FormData = {
  parentId: string
  eleveId: string
  classeId: string
  objet: string
  message: string
}

// ============================================================
// CONSTANTES
// ============================================================

const EMPTY_FORM: FormData = {
  parentId: "",
  eleveId: "",
  classeId: "",
  objet: "",
  message: "",
}

const STATUS_LABELS: Record<string, string> = {
  brouillon: "Brouillon",
  prepare: "Préparé",
  envoye: "Ouvert WhatsApp",
}

const RED = "8F1D1D"
const RED_DARK = "5F0F0F"
const PALE_RED = "F4E2E2"

// ============================================================
// UTILITAIRES
// ============================================================

function text(value: unknown): string {
  return String(value ?? "")
}

function normalizePhone(value?: string | null): string {
  if (!value) return ""

  let phone = value.trim().replace(/\D/g, "")

  if (phone.startsWith("0")) {
    phone = `243${phone.slice(1)}`
  }

  if (phone.length < 8 || phone.length > 15) {
    return ""
  }

  return phone
}

function formatDate(value?: string | null): string {
  if (!value) return "—"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date)
}

function fullName(
  nom?: string | null,
  postnom?: string | null,
  prenom?: string | null,
): string {
  return [nom, postnom, prenom]
    .filter(Boolean)
    .join(" ")
    .trim() || "Sans nom"
}

function getParentPhone(parent: Parent): string {
  return normalizePhone(
    parent.whatsapp ||
      parent.telephone ||
      parent.telephone_secondaire,
  )
}

function enrichMessage(
  message: Record<string, unknown>,
  parents: Parent[],
  eleves: Eleve[],
  classes: Classe[],
): MessageWhatsApp {
  const parentId = text(message.parent_id)
  const eleveId = text(message.eleve_id)
  const classeId = text(message.classe_id)

  const parent = parents.find((item) => item.id === parentId)
  const eleve = eleves.find((item) => item.id === eleveId)
  const classe = classes.find((item) => item.id === classeId)

  return {
    ...(message as unknown as MessageWhatsApp),
    parent_nom: parent
      ? fullName(parent.nom, parent.postnom, parent.prenom)
      : "Parent",
    telephone: parent ? getParentPhone(parent) : "",
    eleve_nom: eleve
      ? fullName(eleve.nom, eleve.postnom, eleve.prenom)
      : "",
    classe_nom: classe?.nom ?? "",
  }
}


// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function WhatsAppParents({
  establishmentId,
  onBack,
}: WhatsAppParentsProps) {
  const [parents, setParents] = useState<Parent[]>([])
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [messages, setMessages] = useState<MessageWhatsApp[]>([])
  const [etablissement, setEtablissement] =
    useState<Etablissement | null>(null)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [exporting, setExporting] = useState(false)

  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [showForm, setShowForm] = useState(false)

  const [selectedParent, setSelectedParent] =
    useState<Parent | null>(null)

  const [selectedMessage, setSelectedMessage] =
    useState<MessageWhatsApp | null>(null)

  const [form, setForm] = useState<FormData>(EMPTY_FORM)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("tous")
  const [historySearch, setHistorySearch] = useState("")
  const [historyStatus, setHistoryStatus] = useState("tous")

  const [activeTab, setActiveTab] =
    useState<"parents" | "historique">("parents")

  const dateImpression = new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "long",
  }).format(new Date())

  // ==========================================================
  // CHARGEMENT ÉTABLISSEMENT
  // ==========================================================

  useEffect(() => {
    let mounted = true

    async function loadEtablissement() {
      const { data, error } = await supabase
        .from("etablissements")
        .select("nom, ville, telephone, email, responsable_nom")
        .eq("id", establishmentId)
        .maybeSingle()

      if (!error && mounted && data) {
        setEtablissement(data as Etablissement)
      }
    }

    void loadEtablissement()

    return () => {
      mounted = false
    }
  }, [establishmentId])

  // ==========================================================
  // CHARGEMENT DES DONNÉES
  // ==========================================================

  const loadData = useCallback(async () => {
    setLoading(true)
    setError("")

    try {
      const [
        parentsResult,
        elevesResult,
        classesResult,
        messagesResult,
      ] = await Promise.all([
        supabase
          .from("parents")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),

        supabase
          .from("eleves")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),

        supabase
          .from("classes")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),

        supabase
          .from("messages_parents")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("created_at", { ascending: false }),
      ])

      if (parentsResult.error) throw parentsResult.error
      if (elevesResult.error) throw elevesResult.error
      if (classesResult.error) throw classesResult.error
      if (messagesResult.error) throw messagesResult.error

      const parentsData = (parentsResult.data ?? []) as Parent[]
      const elevesData = (elevesResult.data ?? []) as Eleve[]
      const classesData = (classesResult.data ?? []) as Classe[]
      const messagesData =
        (messagesResult.data ?? []) as Record<string, unknown>[]

      setParents(parentsData)
      setEleves(elevesData)
      setClasses(classesData)

      setMessages(
        messagesData.map((message) =>
          enrichMessage(
            message,
            parentsData,
            elevesData,
            classesData,
          ),
        ),
      )
    } catch (err) {
      console.error(err)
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
    void loadData()
  }, [loadData])

  // ==========================================================
  // MAP DES CLASSES
  // ==========================================================

  const classMap = useMemo(
    () =>
      new Map(
        classes.map((classe) => [classe.id, classe.nom]),
      ),
    [classes],
  )

  // ==========================================================
  // ENFANTS PAR PARENT
  // ==========================================================

  const childrenByParent = useMemo(() => {
    const map = new Map<string, Eleve[]>()

    for (const eleve of eleves) {
      if (!eleve.parent_id) continue

      const current = map.get(eleve.parent_id) ?? []
      current.push(eleve)
      map.set(eleve.parent_id, current)
    }

    return map
  }, [eleves])

  const selectedParentChildren = useMemo(() => {
    if (!form.parentId) return []

    return eleves.filter(
      (eleve) => eleve.parent_id === form.parentId,
    )
  }, [eleves, form.parentId])

  const parentFromId = useCallback(
    (parentId: string) =>
      parents.find((parent) => parent.id === parentId) ?? null,
    [parents],
  )

  // ==========================================================
  // PARENTS FILTRÉS
  // ==========================================================

  const filteredParents = useMemo(() => {
    const search = searchTerm.trim().toLowerCase()

    return parents.filter((parent) => {
      const parentName = fullName(
        parent.nom,
        parent.postnom,
        parent.prenom,
      ).toLowerCase()

      const phone = getParentPhone(parent).toLowerCase()

      const matchesSearch =
        !search ||
        parentName.includes(search) ||
        phone.includes(search)

      const matchesStatus =
        statusFilter === "tous" ||
        (statusFilter === "actifs" && parent.actif !== false) ||
        (statusFilter === "inactifs" && parent.actif === false)

      return matchesSearch && matchesStatus
    })
  }, [parents, searchTerm, statusFilter])

  // ==========================================================
  // MESSAGES FILTRÉS
  // ==========================================================

  const filteredMessages = useMemo(() => {
    const search = historySearch.trim().toLowerCase()

    return messages.filter((message) => {
      const matchesSearch =
        !search ||
        text(message.parent_nom).toLowerCase().includes(search) ||
        text(message.eleve_nom).toLowerCase().includes(search) ||
        text(message.classe_nom).toLowerCase().includes(search) ||
        text(message.objet).toLowerCase().includes(search) ||
        text(message.message).toLowerCase().includes(search)

      const matchesStatus =
        historyStatus === "tous" ||
        message.statut === historyStatus

      return matchesSearch && matchesStatus
    })
  }, [messages, historySearch, historyStatus])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const totalParents = parents.length

  const activeParents = parents.filter(
    (parent) => parent.actif !== false,
  ).length

  const parentsWithWhatsApp = parents.filter(
    (parent) => Boolean(getParentPhone(parent)),
  ).length

  const totalMessages = messages.length

  // ==========================================================
  // SÉLECTION PARENT
  // ==========================================================

  function handleParentChange(parentId: string) {
    const parent = parentFromId(parentId)

    setForm((current) => ({
      ...current,
      parentId,
      eleveId: "",
      classeId: "",
    }))

    if (parent) setSelectedParent(parent)
  }

  function handleEleveChange(eleveId: string) {
    const eleve = eleves.find((item) => item.id === eleveId)

    setForm((current) => ({
      ...current,
      eleveId,
      classeId: eleve?.classe_id ?? current.classeId,
    }))
  }

  function openMessageForParent(parent: Parent) {
    const children = childrenByParent.get(parent.id) ?? []
    const firstChild = children[0] ?? null

    setSelectedParent(null)

    setForm({
      parentId: parent.id,
      eleveId: firstChild?.id ?? "",
      classeId: firstChild?.classe_id ?? "",
      objet: "",
      message: "",
    })

    setShowForm(true)
    setError("")
    setSuccess("")
  }

  function openNewMessage() {
    setForm(EMPTY_FORM)
    setSelectedParent(null)
    setSelectedMessage(null)
    setShowForm(true)
    setError("")
    setSuccess("")
  }

  // ==========================================================
  // INFORMATIONS MESSAGE
  // ==========================================================

  const messageInfo = useMemo(() => {
    const parent = parentFromId(form.parentId)

    const eleve = eleves.find(
      (item) => item.id === form.eleveId,
    )

    const classe = form.classeId
      ? classes.find((item) => item.id === form.classeId)
      : null

    return { parent, eleve, classe }
  }, [
    form.parentId,
    form.eleveId,
    form.classeId,
    parentFromId,
    eleves,
    classes,
  ])

  // ==========================================================
  // ENREGISTRER MESSAGE
  // ==========================================================

  async function saveMessage(
    statut: "brouillon" | "prepare" = "brouillon",
  ) {
    setError("")
    setSuccess("")

    const parent = messageInfo.parent

    if (!parent) {
      setError("Veuillez sélectionner un parent.")
      return
    }

    if (!form.message.trim()) {
      setError("Veuillez saisir un message.")
      return
    }

    setSaving(true)

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser()

      if (authError) throw authError

      const payload = {
        establishment_id: establishmentId,
        parent_id: parent.id,
        eleve_id: form.eleveId || null,
        classe_id: form.classeId || null,
        objet: form.objet.trim() || "Communication scolaire",
        message: form.message.trim(),
        expediteur_type: "ecole",
        expediteur_user_id: authData.user?.id ?? null,
        statut,
      }

      const { data, error } = await supabase
        .from("messages_parents")
        .insert(payload)
        .select("*")
        .single()

      if (error) throw error

      if (data) {
        const enriched = enrichMessage(
          data as unknown as Record<string, unknown>,
          parents,
          eleves,
          classes,
        )

        setMessages((current) => [enriched, ...current])
      }

      setSuccess(
        statut === "brouillon"
          ? "Message enregistré comme brouillon."
          : "Message préparé avec succès.",
      )

      setShowForm(false)
      setForm(EMPTY_FORM)
    } catch (err) {
      console.error(err)
      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer le message.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // COPIER MESSAGE
  // ==========================================================

  async function copyMessage() {
    if (!form.message.trim()) {
      setError("Aucun message à copier.")
      return
    }

    try {
      await navigator.clipboard.writeText(form.message)
      setSuccess("Message copié dans le presse-papiers.")
    } catch {
      setError("Impossible de copier le message.")
    }
  }

  // ==========================================================
  // OUVRIR WHATSAPP
  // ==========================================================

  async function openWhatsApp() {
    setError("")
    setSuccess("")

    const parent = messageInfo.parent

    if (!parent) {
      setError("Veuillez sélectionner un parent.")
      return
    }

    if (!form.message.trim()) {
      setError("Veuillez saisir un message.")
      return
    }

    const phone = getParentPhone(parent)

    if (!phone) {
      setError("Ce parent ne possède aucun numéro valide.")
      return
    }

    const whatsappUrl =
      `https://wa.me/${phone}?text=${encodeURIComponent(form.message.trim())}`

    const popup = window.open("about:blank", "_blank")

    if (!popup) {
      setError(
        "Le navigateur a bloqué WhatsApp. Autorisez les fenêtres pop-up pour ce site.",
      )
      return
    }

    setSaving(true)

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser()

      if (authError) throw authError

      const payload = {
        establishment_id: establishmentId,
        parent_id: parent.id,
        eleve_id: form.eleveId || null,
        classe_id: form.classeId || null,
        objet: form.objet.trim() || "Communication scolaire",
        message: form.message.trim(),
        expediteur_type: "ecole",
        expediteur_user_id: authData.user?.id ?? null,
        statut: "envoye",
      }

      const { data, error } = await supabase
        .from("messages_parents")
        .insert(payload)
        .select("*")
        .single()

      if (error) throw error

      if (data) {
        const enriched = enrichMessage(
          data as unknown as Record<string, unknown>,
          parents,
          eleves,
          classes,
        )

        setMessages((current) => [enriched, ...current])
      }

      popup.location.href = whatsappUrl

      setSuccess(
        "WhatsApp a été ouvert avec le message préparé. Vérifiez le destinataire et confirmez l'envoi dans WhatsApp.",
      )

      setShowForm(false)
      setForm(EMPTY_FORM)
    } catch (err) {
      console.error(err)
      popup.close()

      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'ouvrir WhatsApp.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // SUPPRIMER MESSAGE
  // ==========================================================

  async function deleteMessage(message: MessageWhatsApp) {
    const confirmed = window.confirm(
      "Voulez-vous vraiment supprimer ce message ?",
    )

    if (!confirmed) return

    setError("")
    setSuccess("")

    try {
      const { error } = await supabase
        .from("messages_parents")
        .delete()
        .eq("id", message.id)
        .eq("establishment_id", establishmentId)

      if (error) throw error

      setMessages((current) =>
        current.filter((item) => item.id !== message.id),
      )

      setSelectedMessage(null)
      setSuccess("Message supprimé avec succès.")
    } catch (err) {
      console.error(err)
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer le message.",
      )
    }
  }

  // ==========================================================
  // EXPORT EXCEL
  // ==========================================================

  async function exportExcel() {
    setExporting(true)
    setError("")

    try {
      const workbook = new ExcelJS.Workbook()

      workbook.creator = "JM DIGITAL - JM SCHOOL"
      workbook.subject = "Communication scolaire"
      workbook.created = new Date()

      const sheet = workbook.addWorksheet(
        activeTab === "parents"
          ? "Liste des parents"
          : "Historique",
      )

      const schoolName =
        etablissement?.nom || "Établissement scolaire"

      const title =
        activeTab === "parents"
          ? "LISTE DES PARENTS - WHATSAPP PARENTS"
          : "HISTORIQUE DES COMMUNICATIONS"

      sheet.mergeCells("A1:F1")
      sheet.getCell("A1").value = schoolName.toUpperCase()
      sheet.getCell("A1").font = {
        bold: true,
        size: 16,
        color: { argb: "FF" + RED },
      }
      sheet.getCell("A1").alignment = {
        horizontal: "center",
      }

      sheet.mergeCells("A2:F2")
      sheet.getCell("A2").value = title
      sheet.getCell("A2").font = {
        bold: true,
        size: 13,
        color: { argb: "FF" + RED_DARK },
      }
      sheet.getCell("A2").alignment = {
        horizontal: "center",
      }

      sheet.mergeCells("A3:F3")
      sheet.getCell("A3").value =
        `Date d'exportation : ${dateImpression} | Parents : ${totalParents} | Actifs : ${activeParents} | Messages : ${totalMessages}`
      sheet.getCell("A3").font = {
        italic: true,
        size: 10,
      }
      sheet.getCell("A3").alignment = {
        horizontal: "center",
      }

      sheet.addRow([])

      if (activeTab === "parents") {
        sheet.addRow([
          "N°",
          "Parent",
          "Enfant(s)",
          "Classe(s)",
          "Téléphone",
          "Statut",
        ])

        filteredParents.forEach((parent, index) => {
          const children =
            childrenByParent.get(parent.id) ?? []

          const childNames = children.map((child) =>
            fullName(child.nom, child.postnom, child.prenom),
          )

          const classNames = Array.from(
            new Set(
              children
                .map((child) =>
                  child.classe_id
                    ? classMap.get(child.classe_id)
                    : null,
                )
                .filter(Boolean),
            ),
          )

          sheet.addRow([
            index + 1,
            fullName(parent.nom, parent.postnom, parent.prenom),
            childNames.join(", ") || "Aucun élève lié",
            classNames.join(", ") || "—",
            getParentPhone(parent) || "Aucun numéro",
            parent.actif !== false ? "Actif" : "Inactif",
          ])
        })

        sheet.columns = [
          { width: 8 },
          { width: 30 },
          { width: 42 },
          { width: 34 },
          { width: 20 },
          { width: 15 },
        ]
      } else {
        sheet.addRow([
          "N°",
          "Parent",
          "Téléphone",
          "Élève",
          "Classe",
          "Objet",
          "Message",
          "Statut",
          "Date",
        ])

        filteredMessages.forEach((message, index) => {
          sheet.addRow([
            index + 1,
            message.parent_nom || "Parent",
            message.telephone || "—",
            message.eleve_nom || "—",
            message.classe_nom || "—",
            message.objet || "—",
            message.message || "",
            STATUS_LABELS[message.statut] || message.statut,
            formatDate(message.created_at || message.date_envoi),
          ])
        })

        sheet.columns = [
          { width: 8 },
          { width: 28 },
          { width: 19 },
          { width: 28 },
          { width: 25 },
          { width: 28 },
          { width: 55 },
          { width: 20 },
          { width: 24 },
        ]
      }

      const headerRow = 5

      sheet.getRow(headerRow).height = 28
      sheet.getRow(headerRow).eachCell((cell) => {
        cell.font = {
          bold: true,
          color: { argb: "FFFFFFFF" },
          size: 10,
        }
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF" + RED },
        }
        cell.alignment = {
          vertical: "middle",
          horizontal: "center",
          wrapText: true,
        }
        cell.border = {
          top: { style: "thin", color: { argb: "FF" + RED } },
          bottom: { style: "thin", color: { argb: "FF" + RED } },
        }
      })

      for (let rowNumber = 6; rowNumber <= sheet.rowCount; rowNumber++) {
        const row = sheet.getRow(rowNumber)
        row.alignment = {
          vertical: "middle",
          wrapText: true,
        }

        if (rowNumber % 2 === 0) {
          row.eachCell((cell) => {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFFFF7F7" },
            }
          })
        }

        row.eachCell((cell) => {
          cell.border = {
            bottom: {
              style: "hair",
              color: { argb: "FFD1D5DB" },
            },
          }
        })
      }

      sheet.views = [
        {
          state: "frozen",
          ySplit: 5,
        },
      ]

      sheet.autoFilter = {
        from: "A5",
        to: `${activeTab === "parents" ? "F" : "I"}${Math.max(5, sheet.rowCount)}`,
      }

      sheet.pageSetup = {
        paperSize: 9,
        orientation: "landscape",
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        margins: {
          left: 0.25,
          right: 0.25,
          top: 0.5,
          bottom: 0.5,
          header: 0.2,
          footer: 0.2,
        },
      }

      sheet.headerFooter.oddFooter =
        "&LJM SCHOOL&CPage &P sur &N&RJM DIGITAL"

      const stats = workbook.addWorksheet("Statistiques")

      stats.columns = [
        { header: "Indicateur", key: "indicateur", width: 35 },
        { header: "Nombre", key: "nombre", width: 18 },
      ]

      stats.mergeCells("A1:B1")
      stats.getCell("A1").value = "STATISTIQUES WHATSAPP PARENTS"
      stats.getCell("A1").font = {
        bold: true,
        size: 14,
        color: { argb: "FF" + RED },
      }
      stats.getCell("A1").alignment = {
        horizontal: "center",
      }

      stats.addRow([])
      stats.addRow(["Indicateur", "Nombre"])
      stats.addRows([
        ["Total des parents", totalParents],
        ["Parents actifs", activeParents],
        ["Parents inactifs", totalParents - activeParents],
        ["Numéros disponibles", parentsWithWhatsApp],
        ["Messages enregistrés", totalMessages],
        [
          "Brouillons",
          messages.filter((item) => item.statut === "brouillon").length,
        ],
        [
          "Messages préparés",
          messages.filter((item) => item.statut === "prepare").length,
        ],
        [
          "Ouverts dans WhatsApp",
          messages.filter((item) => item.statut === "envoye").length,
        ],
      ])

      stats.getRow(3).eachCell((cell) => {
        cell.font = {
          bold: true,
          color: { argb: "FFFFFFFF" },
        }
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF" + RED },
        }
      })

      const buffer = await workbook.xlsx.writeBuffer()
      const blob = new Blob([buffer as BlobPart], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      })

      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download =
        `JM_SCHOOL_WhatsApp_Parents_${new Date().toISOString().slice(0, 10)}.xlsx`

      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)

      setSuccess("Fichier Excel téléchargé avec succès.")
    } catch (err) {
      console.error(err)
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de créer le fichier Excel.",
      )
    } finally {
      setExporting(false)
    }
  }

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function printCurrentPage() {
    if (loading) {
      setError(
        "Veuillez attendre la fin du chargement avant d'imprimer.",
      )
      return
    }

    window.setTimeout(() => {
      window.print()
    }, 150)
  }

  // ==========================================================
  // SUBMIT
  // ==========================================================

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void saveMessage("brouillon")
  }

  // ==========================================================
  // CSS IMPRESSION
  // ==========================================================

  useEffect(() => {
    const styleId = "jm-whatsapp-parents-print"
    document.getElementById(styleId)?.remove()

    const style = document.createElement("style")
    style.id = styleId

    style.textContent = `
      .whatsapp-print-header {
        display: none;
      }

      @page {
        size: A4 landscape;
        margin: 12mm 10mm 14mm 10mm;
      }

      @media print {
        html, body {
          background: #fff !important;
          color: #111827 !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }

        body * {
          visibility: visible !important;
        }

        .whatsapp-print-header {
          display: block !important;
          text-align: center;
          margin-bottom: 18px;
          padding-bottom: 12px;
          border-bottom: 3px solid #8F1D1D;
          color: #111827 !important;
        }

        .print-school-name {
          font-size: 21px;
          font-weight: 900;
          text-transform: uppercase;
          color: #8F1D1D !important;
          margin-bottom: 4px;
        }

        .print-school-details {
          font-size: 10px;
          margin-bottom: 12px;
        }

        .print-document-title {
          font-size: 16px;
          font-weight: 900;
          margin: 8px 0;
          color: #111827 !important;
        }

        .print-document-meta {
          display: flex;
          justify-content: center;
          flex-wrap: wrap;
          gap: 14px;
          font-size: 10px;
          font-weight: 700;
          margin-top: 9px;
        }

        .print-responsable {
          font-size: 10px;
          margin-top: 7px;
        }

        .no-print,
        button,
        input,
        select,
        textarea,
        .overlay,
        .tabsCard,
        .filterCard,
        .header,
        .alertError,
        .alertSuccess {
          display: none !important;
        }

        .page {
          padding: 0 !important;
          background: #fff !important;
        }

        .statsGrid {
          display: grid !important;
          grid-template-columns: repeat(4, 1fr) !important;
          gap: 8px !important;
          margin-bottom: 12px !important;
        }

        .statCard {
          border: 1px solid #d1d5db !important;
          border-radius: 5px !important;
          padding: 8px !important;
          box-shadow: none !important;
        }

        .statIcon {
          display: none !important;
        }

        .statValue {
          font-size: 17px !important;
        }

        .tableCard {
          border: none !important;
          box-shadow: none !important;
          overflow: visible !important;
          background: #fff !important;
        }

        .tableWrapper {
          width: 100% !important;
          overflow: visible !important;
        }

        table {
          width: 100% !important;
          min-width: 0 !important;
          border-collapse: collapse !important;
          table-layout: auto !important;
          font-size: 9px !important;
        }

        thead {
          display: table-header-group !important;
        }

        tfoot {
          display: table-footer-group !important;
        }

        tr {
          break-inside: avoid !important;
          page-break-inside: avoid !important;
        }

        th {
          background: #8F1D1D !important;
          color: #fff !important;
          border: 1px solid #8F1D1D !important;
          padding: 8px 6px !important;
          font-size: 9px !important;
          text-align: left !important;
        }

        td {
          border: 1px solid #d1d5db !important;
          padding: 7px 6px !important;
          font-size: 9px !important;
          color: #111827 !important;
          vertical-align: top !important;
          overflow-wrap: anywhere !important;
        }

        tbody tr:nth-child(even) {
          background: #f8f8f8 !important;
        }

        .childBadge,
        .classBadge,
        .activeBadge,
        .inactiveBadge,
        .sentBadge,
        .preparedBadge,
        .draftBadge {
          display: inline-block !important;
          border: 1px solid #d1d5db !important;
          background: #fff !important;
          color: #111827 !important;
          padding: 3px 5px !important;
          margin: 2px !important;
        }

        .messagePreview {
          white-space: normal !important;
          overflow: visible !important;
          text-overflow: clip !important;
          max-width: none !important;
        }
      }
    `

    document.head.appendChild(style)

    return () => {
      style.remove()
    }
  }, [])

  // ==========================================================
  // RENDU PRINCIPAL
  // ==========================================================

  return (
    <div style={styles.page} className="page">
      <div className="whatsapp-print-header">
        <div className="print-school-name">
          {etablissement?.nom || "ÉTABLISSEMENT SCOLAIRE"}
        </div>

        <div className="print-school-details">
          {etablissement?.ville || ""}
          {etablissement?.telephone
            ? ` · Tél. : ${etablissement.telephone}`
            : ""}
          {etablissement?.email
            ? ` · ${etablissement.email}`
            : ""}
        </div>

        <div className="print-document-title">
          {activeTab === "parents"
            ? "LISTE DES PARENTS – WHATSAPP PARENTS"
            : "HISTORIQUE DES COMMUNICATIONS"}
        </div>

        <div className="print-document-meta">
          <span>Date : {dateImpression}</span>
          <span>Parents : {totalParents}</span>
          <span>Parents actifs : {activeParents}</span>
          <span>Numéros disponibles : {parentsWithWhatsApp}</span>
          <span>Messages : {totalMessages}</span>
        </div>

        {etablissement?.responsable_nom && (
          <div className="print-responsable">
            Responsable : {etablissement.responsable_nom}
          </div>
        )}
      </div>

      <header style={styles.header} className="header no-print">
        <div style={styles.headerLeft}>
          <button
            type="button"
            onClick={onBack}
            style={styles.backButton}
          >
            ← Retour
          </button>

          <div>
            <div style={styles.eyebrow}>
              COMMUNICATION SCOLAIRE
            </div>

            <h1 style={styles.title}>
              📱 WhatsApp Parents
            </h1>

            <p style={styles.subtitle}>
              Préparez, enregistrez et ouvrez facilement vos
              communications WhatsApp destinées aux parents.
            </p>
          </div>
        </div>

        <div style={styles.headerActions}>
          <button
            type="button"
            onClick={printCurrentPage}
            style={styles.secondaryButton}
          >
            🖨️ Imprimer
          </button>

          <button
            type="button"
            onClick={() => void exportExcel()}
            disabled={exporting}
            style={styles.excelButton}
          >
            {exporting ? "Exportation..." : "📊 Télécharger Excel"}
          </button>

          <button
            type="button"
            onClick={openNewMessage}
            style={styles.primaryButton}
          >
            ＋ Nouveau message
          </button>
        </div>
      </header>

      {error && (
        <div style={styles.alertError} className="no-print">
          {error}
        </div>
      )}

      {success && (
        <div style={styles.alertSuccess} className="no-print">
          {success}
        </div>
      )}

      <div style={styles.statsGrid} className="statsGrid">
        <StatCard
          icon="👨‍👩‍👧"
          label="Parents"
          value={totalParents}
          description="Parents enregistrés"
        />

        <StatCard
          icon="✅"
          label="Parents actifs"
          value={activeParents}
          description="Parents actuellement actifs"
        />

        <StatCard
          icon="📱"
          label="Numéros disponibles"
          value={parentsWithWhatsApp}
          description="Parents joignables"
        />

        <StatCard
          icon="💬"
          label="Messages"
          value={totalMessages}
          description="Messages enregistrés"
        />
      </div>

      <div style={styles.tabsCard} className="tabsCard no-print">
        <button
          type="button"
          onClick={() => setActiveTab("parents")}
          style={
            activeTab === "parents"
              ? styles.activeTab
              : styles.tab
          }
        >
          👨‍👩‍👧 Parents
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("historique")}
          style={
            activeTab === "historique"
              ? styles.activeTab
              : styles.tab
          }
        >
          📜 Historique
        </button>
      </div>

      {activeTab === "parents" && (
        <>
          <div style={styles.filterCard} className="filterCard no-print">
            <div style={styles.filterHeader}>
              <div>
                <h2 style={styles.sectionTitle}>
                  Liste des parents
                </h2>

                <p style={styles.sectionDescription}>
                  Recherchez un parent et préparez directement
                  une communication WhatsApp.
                </p>
              </div>

              <div style={styles.filterActions}>
                <input
                  value={searchTerm}
                  onChange={(event) =>
                    setSearchTerm(event.target.value)
                  }
                  placeholder="Rechercher..."
                  style={styles.searchInput}
                />

                <select
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value)
                  }
                  style={styles.select}
                >
                  <option value="tous">Tous</option>
                  <option value="actifs">Actifs</option>
                  <option value="inactifs">Inactifs</option>
                </select>
              </div>
            </div>
          </div>

          {loading ? (
            <div style={styles.loadingCard}>
              <div style={styles.loadingIcon}>⏳</div>
              <h2>Chargement des parents...</h2>
              <p>Veuillez patienter.</p>
            </div>
          ) : (
            <ParentsTable
              parents={filteredParents}
              childrenByParent={childrenByParent}
              classMap={classMap}
              onMessage={openMessageForParent}
              onView={setSelectedParent}
            />
          )}
        </>
      )}

      {activeTab === "historique" && (
        <>
          <div style={styles.filterCard} className="filterCard no-print">
            <div style={styles.filterHeader}>
              <div>
                <h2 style={styles.sectionTitle}>
                  Historique des messages
                </h2>

                <p style={styles.sectionDescription}>
                  Consultez les communications préparées et
                  ouvertes dans WhatsApp.
                </p>
              </div>

              <div style={styles.filterActions}>
                <input
                  value={historySearch}
                  onChange={(event) =>
                    setHistorySearch(event.target.value)
                  }
                  placeholder="Rechercher un message..."
                  style={styles.searchInput}
                />

                <select
                  value={historyStatus}
                  onChange={(event) =>
                    setHistoryStatus(event.target.value)
                  }
                  style={styles.select}
                >
                  <option value="tous">Tous les statuts</option>
                  <option value="brouillon">Brouillons</option>
                  <option value="prepare">Préparés</option>
                  <option value="envoye">Ouverts WhatsApp</option>
                </select>
              </div>
            </div>
          </div>

          {loading ? (
            <div style={styles.loadingCard}>
              <div style={styles.loadingIcon}>⏳</div>
              <h2>Chargement de l'historique...</h2>
            </div>
          ) : (
            <HistoryTable
              messages={filteredMessages}
              onView={setSelectedMessage}
              onDelete={deleteMessage}
            />
          )}
        </>
      )}

      {showForm && (
        <div style={styles.overlay}>
          <div style={styles.modalLarge}>
            <div style={styles.modalHeader}>
              <div>
                <div style={styles.modalEyebrow}>
                  NOUVELLE COMMUNICATION
                </div>

                <h2 style={styles.modalTitle}>
                  📱 Préparer un message WhatsApp
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowForm(false)}
                style={styles.closeButton}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} style={styles.form}>
              <div style={styles.formGrid}>
                <div style={styles.field}>
                  <label style={styles.label}>Parent *</label>

                  <select
                    value={form.parentId}
                    onChange={(event) =>
                      handleParentChange(event.target.value)
                    }
                    style={styles.input}
                    required
                  >
                    <option value="">Sélectionner un parent</option>

                    {parents
                      .filter((parent) => parent.actif !== false)
                      .map((parent) => {
                        const phone = getParentPhone(parent)

                        return (
                          <option key={parent.id} value={parent.id}>
                            {fullName(
                              parent.nom,
                              parent.postnom,
                              parent.prenom,
                            )}
                            {phone
                              ? ` — ${phone}`
                              : " — Aucun numéro"}
                          </option>
                        )
                      })}
                  </select>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Élève</label>

                  <select
                    value={form.eleveId}
                    onChange={(event) =>
                      handleEleveChange(event.target.value)
                    }
                    style={styles.input}
                    disabled={!form.parentId}
                  >
                    <option value="">Tous / non précisé</option>

                    {selectedParentChildren.map((eleve) => (
                      <option key={eleve.id} value={eleve.id}>
                        {fullName(
                          eleve.nom,
                          eleve.postnom,
                          eleve.prenom,
                        )}
                        {eleve.classe_id
                          ? ` — ${classMap.get(eleve.classe_id) ?? ""}`
                          : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={styles.formGrid}>
                <div style={styles.field}>
                  <label style={styles.label}>Classe</label>

                  <select
                    value={form.classeId}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        classeId: event.target.value,
                      }))
                    }
                    style={styles.input}
                  >
                    <option value="">Sélectionner une classe</option>

                    {classes.map((classe) => (
                      <option key={classe.id} value={classe.id}>
                        {classe.nom}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Objet</label>

                  <input
                    value={form.objet}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        objet: event.target.value,
                      }))
                    }
                    placeholder="Objet du message"
                    style={styles.input}
                  />
                </div>
              </div>

              {form.parentId && (
                <div style={styles.recipientCard}>
                  <div style={styles.recipientIcon}>📱</div>

                  <div>
                    <strong>
                      {messageInfo.parent
                        ? fullName(
                            messageInfo.parent.nom,
                            messageInfo.parent.postnom,
                            messageInfo.parent.prenom,
                          )
                        : "Parent"}
                    </strong>

                    <div style={styles.recipientSecondary}>
                      Numéro :{" "}
                      {messageInfo.parent
                        ? getParentPhone(messageInfo.parent) || "Aucun numéro"
                        : "Aucun numéro"}
                    </div>
                  </div>
                </div>
              )}

              <div style={styles.field}>
                <div style={styles.labelRow}>
                  <label style={styles.label}>Message *</label>
                  <span style={styles.counter}>
                    {form.message.length} caractères
                  </span>
                </div>

                <textarea
                  value={form.message}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      message: event.target.value,
                    }))
                  }
                  placeholder="Écrivez votre message..."
                  rows={10}
                  style={styles.textarea}
                  required
                />
              </div>

              <div style={styles.previewBox}>
                <div style={styles.previewHeader}>
                  <span>👁️ Aperçu</span>

                  <button
                    type="button"
                    onClick={() => void copyMessage()}
                    style={styles.copyButton}
                  >
                    📋 Copier
                  </button>
                </div>

                <div style={styles.previewMessage}>
                  {form.message.trim() ||
                    "Votre message apparaîtra ici..."}
                </div>
              </div>

              <div style={styles.modalFooter}>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  style={styles.cancelButton}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  style={styles.secondaryButton}
                >
                  {saving
                    ? "Enregistrement..."
                    : "💾 Enregistrer brouillon"}
                </button>

                <button
                  type="button"
                  onClick={() => void saveMessage("prepare")}
                  disabled={saving}
                  style={styles.prepareButton}
                >
                  📝 Préparer
                </button>

                <button
                  type="button"
                  onClick={() => void openWhatsApp()}
                  disabled={saving}
                  style={styles.whatsappButton}
                >
                  {saving ? "Préparation..." : "📱 Ouvrir WhatsApp"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedParent && !showForm && (
        <ParentDetails
          parent={selectedParent}
          children={childrenByParent.get(selectedParent.id) ?? []}
          classMap={classMap}
          onClose={() => setSelectedParent(null)}
          onMessage={() => openMessageForParent(selectedParent)}
        />
      )}

      {selectedMessage && (
        <MessageDetails
          message={selectedMessage}
          onClose={() => setSelectedMessage(null)}
          onDelete={() => void deleteMessage(selectedMessage)}
        />
      )}
    </div>
  )
}

// ============================================================
// CARTE STATISTIQUE
// ============================================================

function StatCard({
  icon,
  label,
  value,
  description,
}: {
  icon: string
  label: string
  value: number
  description: string
}) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statIcon}>{icon}</div>

      <div style={styles.statContent}>
        <div style={styles.statLabel}>{label}</div>
        <div style={styles.statValue}>{value}</div>
        <div style={styles.statDescription}>{description}</div>
      </div>
    </div>
  )
}

// ============================================================
// TABLEAU DES PARENTS
// ============================================================

function ParentsTable({
  parents,
  childrenByParent,
  classMap,
  onMessage,
  onView,
}: {
  parents: Parent[]
  childrenByParent: Map<string, Eleve[]>
  classMap: Map<string, string>
  onMessage: (parent: Parent) => void
  onView: (parent: Parent) => void
}) {
  if (parents.length === 0) {
    return (
      <div style={styles.emptyCard}>
        <div style={styles.emptyIcon}>👨‍👩‍👧</div>
        <h2>Aucun parent trouvé</h2>
        <p>Aucun parent ne correspond aux filtres sélectionnés.</p>
      </div>
    )
  }

  return (
    <div style={styles.tableCard} className="tableCard">
      <div style={styles.tableWrapper} className="tableWrapper">
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Parent</th>
              <th style={styles.th}>Enfant(s)</th>
              <th style={styles.th}>Classe(s)</th>
              <th style={styles.th}>Téléphone</th>
              <th style={styles.th}>Statut</th>
              <th style={styles.th} className="no-print">Action</th>
            </tr>
          </thead>

          <tbody>
            {parents.map((parent) => {
              const children = childrenByParent.get(parent.id) ?? []
              const phone = getParentPhone(parent)

              const classNames = Array.from(
                new Set(
                  children
                    .map((child) =>
                      child.classe_id
                        ? classMap.get(child.classe_id)
                        : null,
                    )
                    .filter(
                      (value): value is string => Boolean(value),
                    ),
                ),
              )

              return (
                <tr key={parent.id}>
                  <td style={styles.td}>
                    <strong>
                      {fullName(
                        parent.nom,
                        parent.postnom,
                        parent.prenom,
                      )}
                    </strong>

                    {parent.lien_parente && (
                      <div style={styles.smallSecondary}>
                        {parent.lien_parente}
                      </div>
                    )}
                  </td>

                  <td style={styles.td}>
                    {children.length > 0 ? (
                      <div style={styles.childrenList}>
                        {children.map((child) => (
                          <span
                            key={child.id}
                            style={styles.childBadge}
                          >
                            {fullName(
                              child.nom,
                              child.postnom,
                              child.prenom,
                            )}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span style={styles.mutedText}>
                        Aucun élève lié
                      </span>
                    )}
                  </td>

                  <td style={styles.td}>
                    {classNames.length > 0 ? (
                      classNames.map((name) => (
                        <span key={name} style={styles.classBadge}>
                          {name}
                        </span>
                      ))
                    ) : (
                      <span style={styles.mutedText}>—</span>
                    )}
                  </td>

                  <td style={styles.td}>
                    {phone ? (
                      <div>
                        <strong>{phone}</strong>

                        {parent.whatsapp && (
                          <div style={styles.whatsappLabel}>
                            📱 WhatsApp
                          </div>
                        )}
                      </div>
                    ) : (
                      <span style={styles.noPhone}>
                        Aucun numéro
                      </span>
                    )}
                  </td>

                  <td style={styles.td}>
                    <span
                      style={
                        parent.actif !== false
                          ? styles.activeBadge
                          : styles.inactiveBadge
                      }
                    >
                      {parent.actif !== false ? "Actif" : "Inactif"}
                    </span>
                  </td>

                  <td style={styles.td} className="no-print">
                    <div style={styles.rowActions}>
                      <button
                        type="button"
                        onClick={() => onView(parent)}
                        style={styles.viewButton}
                        title="Voir le parent"
                      >
                        👁️
                      </button>

                      <button
                        type="button"
                        onClick={() => onMessage(parent)}
                        style={styles.whatsappSmallButton}
                        title="Préparer un message WhatsApp"
                      >
                        📱
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ============================================================
// HISTORIQUE
// ============================================================

function HistoryTable({
  messages,
  onView,
  onDelete,
}: {
  messages: MessageWhatsApp[]
  onView: (message: MessageWhatsApp) => void
  onDelete: (message: MessageWhatsApp) => void | Promise<void>
}) {
  if (messages.length === 0) {
    return (
      <div style={styles.emptyCard}>
        <div style={styles.emptyIcon}>💬</div>
        <h2>Aucun message trouvé</h2>
        <p>
          L'historique ne contient aucun message correspondant
          aux filtres.
        </p>
      </div>
    )
  }

  return (
    <div style={styles.tableCard} className="tableCard">
      <div style={styles.tableWrapper} className="tableWrapper">
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Parent</th>
              <th style={styles.th}>Élève</th>
              <th style={styles.th}>Classe</th>
              <th style={styles.th}>Objet et message</th>
              <th style={styles.th}>Statut</th>
              <th style={styles.th}>Date</th>
              <th style={styles.th} className="no-print">Actions</th>
            </tr>
          </thead>

          <tbody>
            {messages.map((message) => (
              <tr key={message.id}>
                <td style={styles.td}>
                  <strong>{message.parent_nom || "Parent"}</strong>
                  <div style={styles.smallSecondary}>
                    {message.telephone || "—"}
                  </div>
                </td>

                <td style={styles.td}>
                  {message.eleve_nom || "—"}
                </td>

                <td style={styles.td}>
                  {message.classe_nom || "—"}
                </td>

                <td style={styles.td}>
                  <div style={styles.historyObject}>
                    {message.objet || "—"}
                  </div>

                  <div style={styles.messagePreview}>
                    {message.message}
                  </div>
                </td>

                <td style={styles.td}>
                  <span
                    style={
                      message.statut === "envoye"
                        ? styles.sentBadge
                        : message.statut === "prepare"
                          ? styles.preparedBadge
                          : styles.draftBadge
                    }
                  >
                    {STATUS_LABELS[message.statut] || message.statut}
                  </span>
                </td>

                <td style={styles.td}>
                  {formatDate(
                    message.created_at || message.date_envoi,
                  )}
                </td>

                <td style={styles.td} className="no-print">
                  <div style={styles.rowActions}>
                    <button
                      type="button"
                      onClick={() => onView(message)}
                      style={styles.viewButton}
                    >
                      👁️
                    </button>

                    <button
                      type="button"
                      onClick={() => void onDelete(message)}
                      style={styles.deleteButton}
                    >
                      🗑️
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ============================================================
// DÉTAILS PARENT
// ============================================================

function ParentDetails({
  parent,
  children,
  classMap,
  onClose,
  onMessage,
}: {
  parent: Parent
  children: Eleve[]
  classMap: Map<string, string>
  onClose: () => void
  onMessage: () => void
}) {
  return (
    <div style={styles.overlay}>
      <div style={styles.modalMedium}>
        <div style={styles.modalHeader}>
          <div>
            <div style={styles.modalEyebrow}>FICHE PARENT</div>

            <h2 style={styles.modalTitle}>
              👨‍👩‍👧{" "}
              {fullName(parent.nom, parent.postnom, parent.prenom)}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={styles.closeButton}
          >
            ×
          </button>
        </div>

        <div style={styles.detailsGrid}>
          <DetailItem label="Téléphone" value={parent.telephone} />
          <DetailItem label="WhatsApp" value={parent.whatsapp} />
          <DetailItem label="E-mail" value={parent.email} />
          <DetailItem label="Lien de parenté" value={parent.lien_parente} />
          <DetailItem label="Profession" value={parent.profession} />
          <DetailItem label="Adresse" value={parent.adresse} />
        </div>

        <div style={styles.childrenSection}>
          <h3 style={styles.childrenTitle}>👨‍🎓 Élève(s) lié(s)</h3>

          {children.length === 0 ? (
            <div style={styles.noChildren}>
              Aucun élève lié à ce parent.
            </div>
          ) : (
            <div style={styles.detailChildrenList}>
              {children.map((child) => (
                <div key={child.id} style={styles.detailChild}>
                  <div style={styles.detailChildIcon}>🎓</div>

                  <div>
                    <strong>
                      {fullName(
                        child.nom,
                        child.postnom,
                        child.prenom,
                      )}
                    </strong>

                    <div style={styles.smallSecondary}>
                      {child.classe_id
                        ? classMap.get(child.classe_id) ?? "Classe inconnue"
                        : "Classe non définie"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={styles.modalFooter}>
          <button
            type="button"
            onClick={onClose}
            style={styles.cancelButton}
          >
            Fermer
          </button>

          <button
            type="button"
            onClick={onMessage}
            style={styles.whatsappButton}
          >
            📱 Préparer WhatsApp
          </button>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// DÉTAILS MESSAGE
// ============================================================

function MessageDetails({
  message,
  onClose,
  onDelete,
}: {
  message: MessageWhatsApp
  onClose: () => void
  onDelete: () => void
}) {
  return (
    <div style={styles.overlay}>
      <div style={styles.modalMedium}>
        <div style={styles.modalHeader}>
          <div>
            <div style={styles.modalEyebrow}>COMMUNICATION</div>

            <h2 style={styles.modalTitle}>
              💬 Détails du message
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={styles.closeButton}
          >
            ×
          </button>
        </div>

        <div style={styles.messageDetails}>
          <DetailItem label="Parent" value={message.parent_nom} />
          <DetailItem label="Téléphone" value={message.telephone} />
          <DetailItem label="Élève" value={message.eleve_nom} />
          <DetailItem label="Classe" value={message.classe_nom} />
          <DetailItem label="Objet" value={message.objet} />
          <DetailItem
            label="Statut"
            value={STATUS_LABELS[message.statut] || message.statut}
          />
          <DetailItem
            label="Date"
            value={formatDate(message.created_at || message.date_envoi)}
          />
        </div>

        <div style={styles.fullMessage}>
          <div style={styles.fullMessageTitle}>Message</div>
          <div style={styles.fullMessageBody}>
            {message.message}
          </div>
        </div>

        <div style={styles.modalFooter}>
          <button
            type="button"
            onClick={onClose}
            style={styles.cancelButton}
          >
            Fermer
          </button>

          <button
            type="button"
            onClick={onDelete}
            style={styles.deleteButtonLarge}
          >
            🗑️ Supprimer
          </button>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// DETAIL ITEM
// ============================================================

function DetailItem({
  label,
  value,
}: {
  label: string
  value?: string | null
}) {
  return (
    <div style={styles.detailItem}>
      <div style={styles.detailLabel}>{label}</div>
      <div style={styles.detailValue}>{value || "—"}</div>
    </div>
  )
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
    color: "#111827",
    padding: "24px",
    fontFamily:
      "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "20px",
    marginBottom: "24px",
    flexWrap: "wrap",
  },

  headerLeft: {
    display: "flex",
    alignItems: "flex-start",
    gap: "16px",
  },

  backButton: {
    border: "1px solid #d1d5db",
    background: "#ffffff",
    color: "#374151",
    borderRadius: "10px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
    whiteSpace: "nowrap",
  },

  eyebrow: {
    fontSize: "11px",
    fontWeight: 800,
    letterSpacing: "0.12em",
    color: `#${RED}`,
    marginBottom: "6px",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    lineHeight: 1.15,
    fontWeight: 800,
    letterSpacing: "-0.02em",
  },

  subtitle: {
    margin: "8px 0 0",
    color: "#6b7280",
    fontSize: "14px",
    maxWidth: "720px",
    lineHeight: 1.6,
  },

  headerActions: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
  },

  primaryButton: {
    border: "none",
    background: `#${RED}`,
    color: "#ffffff",
    borderRadius: "10px",
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 800,
  },

  secondaryButton: {
    border: "1px solid #d1d5db",
    background: "#ffffff",
    color: "#111827",
    borderRadius: "10px",
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 700,
  },

  excelButton: {
    border: "none",
    background: "#166534",
    color: "#ffffff",
    borderRadius: "10px",
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 800,
  },

  prepareButton: {
    border: "none",
    background: `#${RED_DARK}`,
    color: "#ffffff",
    borderRadius: "10px",
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 800,
  },

  whatsappButton: {
    border: "none",
    background: "#16a34a",
    color: "#ffffff",
    borderRadius: "10px",
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 800,
  },

  alertError: {
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#991b1b",
    borderRadius: "12px",
    padding: "13px 16px",
    marginBottom: "18px",
    lineHeight: 1.5,
  },

  alertSuccess: {
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#166534",
    borderRadius: "12px",
    padding: "13px 16px",
    marginBottom: "18px",
    lineHeight: 1.5,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "14px",
    marginBottom: "20px",
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "16px",
    padding: "18px",
    display: "flex",
    alignItems: "center",
    gap: "14px",
    boxShadow: "0 4px 16px rgba(15, 23, 42, 0.04)",
  },

  statIcon: {
    width: "48px",
    height: "48px",
    borderRadius: "13px",
    background: PALE_RED,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "23px",
    flexShrink: 0,
  },

  statContent: { minWidth: 0 },
  statLabel: { color: "#6b7280", fontSize: "12px", fontWeight: 700 },
  statValue: { fontSize: "26px", fontWeight: 850, marginTop: "2px" },
  statDescription: { color: "#9ca3af", fontSize: "11px", marginTop: "2px" },

  tabsCard: {
    display: "flex",
    gap: "6px",
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "5px",
    marginBottom: "16px",
    width: "fit-content",
  },

  tab: {
    border: "none",
    background: "transparent",
    color: "#6b7280",
    borderRadius: "8px",
    padding: "10px 15px",
    cursor: "pointer",
    fontWeight: 700,
  },

  activeTab: {
    border: "none",
    background: `#${RED}`,
    color: "#ffffff",
    borderRadius: "8px",
    padding: "10px 15px",
    cursor: "pointer",
    fontWeight: 800,
  },

  filterCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "16px",
    padding: "18px",
    marginBottom: "16px",
  },

  filterHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-end",
    gap: "16px",
    flexWrap: "wrap",
  },

  sectionTitle: { margin: 0, fontSize: "18px", fontWeight: 800 },
  sectionDescription: { margin: "4px 0 0", color: "#6b7280", fontSize: "12px" },

  filterActions: {
    display: "flex",
    gap: "8px",
    alignItems: "center",
    flexWrap: "wrap",
  },

  searchInput: {
    minWidth: "240px",
    border: "1px solid #d1d5db",
    borderRadius: "9px",
    padding: "10px 12px",
    outline: "none",
    fontSize: "13px",
    background: "#ffffff",
  },

  select: {
    border: "1px solid #d1d5db",
    borderRadius: "9px",
    padding: "10px 12px",
    outline: "none",
    fontSize: "13px",
    background: "#ffffff",
    minWidth: "150px",
  },

  loadingCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "16px",
    padding: "60px 20px",
    textAlign: "center",
  },

  loadingIcon: { fontSize: "38px", marginBottom: "10px" },

  emptyCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "16px",
    padding: "60px 20px",
    textAlign: "center",
  },

  emptyIcon: { fontSize: "46px", marginBottom: "12px" },

  tableCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "16px",
    overflow: "hidden",
    boxShadow: "0 4px 16px rgba(15, 23, 42, 0.04)",
  },

  tableWrapper: { width: "100%", overflowX: "auto" },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "980px",
  },

  th: {
    textAlign: "left",
    padding: "13px 14px",
    background: PALE_RED,
    borderBottom: `2px solid #${RED}`,
    color: `#${RED_DARK}`,
    fontSize: "11px",
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  td: {
    padding: "14px",
    borderBottom: "1px solid #f1f5f9",
    verticalAlign: "middle",
    fontSize: "13px",
  },

  nameButton: {
    border: "none",
    background: "transparent",
    padding: 0,
    cursor: "pointer",
    color: "#111827",
    fontWeight: 800,
    textAlign: "left",
  },

  smallSecondary: { marginTop: "3px", color: "#9ca3af", fontSize: "11px" },
  mutedText: { color: "#9ca3af" },
  noPhone: { color: "#dc2626", fontSize: "12px", fontWeight: 700 },
  whatsappLabel: { color: "#16a34a", fontSize: "11px", marginTop: "3px", fontWeight: 700 },

  childrenList: { display: "flex", flexWrap: "wrap", gap: "5px" },

  childBadge: {
    display: "inline-block",
    background: "#f8eeee",
    color: `#${RED_DARK}`,
    borderRadius: "999px",
    padding: "4px 8px",
    fontSize: "11px",
    fontWeight: 700,
  },

  moreBadge: {
    display: "inline-block",
    background: "#f3f4f6",
    color: "#4b5563",
    borderRadius: "999px",
    padding: "4px 8px",
    fontSize: "11px",
    fontWeight: 800,
  },

  classBadge: {
    display: "inline-block",
    background: "#f5f3ff",
    color: "#6d28d9",
    borderRadius: "999px",
    padding: "4px 8px",
    fontSize: "11px",
    fontWeight: 700,
    marginRight: "4px",
    marginBottom: "4px",
  },

  activeBadge: {
    display: "inline-block",
    background: "#dcfce7",
    color: "#166534",
    borderRadius: "999px",
    padding: "5px 9px",
    fontSize: "11px",
    fontWeight: 800,
  },

  inactiveBadge: {
    display: "inline-block",
    background: "#f3f4f6",
    color: "#6b7280",
    borderRadius: "999px",
    padding: "5px 9px",
    fontSize: "11px",
    fontWeight: 800,
  },

  sentBadge: {
    display: "inline-block",
    background: "#dcfce7",
    color: "#166534",
    borderRadius: "999px",
    padding: "5px 9px",
    fontSize: "11px",
    fontWeight: 800,
  },

  preparedBadge: {
    display: "inline-block",
    background: "#f4e2e2",
    color: `#${RED_DARK}`,
    borderRadius: "999px",
    padding: "5px 9px",
    fontSize: "11px",
    fontWeight: 800,
  },

  draftBadge: {
    display: "inline-block",
    background: "#f3f4f6",
    color: "#4b5563",
    borderRadius: "999px",
    padding: "5px 9px",
    fontSize: "11px",
    fontWeight: 800,
  },

  rowActions: { display: "flex", gap: "6px" },

  viewButton: {
    width: "34px",
    height: "34px",
    border: "1px solid #d1d5db",
    background: "#ffffff",
    borderRadius: "8px",
    cursor: "pointer",
  },

  whatsappSmallButton: {
    width: "34px",
    height: "34px",
    border: "none",
    background: "#16a34a",
    color: "#ffffff",
    borderRadius: "8px",
    cursor: "pointer",
  },

  deleteButton: {
    width: "34px",
    height: "34px",
    border: "1px solid #fecaca",
    background: "#fff1f2",
    color: "#dc2626",
    borderRadius: "8px",
    cursor: "pointer",
  },

  historyObject: { fontWeight: 800, color: "#111827" },

  messagePreview: {
    marginTop: "4px",
    color: "#6b7280",
    fontSize: "11px",
    maxWidth: "320px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },

  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(15, 23, 42, 0.58)",
    zIndex: 1000,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
  },

  modalLarge: {
    width: "min(980px, 100%)",
    maxHeight: "92vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "18px",
    boxShadow: "0 25px 80px rgba(15, 23, 42, 0.25)",
  },

  modalMedium: {
    width: "min(720px, 100%)",
    maxHeight: "92vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "18px",
    boxShadow: "0 25px 80px rgba(15, 23, 42, 0.25)",
  },

  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "16px",
    padding: "22px",
    borderBottom: "1px solid #e5e7eb",
  },

  modalEyebrow: {
    color: `#${RED}`,
    fontSize: "10px",
    fontWeight: 800,
    letterSpacing: "0.12em",
    marginBottom: "5px",
  },

  modalTitle: { margin: 0, fontSize: "21px", fontWeight: 850 },

  closeButton: {
    width: "36px",
    height: "36px",
    border: "1px solid #e5e7eb",
    background: "#f9fafb",
    borderRadius: "9px",
    fontSize: "24px",
    lineHeight: 1,
    cursor: "pointer",
    color: "#4b5563",
  },

  form: { padding: "22px" },

  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "16px",
    marginBottom: "16px",
  },

  field: { display: "flex", flexDirection: "column", gap: "7px" },

  labelRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },

  label: { fontSize: "12px", fontWeight: 800, color: "#374151" },
  counter: { color: "#9ca3af", fontSize: "11px" },

  input: {
    width: "100%",
    border: "1px solid #d1d5db",
    borderRadius: "9px",
    padding: "11px 12px",
    outline: "none",
    background: "#ffffff",
    fontSize: "13px",
  },

  textarea: {
    width: "100%",
    border: "1px solid #d1d5db",
    borderRadius: "10px",
    padding: "12px",
    outline: "none",
    background: "#ffffff",
    fontSize: "13px",
    lineHeight: 1.6,
    resize: "vertical",
    minHeight: "190px",
    fontFamily: "inherit",
  },

  recipientCard: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    borderRadius: "11px",
    padding: "12px 14px",
    marginBottom: "16px",
  },

  recipientIcon: {
    width: "40px",
    height: "40px",
    borderRadius: "10px",
    background: "#dcfce7",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
  },

  recipientSecondary: { color: "#166534", fontSize: "11px", marginTop: "3px" },

  previewBox: {
    marginTop: "16px",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    overflow: "hidden",
    background: "#f8fafc",
  },

  previewHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "10px 12px",
    borderBottom: "1px solid #e5e7eb",
    fontSize: "12px",
    fontWeight: 800,
  },

  copyButton: {
    border: "1px solid #d1d5db",
    background: "#ffffff",
    borderRadius: "7px",
    padding: "6px 9px",
    cursor: "pointer",
    fontSize: "11px",
    fontWeight: 700,
  },

  previewMessage: {
    whiteSpace: "pre-wrap",
    padding: "14px",
    color: "#374151",
    fontSize: "13px",
    lineHeight: 1.65,
    minHeight: "90px",
  },

  modalFooter: {
    display: "flex",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: "8px",
    flexWrap: "wrap",
    paddingTop: "20px",
    marginTop: "20px",
    borderTop: "1px solid #e5e7eb",
  },

  cancelButton: {
    border: "1px solid #d1d5db",
    background: "#ffffff",
    color: "#374151",
    borderRadius: "9px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
  },

  deleteButtonLarge: {
    border: "none",
    background: "#dc2626",
    color: "#ffffff",
    borderRadius: "9px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 800,
  },

  detailsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "12px",
    padding: "22px 22px 0",
  },

  detailItem: {
    border: "1px solid #e5e7eb",
    borderRadius: "10px",
    padding: "11px 12px",
    background: "#fafafa",
  },

  detailLabel: {
    color: "#9ca3af",
    fontSize: "10px",
    textTransform: "uppercase",
    fontWeight: 800,
    letterSpacing: "0.04em",
    marginBottom: "4px",
  },

  detailValue: {
    color: "#111827",
    fontSize: "13px",
    fontWeight: 700,
    wordBreak: "break-word",
  },

  childrenSection: { padding: "22px" },
  childrenTitle: { margin: "0 0 12px", fontSize: "15px", fontWeight: 800 },

  noChildren: {
    background: "#f9fafb",
    borderRadius: "10px",
    padding: "14px",
    color: "#6b7280",
    fontSize: "13px",
  },

  detailChildrenList: { display: "grid", gap: "8px" },

  detailChild: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    border: "1px solid #e5e7eb",
    borderRadius: "10px",
    padding: "10px 12px",
  },

  detailChildIcon: {
    width: "36px",
    height: "36px",
    borderRadius: "9px",
    background: PALE_RED,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  messageDetails: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "10px",
    padding: "22px 22px 0",
  },

  fullMessage: {
    margin: "20px 22px 0",
    border: "1px solid #e5e7eb",
    borderRadius: "11px",
    overflow: "hidden",
  },

  fullMessageTitle: {
    background: "#f8fafc",
    padding: "10px 12px",
    borderBottom: "1px solid #e5e7eb",
    fontSize: "12px",
    fontWeight: 800,
  },

  fullMessageBody: {
    padding: "14px",
    whiteSpace: "pre-wrap",
    lineHeight: 1.7,
    fontSize: "13px",
    color: "#374151",
  },
}
