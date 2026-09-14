import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type EspaceParentProps = {
  establishmentId: string
  parentId: string
  onBack: () => void
}

type Parent = {
  id: string
  establishment_id?: string | null
  nom?: string | null
  postnom?: string | null
  prenom?: string | null
  sexe?: string | null
  telephone?: string | null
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
  nom?: string | null
  postnom?: string | null
  prenom?: string | null
  sexe?: string | null
  date_naissance?: string | null
  lieu_naissance?: string | null
  classe_id?: string | null
  matricule?: string | null
  telephone?: string | null
  adresse?: string | null
  statut?: string | null
  actif?: boolean | null
}

type Classe = {
  id: string
  establishment_id?: string | null
  nom?: string | null
  niveau?: string | null
  section?: string | null
}

type Note = {
  id: string
  establishment_id?: string | null
  eleve_id?: string | null
  matiere_id?: string | null
  periode_id?: string | null
  note?: number | null
  cote?: number | null
  coefficient?: number | null
  appreciation?: string | null
  created_at?: string | null
}

type Matiere = {
  id: string
  nom?: string | null
  code?: string | null
}

type Presence = {
  id: string
  establishment_id?: string | null
  eleve_id?: string | null
  date?: string | null
  statut?: string | null
  motif?: string | null
}

type Paiement = {
  id: string
  establishment_id?: string | null
  eleve_id?: string | null
  montant?: number | null
  montant_paye?: number | null
  montant_total?: number | null
  devise?: string | null
  date_paiement?: string | null
  mode_paiement?: string | null
  reference?: string | null
  statut?: string | null
}

type Frais = {
  id: string
  establishment_id?: string | null
  classe_id?: string | null
  libelle?: string | null
  montant?: number | null
  montant_total?: number | null
  devise?: string | null
  actif?: boolean | null
}

type Communique = {
  id: string
  establishment_id?: string | null
  titre?: string | null
  contenu?: string | null
  cible?: string | null
  classe_id?: string | null
  statut?: string | null
  date_publication?: string | null
  created_at?: string | null
}

type MessageParent = {
  id: string
  establishment_id?: string | null
  parent_id?: string | null
  eleve_id?: string | null
  classe_id?: string | null
  objet?: string | null
  message?: string | null
  statut?: string | null
  date_envoi?: string | null
  date_lecture?: string | null
  created_at?: string | null
}

type DocumentScolaire = {
  id: string
  establishment_id?: string | null
  eleve_id?: string | null
  parent_id?: string | null
  titre?: string | null
  type_document?: string | null
  description?: string | null
  fichier_url?: string | null
  statut?: string | null
  created_at?: string | null
}

// ============================================================
// UTILITAIRES
// ============================================================

function text(value: unknown): string {
  if (value === null || value === undefined) {
    return ""
  }

  return String(value)
}

function fullName(
  nom?: string | null,
  postnom?: string | null,
  prenom?: string | null,
): string {
  return [nom, postnom, prenom]
    .map((value) => text(value).trim())
    .filter(Boolean)
    .join(" ")
}

function number(value: unknown): number {
  const result = Number(value)

  return Number.isFinite(result) ? result : 0
}

function formatDate(
  value?: string | null,
): string {
  if (!value) return "—"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

function formatMoney(
  value: number,
  devise = "CDF",
): string {
  return `${new Intl.NumberFormat("fr-FR").format(
    value,
  )} ${devise}`
}

function percentage(
  value: number,
  total: number,
): number {
  if (!total) return 0

  return Math.round((value / total) * 100)
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function EspaceParent({
  establishmentId,
  parentId,
  onBack,
}: EspaceParentProps) {
  const [parent, setParent] =
    useState<Parent | null>(null)

  const [eleves, setEleves] = useState<Eleve[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [notes, setNotes] = useState<Note[]>([])
  const [matieres, setMatieres] =
    useState<Matiere[]>([])
  const [presences, setPresences] =
    useState<Presence[]>([])
  const [paiements, setPaiements] =
    useState<Paiement[]>([])
  const [frais, setFrais] =
    useState<Frais[]>([])
  const [communiques, setCommuniques] =
    useState<Communique[]>([])
  const [messages, setMessages] =
    useState<MessageParent[]>([])
  const [documents, setDocuments] =
    useState<DocumentScolaire[]>([])

  const [selectedEleveId, setSelectedEleveId] =
    useState("")

  const [activeSection, setActiveSection] =
    useState("accueil")

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const [selectedCommunique, setSelectedCommunique] =
    useState<Communique | null>(null)

  const [selectedMessage, setSelectedMessage] =
    useState<MessageParent | null>(null)

  // ==========================================================
  // CHARGEMENT DES DONNÉES
  // ==========================================================

  const loadData = useCallback(async () => {
    setLoading(true)
    setError("")

    try {
      const [
        parentResult,
        elevesResult,
        classesResult,
        notesResult,
        matieresResult,
        presencesResult,
        paiementsResult,
        fraisResult,
        communiquesResult,
        messagesResult,
        documentsResult,
      ] = await Promise.all([
        supabase
          .from("parents")
          .select("*")
          .eq("id", parentId)
          .eq(
            "establishment_id",
            establishmentId,
          )
          .maybeSingle(),

        supabase
          .from("eleves")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .eq("parent_id", parentId)
          .order("nom", {
            ascending: true,
          }),

        supabase
          .from("classes")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("nom", {
            ascending: true,
          }),

        supabase
          .from("notes")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("created_at", {
            ascending: false,
          }),

        supabase
          .from("matieres")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("nom", {
            ascending: true,
          }),

        supabase
          .from("presences")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("date", {
            ascending: false,
          }),

        supabase
          .from("paiements")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("date_paiement", {
            ascending: false,
          }),

        supabase
          .from("frais_scolaires")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .eq("actif", true),

        supabase
          .from("communiques")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .eq("statut", "publie")
          .order(
            "date_publication",
            {
              ascending: false,
            },
          ),

        supabase
          .from("messages_parents")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .eq("parent_id", parentId)
          .order("created_at", {
            ascending: false,
          }),

        supabase
          .from("documents_scolaires")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .eq("parent_id", parentId)
          .order("created_at", {
            ascending: false,
          }),
      ])

      if (parentResult.error) {
        throw parentResult.error
      }

      if (elevesResult.error) {
        throw elevesResult.error
      }

      if (classesResult.error) {
        throw classesResult.error
      }

      if (notesResult.error) {
        throw notesResult.error
      }

      if (matieresResult.error) {
        throw matieresResult.error
      }

      if (presencesResult.error) {
        throw presencesResult.error
      }

      if (paiementsResult.error) {
        throw paiementsResult.error
      }

      if (fraisResult.error) {
        throw fraisResult.error
      }

      if (communiquesResult.error) {
        throw communiquesResult.error
      }

      if (messagesResult.error) {
        throw messagesResult.error
      }

      if (documentsResult.error) {
        throw documentsResult.error
      }

      setParent(
        (parentResult.data ??
          null) as Parent | null,
      )

      const loadedEleves =
        (elevesResult.data ?? []) as Eleve[]

      setEleves(loadedEleves)
      setClasses(
        (classesResult.data ??
          []) as Classe[],
      )

      setNotes(
        (notesResult.data ?? []) as Note[],
      )

      setMatieres(
        (matieresResult.data ??
          []) as Matiere[],
      )

      setPresences(
        (presencesResult.data ??
          []) as Presence[],
      )

      setPaiements(
        (paiementsResult.data ??
          []) as Paiement[],
      )

      setFrais(
        (fraisResult.data ??
          []) as Frais[],
      )

      setCommuniques(
        (communiquesResult.data ??
          []) as Communique[],
      )

      setMessages(
        (messagesResult.data ??
          []) as MessageParent[],
      )

      setDocuments(
        (documentsResult.data ??
          []) as DocumentScolaire[],
      )

      if (
        !selectedEleveId &&
        loadedEleves.length > 0
      ) {
        setSelectedEleveId(
          loadedEleves[0].id,
        )
      }
    } catch (err) {
      console.error(err)

      setError(
        "Impossible de charger l'espace parent. Vérifiez les tables Supabase utilisées par ce module.",
      )
    } finally {
      setLoading(false)
    }
  }, [
    establishmentId,
    parentId,
    selectedEleveId,
  ])

  useEffect(() => {
    void loadData()
  }, [loadData])

  // ==========================================================
  // INDEX
  // ==========================================================

  const classMap = useMemo(() => {
    const map = new Map<string, string>()

    classes.forEach((classe) => {
      map.set(
        classe.id,
        text(classe.nom),
      )
    })

    return map
  }, [classes])

  const matiereMap = useMemo(() => {
    const map = new Map<string, string>()

    matieres.forEach((matiere) => {
      map.set(
        matiere.id,
        text(matiere.nom),
      )
    })

    return map
  }, [matieres])

  // ==========================================================
  // ÉLÈVE ACTUEL
  // ==========================================================

  const selectedEleve = useMemo(() => {
    return (
      eleves.find(
        (eleve) =>
          eleve.id === selectedEleveId,
      ) ?? null
    )
  }, [eleves, selectedEleveId])

  // ==========================================================
  // NOTES DE L'ÉLÈVE
  // ==========================================================

  const selectedNotes = useMemo(() => {
    if (!selectedEleveId) return []

    return notes.filter(
      (note) =>
        note.eleve_id === selectedEleveId,
    )
  }, [notes, selectedEleveId])

  // ==========================================================
  // PRÉSENCES DE L'ÉLÈVE
  // ==========================================================

  const selectedPresences = useMemo(() => {
    if (!selectedEleveId) return []

    return presences.filter(
      (presence) =>
        presence.eleve_id ===
        selectedEleveId,
    )
  }, [presences, selectedEleveId])

  // ==========================================================
  // PAIEMENTS DE L'ÉLÈVE
  // ==========================================================

  const selectedPaiements = useMemo(() => {
    if (!selectedEleveId) return []

    return paiements.filter(
      (paiement) =>
        paiement.eleve_id ===
        selectedEleveId,
    )
  }, [paiements, selectedEleveId])

  // ==========================================================
  // DOCUMENTS DE L'ÉLÈVE
  // ==========================================================

  const selectedDocuments = useMemo(() => {
    if (!selectedEleveId) {
      return documents
    }

    return documents.filter(
      (document) =>
        !document.eleve_id ||
        document.eleve_id ===
          selectedEleveId,
    )
  }, [documents, selectedEleveId])

  // ==========================================================
  // STATISTIQUES NOTES
  // ==========================================================

  const noteStats = useMemo(() => {
    if (selectedNotes.length === 0) {
      return {
        moyenne: 0,
        meilleure: 0,
        total: 0,
      }
    }

    const values = selectedNotes.map(
      (note) =>
        number(
          note.note ?? note.cote,
        ),
    )

    const moyenne =
      values.reduce(
        (sum, value) =>
          sum + value,
        0,
      ) / values.length

    return {
      moyenne:
        Math.round(moyenne * 100) / 100,
      meilleure: Math.max(...values),
      total: values.length,
    }
  }, [selectedNotes])

  // ==========================================================
  // STATISTIQUES PRÉSENCES
  // ==========================================================

  const presenceStats = useMemo(() => {
    const total =
      selectedPresences.length

    const presents =
      selectedPresences.filter(
        (presence) =>
          ["present", "présent", "p"].includes(
            text(
              presence.statut,
            ).toLowerCase(),
          ),
      ).length

    const absences =
      selectedPresences.filter(
        (presence) =>
          ["absent", "absence", "a"].includes(
            text(
              presence.statut,
            ).toLowerCase(),
          ),
      ).length

    const retards =
      selectedPresences.filter(
        (presence) =>
          ["retard", "retarde", "r"].includes(
            text(
              presence.statut,
            ).toLowerCase(),
          ),
      ).length

    return {
      total,
      presents,
      absences,
      retards,
      taux: percentage(
        presents,
        total,
      ),
    }
  }, [selectedPresences])

  // ==========================================================
  // STATISTIQUES FINANCIÈRES
  // ==========================================================

  const financeStats = useMemo(() => {
    const totalPaye =
      selectedPaiements.reduce(
        (sum, paiement) =>
          sum +
          number(
            paiement.montant_paye ??
              paiement.montant,
          ),
        0,
      )

    const fraisClasse = selectedEleve
      ? frais.filter(
          (item) =>
            !item.classe_id ||
            item.classe_id ===
              selectedEleve.classe_id,
        )
      : []

    const totalFrais =
      fraisClasse.reduce(
        (sum, item) =>
          sum +
          number(
            item.montant_total ??
              item.montant,
          ),
        0,
      )

    const reste = Math.max(
      totalFrais - totalPaye,
      0,
    )

    return {
      totalFrais,
      totalPaye,
      reste,
    }
  }, [
    selectedPaiements,
    selectedEleve,
    frais,
  ])

  // ==========================================================
  // MESSAGES NON LUS
  // ==========================================================

  const unreadMessages = useMemo(() => {
    return messages.filter(
      (message) =>
        !message.date_lecture,
    ).length
  }, [messages])

  // ==========================================================
  // MARQUER MESSAGE COMME LU
  // ==========================================================

  const markMessageAsRead = async (
    message: MessageParent,
  ) => {
    if (message.date_lecture) {
      setSelectedMessage(message)
      return
    }

    try {
      const now =
        new Date().toISOString()

      const { error: updateError } =
        await supabase
          .from("messages_parents")
          .update({
            date_lecture: now,
            statut: "lu",
            updated_at: now,
          })
          .eq("id", message.id)
          .eq(
            "parent_id",
            parentId,
          )

      if (updateError) {
        throw updateError
      }

      setMessages((current) =>
        current.map((item) =>
          item.id === message.id
            ? {
                ...item,
                date_lecture: now,
                statut: "lu",
              }
            : item,
        ),
      )

      setSelectedMessage({
        ...message,
        date_lecture: now,
        statut: "lu",
      })
    } catch (err) {
      console.error(err)
      setError(
        "Impossible de marquer le message comme lu.",
      )
    }
  }

  // ==========================================================
  // NAVIGATION
  // ==========================================================

  const navigate = (
    section: string,
  ) => {
    setActiveSection(section)
    setSuccess("")
    setError("")
  }

  // ==========================================================
  // NOM PARENT
  // ==========================================================

  const parentName =
    fullName(
      parent?.nom,
      parent?.postnom,
      parent?.prenom,
    ) || "Parent"

  // ==========================================================
  // RENDU CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.loadingPage}>
        <div style={styles.loadingCard}>
          <div style={styles.loadingIcon}>
            👤
          </div>

          <h2 style={styles.loadingTitle}>
            Chargement de votre espace
          </h2>

          <p style={styles.loadingText}>
            Récupération des informations
            scolaires...
          </p>
        </div>
      </div>
    )
  }

  // ==========================================================
  // RENDU PRINCIPAL
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* ====================================================
          TOPBAR
      ==================================================== */}

      <header style={styles.topbar}>
        <div style={styles.topbarLeft}>
          <button
            type="button"
            onClick={onBack}
            style={styles.backButton}
          >
            ←
          </button>

          <div>
            <div style={styles.brand}>
              JM GESTION
            </div>

            <div style={styles.brandSubtitle}>
              Espace parent
            </div>
          </div>
        </div>

        <div style={styles.topbarRight}>
          <div style={styles.parentMiniProfile}>
            <div
              style={
                styles.parentAvatar
              }
            >
              {parentName
                .charAt(0)
                .toUpperCase()}
            </div>

            <div>
              <strong>
                {parentName}
              </strong>

              <div
                style={
                  styles.miniSecondary
                }
              >
                Parent
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ====================================================
          ALERTES
      ==================================================== */}

      {error && (
        <div style={styles.alertError}>
          <strong>⚠️</strong> {error}
        </div>
      )}

      {success && (
        <div style={styles.alertSuccess}>
          <strong>✓</strong> {success}
        </div>
      )}

      {/* ====================================================
          LAYOUT
      ==================================================== */}

      <div style={styles.layout}>
        {/* ==================================================
            SIDEBAR
        ================================================== */}

        <aside style={styles.sidebar}>
          <div style={styles.sidebarTitle}>
            MON ESPACE
          </div>

          <NavButton
            icon="🏠"
            label="Accueil"
            active={
              activeSection ===
              "accueil"
            }
            onClick={() =>
              navigate("accueil")
            }
          />

          <NavButton
            icon="👨‍🎓"
            label="Mes enfants"
            active={
              activeSection ===
              "enfants"
            }
            onClick={() =>
              navigate("enfants")
            }
          />

          <NavButton
            icon="📊"
            label="Résultats"
            active={
              activeSection ===
              "resultats"
            }
            onClick={() =>
              navigate("resultats")
            }
          />

          <NavButton
            icon="📅"
            label="Présences"
            active={
              activeSection ===
              "presences"
            }
            onClick={() =>
              navigate("presences")
            }
          />

          <NavButton
            icon="💰"
            label="Frais scolaires"
            active={
              activeSection ===
              "finances"
            }
            onClick={() =>
              navigate("finances")
            }
          />

          <NavButton
            icon="📢"
            label="Communiqués"
            active={
              activeSection ===
              "communiques"
            }
            onClick={() =>
              navigate("communiques")
            }
          />

          <NavButton
            icon="💬"
            label="Messages"
            badge={
              unreadMessages > 0
                ? unreadMessages
                : undefined
            }
            active={
              activeSection ===
              "messages"
            }
            onClick={() =>
              navigate("messages")
            }
          />

          <NavButton
            icon="📄"
            label="Documents"
            active={
              activeSection ===
              "documents"
            }
            onClick={() =>
              navigate("documents")
            }
          />

          <div
            style={
              styles.sidebarDivider
            }
          />

          <NavButton
            icon="👤"
            label="Mon profil"
            active={
              activeSection ===
              "profil"
            }
            onClick={() =>
              navigate("profil")
            }
          />
        </aside>

        {/* ==================================================
            CONTENU
        ================================================== */}

        <main style={styles.content}>
          {/* ================================================
              SÉLECTEUR ENFANT
          ================================================= */}

          {eleves.length > 0 && (
            <section
              style={
                styles.studentSelectorCard
              }
            >
              <div>
                <div
                  style={
                    styles.selectorLabel
                  }
                >
                  ENFANT SÉLECTIONNÉ
                </div>

                <h2
                  style={
                    styles.selectorTitle
                  }
                >
                  {selectedEleve
                    ? fullName(
                        selectedEleve.nom,
                        selectedEleve.postnom,
                        selectedEleve.prenom,
                      )
                    : "Sélectionner un élève"}
                </h2>

                {selectedEleve && (
                  <div
                    style={
                      styles.selectorMeta
                    }
                  >
                    {selectedEleve.classe_id
                      ? classMap.get(
                          selectedEleve.classe_id,
                        ) ||
                        "Classe non définie"
                      : "Classe non définie"}

                    {selectedEleve.matricule
                      ? ` • Matricule ${selectedEleve.matricule}`
                      : ""}
                  </div>
                )}
              </div>

              <select
                value={selectedEleveId}
                onChange={(event) =>
                  setSelectedEleveId(
                    event.target.value,
                  )
                }
                style={styles.studentSelect}
              >
                {eleves.map((eleve) => (
                  <option
                    key={eleve.id}
                    value={eleve.id}
                  >
                    {fullName(
                      eleve.nom,
                      eleve.postnom,
                      eleve.prenom,
                    )}
                    {eleve.classe_id
                      ? ` — ${
                          classMap.get(
                            eleve.classe_id,
                          ) || ""
                        }`
                      : ""}
                  </option>
                ))}
              </select>
            </section>
          )}

          {/* ================================================
              ACCUEIL
          ================================================= */}

          {activeSection ===
            "accueil" && (
            <DashboardParent
              parentName={parentName}
              eleves={eleves}
              selectedEleve={
                selectedEleve
              }
              classMap={classMap}
              noteStats={noteStats}
              presenceStats={
                presenceStats
              }
              financeStats={
                financeStats
              }
              unreadMessages={
                unreadMessages
              }
              communiques={
                communiques
              }
              onNavigate={navigate}
            />
          )}

          {/* ================================================
              ENFANTS
          ================================================= */}

          {activeSection ===
            "enfants" && (
            <ChildrenSection
              eleves={eleves}
              classMap={classMap}
              selectedEleveId={
                selectedEleveId
              }
              onSelect={(id) =>
                setSelectedEleveId(id)
              }
            />
          )}

          {/* ================================================
              RÉSULTATS
          ================================================= */}

          {activeSection ===
            "resultats" && (
            <ResultsSection
              eleve={selectedEleve}
              notes={selectedNotes}
              matiereMap={matiereMap}
              noteStats={noteStats}
            />
          )}

          {/* ================================================
              PRÉSENCES
          ================================================= */}

          {activeSection ===
            "presences" && (
            <PresenceSection
              eleve={selectedEleve}
              presences={
                selectedPresences
              }
              stats={presenceStats}
            />
          )}

          {/* ================================================
              FINANCES
          ================================================= */}

          {activeSection ===
            "finances" && (
            <FinanceSection
              eleve={selectedEleve}
              paiements={
                selectedPaiements
              }
              stats={financeStats}
            />
          )}

          {/* ================================================
              COMMUNIQUÉS
          ================================================= */}

          {activeSection ===
            "communiques" && (
            <CommuniquesSection
              communiques={
                communiques
              }
              selectedEleve={
                selectedEleve
              }
              onView={(communique) =>
                setSelectedCommunique(
                  communique,
                )
              }
            />
          )}

          {/* ================================================
              MESSAGES
          ================================================= */}

          {activeSection ===
            "messages" && (
            <MessagesSection
              messages={messages}
              onOpen={
                markMessageAsRead
              }
            />
          )}

          {/* ================================================
              DOCUMENTS
          ================================================= */}

          {activeSection ===
            "documents" && (
            <DocumentsSection
              documents={
                selectedDocuments
              }
            />
          )}

          {/* ================================================
              PROFIL
          ================================================= */}

          {activeSection ===
            "profil" && (
            <ProfileSection
              parent={parent}
            />
          )}
        </main>
      </div>

      {/* ====================================================
          MODAL COMMUNIQUÉ
      ==================================================== */}

      {selectedCommunique && (
        <div style={styles.overlay}>
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <div>
                <div
                  style={
                    styles.modalEyebrow
                  }
                >
                  COMMUNIQUÉ
                </div>

                <h2
                  style={
                    styles.modalTitle
                  }
                >
                  {selectedCommunique.titre ||
                    "Communiqué"}
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedCommunique(
                    null,
                  )
                }
                style={styles.closeButton}
              >
                ×
              </button>
            </div>

            <div style={styles.modalBody}>
              <div
                style={
                  styles.modalDate
                }
              >
                📅{" "}
                {formatDate(
                  selectedCommunique.date_publication,
                )}
              </div>

              <div
                style={
                  styles.modalContent
                }
              >
                {selectedCommunique.contenu ||
                  "Aucun contenu."}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================
          MODAL MESSAGE
      ==================================================== */}

      {selectedMessage && (
        <div style={styles.overlay}>
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <div>
                <div
                  style={
                    styles.modalEyebrow
                  }
                >
                  MESSAGE DE L'ÉTABLISSEMENT
                </div>

                <h2
                  style={
                    styles.modalTitle
                  }
                >
                  {selectedMessage.objet ||
                    "Message"}
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedMessage(
                    null,
                  )
                }
                style={styles.closeButton}
              >
                ×
              </button>
            </div>

            <div style={styles.modalBody}>
              <div
                style={
                  styles.modalDate
                }
              >
                📅{" "}
                {formatDate(
                  selectedMessage.date_envoi ??
                    selectedMessage.created_at,
                )}
              </div>

              <div
                style={
                  styles.modalContent
                }
              >
                {selectedMessage.message ||
                  "Aucun contenu."}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ============================================================
// NAVIGATION BUTTON
// ============================================================

function NavButton({
  icon,
  label,
  badge,
  active,
  onClick,
}: {
  icon: string
  label: string
  badge?: number
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={
        active
          ? styles.navButtonActive
          : styles.navButton
      }
    >
      <span style={styles.navIcon}>
        {icon}
      </span>

      <span style={styles.navLabel}>
        {label}
      </span>

      {badge !== undefined && (
        <span style={styles.navBadge}>
          {badge}
        </span>
      )}
    </button>
  )
}

// ============================================================
// DASHBOARD PARENT
// ============================================================

function DashboardParent({
  parentName,
  eleves,
  selectedEleve,
  classMap,
  noteStats,
  presenceStats,
  financeStats,
  unreadMessages,
  communiques,
  onNavigate,
}: {
  parentName: string
  eleves: Eleve[]
  selectedEleve: Eleve | null
  classMap: Map<string, string>
  noteStats: {
    moyenne: number
    meilleure: number
    total: number
  }
  presenceStats: {
    total: number
    presents: number
    absences: number
    retards: number
    taux: number
  }
  financeStats: {
    totalFrais: number
    totalPaye: number
    reste: number
  }
  unreadMessages: number
  communiques: Communique[]
  onNavigate: (
    section: string,
  ) => void
}) {
  return (
    <div>
      <section style={styles.welcome}>
        <div>
          <div style={styles.pageEyebrow}>
            ESPACE FAMILLE
          </div>

          <h1 style={styles.pageTitle}>
            Bonjour {parentName} 👋
          </h1>

          <p style={styles.pageSubtitle}>
            Retrouvez ici les informations
            scolaires de vos enfants.
          </p>
        </div>

        <div style={styles.welcomeIcon}>
          👨‍👩‍👧
        </div>
      </section>

      {/* ================================================
          CARTES
      ================================================= */}

      <div style={styles.dashboardGrid}>
        <MetricCard
          icon="👨‍🎓"
          label="Mes enfants"
          value={eleves.length}
          description="Enfant(s) enregistré(s)"
          onClick={() =>
            onNavigate("enfants")
          }
        />

        <MetricCard
          icon="📊"
          label="Moyenne"
          value={
            selectedEleve
              ? `${noteStats.moyenne}/20`
              : "—"
          }
          description={
            selectedEleve
              ? "Résultats de l'enfant sélectionné"
              : "Sélectionnez un enfant"
          }
          onClick={() =>
            onNavigate("resultats")
          }
        />

        <MetricCard
          icon="📅"
          label="Présence"
          value={
            selectedEleve
              ? `${presenceStats.taux}%`
              : "—"
          }
          description="Taux de présence"
          onClick={() =>
            onNavigate("presences")
          }
        />

        <MetricCard
          icon="💰"
          label="Reste à payer"
          value={
            selectedEleve
              ? formatMoney(
                  financeStats.reste,
                  "CDF",
                )
              : "—"
          }
          description="Situation scolaire"
          onClick={() =>
            onNavigate("finances")
          }
        />
      </div>

      {/* ================================================
          DEUX COLONNES
      ================================================= */}

      <div style={styles.dashboardColumns}>
        {/* ENFANT */}

        <section style={styles.panel}>
          <div style={styles.panelHeader}>
            <div>
              <h2 style={styles.panelTitle}>
                👨‍🎓 Enfant sélectionné
              </h2>

              <p
                style={
                  styles.panelDescription
                }
              >
                Résumé de sa situation
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                onNavigate("enfants")
              }
              style={styles.linkButton}
            >
              Voir tous →
            </button>
          </div>

          {selectedEleve ? (
            <div style={styles.studentSummary}>
              <div
                style={
                  styles.studentAvatarLarge
                }
              >
                {fullName(
                  selectedEleve.nom,
                  selectedEleve.postnom,
                  selectedEleve.prenom,
                )
                  .charAt(0)
                  .toUpperCase()}
              </div>

              <div
                style={
                  styles.studentSummaryInfo
                }
              >
                <h3>
                  {fullName(
                    selectedEleve.nom,
                    selectedEleve.postnom,
                    selectedEleve.prenom,
                  )}
                </h3>

                <p>
                  {selectedEleve.classe_id
                    ? classMap.get(
                        selectedEleve.classe_id,
                      ) ||
                      "Classe non définie"
                    : "Classe non définie"}
                </p>

                {selectedEleve.matricule && (
                  <span
                    style={
                      styles.matriculeBadge
                    }
                  >
                    Matricule :{" "}
                    {selectedEleve.matricule}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <EmptyState
              icon="👨‍🎓"
              title="Aucun enfant"
              description="Aucun élève n'est encore lié à ce compte parent."
            />
          )}
        </section>

        {/* MESSAGES */}

        <section style={styles.panel}>
          <div style={styles.panelHeader}>
            <div>
              <h2 style={styles.panelTitle}>
                💬 Messages
              </h2>

              <p
                style={
                  styles.panelDescription
                }
              >
                Communications de l'école
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                onNavigate("messages")
              }
              style={styles.linkButton}
            >
              Voir tout →
            </button>
          </div>

          {unreadMessages > 0 ? (
            <div
              style={
                styles.unreadMessageCard
              }
            >
              <div
                style={
                  styles.unreadMessageIcon
                }
              >
                💬
              </div>

              <div>
                <strong>
                  {unreadMessages} message
                  {unreadMessages > 1
                    ? "s"
                    : ""}{" "}
                  non lu
                  {unreadMessages > 1
                    ? "s"
                    : ""}
                </strong>

                <p>
                  Consultez vos communications
                  avec l'établissement.
                </p>
              </div>
            </div>
          ) : (
            <EmptyState
              icon="✓"
              title="Tout est à jour"
              description="Vous n'avez aucun nouveau message."
            />
          )}
        </section>
      </div>

      {/* ================================================
          COMMUNIQUÉS RÉCENTS
      ================================================= */}

      <section style={styles.panel}>
        <div style={styles.panelHeader}>
          <div>
            <h2 style={styles.panelTitle}>
              📢 Derniers communiqués
            </h2>

            <p
              style={
                styles.panelDescription
              }
            >
              Informations publiées par
              l'établissement
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              onNavigate("communiques")
            }
            style={styles.linkButton}
          >
            Tous les communiqués →
          </button>
        </div>

        {communiques.length === 0 ? (
          <EmptyState
            icon="📢"
            title="Aucun communiqué"
            description="Aucun communiqué publié pour le moment."
          />
        ) : (
          <div
            style={
              styles.communiquesPreview
            }
          >
            {communiques
              .slice(0, 3)
              .map((communique) => (
                <div
                  key={communique.id}
                  style={
                    styles.communiquePreview
                  }
                >
                  <div
                    style={
                      styles.communiquePreviewIcon
                    }
                  >
                    📢
                  </div>

                  <div
                    style={
                      styles.communiquePreviewBody
                    }
                  >
                    <strong>
                      {communique.titre ||
                        "Communiqué"}
                    </strong>

                    <div
                      style={
                        styles.smallSecondary
                      }
                    >
                      {formatDate(
                        communique.date_publication,
                      )}
                    </div>

                    <p>
                      {text(
                        communique.contenu,
                      ).slice(0, 150)}
                      {text(
                        communique.contenu,
                      ).length > 150
                        ? "..."
                        : ""}
                    </p>
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>
    </div>
  )
}

// ============================================================
// METRIC CARD
// ============================================================

function MetricCard({
  icon,
  label,
  value,
  description,
  onClick,
}: {
  icon: string
  label: string
  value: string | number
  description: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={styles.metricCard}
    >
      <div style={styles.metricIcon}>
        {icon}
      </div>

      <div style={styles.metricLabel}>
        {label}
      </div>

      <div style={styles.metricValue}>
        {value}
      </div>

      <div style={styles.metricDescription}>
        {description}
      </div>
    </button>
  )
}

// ============================================================
// ENFANTS
// ============================================================

function ChildrenSection({
  eleves,
  classMap,
  selectedEleveId,
  onSelect,
}: {
  eleves: Eleve[]
  classMap: Map<string, string>
  selectedEleveId: string
  onSelect: (id: string) => void
}) {
  return (
    <SectionShell
      eyebrow="MES ENFANTS"
      title="Mes enfants"
      description="Consultez les informations de chaque élève lié à votre compte."
    >
      {eleves.length === 0 ? (
        <EmptyState
          icon="👨‍🎓"
          title="Aucun enfant"
          description="Aucun élève n'est lié à ce compte parent."
        />
      ) : (
        <div style={styles.childrenGrid}>
          {eleves.map((eleve) => {
            const selected =
              eleve.id ===
              selectedEleveId

            return (
              <button
                type="button"
                key={eleve.id}
                onClick={() =>
                  onSelect(eleve.id)
                }
                style={
                  selected
                    ? styles.childCardSelected
                    : styles.childCard
                }
              >
                <div
                  style={
                    styles.childAvatar
                  }
                >
                  {fullName(
                    eleve.nom,
                    eleve.postnom,
                    eleve.prenom,
                  )
                    .charAt(0)
                    .toUpperCase()}
                </div>

                <div
                  style={
                    styles.childCardBody
                  }
                >
                  <h3>
                    {fullName(
                      eleve.nom,
                      eleve.postnom,
                      eleve.prenom,
                    )}
                  </h3>

                  <p>
                    {eleve.classe_id
                      ? classMap.get(
                          eleve.classe_id,
                        ) ||
                        "Classe non définie"
                      : "Classe non définie"}
                  </p>

                  {eleve.matricule && (
                    <span
                      style={
                        styles.matriculeBadge
                      }
                    >
                      {eleve.matricule}
                    </span>
                  )}
                </div>

                <div
                  style={
                    styles.childArrow
                  }
                >
                  →
                </div>
              </button>
            )
          })}
        </div>
      )}
    </SectionShell>
  )
}

// ============================================================
// RÉSULTATS
// ============================================================

function ResultsSection({
  eleve,
  notes,
  matiereMap,
  noteStats,
}: {
  eleve: Eleve | null
  notes: Note[]
  matiereMap: Map<string, string>
  noteStats: {
    moyenne: number
    meilleure: number
    total: number
  }
}) {
  return (
    <SectionShell
      eyebrow="RÉSULTATS SCOLAIRES"
      title="Résultats"
      description={
        eleve
          ? `Notes de ${fullName(
              eleve.nom,
              eleve.postnom,
              eleve.prenom,
            )}`
          : "Sélectionnez un enfant."
      }
    >
      {!eleve ? (
        <EmptyState
          icon="📊"
          title="Aucun élève sélectionné"
          description="Sélectionnez un enfant pour consulter ses résultats."
        />
      ) : (
        <>
          <div
            style={
              styles.resultStatsGrid
            }
          >
            <MiniStat
              icon="📊"
              label="Moyenne"
              value={`${noteStats.moyenne}/20`}
            />

            <MiniStat
              icon="🏆"
              label="Meilleure note"
              value={`${noteStats.meilleure}/20`}
            />

            <MiniStat
              icon="📝"
              label="Évaluations"
              value={noteStats.total}
            />
          </div>

          {notes.length === 0 ? (
            <EmptyState
              icon="📝"
              title="Aucune note"
              description="Aucune note n'est encore disponible pour cet élève."
            />
          ) : (
            <div
              style={
                styles.tableCard
              }
            >
              <div
                style={
                  styles.tableWrapper
                }
              >
                <table
                  style={styles.table}
                >
                  <thead>
                    <tr>
                      <th style={styles.th}>
                        Matière
                      </th>

                      <th style={styles.th}>
                        Note
                      </th>

                      <th style={styles.th}>
                        Coefficient
                      </th>

                      <th style={styles.th}>
                        Appréciation
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {notes.map((note) => {
                      const value =
                        number(
                          note.note ??
                            note.cote,
                        )

                      return (
                        <tr key={note.id}>
                          <td
                            style={
                              styles.td
                            }
                          >
                            {note.matiere_id
                              ? matiereMap.get(
                                  note.matiere_id,
                                ) ||
                                "Matière"
                              : "Matière"}
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            <strong>
                              {value}/20
                            </strong>
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            {number(
                              note.coefficient,
                            ) || "—"}
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            {note.appreciation ||
                              "—"}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </SectionShell>
  )
}

// ============================================================
// PRÉSENCES
// ============================================================

function PresenceSection({
  eleve,
  presences,
  stats,
}: {
  eleve: Eleve | null
  presences: Presence[]
  stats: {
    total: number
    presents: number
    absences: number
    retards: number
    taux: number
  }
}) {
  return (
    <SectionShell
      eyebrow="SUIVI SCOLAIRE"
      title="Présences"
      description={
        eleve
          ? `Suivi de ${fullName(
              eleve.nom,
              eleve.postnom,
              eleve.prenom,
            )}`
          : "Sélectionnez un enfant."
      }
    >
      {!eleve ? (
        <EmptyState
          icon="📅"
          title="Aucun élève sélectionné"
          description="Sélectionnez un enfant pour consulter ses présences."
        />
      ) : (
        <>
          <div
            style={
              styles.resultStatsGrid
            }
          >
            <MiniStat
              icon="✓"
              label="Présences"
              value={stats.presents}
            />

            <MiniStat
              icon="✕"
              label="Absences"
              value={stats.absences}
            />

            <MiniStat
              icon="⏰"
              label="Retards"
              value={stats.retards}
            />

            <MiniStat
              icon="📊"
              label="Taux"
              value={`${stats.taux}%`}
            />
          </div>

          {presences.length === 0 ? (
            <EmptyState
              icon="📅"
              title="Aucune présence"
              description="Aucune donnée de présence n'est encore disponible."
            />
          ) : (
            <div
              style={
                styles.tableCard
              }
            >
              <div
                style={
                  styles.tableWrapper
                }
              >
                <table
                  style={styles.table}
                >
                  <thead>
                    <tr>
                      <th style={styles.th}>
                        Date
                      </th>

                      <th style={styles.th}>
                        Statut
                      </th>

                      <th style={styles.th}>
                        Motif
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {presences.map(
                      (presence) => {
                        const status =
                          text(
                            presence.statut,
                          )

                        const lower =
                          status.toLowerCase()

                        const isPresent =
                          lower ===
                            "present" ||
                          lower ===
                            "présent" ||
                          lower === "p"

                        return (
                          <tr
                            key={
                              presence.id
                            }
                          >
                            <td
                              style={
                                styles.td
                              }
                            >
                              {formatDate(
                                presence.date,
                              )}
                            </td>

                            <td
                              style={
                                styles.td
                              }
                            >
                              <span
                                style={
                                  isPresent
                                    ? styles.presentBadge
                                    : styles.absentBadge
                                }
                              >
                                {status ||
                                  "—"}
                              </span>
                            </td>

                            <td
                              style={
                                styles.td
                              }
                            >
                              {presence.motif ||
                                "—"}
                            </td>
                          </tr>
                        )
                      },
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </SectionShell>
  )
}

// ============================================================
// FINANCES
// ============================================================

function FinanceSection({
  eleve,
  paiements,
  stats,
}: {
  eleve: Eleve | null
  paiements: Paiement[]
  stats: {
    totalFrais: number
    totalPaye: number
    reste: number
  }
}) {
  return (
    <SectionShell
      eyebrow="FINANCES SCOLAIRES"
      title="Frais scolaires"
      description={
        eleve
          ? `Situation de ${fullName(
              eleve.nom,
              eleve.postnom,
              eleve.prenom,
            )}`
          : "Sélectionnez un enfant."
      }
    >
      {!eleve ? (
        <EmptyState
          icon="💰"
          title="Aucun élève sélectionné"
          description="Sélectionnez un enfant pour consulter sa situation financière."
        />
      ) : (
        <>
          <div
            style={
              styles.resultStatsGrid
            }
          >
            <MiniStat
              icon="🧾"
              label="Frais"
              value={formatMoney(
                stats.totalFrais,
                "CDF",
              )}
            />

            <MiniStat
              icon="✓"
              label="Payé"
              value={formatMoney(
                stats.totalPaye,
                "CDF",
              )}
            />

            <MiniStat
              icon="⚠️"
              label="Reste"
              value={formatMoney(
                stats.reste,
                "CDF",
              )}
            />
          </div>

          <div style={styles.financeProgressCard}>
            <div
              style={
                styles.financeProgressHeader
              }
            >
              <strong>
                Progression des paiements
              </strong>

              <span>
                {stats.totalFrais > 0
                  ? percentage(
                      stats.totalPaye,
                      stats.totalFrais,
                    )
                  : 0}
                %
              </span>
            </div>

            <div
              style={
                styles.progressBackground
              }
            >
              <div
                style={{
                  ...styles.progressValue,
                  width: `${
                    stats.totalFrais > 0
                      ? Math.min(
                          percentage(
                            stats.totalPaye,
                            stats.totalFrais,
                          ),
                          100,
                        )
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>

          {paiements.length === 0 ? (
            <EmptyState
              icon="💳"
              title="Aucun paiement"
              description="Aucun paiement n'est encore enregistré."
            />
          ) : (
            <div
              style={
                styles.tableCard
              }
            >
              <div
                style={
                  styles.tableWrapper
                }
              >
                <table
                  style={styles.table}
                >
                  <thead>
                    <tr>
                      <th style={styles.th}>
                        Date
                      </th>

                      <th style={styles.th}>
                        Montant
                      </th>

                      <th style={styles.th}>
                        Mode
                      </th>

                      <th style={styles.th}>
                        Référence
                      </th>

                      <th style={styles.th}>
                        Statut
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {paiements.map(
                      (paiement) => (
                        <tr
                          key={
                            paiement.id
                          }
                        >
                          <td
                            style={
                              styles.td
                            }
                          >
                            {formatDate(
                              paiement.date_paiement,
                            )}
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            <strong>
                              {formatMoney(
                                number(
                                  paiement.montant_paye ??
                                    paiement.montant,
                                ),
                                text(
                                  paiement.devise,
                                ) ||
                                  "CDF",
                              )}
                            </strong>
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            {paiement.mode_paiement ||
                              "—"}
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            {paiement.reference ||
                              "—"}
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            <span
                              style={
                                styles.paidBadge
                              }
                            >
                              {paiement.statut ||
                                "Payé"}
                            </span>
                          </td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </SectionShell>
  )
}

// ============================================================
// COMMUNIQUÉS
// ============================================================

function CommuniquesSection({
  communiques,
  selectedEleve,
  onView,
}: {
  communiques: Communique[]
  selectedEleve: Eleve | null
  onView: (
    communique: Communique,
  ) => void
}) {
  const filtered = communiques.filter(
    (communique) => {
      if (
        !communique.classe_id ||
        !selectedEleve
      ) {
        return true
      }

      return (
        communique.classe_id ===
        selectedEleve.classe_id
      )
    },
  )

  return (
    <SectionShell
      eyebrow="INFORMATIONS"
      title="Communiqués"
      description="Informations officielles publiées par l'établissement."
    >
      {filtered.length === 0 ? (
        <EmptyState
          icon="📢"
          title="Aucun communiqué"
          description="Aucun communiqué disponible pour le moment."
        />
      ) : (
        <div
          style={
            styles.communiqueGrid
          }
        >
          {filtered.map(
            (communique) => (
              <button
                type="button"
                key={communique.id}
                onClick={() =>
                  onView(communique)
                }
                style={
                  styles.communiqueCard
                }
              >
                <div
                  style={
                    styles.communiqueIcon
                  }
                >
                  📢
                </div>

                <div
                  style={
                    styles.communiqueBody
                  }
                >
                  <div
                    style={
                      styles.communiqueDate
                    }
                  >
                    {formatDate(
                      communique.date_publication,
                    )}
                  </div>

                  <h3>
                    {communique.titre ||
                      "Communiqué"}
                  </h3>

                  <p>
                    {text(
                      communique.contenu,
                    ).slice(0, 180)}
                    {text(
                      communique.contenu,
                    ).length > 180
                      ? "..."
                      : ""}
                  </p>

                  <span
                    style={
                      styles.readMore
                    }
                  >
                    Lire le communiqué →
                  </span>
                </div>
              </button>
            ),
          )}
        </div>
      )}
    </SectionShell>
  )
}

// ============================================================
// MESSAGES
// ============================================================

function MessagesSection({
  messages,
  onOpen,
}: {
  messages: MessageParent[]
  onOpen: (
    message: MessageParent,
  ) => void
}) {
  return (
    <SectionShell
      eyebrow="COMMUNICATION"
      title="Messages"
      description="Messages reçus de l'établissement scolaire."
    >
      {messages.length === 0 ? (
        <EmptyState
          icon="💬"
          title="Aucun message"
          description="Vous n'avez reçu aucun message pour le moment."
        />
      ) : (
        <div
          style={
            styles.messageList
          }
        >
          {messages.map((message) => {
            const unread =
              !message.date_lecture

            return (
              <button
                type="button"
                key={message.id}
                onClick={() =>
                  onOpen(message)
                }
                style={
                  unread
                    ? styles.messageCardUnread
                    : styles.messageCard
                }
              >
                <div
                  style={
                    styles.messageIcon
                  }
                >
                  💬
                </div>

                <div
                  style={
                    styles.messageBody
                  }
                >
                  <div
                    style={
                      styles.messageTop
                    }
                  >
                    <strong>
                      {message.objet ||
                        "Message"}
                    </strong>

                    {unread && (
                      <span
                        style={
                          styles.unreadBadge
                        }
                      >
                        Nouveau
                      </span>
                    )}
                  </div>

                  <p>
                    {text(
                      message.message,
                    ).slice(0, 180)}
                    {text(
                      message.message,
                    ).length > 180
                      ? "..."
                      : ""}
                  </p>

                  <div
                    style={
                      styles.smallSecondary
                    }
                  >
                    {formatDate(
                      message.date_envoi ??
                        message.created_at,
                    )}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </SectionShell>
  )
}

// ============================================================
// DOCUMENTS
// ============================================================

function DocumentsSection({
  documents,
}: {
  documents: DocumentScolaire[]
}) {
  const openDocument = (
    document: DocumentScolaire,
  ) => {
    if (!document.fichier_url) {
      return
    }

    window.open(
      document.fichier_url,
      "_blank",
      "noopener,noreferrer",
    )
  }

  return (
    <SectionShell
      eyebrow="DOCUMENTS"
      title="Documents scolaires"
      description="Documents mis à votre disposition par l'établissement."
    >
      {documents.length === 0 ? (
        <EmptyState
          icon="📄"
          title="Aucun document"
          description="Aucun document scolaire n'est disponible actuellement."
        />
      ) : (
        <div
          style={
            styles.documentsGrid
          }
        >
          {documents.map(
            (document) => (
              <div
                key={document.id}
                style={
                  styles.documentCard
                }
              >
                <div
                  style={
                    styles.documentIcon
                  }
                >
                  📄
                </div>

                <div
                  style={
                    styles.documentBody
                  }
                >
                  <h3>
                    {document.titre ||
                      "Document scolaire"}
                  </h3>

                  <div
                    style={
                      styles.smallSecondary
                    }
                  >
                    {document.type_document ||
                      "Document"}
                  </div>

                  {document.description && (
                    <p>
                      {
                        document.description
                      }
                    </p>
                  )}

                  <div
                    style={
                      styles.documentFooter
                    }
                  >
                    <span
                      style={
                        styles.smallSecondary
                      }
                    >
                      {formatDate(
                        document.created_at,
                      )}
                    </span>

                    {document.fichier_url && (
                      <button
                        type="button"
                        onClick={() =>
                          openDocument(
                            document,
                          )
                        }
                        style={
                          styles.openDocumentButton
                        }
                      >
                        📥 Ouvrir
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ),
          )}
        </div>
      )}
    </SectionShell>
  )
}

// ============================================================
// PROFIL
// ============================================================

function ProfileSection({
  parent,
}: {
  parent: Parent | null
}) {
  if (!parent) {
    return (
      <SectionShell
        eyebrow="MON PROFIL"
        title="Profil parent"
        description="Informations de votre compte."
      >
        <EmptyState
          icon="👤"
          title="Profil introuvable"
          description="Les informations de votre profil ne sont pas disponibles."
        />
      </SectionShell>
    )
  }

  return (
    <SectionShell
      eyebrow="MON PROFIL"
      title="Profil parent"
      description="Informations enregistrées dans l'établissement."
    >
      <div
        style={
          styles.profileCard
        }
      >
        <div
          style={
            styles.profileAvatar
          }
        >
          {fullName(
            parent.nom,
            parent.postnom,
            parent.prenom,
          )
            .charAt(0)
            .toUpperCase()}
        </div>

        <div
          style={
            styles.profileInfo
          }
        >
          <h2>
            {fullName(
              parent.nom,
              parent.postnom,
              parent.prenom,
            )}
          </h2>

          <span
            style={
              styles.activeProfileBadge
            }
          >
            {parent.actif !== false
              ? "Compte actif"
              : "Compte inactif"}
          </span>
        </div>
      </div>

      <div
        style={
          styles.profileGrid
        }
      >
        <ProfileItem
          label="Téléphone"
          value={parent.telephone}
        />

        <ProfileItem
          label="WhatsApp"
          value={parent.whatsapp}
        />

        <ProfileItem
          label="E-mail"
          value={parent.email}
        />

        <ProfileItem
          label="Lien de parenté"
          value={parent.lien_parente}
        />

        <ProfileItem
          label="Profession"
          value={parent.profession}
        />

        <ProfileItem
          label="Adresse"
          value={parent.adresse}
        />
      </div>
    </SectionShell>
  )
}

// ============================================================
// PROFILE ITEM
// ============================================================

function ProfileItem({
  label,
  value,
}: {
  label: string
  value?: string | null
}) {
  return (
    <div style={styles.profileItem}>
      <div
        style={
          styles.profileItemLabel
        }
      >
        {label}
      </div>

      <div
        style={
          styles.profileItemValue
        }
      >
        {value || "—"}
      </div>
    </div>
  )
}

// ============================================================
// MINI STAT
// ============================================================

function MiniStat({
  icon,
  label,
  value,
}: {
  icon: string
  label: string
  value: string | number
}) {
  return (
    <div style={styles.miniStat}>
      <div style={styles.miniStatIcon}>
        {icon}
      </div>

      <div>
        <div
          style={
            styles.miniStatLabel
          }
        >
          {label}
        </div>

        <div
          style={
            styles.miniStatValue
          }
        >
          {value}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// SECTION SHELL
// ============================================================

function SectionShell({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <div>
      <div style={styles.sectionHeading}>
        <div style={styles.pageEyebrow}>
          {eyebrow}
        </div>

        <h1 style={styles.pageTitle}>
          {title}
        </h1>

        <p style={styles.pageSubtitle}>
          {description}
        </p>
      </div>

      {children}
    </div>
  )
}

// ============================================================
// EMPTY STATE
// ============================================================

function EmptyState({
  icon,
  title,
  description,
}: {
  icon: string
  title: string
  description: string
}) {
  return (
    <div style={styles.emptyState}>
      <div style={styles.emptyIcon}>
        {icon}
      </div>

      <h3 style={styles.emptyTitle}>
        {title}
      </h3>

      <p style={styles.emptyDescription}>
        {description}
      </p>
    </div>
  )
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<
  string,
  CSSProperties
> = {
  page: {
    minHeight: "100vh",
    background:
      "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
    color: "#111827",
    fontFamily:
      "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  loadingPage: {
    minHeight: "100vh",
    background:
      "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px",
    fontFamily:
      "Inter, ui-sans-serif, system-ui, sans-serif",
  },

  loadingCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "18px",
    padding: "50px",
    textAlign: "center",
    width: "min(460px, 100%)",
    boxShadow:
      "0 15px 45px rgba(15,23,42,.08)",
  },

  loadingIcon: {
    fontSize: "45px",
    marginBottom: "15px",
  },

  loadingTitle: {
    margin: 0,
    fontSize: "21px",
    fontWeight: 800,
  },

  loadingText: {
    margin: "8px 0 0",
    color: "#6b7280",
  },

  topbar: {
    minHeight: "72px",
    background: "#ffffff",
    borderBottom: "1px solid #e5e7eb",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "12px 22px",
    position: "sticky",
    top: 0,
    zIndex: 50,
  },

  topbarLeft: {
    display: "flex",
    alignItems: "center",
    gap: "13px",
  },

  backButton: {
    width: "38px",
    height: "38px",
    border: "1px solid #d1d5db",
    background: "#ffffff",
    borderRadius: "9px",
    cursor: "pointer",
    fontSize: "18px",
    fontWeight: 800,
  },

  brand: {
    fontWeight: 900,
    fontSize: "16px",
    letterSpacing: ".04em",
  },

  brandSubtitle: {
    color: "#6b7280",
    fontSize: "11px",
    marginTop: "2px",
  },

  topbarRight: {
    display: "flex",
    alignItems: "center",
  },

  parentMiniProfile: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
  },

  parentAvatar: {
    width: "38px",
    height: "38px",
    borderRadius: "50%",
    background: "#111827",
    color: "#ffffff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 800,
  },

  miniSecondary: {
    color: "#9ca3af",
    fontSize: "11px",
    marginTop: "2px",
  },

  alertError: {
    margin: "16px 22px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#991b1b",
    padding: "12px 15px",
    borderRadius: "11px",
    lineHeight: 1.5,
  },

  alertSuccess: {
    margin: "16px 22px",
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#166534",
    padding: "12px 15px",
    borderRadius: "11px",
    lineHeight: 1.5,
  },

  layout: {
    display: "flex",
    minHeight: "calc(100vh - 72px)",
  },

  sidebar: {
    width: "235px",
    background: "#ffffff",
    borderRight: "1px solid #e5e7eb",
    padding: "20px 12px",
    flexShrink: 0,
  },

  sidebarTitle: {
    color: "#9ca3af",
    fontSize: "10px",
    fontWeight: 900,
    letterSpacing: ".12em",
    padding: "0 11px 10px",
  },

  navButton: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    border: "none",
    background: "transparent",
    color: "#4b5563",
    borderRadius: "9px",
    padding: "11px",
    marginBottom: "3px",
    cursor: "pointer",
    textAlign: "left",
    fontWeight: 700,
  },

  navButtonActive: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    border: "none",
    background: "#111827",
    color: "#ffffff",
    borderRadius: "9px",
    padding: "11px",
    marginBottom: "3px",
    cursor: "pointer",
    textAlign: "left",
    fontWeight: 800,
  },

  navIcon: {
    width: "22px",
    textAlign: "center",
    flexShrink: 0,
  },

  navLabel: {
    flex: 1,
    fontSize: "12px",
  },

  navBadge: {
    minWidth: "20px",
    height: "20px",
    padding: "0 6px",
    borderRadius: "999px",
    background: "#ef4444",
    color: "#ffffff",
    fontSize: "10px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 900,
  },

  sidebarDivider: {
    height: "1px",
    background: "#e5e7eb",
    margin: "15px 8px",
  },

  content: {
    flex: 1,
    minWidth: 0,
    padding: "24px",
    overflow: "hidden",
  },

  studentSelectorCard: {
    background: "#111827",
    color: "#ffffff",
    borderRadius: "16px",
    padding: "18px 20px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    marginBottom: "22px",
    flexWrap: "wrap",
  },

  selectorLabel: {
    color: "#9ca3af",
    fontSize: "10px",
    fontWeight: 900,
    letterSpacing: ".1em",
    marginBottom: "5px",
  },

  selectorTitle: {
    margin: 0,
    fontSize: "20px",
    fontWeight: 850,
  },

  selectorMeta: {
    color: "#cbd5e1",
    fontSize: "12px",
    marginTop: "4px",
  },

  studentSelect: {
    minWidth: "260px",
    border: "1px solid #4b5563",
    background: "#1f2937",
    color: "#ffffff",
    borderRadius: "9px",
    padding: "11px 12px",
    fontSize: "12px",
    outline: "none",
  },

  welcome: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "20px",
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "17px",
    padding: "24px",
    marginBottom: "18px",
  },

  pageEyebrow: {
    color: "#2563eb",
    fontSize: "10px",
    fontWeight: 900,
    letterSpacing: ".12em",
    marginBottom: "6px",
  },

  pageTitle: {
    margin: 0,
    fontSize: "28px",
    fontWeight: 850,
    letterSpacing: "-.02em",
  },

  pageSubtitle: {
    color: "#6b7280",
    fontSize: "13px",
    margin: "7px 0 0",
    lineHeight: 1.6,
  },

  welcomeIcon: {
    width: "65px",
    height: "65px",
    borderRadius: "17px",
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "31px",
    flexShrink: 0,
  },

  dashboardGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "13px",
    marginBottom: "18px",
  },

  metricCard: {
    border: "1px solid #e5e7eb",
    background: "#ffffff",
    borderRadius: "14px",
    padding: "17px",
    textAlign: "left",
    cursor: "pointer",
    boxShadow:
      "0 4px 15px rgba(15,23,42,.04)",
  },

  metricIcon: {
    fontSize: "23px",
    marginBottom: "8px",
  },

  metricLabel: {
    color: "#6b7280",
    fontSize: "11px",
    fontWeight: 800,
  },

  metricValue: {
    marginTop: "3px",
    fontSize: "22px",
    fontWeight: 900,
  },

  metricDescription: {
    color: "#9ca3af",
    fontSize: "10px",
    marginTop: "3px",
  },

  dashboardColumns: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "16px",
    marginBottom: "18px",
  },

  panel: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "15px",
    padding: "18px",
    marginBottom: "18px",
  },

  panelHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "10px",
    marginBottom: "15px",
  },

  panelTitle: {
    margin: 0,
    fontSize: "16px",
    fontWeight: 850,
  },

  panelDescription: {
    margin: "4px 0 0",
    color: "#9ca3af",
    fontSize: "11px",
  },

  linkButton: {
    border: "none",
    background: "transparent",
    color: "#2563eb",
    cursor: "pointer",
    fontSize: "11px",
    fontWeight: 800,
  },

  studentSummary: {
    display: "flex",
    alignItems: "center",
    gap: "13px",
    padding: "13px",
    background: "#f8fafc",
    borderRadius: "11px",
  },

  studentAvatarLarge: {
    width: "52px",
    height: "52px",
    borderRadius: "14px",
    background: "#111827",
    color: "#ffffff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
    fontWeight: 900,
  },

  studentSummaryInfo: {
    minWidth: 0,
  },

  studentSummaryInfoH3: {
    margin: 0,
  },

  matriculeBadge: {
    display: "inline-block",
    background: "#e0e7ff",
    color: "#3730a3",
    borderRadius: "999px",
    padding: "4px 8px",
    fontSize: "10px",
    fontWeight: 800,
    marginTop: "5px",
  },

  unreadMessageCard: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    borderRadius: "11px",
    padding: "14px",
  },

  unreadMessageIcon: {
    width: "42px",
    height: "42px",
    borderRadius: "11px",
    background: "#dbeafe",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
    flexShrink: 0,
  },

  communiquesPreview: {
    display: "grid",
    gap: "9px",
  },

  communiquePreview: {
    display: "flex",
    gap: "11px",
    border: "1px solid #e5e7eb",
    borderRadius: "11px",
    padding: "12px",
  },

  communiquePreviewIcon: {
    width: "39px",
    height: "39px",
    borderRadius: "10px",
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  communiquePreviewBody: {
    minWidth: 0,
  },

  sectionHeading: {
    marginBottom: "18px",
  },

  childrenGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(270px, 1fr))",
    gap: "13px",
  },

  childCard: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    border: "1px solid #e5e7eb",
    background: "#ffffff",
    borderRadius: "14px",
    padding: "15px",
    textAlign: "left",
    cursor: "pointer",
  },

  childCardSelected: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    border: "2px solid #111827",
    background: "#ffffff",
    borderRadius: "14px",
    padding: "14px",
    textAlign: "left",
    cursor: "pointer",
  },

  childAvatar: {
    width: "48px",
    height: "48px",
    borderRadius: "13px",
    background: "#111827",
    color: "#ffffff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 900,
    flexShrink: 0,
  },

  childCardBody: {
    minWidth: 0,
    flex: 1,
  },

  childArrow: {
    color: "#9ca3af",
    fontSize: "20px",
  },

  resultStatsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(170px, 1fr))",
    gap: "11px",
    marginBottom: "16px",
  },

  miniStat: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "14px",
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },

  miniStatIcon: {
    width: "37px",
    height: "37px",
    borderRadius: "9px",
    background: "#f3f4f6",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "17px",
  },

  miniStatLabel: {
    color: "#9ca3af",
    fontSize: "10px",
    fontWeight: 800,
  },

  miniStatValue: {
    marginTop: "2px",
    fontSize: "17px",
    fontWeight: 900,
  },

  tableCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "13px",
    overflow: "hidden",
  },

  tableWrapper: {
    overflowX: "auto",
  },

  table: {
    width: "100%",
    minWidth: "650px",
    borderCollapse: "collapse",
  },

  th: {
    padding: "12px 13px",
    background: "#f8fafc",
    borderBottom: "1px solid #e5e7eb",
    textAlign: "left",
    fontSize: "10px",
    color: "#6b7280",
    textTransform: "uppercase",
    letterSpacing: ".05em",
  },

  td: {
    padding: "12px 13px",
    borderBottom: "1px solid #f1f5f9",
    fontSize: "12px",
    verticalAlign: "middle",
  },

  presentBadge: {
    display: "inline-block",
    background: "#dcfce7",
    color: "#166534",
    padding: "4px 8px",
    borderRadius: "999px",
    fontSize: "10px",
    fontWeight: 800,
  },

  absentBadge: {
    display: "inline-block",
    background: "#fee2e2",
    color: "#991b1b",
    padding: "4px 8px",
    borderRadius: "999px",
    fontSize: "10px",
    fontWeight: 800,
  },

  paidBadge: {
    display: "inline-block",
    background: "#dcfce7",
    color: "#166534",
    padding: "4px 8px",
    borderRadius: "999px",
    fontSize: "10px",
    fontWeight: 800,
  },

  financeProgressCard: {
    background: "#f8fafc",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "14px",
    marginBottom: "16px",
  },

  financeProgressHeader: {
    display: "flex",
    justifyContent: "space-between",
    marginBottom: "9px",
    fontSize: "12px",
  },

  progressBackground: {
    height: "9px",
    borderRadius: "999px",
    background: "#e5e7eb",
    overflow: "hidden",
  },

  progressValue: {
    height: "100%",
    borderRadius: "999px",
    background: "#16a34a",
    transition: "width .3s ease",
  },

  communiqueGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(280px, 1fr))",
    gap: "13px",
  },

  communiqueCard: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    textAlign: "left",
    border: "1px solid #e5e7eb",
    background: "#ffffff",
    borderRadius: "13px",
    padding: "15px",
    cursor: "pointer",
  },

  communiqueIcon: {
    width: "43px",
    height: "43px",
    borderRadius: "11px",
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  communiqueBody: {
    minWidth: 0,
  },

  communiqueDate: {
    color: "#9ca3af",
    fontSize: "10px",
    marginBottom: "5px",
  },

  readMore: {
    color: "#2563eb",
    fontSize: "11px",
    fontWeight: 800,
  },

  messageList: {
    display: "grid",
    gap: "9px",
  },

  messageCard: {
    width: "100%",
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    border: "1px solid #e5e7eb",
    background: "#ffffff",
    borderRadius: "12px",
    padding: "14px",
    textAlign: "left",
    cursor: "pointer",
  },

  messageCardUnread: {
    width: "100%",
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    border: "1px solid #bfdbfe",
    background: "#eff6ff",
    borderRadius: "12px",
    padding: "14px",
    textAlign: "left",
    cursor: "pointer",
  },

  messageIcon: {
    width: "42px",
    height: "42px",
    borderRadius: "11px",
    background: "#f3f4f6",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  messageBody: {
    minWidth: 0,
    flex: 1,
  },

  messageTop: {
    display: "flex",
    justifyContent: "space-between",
    gap: "10px",
    alignItems: "center",
  },

  unreadBadge: {
    background: "#2563eb",
    color: "#ffffff",
    borderRadius: "999px",
    padding: "4px 8px",
    fontSize: "9px",
    fontWeight: 900,
    flexShrink: 0,
  },

  documentsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(280px, 1fr))",
    gap: "13px",
  },

  documentCard: {
    display: "flex",
    gap: "12px",
    border: "1px solid #e5e7eb",
    background: "#ffffff",
    borderRadius: "13px",
    padding: "15px",
  },

  documentIcon: {
    width: "43px",
    height: "43px",
    borderRadius: "11px",
    background: "#f3f4f6",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "19px",
    flexShrink: 0,
  },

  documentBody: {
    flex: 1,
    minWidth: 0,
  },

  documentFooter: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "10px",
    marginTop: "12px",
  },

  openDocumentButton: {
    border: "none",
    background: "#111827",
    color: "#ffffff",
    borderRadius: "8px",
    padding: "7px 10px",
    cursor: "pointer",
    fontSize: "10px",
    fontWeight: 800,
  },

  profileCard: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "14px",
    padding: "18px",
    marginBottom: "14px",
  },

  profileAvatar: {
    width: "60px",
    height: "60px",
    borderRadius: "16px",
    background: "#111827",
    color: "#ffffff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "23px",
    fontWeight: 900,
  },

  profileInfo: {
    minWidth: 0,
  },

  activeProfileBadge: {
    display: "inline-block",
    marginTop: "5px",
    background: "#dcfce7",
    color: "#166534",
    borderRadius: "999px",
    padding: "4px 8px",
    fontSize: "10px",
    fontWeight: 800,
  },

  profileGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "11px",
  },

  profileItem: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "11px",
    padding: "13px",
  },

  profileItemLabel: {
    color: "#9ca3af",
    fontSize: "9px",
    textTransform: "uppercase",
    fontWeight: 900,
    letterSpacing: ".06em",
    marginBottom: "5px",
  },

  profileItemValue: {
    fontSize: "12px",
    fontWeight: 700,
    wordBreak: "break-word",
  },

  emptyState: {
    textAlign: "center",
    padding: "45px 20px",
    background: "#ffffff",
    border: "1px dashed #d1d5db",
    borderRadius: "13px",
  },

  emptyIcon: {
    fontSize: "38px",
    marginBottom: "9px",
  },

  emptyTitle: {
    margin: 0,
    fontSize: "15px",
    fontWeight: 800,
  },

  emptyDescription: {
    color: "#9ca3af",
    fontSize: "11px",
    margin: "5px auto 0",
    maxWidth: "480px",
    lineHeight: 1.6,
  },

  smallSecondary: {
    color: "#9ca3af",
    fontSize: "10px",
    marginTop: "3px",
  },

  overlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    background: "rgba(15,23,42,.58)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
  },

  modal: {
    width: "min(700px, 100%)",
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "17px",
    boxShadow:
      "0 25px 80px rgba(15,23,42,.25)",
  },

  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    padding: "20px",
    borderBottom: "1px solid #e5e7eb",
  },

  modalEyebrow: {
    color: "#2563eb",
    fontSize: "9px",
    fontWeight: 900,
    letterSpacing: ".12em",
    marginBottom: "5px",
  },

  modalTitle: {
    margin: 0,
    fontSize: "19px",
    fontWeight: 850,
  },

  closeButton: {
    width: "35px",
    height: "35px",
    border: "1px solid #e5e7eb",
    background: "#f9fafb",
    borderRadius: "8px",
    cursor: "pointer",
    fontSize: "22px",
  },

  modalBody: {
    padding: "20px",
  },

  modalDate: {
    color: "#9ca3af",
    fontSize: "11px",
    marginBottom: "15px",
  },

  modalContent: {
    whiteSpace: "pre-wrap",
    lineHeight: 1.7,
    fontSize: "13px",
    color: "#374151",
  },
}