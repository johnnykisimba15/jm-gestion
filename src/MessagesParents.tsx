// ============================================================
// MESSAGES AUX PARENTS
// ============================================================

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type MessagesParentsProps = {
  establishmentId: string
  onBack: () => void
}

type Parent = {
  id: string
  nom: string
  postnom: string
  prenom: string
  telephone: string
  whatsapp: string
  email: string
  actif: boolean
  lien_parente: string
}

type Eleve = {
  id: string
  nom: string
  postnom: string
  prenom: string
  matricule: string
  classe: string
  classe_id: string
  parent_id: string
}

type Classe = {
  id: string
  nom: string
}

type MessageParent = {
  id: string
  parent_id: string
  eleve_id: string
  classe_id: string
  objet: string
  message: string
  canal: string
  statut: string
  date_envoi: string | null
  created_at: string
  updated_at: string | null
}

// ============================================================
// OUTILS
// ============================================================

function text(value: unknown): string {
  return value === null || value === undefined ? "" : String(value)
}

function normalizePhone(phone: string): string {
  return phone.replace(/[^\d+]/g, "").replace(/^00/, "+")
}

function getParentName(parent: Parent | undefined): string {
  if (!parent) return "Parent inconnu"

  return [
    parent.nom,
    parent.postnom,
    parent.prenom,
  ]
    .filter(Boolean)
    .join(" ")
    .trim() || "Parent sans nom"
}

function getEleveName(eleve: Eleve | undefined): string {
  if (!eleve) return "Élève non précisé"

  return [
    eleve.nom,
    eleve.postnom,
    eleve.prenom,
  ]
    .filter(Boolean)
    .join(" ")
    .trim() || "Élève sans nom"
}

function formatDate(date: string | null): string {
  if (!date) return "—"

  const value = new Date(date)

  if (Number.isNaN(value.getTime())) {
    return date
  }

  return value.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function formatShortDate(date: string | null): string {
  if (!date) return "—"

  const value = new Date(date)

  if (Number.isNaN(value.getTime())) {
    return date
  }

  return value.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

// ============================================================
// COMPOSANT
// ============================================================

export default function MessagesParents({
  establishmentId,
  onBack,
}: MessagesParentsProps) {
  // ==========================================================
  // DONNÉES
  // ==========================================================

  const [parents, setParents] = useState<Parent[]>([])
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [messages, setMessages] = useState<MessageParent[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  // ==========================================================
  // FORMULAIRE
  // ==========================================================

  const [objet, setObjet] = useState("")
  const [message, setMessage] = useState("")
  const [canal, setCanal] = useState("interne")

  const [selectedParents, setSelectedParents] = useState<string[]>([])
  const [selectedEleve, setSelectedEleve] = useState("")
  const [selectedClasse, setSelectedClasse] = useState("")

  // ==========================================================
  // FILTRES
  // ==========================================================

  const [search, setSearch] = useState("")
  const [filterStatus, setFilterStatus] = useState("tous")
  const [filterCanal, setFilterCanal] = useState("tous")

  // ==========================================================
  // MODALE
  // ==========================================================

  const [selectedMessage, setSelectedMessage] =
    useState<MessageParent | null>(null)

  // ==========================================================
  // ONGLET
  // ==========================================================

  const [activeTab, setActiveTab] = useState<
    "nouveau" | "historique"
  >("nouveau")

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  const loadData = useCallback(async () => {
    setLoading(true)
    setError("")

    try {
      const [
        parentsResponse,
        elevesResponse,
        classesResponse,
        messagesResponse,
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

      if (parentsResponse.error) {
        throw parentsResponse.error
      }

      if (elevesResponse.error) {
        throw elevesResponse.error
      }

      if (classesResponse.error) {
        throw classesResponse.error
      }

      if (messagesResponse.error) {
        throw messagesResponse.error
      }

      const parentRows = (parentsResponse.data ?? []) as Record<
        string,
        unknown
      >[]

      const eleveRows = (elevesResponse.data ?? []) as Record<
        string,
        unknown
      >[]

      const classeRows = (classesResponse.data ?? []) as Record<
        string,
        unknown
      >[]

      const messageRows = (messagesResponse.data ?? []) as Record<
        string,
        unknown
      >[]

      setParents(
        parentRows.map((row) => ({
          id: text(row.id),
          nom: text(row.nom),
          postnom: text(row.postnom),
          prenom: text(row.prenom),
          telephone: text(row.telephone),
          whatsapp: text(row.whatsapp),
          email: text(row.email),
          actif:
            row.actif === undefined ||
            row.actif === null
              ? true
              : Boolean(row.actif),
          lien_parente: text(
            row.lien_parente ??
              row.relation ??
              row.lien_parent
          ),
        }))
      )

      setEleves(
        eleveRows.map((row) => ({
          id: text(row.id),
          nom: text(row.nom),
          postnom: text(row.postnom),
          prenom: text(row.prenom),
          matricule: text(row.matricule),
          classe: text(
            row.classe ??
              row.nom_classe ??
              row.classe_nom
          ),
          classe_id: text(row.classe_id),
          parent_id: text(row.parent_id),
        }))
      )

      setClasses(
        classeRows.map((row) => ({
          id: text(row.id),
          nom: text(
            row.nom ??
              row.nom_classe ??
              row.libelle ??
              row.designation
          ),
        }))
      )

      setMessages(
        messageRows.map((row) => ({
          id: text(row.id),
          parent_id: text(row.parent_id),
          eleve_id: text(row.eleve_id),
          classe_id: text(row.classe_id),
          objet: text(row.objet ?? row.sujet),
          message: text(row.message ?? row.contenu),
          canal: text(row.canal) || "interne",
          statut: text(row.statut) || "brouillon",
          date_envoi:
            row.date_envoi !== null &&
            row.date_envoi !== undefined
              ? text(row.date_envoi)
              : null,
          created_at: text(row.created_at),
          updated_at:
            row.updated_at !== null &&
            row.updated_at !== undefined
              ? text(row.updated_at)
              : null,
        }))
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les données."
      )
    } finally {
      setLoading(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void loadData()
  }, [loadData])

  // ==========================================================
  // RELATIONS
  // ==========================================================

  const parentMap = useMemo(() => {
    const map = new Map<string, Parent>()

    parents.forEach((parent) => {
      map.set(parent.id, parent)
    })

    return map
  }, [parents])

  const eleveMap = useMemo(() => {
    const map = new Map<string, Eleve>()

    eleves.forEach((eleve) => {
      map.set(eleve.id, eleve)
    })

    return map
  }, [eleves])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const stats = useMemo(() => {
    const brouillons = messages.filter(
      (item) => item.statut === "brouillon"
    ).length

    const envoyes = messages.filter(
      (item) =>
        item.statut === "envoye" ||
        item.statut === "envoyé"
    ).length

    const lus = messages.filter(
      (item) => item.statut === "lu"
    ).length

    const actifs = parents.filter(
      (parent) => parent.actif
    ).length

    return {
      total: messages.length,
      brouillons,
      envoyes,
      lus,
      actifs,
    }
  }, [messages, parents])

  // ==========================================================
  // ÉLÈVES FILTRÉS PAR CLASSE
  // ==========================================================

  const filteredEleves = useMemo(() => {
    if (!selectedClasse) {
      return eleves
    }

    return eleves.filter(
      (eleve) => eleve.classe_id === selectedClasse
    )
  }, [eleves, selectedClasse])

  // ==========================================================
  // PARENTS FILTRÉS PAR ÉLÈVE / CLASSE
  // ==========================================================

  const selectableParents = useMemo(() => {
    let result = parents.filter(
      (parent) => parent.actif
    )

    if (selectedEleve) {
      const eleve = eleveMap.get(selectedEleve)

      if (eleve) {
        result = result.filter(
          (parent) => parent.id === eleve.parent_id
        )
      }
    }

    if (selectedClasse) {
      const parentIds = new Set(
        eleves
          .filter(
            (eleve) =>
              eleve.classe_id === selectedClasse
          )
          .map((eleve) => eleve.parent_id)
          .filter(Boolean)
      )

      result = result.filter((parent) =>
        parentIds.has(parent.id)
      )
    }

    return result
  }, [
    parents,
    selectedEleve,
    selectedClasse,
    eleveMap,
    eleves,
  ])

  // ==========================================================
  // RECHERCHE PARENTS
  // ==========================================================

  const searchedParents = useMemo(() => {
    const term = search.trim().toLowerCase()

    if (!term) {
      return selectableParents
    }

    return selectableParents.filter((parent) => {
      const name = getParentName(parent).toLowerCase()

      return (
        name.includes(term) ||
        parent.telephone
          .toLowerCase()
          .includes(term) ||
        parent.whatsapp
          .toLowerCase()
          .includes(term) ||
        parent.email
          .toLowerCase()
          .includes(term)
      )
    })
  }, [search, selectableParents])

  // ==========================================================
  // HISTORIQUE FILTRÉ
  // ==========================================================

  const filteredMessages = useMemo(() => {
    const term = search.trim().toLowerCase()

    return messages.filter((item) => {
      const parent = parentMap.get(item.parent_id)
      const eleve = eleveMap.get(item.eleve_id)

      const parentName =
        getParentName(parent).toLowerCase()

      const eleveName =
        getEleveName(eleve).toLowerCase()

      const matchesSearch =
        !term ||
        parentName.includes(term) ||
        eleveName.includes(term) ||
        item.objet.toLowerCase().includes(term) ||
        item.message.toLowerCase().includes(term)

      const matchesStatus =
        filterStatus === "tous" ||
        item.statut === filterStatus

      const matchesCanal =
        filterCanal === "tous" ||
        item.canal === filterCanal

      return (
        matchesSearch &&
        matchesStatus &&
        matchesCanal
      )
    })
  }, [
    messages,
    search,
    filterStatus,
    filterCanal,
    parentMap,
    eleveMap,
  ])

  // ==========================================================
  // SÉLECTION
  // ==========================================================

  function toggleParent(parentId: string) {
    setSelectedParents((current) =>
      current.includes(parentId)
        ? current.filter((id) => id !== parentId)
        : [...current, parentId]
    )
  }

  function toggleAllParents() {
    const visibleIds = searchedParents.map(
      (parent) => parent.id
    )

    const allSelected = visibleIds.every((id) =>
      selectedParents.includes(id)
    )

    if (allSelected) {
      setSelectedParents((current) =>
        current.filter(
          (id) => !visibleIds.includes(id)
        )
      )
    } else {
      setSelectedParents((current) => [
        ...new Set([
          ...current,
          ...visibleIds,
        ]),
      ])
    }
  }

  // ==========================================================
  // RÉINITIALISER
  // ==========================================================

  function resetForm() {
    setObjet("")
    setMessage("")
    setCanal("interne")
    setSelectedParents([])
    setSelectedEleve("")
    setSelectedClasse("")
    setSearch("")
  }

  // ==========================================================
  // CRÉER LES MESSAGES
  // ==========================================================

  async function saveMessages(
    event: FormEvent,
    statut: "brouillon" | "envoye"
  ) {
    event.preventDefault()

    setError("")
    setSuccess("")

    if (!objet.trim()) {
      setError("Veuillez saisir l'objet du message.")
      return
    }

    if (!message.trim()) {
      setError("Veuillez saisir le contenu du message.")
      return
    }

    if (selectedParents.length === 0) {
      setError(
        "Veuillez sélectionner au moins un parent."
      )
      return
    }

    setSaving(true)

    try {
      const rows = selectedParents.map((parentId) => {
        let eleveId: string | null = null
        let classeId: string | null = null

        const parentEleves = eleves.filter(
          (eleve) => eleve.parent_id === parentId
        )

        if (selectedEleve) {
          const selected = parentEleves.find(
            (eleve) => eleve.id === selectedEleve
          )

          if (selected) {
            eleveId = selected.id
            classeId = selected.classe_id || null
          }
        } else if (parentEleves.length === 1) {
          eleveId = parentEleves[0].id
          classeId =
            parentEleves[0].classe_id || null
        } else if (selectedClasse) {
          const selected = parentEleves.find(
            (eleve) =>
              eleve.classe_id === selectedClasse
          )

          if (selected) {
            eleveId = selected.id
            classeId =
              selected.classe_id || null
          }
        }

        return {
          establishment_id: establishmentId,
          parent_id: parentId,
          eleve_id: eleveId,
          classe_id:
            classeId ||
            (selectedClasse || null),
          objet: objet.trim(),
          message: message.trim(),
          canal,
          statut,
          date_envoi:
            statut === "envoye"
              ? new Date().toISOString()
              : null,
        }
      })

      const { error: insertError } =
        await supabase
          .from("messages_parents")
          .insert(rows)

      if (insertError) {
        throw insertError
      }

      setSuccess(
        statut === "envoye"
          ? `${rows.length} message(s) envoyé(s) avec succès.`
          : `${rows.length} brouillon(s) enregistré(s).`
      )

      resetForm()
      await loadData()
      setActiveTab("historique")
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer les messages."
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // MARQUER COMME LU
  // ==========================================================

  async function markAsRead(item: MessageParent) {
    setError("")
    setSuccess("")

    try {
      const { error: updateError } =
        await supabase
          .from("messages_parents")
          .update({
            statut: "lu",
            date_lecture:
              new Date().toISOString(),
          })
          .eq("id", item.id)

      if (updateError) {
        throw updateError
      }

      setSuccess("Message marqué comme lu.")
      await loadData()
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de modifier le message."
      )
    }
  }

  // ==========================================================
  // SUPPRIMER
  // ==========================================================

  async function deleteMessage(
    item: MessageParent
  ) {
    const confirmed = window.confirm(
      "Voulez-vous vraiment supprimer ce message ?"
    )

    if (!confirmed) {
      return
    }

    setError("")
    setSuccess("")

    try {
      const { error: deleteError } =
        await supabase
          .from("messages_parents")
          .delete()
          .eq("id", item.id)

      if (deleteError) {
        throw deleteError
      }

      setSuccess("Message supprimé.")
      setSelectedMessage(null)
      await loadData()
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer le message."
      )
    }
  }

  // ==========================================================
  // WHATSAPP
  // ==========================================================

  function openWhatsApp(parent: Parent) {
    const phone =
      parent.whatsapp || parent.telephone

    const normalized = normalizePhone(phone)

    if (!normalized) {
      setError(
        `Aucun numéro WhatsApp/téléphone pour ${getParentName(parent)}.`
      )
      return
    }

    const textMessage = [
      objet.trim(),
      "",
      message.trim(),
      "",
      "— JM GESTION",
    ]
      .filter(Boolean)
      .join("\n")

    const url =
      `https://wa.me/${normalized.replace(
        /^\+/,
        ""
      )}?text=${encodeURIComponent(textMessage)}`

    window.open(
      url,
      "_blank",
      "noopener,noreferrer"
    )
  }

  function openWhatsAppForFirstSelected() {
    if (selectedParents.length === 0) {
      setError(
        "Sélectionnez au moins un parent."
      )
      return
    }

    const parent = parentMap.get(
      selectedParents[0]
    )

    if (!parent) {
      setError("Parent introuvable.")
      return
    }

    openWhatsApp(parent)
  }

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function printHistory() {
    window.print()
  }

  // ==========================================================
  // BADGE STATUT
  // ==========================================================

  function statusLabel(status: string) {
    switch (status) {
      case "envoye":
      case "envoyé":
        return "Envoyé"

      case "lu":
        return "Lu"

      case "brouillon":
        return "Brouillon"

      default:
        return status || "Inconnu"
    }
  }

  function statusStyle(status: string) {
    switch (status) {
      case "envoye":
      case "envoyé":
        return styles.badgeSuccess

      case "lu":
        return styles.badgeInfo

      case "brouillon":
        return styles.badgeWarning

      default:
        return styles.badgeNeutral
    }
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>
      <div style={styles.container}>

        {/* ==================================================
            EN-TÊTE
        ================================================== */}

        <div style={styles.header}>
          <div>
            <button
              type="button"
              onClick={onBack}
              style={styles.backButton}
            >
              ← Retour
            </button>

            <div style={styles.titleRow}>
              <div style={styles.mainIcon}>
                💬
              </div>

              <div>
                <h1 style={styles.title}>
                  Messages aux parents
                </h1>

                <p style={styles.subtitle}>
                  Communiquez facilement avec les
                  parents des élèves.
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            style={styles.refreshButton}
          >
            ↻ Actualiser
          </button>
        </div>

        {/* ==================================================
            ALERTES
        ================================================== */}

        {error && (
          <div style={styles.errorBox}>
            <strong>⚠️ Erreur</strong>
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError("")}
              style={styles.closeAlert}
            >
              ×
            </button>
          </div>
        )}

        {success && (
          <div style={styles.successBox}>
            <strong>✓ Succès</strong>
            <span>{success}</span>
            <button
              type="button"
              onClick={() => setSuccess("")}
              style={styles.closeAlert}
            >
              ×
            </button>
          </div>
        )}

        {/* ==================================================
            STATISTIQUES
        ================================================== */}

        <div style={styles.statsGrid}>
          <div style={styles.statCard}>
            <div style={styles.statIcon}>
              💬
            </div>

            <div>
              <div style={styles.statValue}>
                {stats.total}
              </div>

              <div style={styles.statLabel}>
                Messages
              </div>
            </div>
          </div>

          <div style={styles.statCard}>
            <div style={styles.statIcon}>
              📝
            </div>

            <div>
              <div style={styles.statValue}>
                {stats.brouillons}
              </div>

              <div style={styles.statLabel}>
                Brouillons
              </div>
            </div>
          </div>

          <div style={styles.statCard}>
            <div style={styles.statIcon}>
              📤
            </div>

            <div>
              <div style={styles.statValue}>
                {stats.envoyes}
              </div>

              <div style={styles.statLabel}>
                Envoyés
              </div>
            </div>
          </div>

          <div style={styles.statCard}>
            <div style={styles.statIcon}>
              👁️
            </div>

            <div>
              <div style={styles.statValue}>
                {stats.lus}
              </div>

              <div style={styles.statLabel}>
                Lus
              </div>
            </div>
          </div>

          <div style={styles.statCard}>
            <div style={styles.statIcon}>
              👨‍👩‍👧
            </div>

            <div>
              <div style={styles.statValue}>
                {stats.actifs}
              </div>

              <div style={styles.statLabel}>
                Parents actifs
              </div>
            </div>
          </div>
        </div>

        {/* ==================================================
            ONGLETS
        ================================================== */}

        <div style={styles.tabs}>
          <button
            type="button"
            onClick={() => setActiveTab("nouveau")}
            style={
              activeTab === "nouveau"
                ? styles.tabActive
                : styles.tab
            }
          >
            ✉️ Nouveau message
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("historique")}
            style={
              activeTab === "historique"
                ? styles.tabActive
                : styles.tab
            }
          >
            📜 Historique
          </button>
        </div>

        {/* ==================================================
            CHARGEMENT
        ================================================== */}

        {loading ? (
          <div style={styles.loading}>
            <div style={styles.spinner}>⏳</div>
            <p>Chargement des messages...</p>
          </div>
        ) : activeTab === "nouveau" ? (
          /* ==================================================
             NOUVEAU MESSAGE
          ================================================== */
          <form
            onSubmit={(event) =>
              saveMessages(event, "envoye")
            }
          >
            <div style={styles.mainGrid}>

              {/* ============================================
                  COLONNE GAUCHE
              ============================================ */}

              <div style={styles.card}>
                <div style={styles.cardHeader}>
                  <div>
                    <h2 style={styles.cardTitle}>
                      Destinataires
                    </h2>

                    <p style={styles.cardSubtitle}>
                      Sélectionnez les parents concernés.
                    </p>
                  </div>

                  <span style={styles.selectionBadge}>
                    {selectedParents.length} sélectionné(s)
                  </span>
                </div>

                {/* FILTRES DESTINATAIRES */}

                <div style={styles.filtersGrid}>
                  <div>
                    <label style={styles.label}>
                      Classe
                    </label>

                    <select
                      value={selectedClasse}
                      onChange={(event) => {
                        setSelectedClasse(
                          event.target.value
                        )
                        setSelectedEleve("")
                      }}
                      style={styles.input}
                    >
                      <option value="">
                        Toutes les classes
                      </option>

                      {classes.map((classe) => (
                        <option
                          key={classe.id}
                          value={classe.id}
                        >
                          {classe.nom}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={styles.label}>
                      Élève
                    </label>

                    <select
                      value={selectedEleve}
                      onChange={(event) =>
                        setSelectedEleve(
                          event.target.value
                        )
                      }
                      style={styles.input}
                    >
                      <option value="">
                        Tous les élèves
                      </option>

                      {filteredEleves.map((eleve) => (
                        <option
                          key={eleve.id}
                          value={eleve.id}
                        >
                          {getEleveName(eleve)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={styles.searchRow}>
                  <input
                    value={search}
                    onChange={(event) =>
                      setSearch(event.target.value)
                    }
                    placeholder="🔎 Rechercher un parent..."
                    style={styles.input}
                  />

                  <button
                    type="button"
                    onClick={toggleAllParents}
                    style={styles.secondaryButton}
                  >
                    ☑️ Tout sélectionner
                  </button>
                </div>

                {/* LISTE PARENTS */}

                <div style={styles.parentList}>
                  {searchedParents.length === 0 ? (
                    <div style={styles.emptySmall}>
                      <div style={styles.emptyIcon}>
                        👨‍👩‍👧
                      </div>

                      <strong>
                        Aucun parent trouvé
                      </strong>

                      <span>
                        Vérifiez vos filtres ou votre
                        recherche.
                      </span>
                    </div>
                  ) : (
                    searchedParents.map((parent) => {
                      const selected =
                        selectedParents.includes(
                          parent.id
                        )

                      const children =
                        eleves.filter(
                          (eleve) =>
                            eleve.parent_id ===
                            parent.id
                        )

                      return (
                        <label
                          key={parent.id}
                          style={{
                            ...styles.parentItem,
                            ...(selected
                              ? styles.parentItemSelected
                              : {}),
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() =>
                              toggleParent(
                                parent.id
                              )
                            }
                            style={
                              styles.checkbox
                            }
                          />

                          <div
                            style={
                              styles.parentAvatar
                            }
                          >
                            {parent.prenom
                              ? parent.prenom
                                  .charAt(0)
                                  .toUpperCase()
                              : "P"}
                          </div>

                          <div
                            style={
                              styles.parentInfo
                            }
                          >
                            <strong>
                              {getParentName(
                                parent
                              )}
                            </strong>

                            <span>
                              {parent.telephone ||
                                parent.whatsapp ||
                                "Aucun téléphone"}
                            </span>

                            <small>
                              {children.length}{" "}
                              élève(s)
                            </small>
                          </div>

                          {parent.whatsapp ||
                          parent.telephone ? (
                            <button
                              type="button"
                              onClick={(event) => {
                                event.preventDefault()
                                event.stopPropagation()
                                openWhatsApp(
                                  parent
                                )
                              }}
                              style={
                                styles.whatsappSmall
                              }
                              title="Ouvrir WhatsApp"
                            >
                              WA
                            </button>
                          ) : null}
                        </label>
                      )
                    })
                  )}
                </div>

                {selectedParents.length > 0 && (
                  <div style={styles.selectedInfo}>
                    ✓{" "}
                    {selectedParents.length} parent(s)
                    sélectionné(s)
                  </div>
                )}
              </div>

              {/* ============================================
                  COLONNE DROITE
              ============================================ */}

              <div style={styles.card}>
                <div style={styles.cardHeader}>
                  <div>
                    <h2 style={styles.cardTitle}>
                      Composer le message
                    </h2>

                    <p style={styles.cardSubtitle}>
                      Préparez votre communication.
                    </p>
                  </div>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Objet du message *
                  </label>

                  <input
                    value={objet}
                    onChange={(event) =>
                      setObjet(event.target.value)
                    }
                    placeholder="Ex. Réunion des parents"
                    style={styles.input}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Canal
                  </label>

                  <select
                    value={canal}
                    onChange={(event) =>
                      setCanal(event.target.value)
                    }
                    style={styles.input}
                  >
                    <option value="interne">
                      💬 Message interne
                    </option>

                    <option value="whatsapp">
                      🟢 WhatsApp
                    </option>

                    <option value="email">
                      ✉️ Email
                    </option>
                  </select>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Message *
                  </label>

                  <textarea
                    value={message}
                    onChange={(event) =>
                      setMessage(event.target.value)
                    }
                    placeholder="Écrivez votre message aux parents..."
                    style={styles.textarea}
                    rows={10}
                  />

                  <div style={styles.counter}>
                    {message.length} caractères
                  </div>
                </div>

                <div style={styles.previewBox}>
                  <div style={styles.previewTitle}>
                    👁️ Aperçu
                  </div>

                  <div style={styles.previewObject}>
                    {objet ||
                      "Objet du message"}
                  </div>

                  <div style={styles.previewMessage}>
                    {message ||
                      "Votre message apparaîtra ici..."}
                  </div>
                </div>

                <div style={styles.actionRow}>
                  <button
                    type="button"
                    onClick={(event) =>
                      saveMessages(
                        event,
                        "brouillon"
                      )
                    }
                    disabled={saving}
                    style={
                      styles.secondaryButton
                    }
                  >
                    📝 Enregistrer brouillon
                  </button>

                  <button
                    type="button"
                    onClick={
                      openWhatsAppForFirstSelected
                    }
                    disabled={
                      selectedParents.length === 0
                    }
                    style={styles.whatsappButton}
                  >
                    🟢 Préparer WhatsApp
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    style={styles.primaryButton}
                  >
                    {saving
                      ? "Enregistrement..."
                      : "📤 Envoyer"}
                  </button>
                </div>
              </div>
            </div>
          </form>
        ) : (
          /* ==================================================
             HISTORIQUE
          ================================================== */
          <div style={styles.card}>
            <div style={styles.cardHeader}>
              <div>
                <h2 style={styles.cardTitle}>
                  Historique des messages
                </h2>

                <p style={styles.cardSubtitle}>
                  Retrouvez toutes les communications
                  envoyées aux parents.
                </p>
              </div>

              <button
                type="button"
                onClick={printHistory}
                style={styles.secondaryButton}
              >
                🖨️ Imprimer
              </button>
            </div>

            {/* FILTRES */}

            <div style={styles.historyFilters}>
              <div style={styles.filterSearch}>
                <input
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="🔎 Rechercher..."
                  style={styles.input}
                />
              </div>

              <select
                value={filterStatus}
                onChange={(event) =>
                  setFilterStatus(
                    event.target.value
                  )
                }
                style={styles.input}
              >
                <option value="tous">
                  Tous les statuts
                </option>

                <option value="brouillon">
                  Brouillons
                </option>

                <option value="envoye">
                  Envoyés
                </option>

                <option value="lu">
                  Lus
                </option>
              </select>

              <select
                value={filterCanal}
                onChange={(event) =>
                  setFilterCanal(
                    event.target.value
                  )
                }
                style={styles.input}
              >
                <option value="tous">
                  Tous les canaux
                </option>

                <option value="interne">
                  Interne
                </option>

                <option value="whatsapp">
                  WhatsApp
                </option>

                <option value="email">
                  Email
                </option>
              </select>
            </div>

            {/* TABLE */}

            {filteredMessages.length === 0 ? (
              <div style={styles.empty}>
                <div style={styles.emptyIcon}>
                  💬
                </div>

                <h3>
                  Aucun message trouvé
                </h3>

                <p>
                  Les messages envoyés ou enregistrés
                  apparaîtront ici.
                </p>
              </div>
            ) : (
              <div style={styles.tableWrapper}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>
                        Parent
                      </th>

                      <th style={styles.th}>
                        Élève
                      </th>

                      <th style={styles.th}>
                        Objet
                      </th>

                      <th style={styles.th}>
                        Canal
                      </th>

                      <th style={styles.th}>
                        Statut
                      </th>

                      <th style={styles.th}>
                        Date
                      </th>

                      <th style={styles.th}>
                        Actions
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredMessages.map(
                      (item) => {
                        const parent =
                          parentMap.get(
                            item.parent_id
                          )

                        const eleve =
                          eleveMap.get(
                            item.eleve_id
                          )

                        return (
                          <tr key={item.id}>
                            <td style={styles.td}>
                              <strong>
                                {getParentName(
                                  parent
                                )}
                              </strong>

                              <small
                                style={
                                  styles.cellSmall
                                }
                              >
                                {parent?.telephone ||
                                  parent?.whatsapp ||
                                  ""}
                              </small>
                            </td>

                            <td style={styles.td}>
                              {getEleveName(
                                eleve
                              )}
                            </td>

                            <td style={styles.td}>
                              <strong>
                                {item.objet ||
                                  "Sans objet"}
                              </strong>

                              <small
                                style={
                                  styles.cellSmall
                                }
                              >
                                {item.message.length >
                                60
                                  ? `${item.message.slice(
                                      0,
                                      60
                                    )}...`
                                  : item.message}
                              </small>
                            </td>

                            <td style={styles.td}>
                              {item.canal ===
                              "whatsapp"
                                ? "🟢 WhatsApp"
                                : item.canal ===
                                  "email"
                                ? "✉️ Email"
                                : "💬 Interne"}
                            </td>

                            <td style={styles.td}>
                              <span
                                style={
                                  statusStyle(
                                    item.statut
                                  )
                                }
                              >
                                {statusLabel(
                                  item.statut
                                )}
                              </span>
                            </td>

                            <td style={styles.td}>
                              {formatShortDate(
                                item.date_envoi ||
                                  item.created_at
                              )}
                            </td>

                            <td style={styles.td}>
                              <div
                                style={
                                  styles.rowActions
                                }
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedMessage(
                                      item
                                    )
                                  }
                                  style={
                                    styles.iconButton
                                  }
                                  title="Voir"
                                >
                                  👁️
                                </button>

                                {parent &&
                                (parent.whatsapp ||
                                  parent.telephone) ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setObjet(
                                        item.objet
                                      )
                                      setMessage(
                                        item.message
                                      )
                                      setActiveTab(
                                        "nouveau"
                                      )
                                      openWhatsApp(
                                        parent
                                      )
                                    }}
                                    style={
                                      styles.iconButton
                                    }
                                    title="WhatsApp"
                                  >
                                    🟢
                                  </button>
                                ) : null}

                                {item.statut !==
                                  "lu" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void markAsRead(
                                        item
                                      )
                                    }
                                    style={
                                      styles.iconButton
                                    }
                                    title="Marquer lu"
                                  >
                                    ✓
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() =>
                                    void deleteMessage(
                                      item
                                    )
                                  }
                                  style={
                                    styles.deleteButton
                                  }
                                  title="Supprimer"
                                >
                                  🗑️
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      }
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ==================================================
            MODALE DÉTAIL
        ================================================== */}

        {selectedMessage && (
          <div
            style={styles.modalOverlay}
            onClick={() =>
              setSelectedMessage(null)
            }
          >
            <div
              style={styles.modal}
              onClick={(event) =>
                event.stopPropagation()
              }
            >
              <div style={styles.modalHeader}>
                <div>
                  <h2 style={styles.modalTitle}>
                    Détail du message
                  </h2>

                  <p style={styles.modalSubtitle}>
                    Communication aux parents
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setSelectedMessage(null)
                  }
                  style={styles.modalClose}
                >
                  ×
                </button>
              </div>

              <div style={styles.detailGrid}>
                <div style={styles.detailItem}>
                  <span>Parent</span>

                  <strong>
                    {getParentName(
                      parentMap.get(
                        selectedMessage.parent_id
                      )
                    )}
                  </strong>
                </div>

                <div style={styles.detailItem}>
                  <span>Élève</span>

                  <strong>
                    {getEleveName(
                      eleveMap.get(
                        selectedMessage.eleve_id
                      )
                    )}
                  </strong>
                </div>

                <div style={styles.detailItem}>
                  <span>Canal</span>

                  <strong>
                    {selectedMessage.canal}
                  </strong>
                </div>

                <div style={styles.detailItem}>
                  <span>Statut</span>

                  <strong>
                    {statusLabel(
                      selectedMessage.statut
                    )}
                  </strong>
                </div>

                <div style={styles.detailItem}>
                  <span>Date</span>

                  <strong>
                    {formatDate(
                      selectedMessage.date_envoi ||
                        selectedMessage.created_at
                    )}
                  </strong>
                </div>
              </div>

              <div style={styles.messageDetail}>
                <div style={styles.detailLabel}>
                  Objet
                </div>

                <div style={styles.detailObject}>
                  {selectedMessage.objet ||
                    "Sans objet"}
                </div>
              </div>

              <div style={styles.messageDetail}>
                <div style={styles.detailLabel}>
                  Message
                </div>

                <div style={styles.detailContent}>
                  {selectedMessage.message}
                </div>
              </div>

              <div style={styles.modalActions}>
                {selectedMessage.statut !==
                  "lu" && (
                  <button
                    type="button"
                    onClick={() => {
                      void markAsRead(
                        selectedMessage
                      )
                      setSelectedMessage(null)
                    }}
                    style={styles.secondaryButton}
                  >
                    ✓ Marquer comme lu
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    void deleteMessage(
                      selectedMessage
                    )
                  }
                  style={styles.dangerButton}
                >
                  🗑️ Supprimer
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setSelectedMessage(null)
                  }
                  style={styles.secondaryButton}
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ======================================================
          STYLES IMPRESSION
      ====================================================== */}

      <style>
        {`
          @media print {
            body {
              background: white !important;
            }

            button,
            input,
            select,
            textarea,
            .no-print {
              display: none !important;
            }

            table {
              width: 100% !important;
            }

            @page {
              margin: 15mm;
            }
          }

          @media (max-width: 900px) {
            .messages-main-grid {
              grid-template-columns: 1fr !important;
            }
          }

          @media (max-width: 650px) {
            .messages-stats-grid {
              grid-template-columns: repeat(2, 1fr) !important;
            }
          }
        `}
      </style>
    </div>
  )
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    background:
      "linear-gradient(135deg, #f4f7fb 0%, #eef3f8 100%)",
    padding: "24px",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    color: "#172033",
  },

  container: {
    width: "100%",
    maxWidth: "1500px",
    margin: "0 auto",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "20px",
    marginBottom: "24px",
  },

  backButton: {
    border: "none",
    background: "transparent",
    color: "#52627a",
    fontSize: "14px",
    fontWeight: 700,
    cursor: "pointer",
    padding: "4px 0",
    marginBottom: "12px",
  },

  titleRow: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
  },

  mainIcon: {
    width: "58px",
    height: "58px",
    borderRadius: "16px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background:
      "linear-gradient(135deg, #2563eb, #4f46e5)",
    color: "white",
    fontSize: "27px",
    boxShadow:
      "0 10px 25px rgba(37, 99, 235, 0.22)",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    lineHeight: 1.15,
    fontWeight: 800,
    color: "#111827",
  },

  subtitle: {
    margin: "7px 0 0",
    color: "#667085",
    fontSize: "14px",
  },

  refreshButton: {
    border: "1px solid #dbe3ef",
    background: "white",
    color: "#344054",
    borderRadius: "10px",
    padding: "11px 15px",
    fontWeight: 700,
    cursor: "pointer",
    boxShadow:
      "0 3px 10px rgba(16, 24, 40, 0.05)",
  },

  errorBox: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "13px 42px 13px 15px",
    borderRadius: "12px",
    background: "#fff1f2",
    border: "1px solid #fecdd3",
    color: "#9f1239",
    marginBottom: "16px",
    fontSize: "14px",
  },

  successBox: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "13px 42px 13px 15px",
    borderRadius: "12px",
    background: "#ecfdf3",
    border: "1px solid #abefc6",
    color: "#067647",
    marginBottom: "16px",
    fontSize: "14px",
  },

  closeAlert: {
    position: "absolute",
    right: "12px",
    top: "8px",
    border: "none",
    background: "transparent",
    fontSize: "22px",
    cursor: "pointer",
    color: "inherit",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "14px",
    marginBottom: "22px",
  },

  statCard: {
    background: "white",
    border: "1px solid #e4eaf2",
    borderRadius: "15px",
    padding: "17px",
    display: "flex",
    alignItems: "center",
    gap: "13px",
    boxShadow:
      "0 5px 18px rgba(16, 24, 40, 0.04)",
  },

  statIcon: {
    width: "42px",
    height: "42px",
    borderRadius: "12px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#eff6ff",
    fontSize: "20px",
  },

  statValue: {
    fontSize: "22px",
    fontWeight: 800,
    color: "#111827",
  },

  statLabel: {
    fontSize: "12px",
    color: "#667085",
    marginTop: "2px",
  },

  tabs: {
    display: "flex",
    gap: "6px",
    background: "#e9eef5",
    padding: "5px",
    borderRadius: "12px",
    width: "fit-content",
    marginBottom: "20px",
  },

  tab: {
    border: "none",
    background: "transparent",
    color: "#667085",
    padding: "10px 17px",
    borderRadius: "9px",
    fontWeight: 700,
    cursor: "pointer",
  },

  tabActive: {
    border: "none",
    background: "white",
    color: "#1d4ed8",
    padding: "10px 17px",
    borderRadius: "9px",
    fontWeight: 800,
    cursor: "pointer",
    boxShadow:
      "0 2px 7px rgba(16, 24, 40, 0.08)",
  },

  mainGrid: {
    display: "grid",
    gridTemplateColumns:
      "minmax(0, 1.05fr) minmax(0, 0.95fr)",
    gap: "20px",
  },

  card: {
    background: "white",
    border: "1px solid #e3e9f2",
    borderRadius: "17px",
    padding: "21px",
    boxShadow:
      "0 7px 25px rgba(16, 24, 40, 0.05)",
    minWidth: 0,
  },

  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    marginBottom: "19px",
  },

  cardTitle: {
    margin: 0,
    fontSize: "19px",
    fontWeight: 800,
    color: "#172033",
  },

  cardSubtitle: {
    margin: "5px 0 0",
    fontSize: "13px",
    color: "#667085",
  },

  selectionBadge: {
    whiteSpace: "nowrap",
    background: "#eff6ff",
    color: "#1d4ed8",
    borderRadius: "20px",
    padding: "7px 11px",
    fontSize: "12px",
    fontWeight: 800,
  },

  filtersGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "12px",
    marginBottom: "12px",
  },

  label: {
    display: "block",
    marginBottom: "7px",
    color: "#344054",
    fontSize: "13px",
    fontWeight: 700,
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #d0d5dd",
    borderRadius: "10px",
    padding: "11px 12px",
    background: "white",
    color: "#172033",
    fontSize: "14px",
    outline: "none",
  },

  textarea: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #d0d5dd",
    borderRadius: "11px",
    padding: "12px",
    background: "white",
    color: "#172033",
    fontSize: "14px",
    resize: "vertical",
    outline: "none",
    lineHeight: 1.55,
  },

  searchRow: {
    display: "grid",
    gridTemplateColumns:
      "minmax(0, 1fr) auto",
    gap: "10px",
    marginBottom: "14px",
  },

  secondaryButton: {
    border: "1px solid #d5dce7",
    background: "#f8fafc",
    color: "#344054",
    borderRadius: "10px",
    padding: "10px 13px",
    fontWeight: 700,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },

  primaryButton: {
    border: "none",
    background:
      "linear-gradient(135deg, #2563eb, #4f46e5)",
    color: "white",
    borderRadius: "10px",
    padding: "11px 17px",
    fontWeight: 800,
    cursor: "pointer",
    boxShadow:
      "0 7px 15px rgba(37, 99, 235, 0.2)",
  },

  whatsappButton: {
    border: "none",
    background: "#16a34a",
    color: "white",
    borderRadius: "10px",
    padding: "11px 15px",
    fontWeight: 800,
    cursor: "pointer",
  },

  dangerButton: {
    border: "none",
    background: "#dc2626",
    color: "white",
    borderRadius: "10px",
    padding: "10px 14px",
    fontWeight: 700,
    cursor: "pointer",
  },

  parentList: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    maxHeight: "470px",
    overflowY: "auto",
    paddingRight: "3px",
  },

  parentItem: {
    display: "flex",
    alignItems: "center",
    gap: "11px",
    padding: "11px",
    border: "1px solid #e4eaf2",
    borderRadius: "12px",
    cursor: "pointer",
    background: "#fff",
    transition: "all 0.15s ease",
  },

  parentItemSelected: {
    border: "1px solid #93c5fd",
    background: "#eff6ff",
  },

  checkbox: {
    width: "17px",
    height: "17px",
    cursor: "pointer",
    flexShrink: 0,
  },

  parentAvatar: {
    width: "38px",
    height: "38px",
    borderRadius: "50%",
    background: "#dbeafe",
    color: "#1d4ed8",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 800,
    flexShrink: 0,
  },

  parentInfo: {
    display: "flex",
    flexDirection: "column",
    gap: "2px",
    minWidth: 0,
    flex: 1,
  },

  whatsappSmall: {
    border: "none",
    background: "#dcfce7",
    color: "#15803d",
    borderRadius: "7px",
    padding: "6px 8px",
    fontSize: "11px",
    fontWeight: 800,
    cursor: "pointer",
  },

  selectedInfo: {
    marginTop: "12px",
    padding: "10px 12px",
    borderRadius: "9px",
    background: "#ecfdf3",
    color: "#067647",
    fontSize: "13px",
    fontWeight: 700,
  },

  formGroup: {
    marginBottom: "16px",
  },

  counter: {
    textAlign: "right",
    color: "#98a2b3",
    fontSize: "11px",
    marginTop: "5px",
  },

  previewBox: {
    border: "1px solid #dbe4f0",
    background: "#f8fafc",
    borderRadius: "12px",
    padding: "14px",
    marginTop: "6px",
    marginBottom: "17px",
  },

  previewTitle: {
    fontSize: "12px",
    fontWeight: 800,
    color: "#475467",
    marginBottom: "10px",
  },

  previewObject: {
    fontWeight: 800,
    color: "#172033",
    marginBottom: "7px",
  },

  previewMessage: {
    whiteSpace: "pre-wrap",
    color: "#475467",
    fontSize: "13px",
    lineHeight: 1.55,
  },

  actionRow: {
    display: "flex",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    gap: "9px",
  },

  loading: {
    minHeight: "300px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    background: "white",
    borderRadius: "17px",
    border: "1px solid #e3e9f2",
    color: "#667085",
  },

  spinner: {
    fontSize: "32px",
    marginBottom: "10px",
  },

  emptySmall: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "6px",
    padding: "45px 15px",
    color: "#667085",
    textAlign: "center",
  },

  empty: {
    minHeight: "260px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    color: "#667085",
  },

  emptyIcon: {
    fontSize: "38px",
    marginBottom: "8px",
  },

  historyFilters: {
    display: "grid",
    gridTemplateColumns:
      "minmax(0, 1fr) 190px 190px",
    gap: "10px",
    marginBottom: "17px",
  },

  filterSearch: {
    minWidth: 0,
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
    border: "1px solid #e4eaf2",
    borderRadius: "12px",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "950px",
  },

  th: {
    textAlign: "left",
    padding: "12px 13px",
    background: "#f8fafc",
    borderBottom: "1px solid #e4eaf2",
    color: "#475467",
    fontSize: "12px",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  td: {
    padding: "13px",
    borderBottom: "1px solid #eef2f6",
    verticalAlign: "middle",
    color: "#344054",
    fontSize: "13px",
  },

  cellSmall: {
    display: "block",
    color: "#98a2b3",
    fontSize: "11px",
    marginTop: "3px",
  },

  rowActions: {
    display: "flex",
    alignItems: "center",
    gap: "5px",
  },

  iconButton: {
    width: "33px",
    height: "33px",
    border: "1px solid #dbe3ef",
    borderRadius: "8px",
    background: "white",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  deleteButton: {
    width: "33px",
    height: "33px",
    border: "1px solid #fecaca",
    borderRadius: "8px",
    background: "#fff1f2",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  badgeSuccess: {
    display: "inline-flex",
    padding: "5px 9px",
    borderRadius: "20px",
    background: "#dcfce7",
    color: "#15803d",
    fontSize: "11px",
    fontWeight: 800,
  },

  badgeInfo: {
    display: "inline-flex",
    padding: "5px 9px",
    borderRadius: "20px",
    background: "#dbeafe",
    color: "#1d4ed8",
    fontSize: "11px",
    fontWeight: 800,
  },

  badgeWarning: {
    display: "inline-flex",
    padding: "5px 9px",
    borderRadius: "20px",
    background: "#fef3c7",
    color: "#a16207",
    fontSize: "11px",
    fontWeight: 800,
  },

  badgeNeutral: {
    display: "inline-flex",
    padding: "5px 9px",
    borderRadius: "20px",
    background: "#f2f4f7",
    color: "#475467",
    fontSize: "11px",
    fontWeight: 800,
  },

  modalOverlay: {
    position: "fixed",
    inset: 0,
    background:
      "rgba(15, 23, 42, 0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    zIndex: 1000,
  },

  modal: {
    width: "100%",
    maxWidth: "720px",
    maxHeight: "90vh",
    overflowY: "auto",
    background: "white",
    borderRadius: "18px",
    padding: "23px",
    boxShadow:
      "0 25px 70px rgba(0, 0, 0, 0.22)",
  },

  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    marginBottom: "20px",
  },

  modalTitle: {
    margin: 0,
    fontSize: "21px",
    fontWeight: 800,
    color: "#172033",
  },

  modalSubtitle: {
    margin: "4px 0 0",
    color: "#667085",
    fontSize: "13px",
  },

  modalClose: {
    border: "none",
    background: "#f2f4f7",
    width: "35px",
    height: "35px",
    borderRadius: "9px",
    fontSize: "23px",
    cursor: "pointer",
    color: "#344054",
  },

  detailGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "10px",
    marginBottom: "18px",
  },

  detailItem: {
    background: "#f8fafc",
    border: "1px solid #e4eaf2",
    borderRadius: "10px",
    padding: "11px",
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },

  messageDetail: {
    marginBottom: "15px",
  },

  detailLabel: {
    fontSize: "12px",
    color: "#667085",
    fontWeight: 800,
    marginBottom: "6px",
  },

  detailObject: {
    padding: "12px",
    background: "#f8fafc",
    borderRadius: "10px",
    color: "#172033",
    fontWeight: 700,
  },

  detailContent: {
    padding: "13px",
    background: "#f8fafc",
    borderRadius: "10px",
    color: "#344054",
    lineHeight: 1.6,
    whiteSpace: "pre-wrap",
  },

  modalActions: {
    display: "flex",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    gap: "9px",
    marginTop: "20px",
    paddingTop: "16px",
    borderTop: "1px solid #e4eaf2",
  },
}