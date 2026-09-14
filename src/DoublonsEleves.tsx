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

type ModuleProps = {
  establishmentId: string
  onBack: () => void
}

type Eleve = {
  id: string
  establishment_id?: string | null

  matricule?: string | null
  nom?: string | null
  postnom?: string | null
  prenom?: string | null

  sexe?: string | null
  date_naissance?: string | null
  lieu_naissance?: string | null

  telephone?: string | null
  email?: string | null
  adresse?: string | null

  classe_id?: string | null
  section_id?: string | null
  option_id?: string | null
  annee_scolaire_id?: string | null

  statut?: string | null
  date_inscription?: string | null

  created_at?: string | null
  updated_at?: string | null

  [key: string]: unknown
}

type DuplicateType =
  | "identite"
  | "telephone"
  | "email"
  | "matricule"

type DuplicateGroup = {
  key: string
  type: DuplicateType
  label: string
  students: Eleve[]
}

type FilterType =
  | "tous"
  | "identite"
  | "telephone"
  | "email"
  | "matricule"

// ============================================================
// OUTILS
// ============================================================

function cleanText(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
}

function cleanPhone(value: unknown): string {
  return String(value ?? "").replace(/\D/g, "")
}

function cleanEmail(value: unknown): string {
  return String(value ?? "").trim().toLowerCase()
}

function getStudentName(student: Eleve): string {
  const parts = [
    student.nom,
    student.postnom,
    student.prenom,
  ].filter(
    (value) =>
      value !== null &&
      value !== undefined &&
      String(value).trim() !== "",
  )

  const name = parts.join(" ").trim()

  return name || "Élève sans nom"
}

function getInitials(student: Eleve): string {
  const parts = getStudentName(student)
    .split(" ")
    .filter(Boolean)

  if (parts.length === 0) {
    return "?"
  }

  if (parts.length === 1) {
    return parts[0].substring(0, 2).toUpperCase()
  }

  return (
    parts[0].charAt(0) +
    parts[parts.length - 1].charAt(0)
  ).toUpperCase()
}

function formatDate(value?: string | null): string {
  if (!value) {
    return "—"
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return date.toLocaleDateString("fr-FR")
}

function getTypeLabel(type: DuplicateType): string {
  switch (type) {
    case "identite":
      return "Même identité"

    case "telephone":
      return "Même téléphone"

    case "email":
      return "Même e-mail"

    case "matricule":
      return "Même matricule"

    default:
      return "Doublon"
  }
}

function getTypeIcon(type: DuplicateType): string {
  switch (type) {
    case "identite":
      return "👤"

    case "telephone":
      return "📱"

    case "email":
      return "✉️"

    case "matricule":
      return "🪪"

    default:
      return "⚠️"
  }
}

function getTypeDescription(type: DuplicateType): string {
  switch (type) {
    case "identite":
      return "Plusieurs élèves portent le même nom, postnom et prénom."

    case "telephone":
      return "Le même numéro de téléphone est associé à plusieurs élèves."

    case "email":
      return "La même adresse e-mail est utilisée par plusieurs élèves."

    case "matricule":
      return "Le même matricule apparaît sur plusieurs inscriptions."

    default:
      return "Plusieurs enregistrements semblent correspondre."
  }
}

function getGroupKey(
  type: DuplicateType,
  value: string,
): string {
  return `${type}:${value}`
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function DoublonsEleves({
  establishmentId,
  onBack,
}: ModuleProps) {
  const [students, setStudents] = useState<Eleve[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const [search, setSearch] = useState("")
  const [filterType, setFilterType] =
    useState<FilterType>("tous")

  const [selectedGroup, setSelectedGroup] =
    useState<DuplicateGroup | null>(null)

  const [verifiedGroups, setVerifiedGroups] =
    useState<string[]>([])

  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  // ==========================================================
  // CHARGEMENT DES ÉLÈVES
  // ==========================================================

  const loadStudents = useCallback(
    async (silent = false) => {
      try {
        if (silent) {
          setRefreshing(true)
        } else {
          setLoading(true)
        }

        setError("")
        setSuccess("")

        if (!establishmentId) {
          throw new Error(
            "L'identifiant de l'établissement est manquant.",
          )
        }

        const { data, error: supabaseError } =
          await supabase
            .from("eleves")
            .select("*")
            .eq("establishment_id", establishmentId)
            .order("nom", {
              ascending: true,
            })

        if (supabaseError) {
          throw supabaseError
        }

        setStudents(
          Array.isArray(data)
            ? (data as Eleve[])
            : [],
        )
      } catch (err) {
        console.error(
          "Erreur chargement élèves :",
          err,
        )

        setError(
          err instanceof Error
            ? err.message
            : "Impossible de charger les élèves.",
        )

        setStudents([])
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [establishmentId],
  )

  useEffect(() => {
    void loadStudents()
  }, [loadStudents])

  // ==========================================================
  // DÉTECTION DES DOUBLONS
  // ==========================================================

  const duplicateGroups = useMemo<DuplicateGroup[]>(
    () => {
      const groups = new Map<
        string,
        DuplicateGroup
      >()

      // --------------------------------------------------------
      // IDENTITÉ
      // --------------------------------------------------------

      const identityMap = new Map<
        string,
        Eleve[]
      >()

      students.forEach((student) => {
        const nom = cleanText(student.nom)
        const postnom = cleanText(student.postnom)
        const prenom = cleanText(student.prenom)

        if (!nom && !postnom && !prenom) {
          return
        }

        const key = [
          nom,
          postnom,
          prenom,
        ].join("|")

        if (!identityMap.has(key)) {
          identityMap.set(key, [])
        }

        identityMap
          .get(key)!
          .push(student)
      })

      identityMap.forEach(
        (matchingStudents, key) => {
          if (matchingStudents.length < 2) {
            return
          }

          const readableName =
            getStudentName(
              matchingStudents[0],
            )

          groups.set(
            getGroupKey(
              "identite",
              key,
            ),
            {
              key: getGroupKey(
                "identite",
                key,
              ),
              type: "identite",
              label: readableName,
              students: matchingStudents,
            },
          )
        },
      )

      // --------------------------------------------------------
      // TÉLÉPHONE
      // --------------------------------------------------------

      const phoneMap = new Map<
        string,
        Eleve[]
      >()

      students.forEach((student) => {
        const phone = cleanPhone(
          student.telephone,
        )

        if (!phone) {
          return
        }

        if (!phoneMap.has(phone)) {
          phoneMap.set(phone, [])
        }

        phoneMap
          .get(phone)!
          .push(student)
      })

      phoneMap.forEach(
        (matchingStudents, phone) => {
          if (matchingStudents.length < 2) {
            return
          }

          groups.set(
            getGroupKey(
              "telephone",
              phone,
            ),
            {
              key: getGroupKey(
                "telephone",
                phone,
              ),
              type: "telephone",
              label: phone,
              students: matchingStudents,
            },
          )
        },
      )

      // --------------------------------------------------------
      // EMAIL
      // --------------------------------------------------------

      const emailMap = new Map<
        string,
        Eleve[]
      >()

      students.forEach((student) => {
        const email = cleanEmail(
          student.email,
        )

        if (!email) {
          return
        }

        if (!emailMap.has(email)) {
          emailMap.set(email, [])
        }

        emailMap
          .get(email)!
          .push(student)
      })

      emailMap.forEach(
        (matchingStudents, email) => {
          if (matchingStudents.length < 2) {
            return
          }

          groups.set(
            getGroupKey(
              "email",
              email,
            ),
            {
              key: getGroupKey(
                "email",
                email,
              ),
              type: "email",
              label: email,
              students: matchingStudents,
            },
          )
        },
      )

      // --------------------------------------------------------
      // MATRICULE
      // --------------------------------------------------------

      const matriculeMap = new Map<
        string,
        Eleve[]
      >()

      students.forEach((student) => {
        const matricule = cleanText(
          student.matricule,
        )

        if (!matricule) {
          return
        }

        if (!matriculeMap.has(matricule)) {
          matriculeMap.set(
            matricule,
            [],
          )
        }

        matriculeMap
          .get(matricule)!
          .push(student)
      })

      matriculeMap.forEach(
        (matchingStudents, matricule) => {
          if (matchingStudents.length < 2) {
            return
          }

          groups.set(
            getGroupKey(
              "matricule",
              matricule,
            ),
            {
              key: getGroupKey(
                "matricule",
                matricule,
              ),
              type: "matricule",
              label: matricule,
              students: matchingStudents,
            },
          )
        },
      )

      return Array.from(groups.values()).sort(
        (a, b) => {
          const verifiedA =
            verifiedGroups.includes(a.key)

          const verifiedB =
            verifiedGroups.includes(b.key)

          if (
            verifiedA !== verifiedB
          ) {
            return verifiedA ? 1 : -1
          }

          return (
            b.students.length -
            a.students.length
          )
        },
      )
    },
    [students, verifiedGroups],
  )

  // ==========================================================
  // RECHERCHE / FILTRE
  // ==========================================================

  const filteredGroups = useMemo(() => {
    const normalizedSearch =
      cleanText(search)

    return duplicateGroups.filter(
      (group) => {
        if (
          filterType !== "tous" &&
          group.type !== filterType
        ) {
          return false
        }

        if (!normalizedSearch) {
          return true
        }

        const groupText = cleanText(
          [
            group.label,
            getTypeLabel(group.type),
            ...group.students.map(
              (student) =>
                `${student.matricule ?? ""} ${
                  student.nom ?? ""
                } ${
                  student.postnom ?? ""
                } ${
                  student.prenom ?? ""
                } ${
                  student.telephone ?? ""
                } ${
                  student.email ?? ""
                }`,
            ),
          ].join(" "),
        )

        return groupText.includes(
          normalizedSearch,
        )
      },
    )
  }, [
    duplicateGroups,
    filterType,
    search,
  ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const stats = useMemo(() => {
    const identityCount =
      duplicateGroups.filter(
        (group) =>
          group.type === "identite",
      ).length

    const phoneCount =
      duplicateGroups.filter(
        (group) =>
          group.type === "telephone",
      ).length

    const emailCount =
      duplicateGroups.filter(
        (group) =>
          group.type === "email",
      ).length

    const matriculeCount =
      duplicateGroups.filter(
        (group) =>
          group.type === "matricule",
      ).length

    const affectedStudentIds =
      new Set<string>()

    duplicateGroups.forEach((group) => {
      group.students.forEach(
        (student) => {
          affectedStudentIds.add(
            student.id,
          )
        },
      )
    })

    return {
      totalGroups:
        duplicateGroups.length,

      identityCount,

      phoneCount,

      emailCount,

      matriculeCount,

      affectedStudents:
        affectedStudentIds.size,

      verified:
        duplicateGroups.filter(
          (group) =>
            verifiedGroups.includes(
              group.key,
            ),
        ).length,
    }
  }, [
    duplicateGroups,
    verifiedGroups,
  ])

  // ==========================================================
  // ACTIONS
  // ==========================================================

  function markAsVerified(
    group: DuplicateGroup,
  ) {
    setVerifiedGroups((current) => {
      if (current.includes(group.key)) {
        return current
      }

      return [...current, group.key]
    })

    setSuccess(
      `Le groupe « ${group.label} » a été marqué comme vérifié.`,
    )

    setTimeout(() => {
      setSuccess("")
    }, 3000)
  }

  function unmarkAsVerified(
    group: DuplicateGroup,
  ) {
    setVerifiedGroups((current) =>
      current.filter(
        (key) => key !== group.key,
      ),
    )

    setSuccess(
      `Le groupe « ${group.label} » a été remis dans les doublons à vérifier.`,
    )

    setTimeout(() => {
      setSuccess("")
    }, 3000)
  }

  function handleResetFilters() {
    setSearch("")
    setFilterType("tous")
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* ======================================================
          EN-TÊTE
      ====================================================== */}

      <header style={styles.header}>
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
              JM GESTION • ÉLÈVES
            </div>

            <h1 style={styles.title}>
              🔍 Doublons élèves
            </h1>

            <p style={styles.subtitle}>
              Identifiez rapidement les
              inscriptions qui semblent
              correspondre au même élève.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            void loadStudents(true)
          }
          disabled={refreshing}
          style={{
            ...styles.refreshButton,
            opacity: refreshing
              ? 0.65
              : 1,
          }}
        >
          {refreshing
            ? "Actualisation..."
            : "↻ Actualiser"}
        </button>
      </header>

      {/* ======================================================
          ALERTES
      ====================================================== */}

      {error && (
        <div style={styles.errorBox}>
          <div style={styles.alertIcon}>
            ⚠️
          </div>

          <div>
            <strong>
              Impossible de charger les
              élèves
            </strong>

            <div style={styles.alertText}>
              {error}
            </div>
          </div>
        </div>
      )}

      {success && (
        <div style={styles.successBox}>
          <div style={styles.alertIcon}>
            ✅
          </div>

          <div>{success}</div>
        </div>
      )}

      {/* ======================================================
          STATISTIQUES
      ====================================================== */}

      <section style={styles.statsGrid}>
        <StatCard
          icon="⚠️"
          label="Groupes suspects"
          value={stats.totalGroups}
          description="Doublons détectés"
          tone="danger"
        />

        <StatCard
          icon="👤"
          label="Même identité"
          value={stats.identityCount}
          description="Nom + postnom + prénom"
          tone="purple"
        />

        <StatCard
          icon="📱"
          label="Même téléphone"
          value={stats.phoneCount}
          description="Numéro partagé"
          tone="blue"
        />

        <StatCard
          icon="✉️"
          label="Même e-mail"
          value={stats.emailCount}
          description="Adresse partagée"
          tone="green"
        />

        <StatCard
          icon="🪪"
          label="Même matricule"
          value={stats.matriculeCount}
          description="Matricule partagé"
          tone="orange"
        />

        <StatCard
          icon="✓"
          label="Vérifiés"
          value={stats.verified}
          description={`${stats.affectedStudents} élèves concernés`}
          tone="gray"
        />
      </section>

      {/* ======================================================
          FILTRES
      ====================================================== */}

      <section style={styles.filterCard}>
        <div style={styles.filterHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              Recherche et filtres
            </h2>

            <p style={styles.sectionDescription}>
              Recherchez un nom, matricule,
              téléphone ou e-mail.
            </p>
          </div>

          <button
            type="button"
            onClick={handleResetFilters}
            style={styles.resetButton}
          >
            Réinitialiser
          </button>
        </div>

        <div style={styles.filterGrid}>
          <div style={styles.field}>
            <label style={styles.label}>
              🔎 Rechercher
            </label>

            <input
              type="text"
              value={search}
              onChange={(event) =>
                setSearch(
                  event.target.value,
                )
              }
              placeholder="Nom, matricule, téléphone..."
              style={styles.input}
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>
              Type de doublon
            </label>

            <select
              value={filterType}
              onChange={(event) =>
                setFilterType(
                  event.target
                    .value as FilterType,
                )
              }
              style={styles.input}
            >
              <option value="tous">
                Tous les doublons
              </option>

              <option value="identite">
                Même identité
              </option>

              <option value="telephone">
                Même téléphone
              </option>

              <option value="email">
                Même e-mail
              </option>

              <option value="matricule">
                Même matricule
              </option>
            </select>
          </div>
        </div>
      </section>

      {/* ======================================================
          CONTENU
      ====================================================== */}

      <section style={styles.contentCard}>
        <div style={styles.contentHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              Doublons détectés
            </h2>

            <p style={styles.sectionDescription}>
              {loading
                ? "Analyse des élèves en cours..."
                : `${filteredGroups.length} groupe${
                    filteredGroups.length > 1
                      ? "s"
                      : ""
                  } affiché${
                    filteredGroups.length > 1
                      ? "s"
                      : ""
                  }`}
            </p>
          </div>

          <div style={styles.resultBadge}>
            {filteredGroups.length} résultat
            {filteredGroups.length > 1
              ? "s"
              : ""}
          </div>
        </div>

        {loading ? (
          <LoadingState />
        ) : filteredGroups.length === 0 ? (
          <EmptyState
            hasStudents={
              students.length > 0
            }
            onReset={handleResetFilters}
          />
        ) : (
          <div style={styles.groupsList}>
            {filteredGroups.map(
              (group) => (
                <DuplicateGroupCard
                  key={group.key}
                  group={group}
                  verified={verifiedGroups.includes(
                    group.key,
                  )}
                  onView={() =>
                    setSelectedGroup(
                      group,
                    )
                  }
                  onVerify={() =>
                    markAsVerified(
                      group,
                    )
                  }
                  onUnverify={() =>
                    unmarkAsVerified(
                      group,
                    )
                  }
                />
              ),
            )}
          </div>
        )}
      </section>

      {/* ======================================================
          CONSEIL
      ====================================================== */}

      <section style={styles.infoCard}>
        <div style={styles.infoIcon}>
          💡
        </div>

        <div>
          <h3 style={styles.infoTitle}>
            Comment fonctionne la détection ?
          </h3>

          <p style={styles.infoText}>
            JM GESTION compare automatiquement
            les élèves selon leur identité,
            téléphone, e-mail et matricule.
            Un doublon détecté ne supprime
            aucun élève : il sert uniquement
            à attirer l'attention de
            l'administration pour vérification.
          </p>
        </div>
      </section>

      {/* ======================================================
          MODALE DÉTAILS
      ====================================================== */}

      {selectedGroup && (
        <DuplicateDetailsModal
          group={selectedGroup}
          verified={verifiedGroups.includes(
            selectedGroup.key,
          )}
          onClose={() =>
            setSelectedGroup(null)
          }
          onVerify={() => {
            if (
              verifiedGroups.includes(
                selectedGroup.key,
              )
            ) {
              unmarkAsVerified(
                selectedGroup,
              )
            } else {
              markAsVerified(
                selectedGroup,
              )
            }
          }}
        />
      )}
    </div>
  )
}

// ============================================================
// STAT CARD
// ============================================================

function StatCard({
  icon,
  label,
  value,
  description,
  tone,
}: {
  icon: string
  label: string
  value: number
  description: string
  tone:
    | "danger"
    | "purple"
    | "blue"
    | "green"
    | "orange"
    | "gray"
}) {
  return (
    <div style={styles.statCard}>
      <div
        style={{
          ...styles.statIcon,
          ...getToneStyle(tone),
        }}
      >
        {icon}
      </div>

      <div style={styles.statBody}>
        <div style={styles.statLabel}>
          {label}
        </div>

        <div style={styles.statValue}>
          {value}
        </div>

        <div style={styles.statDescription}>
          {description}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// GROUPE DE DOUBLONS
// ============================================================

function DuplicateGroupCard({
  group,
  verified,
  onView,
  onVerify,
  onUnverify,
}: {
  group: DuplicateGroup
  verified: boolean
  onView: () => void
  onVerify: () => void
  onUnverify: () => void
}) {
  return (
    <article
      style={{
        ...styles.groupCard,
        ...(verified
          ? styles.groupCardVerified
          : {}),
      }}
    >
      <div style={styles.groupTop}>
        <div style={styles.groupIdentity}>
          <div
            style={{
              ...styles.groupIcon,
              ...(verified
                ? styles.groupIconVerified
                : {}),
            }}
          >
            {getTypeIcon(group.type)}
          </div>

          <div>
            <div style={styles.groupType}>
              {getTypeLabel(group.type)}
            </div>

            <h3 style={styles.groupTitle}>
              {group.label}
            </h3>

            <p style={styles.groupDescription}>
              {getTypeDescription(
                group.type,
              )}
            </p>
          </div>
        </div>

        <div
          style={{
            ...styles.statusBadge,
            ...(verified
              ? styles.statusVerified
              : styles.statusWarning),
          }}
        >
          {verified
            ? "✓ Vérifié"
            : "⚠ À vérifier"}
        </div>
      </div>

      <div style={styles.studentsPreview}>
        {group.students
          .slice(0, 4)
          .map((student) => (
            <div
              key={student.id}
              style={styles.studentMiniCard}
            >
              <div style={styles.avatar}>
                {getInitials(student)}
              </div>

              <div
                style={
                  styles.studentMiniContent
                }
              >
                <strong
                  style={
                    styles.studentMiniName
                  }
                >
                  {getStudentName(student)}
                </strong>

                <span
                  style={
                    styles.studentMiniMeta
                  }
                >
                  {student.matricule ||
                    "Sans matricule"}
                </span>
              </div>
            </div>
          ))}

        {group.students.length > 4 && (
          <div style={styles.moreStudents}>
            +{group.students.length - 4} autre
            {group.students.length - 4 > 1
              ? "s"
              : ""}
          </div>
        )}
      </div>

      <div style={styles.groupFooter}>
        <span style={styles.countText}>
          {group.students.length} élèves dans
          ce groupe
        </span>

        <div style={styles.groupActions}>
          <button
            type="button"
            onClick={onView}
            style={styles.secondaryButton}
          >
            👁 Voir les détails
          </button>

          {verified ? (
            <button
              type="button"
              onClick={onUnverify}
              style={styles.outlineButton}
            >
              ↩ À revérifier
            </button>
          ) : (
            <button
              type="button"
              onClick={onVerify}
              style={styles.primaryButton}
            >
              ✓ Marquer vérifié
            </button>
          )}
        </div>
      </div>
    </article>
  )
}

// ============================================================
// MODALE
// ============================================================

function DuplicateDetailsModal({
  group,
  verified,
  onClose,
  onVerify,
}: {
  group: DuplicateGroup
  verified: boolean
  onClose: () => void
  onVerify: () => void
}) {
  return (
    <div
      style={styles.modalOverlay}
      onMouseDown={onClose}
    >
      <div
        style={styles.modal}
        onMouseDown={(event) =>
          event.stopPropagation()
        }
      >
        <div style={styles.modalHeader}>
          <div>
            <div style={styles.modalEyebrow}>
              {getTypeIcon(group.type)}{" "}
              {getTypeLabel(group.type)}
            </div>

            <h2 style={styles.modalTitle}>
              Détails du doublon
            </h2>

            <p style={styles.modalSubtitle}>
              {group.label}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={styles.closeButton}
            aria-label="Fermer"
          >
            ×
          </button>
        </div>

        <div style={styles.modalNotice}>
          <span>⚠️</span>

          <span>
            Cette détection est une alerte.
            Aucun élève ne sera supprimé
            automatiquement.
          </span>
        </div>

        <div style={styles.detailsList}>
          {group.students.map(
            (student, index) => (
              <div
                key={student.id}
                style={
                  styles.detailStudent
                }
              >
                <div
                  style={
                    styles.detailStudentHeader
                  }
                >
                  <div
                    style={
                      styles.detailAvatar
                    }
                  >
                    {getInitials(
                      student,
                    )}
                  </div>

                  <div>
                    <div
                      style={
                        styles.detailIndex
                      }
                    >
                      Élève #{index + 1}
                    </div>

                    <h3
                      style={
                        styles.detailName
                      }
                    >
                      {getStudentName(
                        student,
                      )}
                    </h3>
                  </div>
                </div>

                <div
                  style={
                    styles.detailGrid
                  }
                >
                  <DetailItem
                    label="Matricule"
                    value={
                      student.matricule
                    }
                  />

                  <DetailItem
                    label="Sexe"
                    value={student.sexe}
                  />

                  <DetailItem
                    label="Date de naissance"
                    value={formatDate(
                      student.date_naissance,
                    )}
                  />

                  <DetailItem
                    label="Téléphone"
                    value={
                      student.telephone
                    }
                  />

                  <DetailItem
                    label="E-mail"
                    value={
                      student.email
                    }
                  />

                  <DetailItem
                    label="Lieu de naissance"
                    value={
                      student.lieu_naissance
                    }
                  />

                  <DetailItem
                    label="Adresse"
                    value={
                      student.adresse
                    }
                  />

                  <DetailItem
                    label="Date d'inscription"
                    value={formatDate(
                      student.date_inscription,
                    )}
                  />

                  <DetailItem
                    label="Statut"
                    value={
                      student.statut
                    }
                  />
                </div>
              </div>
            ),
          )}
        </div>

        <div style={styles.modalFooter}>
          <button
            type="button"
            onClick={onClose}
            style={styles.secondaryButton}
          >
            Fermer
          </button>

          <button
            type="button"
            onClick={onVerify}
            style={
              verified
                ? styles.outlineButton
                : styles.primaryButton
            }
          >
            {verified
              ? "↩ À revérifier"
              : "✓ Marquer comme vérifié"}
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
      <span style={styles.detailLabel}>
        {label}
      </span>

      <span style={styles.detailValue}>
        {value || "—"}
      </span>
    </div>
  )
}

// ============================================================
// LOADING
// ============================================================

function LoadingState() {
  return (
    <div style={styles.emptyState}>
      <div style={styles.loadingIcon}>
        🔍
      </div>

      <h3 style={styles.emptyTitle}>
        Analyse des élèves...
      </h3>

      <p style={styles.emptyText}>
        JM GESTION recherche les
        correspondances possibles.
      </p>
    </div>
  )
}

// ============================================================
// EMPTY
// ============================================================

function EmptyState({
  hasStudents,
  onReset,
}: {
  hasStudents: boolean
  onReset: () => void
}) {
  return (
    <div style={styles.emptyState}>
      <div style={styles.emptyIcon}>
        {hasStudents ? "✅" : "👨‍🎓"}
      </div>

      <h3 style={styles.emptyTitle}>
        {hasStudents
          ? "Aucun doublon trouvé"
          : "Aucun élève trouvé"}
      </h3>

      <p style={styles.emptyText}>
        {hasStudents
          ? "Les élèves analysés ne présentent actuellement aucune correspondance suspecte selon les critères sélectionnés."
          : "Aucun élève n'a été trouvé pour cet établissement."}
      </p>

      {hasStudents && (
        <button
          type="button"
          onClick={onReset}
          style={styles.secondaryButton}
        >
          Réinitialiser les filtres
        </button>
      )}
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
    minHeight: "100%",
    background:
      "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
    padding: "24px",
    color: "#172033",
    boxSizing: "border-box",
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
    border: "1px solid #d7dee8",
    background: "#ffffff",
    color: "#334155",
    borderRadius: "10px",
    padding: "10px 14px",
    fontSize: "14px",
    fontWeight: 700,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },

  eyebrow: {
    color: "#64748b",
    fontSize: "11px",
    fontWeight: 800,
    letterSpacing: "0.12em",
    marginBottom: "5px",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    lineHeight: 1.15,
    fontWeight: 850,
    color: "#0f172a",
  },

  subtitle: {
    margin: "8px 0 0",
    color: "#64748b",
    fontSize: "14px",
    lineHeight: 1.6,
    maxWidth: "680px",
  },

  refreshButton: {
    border: "1px solid #dbe3ee",
    background: "#ffffff",
    color: "#0f172a",
    borderRadius: "11px",
    padding: "11px 16px",
    fontSize: "14px",
    fontWeight: 750,
    cursor: "pointer",
  },

  errorBox: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    background: "#fff1f2",
    border: "1px solid #fecdd3",
    color: "#9f1239",
    borderRadius: "13px",
    padding: "14px 16px",
    marginBottom: "18px",
  },

  successBox: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    background: "#ecfdf5",
    border: "1px solid #a7f3d0",
    color: "#047857",
    borderRadius: "13px",
    padding: "14px 16px",
    marginBottom: "18px",
  },

  alertIcon: {
    fontSize: "19px",
    flexShrink: 0,
  },

  alertText: {
    marginTop: "3px",
    fontSize: "13px",
    lineHeight: 1.5,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "14px",
    marginBottom: "20px",
  },

  statCard: {
    display: "flex",
    alignItems: "center",
    gap: "13px",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "15px",
    padding: "16px",
    boxShadow:
      "0 3px 12px rgba(15, 23, 42, 0.04)",
  },

  statIcon: {
    width: "43px",
    height: "43px",
    borderRadius: "12px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
    flexShrink: 0,
  },

  statBody: {
    minWidth: 0,
  },

  statLabel: {
    color: "#64748b",
    fontSize: "12px",
    fontWeight: 700,
    marginBottom: "2px",
  },

  statValue: {
    color: "#0f172a",
    fontSize: "24px",
    lineHeight: 1.1,
    fontWeight: 850,
  },

  statDescription: {
    color: "#94a3b8",
    fontSize: "10px",
    marginTop: "3px",
  },

  filterCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "20px",
    marginBottom: "20px",
    boxShadow:
      "0 4px 18px rgba(15, 23, 42, 0.04)",
  },

  filterHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "15px",
    marginBottom: "18px",
    flexWrap: "wrap",
  },

  sectionTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: 820,
    color: "#0f172a",
  },

  sectionDescription: {
    margin: "4px 0 0",
    fontSize: "13px",
    color: "#64748b",
  },

  resetButton: {
    border: "none",
    background: "transparent",
    color: "#2563eb",
    fontSize: "13px",
    fontWeight: 750,
    cursor: "pointer",
    padding: "7px 2px",
  },

  filterGrid: {
    display: "grid",
    gridTemplateColumns:
      "minmax(240px, 2fr) minmax(190px, 1fr)",
    gap: "15px",
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  label: {
    color: "#334155",
    fontSize: "12px",
    fontWeight: 750,
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #d8e0eb",
    background: "#ffffff",
    borderRadius: "10px",
    padding: "11px 12px",
    color: "#0f172a",
    fontSize: "14px",
    outline: "none",
  },

  contentCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "20px",
    boxShadow:
      "0 4px 18px rgba(15, 23, 42, 0.04)",
  },

  contentHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "15px",
    marginBottom: "18px",
    flexWrap: "wrap",
  },

  resultBadge: {
    borderRadius: "999px",
    background: "#f1f5f9",
    color: "#475569",
    padding: "7px 11px",
    fontSize: "12px",
    fontWeight: 750,
  },

  groupsList: {
    display: "flex",
    flexDirection: "column",
    gap: "14px",
  },

  groupCard: {
    border: "1px solid #e2e8f0",
    borderRadius: "15px",
    overflow: "hidden",
    background: "#ffffff",
  },

  groupCardVerified: {
    borderColor: "#a7f3d0",
    background: "#fcfffd",
  },

  groupTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "16px",
    padding: "17px",
    flexWrap: "wrap",
  },

  groupIdentity: {
    display: "flex",
    alignItems: "flex-start",
    gap: "13px",
    minWidth: 0,
  },

  groupIcon: {
    width: "43px",
    height: "43px",
    borderRadius: "12px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#fff7ed",
    color: "#c2410c",
    fontSize: "19px",
    flexShrink: 0,
  },

  groupIconVerified: {
    background: "#ecfdf5",
  },

  groupType: {
    color: "#64748b",
    fontSize: "11px",
    fontWeight: 800,
    textTransform: "uppercase",
    letterSpacing: "0.06em",
    marginBottom: "3px",
  },

  groupTitle: {
    margin: 0,
    color: "#0f172a",
    fontSize: "16px",
    fontWeight: 800,
  },

  groupDescription: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "12px",
    lineHeight: 1.45,
  },

  statusBadge: {
    borderRadius: "999px",
    padding: "7px 10px",
    fontSize: "11px",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  statusWarning: {
    background: "#fff7ed",
    color: "#c2410c",
    border: "1px solid #fed7aa",
  },

  statusVerified: {
    background: "#ecfdf5",
    color: "#047857",
    border: "1px solid #a7f3d0",
  },

  studentsPreview: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "9px",
    padding: "0 17px 16px",
  },

  studentMiniCard: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    background: "#f8fafc",
    border: "1px solid #edf1f6",
    borderRadius: "11px",
    padding: "9px",
    minWidth: 0,
  },

  avatar: {
    width: "34px",
    height: "34px",
    borderRadius: "10px",
    background: "#e0e7ff",
    color: "#3730a3",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "11px",
    fontWeight: 850,
    flexShrink: 0,
  },

  studentMiniContent: {
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },

  studentMiniName: {
    color: "#334155",
    fontSize: "12px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },

  studentMiniMeta: {
    color: "#94a3b8",
    fontSize: "10px",
  },

  moreStudents: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "11px",
    background: "#f8fafc",
    border: "1px dashed #cbd5e1",
    color: "#64748b",
    fontSize: "12px",
    fontWeight: 700,
    minHeight: "52px",
  },

  groupFooter: {
    borderTop: "1px solid #edf1f6",
    padding: "12px 17px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    flexWrap: "wrap",
  },

  countText: {
    color: "#64748b",
    fontSize: "12px",
    fontWeight: 650,
  },

  groupActions: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    flexWrap: "wrap",
  },

  primaryButton: {
    border: "none",
    background: "#2563eb",
    color: "#ffffff",
    borderRadius: "9px",
    padding: "9px 12px",
    fontSize: "12px",
    fontWeight: 750,
    cursor: "pointer",
  },

  secondaryButton: {
    border: "1px solid #d8e0eb",
    background: "#ffffff",
    color: "#334155",
    borderRadius: "9px",
    padding: "9px 12px",
    fontSize: "12px",
    fontWeight: 750,
    cursor: "pointer",
  },

  outlineButton: {
    border: "1px solid #93c5fd",
    background: "#eff6ff",
    color: "#1d4ed8",
    borderRadius: "9px",
    padding: "9px 12px",
    fontSize: "12px",
    fontWeight: 750,
    cursor: "pointer",
  },

  infoCard: {
    display: "flex",
    alignItems: "flex-start",
    gap: "13px",
    marginTop: "20px",
    padding: "16px",
    borderRadius: "15px",
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
  },

  infoIcon: {
    fontSize: "20px",
    flexShrink: 0,
  },

  infoTitle: {
    margin: 0,
    color: "#1e3a8a",
    fontSize: "14px",
    fontWeight: 800,
  },

  infoText: {
    margin: "5px 0 0",
    color: "#475569",
    fontSize: "12px",
    lineHeight: 1.6,
  },

  emptyState: {
    textAlign: "center",
    padding: "55px 20px",
  },

  loadingIcon: {
    fontSize: "38px",
    marginBottom: "10px",
  },

  emptyIcon: {
    fontSize: "42px",
    marginBottom: "10px",
  },

  emptyTitle: {
    margin: 0,
    color: "#0f172a",
    fontSize: "18px",
    fontWeight: 800,
  },

  emptyText: {
    maxWidth: "560px",
    margin: "8px auto 18px",
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.6,
  },

  modalOverlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    background:
      "rgba(15, 23, 42, 0.58)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    boxSizing: "border-box",
  },

  modal: {
    width: "min(920px, 100%)",
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "18px",
    boxShadow:
      "0 25px 80px rgba(15, 23, 42, 0.28)",
  },

  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    padding: "20px",
    borderBottom: "1px solid #e2e8f0",
  },

  modalEyebrow: {
    color: "#2563eb",
    fontSize: "11px",
    fontWeight: 800,
    textTransform: "uppercase",
    letterSpacing: "0.06em",
    marginBottom: "5px",
  },

  modalTitle: {
    margin: 0,
    color: "#0f172a",
    fontSize: "22px",
    fontWeight: 850,
  },

  modalSubtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  closeButton: {
    width: "36px",
    height: "36px",
    borderRadius: "10px",
    border: "1px solid #e2e8f0",
    background: "#f8fafc",
    color: "#475569",
    fontSize: "24px",
    lineHeight: 1,
    cursor: "pointer",
    flexShrink: 0,
  },

  modalNotice: {
    margin: "16px 20px",
    padding: "12px 14px",
    borderRadius: "11px",
    background: "#fff7ed",
    border: "1px solid #fed7aa",
    color: "#9a3412",
    display: "flex",
    alignItems: "flex-start",
    gap: "9px",
    fontSize: "12px",
    lineHeight: 1.5,
  },

  detailsList: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    padding: "0 20px 20px",
  },

  detailStudent: {
    border: "1px solid #e2e8f0",
    borderRadius: "13px",
    padding: "15px",
  },

  detailStudentHeader: {
    display: "flex",
    alignItems: "center",
    gap: "11px",
    marginBottom: "13px",
  },

  detailAvatar: {
    width: "42px",
    height: "42px",
    borderRadius: "12px",
    background: "#e0e7ff",
    color: "#3730a3",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "13px",
    fontWeight: 850,
    flexShrink: 0,
  },

  detailIndex: {
    color: "#94a3b8",
    fontSize: "10px",
    fontWeight: 750,
    textTransform: "uppercase",
  },

  detailName: {
    margin: "2px 0 0",
    color: "#0f172a",
    fontSize: "15px",
    fontWeight: 800,
  },

  detailGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(170px, 1fr))",
    gap: "9px",
  },

  detailItem: {
    display: "flex",
    flexDirection: "column",
    gap: "3px",
    background: "#f8fafc",
    borderRadius: "9px",
    padding: "9px 10px",
  },

  detailLabel: {
    color: "#94a3b8",
    fontSize: "10px",
    fontWeight: 700,
  },

  detailValue: {
    color: "#334155",
    fontSize: "12px",
    fontWeight: 650,
    overflowWrap: "anywhere",
  },

  modalFooter: {
    display: "flex",
    justifyContent: "flex-end",
    gap: "9px",
    padding: "15px 20px",
    borderTop: "1px solid #e2e8f0",
    flexWrap: "wrap",
  },
}

// ============================================================
// COULEURS DES STATISTIQUES
// ============================================================

function getToneStyle(
  tone:
    | "danger"
    | "purple"
    | "blue"
    | "green"
    | "orange"
    | "gray",
): CSSProperties {
  switch (tone) {
    case "danger":
      return {
        background: "#fff1f2",
        color: "#e11d48",
      }

    case "purple":
      return {
        background: "#f5f3ff",
        color: "#7c3aed",
      }

    case "blue":
      return {
        background: "#eff6ff",
        color: "#2563eb",
      }

    case "green":
      return {
        background: "#ecfdf5",
        color: "#059669",
      }

    case "orange":
      return {
        background: "#fff7ed",
        color: "#ea580c",
      }

    case "gray":
    default:
      return {
        background: "#f1f5f9",
        color: "#475569",
      }
  }
}