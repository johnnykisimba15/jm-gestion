import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type ListesElevesProps = {
  establishmentId: string
  onBack: () => void
}

type RawRecord = Record<string, unknown>

type Eleve = {
  id: string
  nom: string
  postnom: string
  prenom: string
  sexe: string
  dateNaissance: string
  lieuNaissance: string
  matricule: string
  telephone: string
  email: string
  adresse: string
  classe: string
  classeId: string
  statut: string
  nationalite: string
  responsable: string
  telephoneResponsable: string
  raw: RawRecord
}

type FilterSexe = "TOUS" | "MASCULIN" | "FEMININ"
type FilterStatut = "TOUS" | "ACTIF" | "INACTIF"

type ClasseOption = {
  id: string
  nom: string
}

// ============================================================
// HELPERS
// ============================================================

function textValue(value: unknown): string {
  if (value === null || value === undefined) {
    return ""
  }

  return String(value).trim()
}

function firstValue(
  row: RawRecord,
  keys: string[],
): string {
  for (const key of keys) {
    const value = textValue(row[key])

    if (value) {
      return value
    }
  }

  return ""
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

function normalizeSexe(value: string): string {
  const normalized = normalizeText(value)

  if (
    normalized === "m" ||
    normalized === "masculin" ||
    normalized === "homme" ||
    normalized === "garcon" ||
    normalized === "garçon"
  ) {
    return "MASCULIN"
  }

  if (
    normalized === "f" ||
    normalized === "feminin" ||
    normalized === "féminin" ||
    normalized === "femme" ||
    normalized === "fille"
  ) {
    return "FEMININ"
  }

  return value || "Non renseigné"
}

function normalizeStatut(value: string): string {
  const normalized = normalizeText(value)

  if (
    normalized === "actif" ||
    normalized === "active" ||
    normalized === "inscrit" ||
    normalized === "inscrite" ||
    normalized === "en cours"
  ) {
    return "ACTIF"
  }

  if (
    normalized === "inactif" ||
    normalized === "inactive" ||
    normalized === "radie" ||
    normalized === "radié" ||
    normalized === "sorti"
  ) {
    return "INACTIF"
  }

  return value || "Actif"
}

function formatDate(value: string): string {
  if (!value) {
    return "—"
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return date.toLocaleDateString("fr-FR")
}

function getFullName(eleve: Eleve): string {
  return [eleve.nom, eleve.postnom, eleve.prenom]
    .filter(Boolean)
    .join(" ")
    .trim()
}

function getInitials(eleve: Eleve): string {
  const name = getFullName(eleve)

  if (!name) {
    return "É"
  }

  const parts = name.split(/\s+/).filter(Boolean)

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }

  return (
    parts[0].charAt(0) +
    parts[parts.length - 1].charAt(0)
  ).toUpperCase()
}

function getClasseLabel(
  row: RawRecord,
  classeMap: Map<string, string>,
): string {
  const direct = firstValue(row, [
    "classe",
    "classe_nom",
    "classe_name",
    "nom_classe",
    "class",
    "class_name",
    "niveau_classe",
  ])

  if (direct) {
    return direct
  }

  const classeId = firstValue(row, [
    "classe_id",
    "class_id",
  ])

  if (classeId && classeMap.has(classeId)) {
    return classeMap.get(classeId) || "Non affectée"
  }

  return "Non affectée"
}

function mapEleve(
  row: RawRecord,
  classeMap: Map<string, string>,
): Eleve {
  const id = firstValue(row, ["id"]) || crypto.randomUUID()

  return {
    id,

    nom: firstValue(row, [
      "nom",
      "last_name",
      "lastname",
      "nom_famille",
    ]),

    postnom: firstValue(row, [
      "postnom",
      "middle_name",
    ]),

    prenom: firstValue(row, [
      "prenom",
      "prénom",
      "first_name",
      "firstname",
    ]),

    sexe: normalizeSexe(
      firstValue(row, [
        "sexe",
        "genre",
        "gender",
      ]),
    ),

    dateNaissance: firstValue(row, [
      "date_naissance",
      "dateNaissance",
      "date_naissance_eleve",
      "birth_date",
      "date_of_birth",
    ]),

    lieuNaissance: firstValue(row, [
      "lieu_naissance",
      "lieuNaissance",
      "birth_place",
      "place_of_birth",
    ]),

    matricule: firstValue(row, [
      "matricule",
      "numero_matricule",
      "numero",
      "student_number",
      "code",
    ]),

    telephone: firstValue(row, [
      "telephone",
      "téléphone",
      "phone",
      "tel",
      "telephone_eleve",
    ]),

    email: firstValue(row, [
      "email",
      "e_mail",
      "mail",
    ]),

    adresse: firstValue(row, [
      "adresse",
      "address",
      "adresse_domicile",
    ]),

    classe: getClasseLabel(row, classeMap),

    classeId: firstValue(row, [
      "classe_id",
      "class_id",
    ]),

    statut: normalizeStatut(
      firstValue(row, [
        "statut",
        "status",
        "etat",
        "état",
      ]),
    ),

    nationalite: firstValue(row, [
      "nationalite",
      "nationalité",
      "nationality",
    ]),

    responsable: firstValue(row, [
      "responsable",
      "nom_responsable",
      "parent",
      "parent_nom",
      "tuteur",
      "tuteur_nom",
    ]),

    telephoneResponsable: firstValue(row, [
      "telephone_responsable",
      "telephone_parent",
      "parent_telephone",
      "tuteur_telephone",
    ]),

    raw: row,
  }
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function ListesEleves({
  establishmentId,
  onBack,
}: ListesElevesProps) {
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [classes, setClasses] = useState<ClasseOption[]>([])

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const [error, setError] = useState("")

  const [search, setSearch] = useState("")
  const [classeFilter, setClasseFilter] = useState("TOUS")
  const [sexeFilter, setSexeFilter] =
    useState<FilterSexe>("TOUS")
  const [statutFilter, setStatutFilter] =
    useState<FilterStatut>("TOUS")

  const [selectedEleve, setSelectedEleve] =
    useState<Eleve | null>(null)

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  async function loadData(showRefresh = false) {
    try {
      setError("")

      if (showRefresh) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }

      // ------------------------------------------------------
      // CHARGEMENT DES CLASSES
      // ------------------------------------------------------

      let classeMap = new Map<string, string>()

      const classesResult = await supabase
        .from("classes")
        .select("*")
        .eq("establishment_id", establishmentId)

      if (!classesResult.error && classesResult.data) {
        const options: ClasseOption[] = []

        for (const item of classesResult.data as RawRecord[]) {
          const id = textValue(item.id)

          if (!id) {
            continue
          }

          const nom = firstValue(item, [
            "nom",
            "name",
            "libelle",
            "libellé",
            "designation",
            "classe",
          ])

          const label = nom || `Classe ${id.slice(0, 8)}`

          classeMap.set(id, label)

          options.push({
            id,
            nom: label,
          })
        }

        setClasses(
          options.sort((a, b) =>
            a.nom.localeCompare(
              b.nom,
              "fr",
              { sensitivity: "base" },
            ),
          ),
        )
      } else {
        setClasses([])
      }

      // ------------------------------------------------------
      // CHARGEMENT DES ÉLÈVES
      // ------------------------------------------------------

      const { data, error: elevesError } =
        await supabase
          .from("eleves")
          .select("*")
          .eq("establishment_id", establishmentId)

      if (elevesError) {
        throw elevesError
      }

      const mapped = (data || []).map((row) =>
        mapEleve(row as RawRecord, classeMap),
      )

      mapped.sort((a, b) =>
        getFullName(a).localeCompare(
          getFullName(b),
          "fr",
          { sensitivity: "base" },
        ),
      )

      setEleves(mapped)
    } catch (err) {
      console.error(
        "Erreur chargement liste élèves :",
        err,
      )

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger la liste des élèves.",
      )
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    if (establishmentId) {
      void loadData()
    } else {
      setLoading(false)
      setError(
        "Aucun établissement sélectionné.",
      )
    }
  }, [establishmentId])

  // ==========================================================
  // LISTE DES CLASSES
  // ==========================================================

  const classesFromEleves = useMemo(() => {
    const values = new Set<string>()

    for (const eleve of eleves) {
      if (
        eleve.classe &&
        eleve.classe !== "Non affectée"
      ) {
        values.add(eleve.classe)
      }
    }

    return Array.from(values).sort((a, b) =>
      a.localeCompare(b, "fr", {
        sensitivity: "base",
      }),
    )
  }, [eleves])

  const allClasses = useMemo(() => {
    const values = new Set<string>()

    for (const classe of classes) {
      values.add(classe.nom)
    }

    for (const classe of classesFromEleves) {
      values.add(classe)
    }

    return Array.from(values).sort((a, b) =>
      a.localeCompare(b, "fr", {
        sensitivity: "base",
      }),
    )
  }, [classes, classesFromEleves])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const filteredEleves = useMemo(() => {
    const query = normalizeText(search)

    return eleves.filter((eleve) => {
      const fullName = normalizeText(
        getFullName(eleve),
      )

      const searchableText = normalizeText(
        [
          fullName,
          eleve.nom,
          eleve.postnom,
          eleve.prenom,
          eleve.matricule,
          eleve.telephone,
          eleve.email,
          eleve.classe,
          eleve.responsable,
        ].join(" "),
      )

      const matchesSearch =
        !query ||
        searchableText.includes(query)

      const matchesClasse =
        classeFilter === "TOUS" ||
        eleve.classe === classeFilter

      const matchesSexe =
        sexeFilter === "TOUS" ||
        eleve.sexe === sexeFilter

      const normalizedStatus =
        normalizeText(eleve.statut)

      const matchesStatut =
        statutFilter === "TOUS" ||
        (statutFilter === "ACTIF" &&
          (
            normalizedStatus === "actif" ||
            normalizedStatus === "active" ||
            normalizedStatus === "inscrit" ||
            normalizedStatus === "inscrite"
          )) ||
        (statutFilter === "INACTIF" &&
          (
            normalizedStatus === "inactif" ||
            normalizedStatus === "inactive" ||
            normalizedStatus === "radie" ||
            normalizedStatus === "sorti"
          ))

      return (
        matchesSearch &&
        matchesClasse &&
        matchesSexe &&
        matchesStatut
      )
    })
  }, [
    eleves,
    search,
    classeFilter,
    sexeFilter,
    statutFilter,
  ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const stats = useMemo(() => {
    let masculin = 0
    let feminin = 0
    let actifs = 0
    let inactifs = 0

    for (const eleve of eleves) {
      if (eleve.sexe === "MASCULIN") {
        masculin++
      }

      if (eleve.sexe === "FEMININ") {
        feminin++
      }

      const statut = normalizeText(eleve.statut)

      if (
        statut === "actif" ||
        statut === "active" ||
        statut === "inscrit" ||
        statut === "inscrite"
      ) {
        actifs++
      }

      if (
        statut === "inactif" ||
        statut === "inactive" ||
        statut === "radie" ||
        statut === "sorti"
      ) {
        inactifs++
      }
    }

    return {
      total: eleves.length,
      masculin,
      feminin,
      actifs,
      inactifs,
    }
  }, [eleves])

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function handlePrint() {
    window.print()
  }

  // ==========================================================
  // RESET FILTRES
  // ==========================================================

  function resetFilters() {
    setSearch("")
    setClasseFilter("TOUS")
    setSexeFilter("TOUS")
    setStatutFilter("TOUS")
  }

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <style>{printStyles}</style>

        <div style={styles.loadingContainer}>
          <div style={styles.loadingIcon}>
            👨‍🎓
          </div>

          <h2 style={styles.loadingTitle}>
            Chargement des élèves...
          </h2>

          <p style={styles.loadingText}>
            Récupération de la liste depuis
            votre établissement.
          </p>
        </div>
      </div>
    )
  }

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <div style={styles.page}>
      <style>{printStyles}</style>

      {/* =====================================================
          HEADER
      ====================================================== */}

      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <button
            type="button"
            onClick={onBack}
            style={styles.backButton}
            className="no-print"
          >
            ← Retour
          </button>

          <div>
            <div style={styles.eyebrow}>
              GESTION SCOLAIRE
            </div>

            <h1 style={styles.title}>
              📋 Listes des élèves
            </h1>

            <p style={styles.subtitle}>
              Consultez, recherchez et imprimez
              la liste des élèves de votre
              établissement.
            </p>
          </div>
        </div>

        <div
          style={styles.headerActions}
          className="no-print"
        >
          <button
            type="button"
            onClick={() => void loadData(true)}
            disabled={refreshing}
            style={{
              ...styles.secondaryButton,
              opacity: refreshing ? 0.6 : 1,
            }}
          >
            {refreshing
              ? "⟳ Actualisation..."
              : "↻ Actualiser"}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            style={styles.primaryButton}
          >
            🖨️ Imprimer
          </button>
        </div>
      </header>

      {/* =====================================================
          ERROR
      ====================================================== */}

      {error && (
        <div
          style={styles.errorBox}
          className="no-print"
        >
          <div style={styles.errorIcon}>
            ⚠️
          </div>

          <div>
            <strong>
              Impossible de charger les données
            </strong>

            <p style={styles.errorText}>
              {error}
            </p>

            <button
              type="button"
              onClick={() => void loadData()}
              style={styles.retryButton}
            >
              Réessayer
            </button>
          </div>
        </div>
      )}

      {/* =====================================================
          PRINT TITLE
      ====================================================== */}

      <div style={styles.printHeader}>
        <div>
          <h1 style={styles.printTitle}>
            LISTE DES ÉLÈVES
          </h1>

          <p>
            Établissement scolaire
          </p>
        </div>

        <div>
          Date d'impression :{" "}
          {new Date().toLocaleDateString("fr-FR")}
        </div>
      </div>

      {/* =====================================================
          STATS
      ====================================================== */}

      <section
        style={styles.statsGrid}
        className="stats-grid"
      >
        <StatCard
          icon="👨‍🎓"
          label="Total élèves"
          value={String(stats.total)}
          description="Tous les élèves"
        />

        <StatCard
          icon="👦"
          label="Garçons"
          value={String(stats.masculin)}
          description="Élèves masculins"
        />

        <StatCard
          icon="👧"
          label="Filles"
          value={String(stats.feminin)}
          description="Élèves féminins"
        />

        <StatCard
          icon="✅"
          label="Actifs"
          value={String(stats.actifs)}
          description="Élèves actifs"
        />

        <StatCard
          icon="⏸️"
          label="Inactifs"
          value={String(stats.inactifs)}
          description="Élèves inactifs"
        />
      </section>

      {/* =====================================================
          FILTRES
      ====================================================== */}

      <section
        style={styles.filterCard}
        className="no-print"
      >
        <div style={styles.filterHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              🔎 Rechercher un élève
            </h2>

            <p style={styles.sectionDescription}>
              Utilisez les filtres pour trouver
              rapidement un élève.
            </p>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            style={styles.resetButton}
          >
            Réinitialiser
          </button>
        </div>

        <div style={styles.filtersGrid}>
          {/* RECHERCHE */}

          <div style={styles.field}>
            <label style={styles.label}>
              Recherche
            </label>

            <div style={styles.searchWrapper}>
              <span style={styles.searchIcon}>
                🔎
              </span>

              <input
                type="text"
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Nom, prénom, matricule..."
                style={styles.searchInput}
              />
            </div>
          </div>

          {/* CLASSE */}

          <div style={styles.field}>
            <label style={styles.label}>
              Classe
            </label>

            <select
              value={classeFilter}
              onChange={(event) =>
                setClasseFilter(event.target.value)
              }
              style={styles.select}
            >
              <option value="TOUS">
                Toutes les classes
              </option>

              {allClasses.map((classe) => (
                <option
                  key={classe}
                  value={classe}
                >
                  {classe}
                </option>
              ))}
            </select>
          </div>

          {/* SEXE */}

          <div style={styles.field}>
            <label style={styles.label}>
              Sexe
            </label>

            <select
              value={sexeFilter}
              onChange={(event) =>
                setSexeFilter(
                  event.target.value as FilterSexe,
                )
              }
              style={styles.select}
            >
              <option value="TOUS">
                Tous
              </option>

              <option value="MASCULIN">
                Masculin
              </option>

              <option value="FEMININ">
                Féminin
              </option>
            </select>
          </div>

          {/* STATUT */}

          <div style={styles.field}>
            <label style={styles.label}>
              Statut
            </label>

            <select
              value={statutFilter}
              onChange={(event) =>
                setStatutFilter(
                  event.target.value as FilterStatut,
                )
              }
              style={styles.select}
            >
              <option value="TOUS">
                Tous les statuts
              </option>

              <option value="ACTIF">
                Actifs
              </option>

              <option value="INACTIF">
                Inactifs
              </option>
            </select>
          </div>
        </div>

        <div style={styles.resultBar}>
          <span>
            <strong>
              {filteredEleves.length}
            </strong>{" "}
            élève(s) affiché(s)
          </span>

          {(search ||
            classeFilter !== "TOUS" ||
            sexeFilter !== "TOUS" ||
            statutFilter !== "TOUS") && (
            <span style={styles.activeFilter}>
              Filtres actifs
            </span>
          )}
        </div>
      </section>

      {/* =====================================================
          TABLEAU
      ====================================================== */}

      <section style={styles.tableCard}>
        <div
          style={styles.tableHeader}
          className="no-print"
        >
          <div>
            <h2 style={styles.sectionTitle}>
              👨‍🎓 Liste des élèves
            </h2>

            <p style={styles.sectionDescription}>
              {filteredEleves.length} résultat(s)
              sur {eleves.length}.
            </p>
          </div>
        </div>

        {filteredEleves.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>
              🔍
            </div>

            <h3 style={styles.emptyTitle}>
              Aucun élève trouvé
            </h3>

            <p style={styles.emptyText}>
              Aucun élève ne correspond aux
              critères sélectionnés.
            </p>

            <button
              type="button"
              onClick={resetFilters}
              style={styles.primaryButton}
              className="no-print"
            >
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>
                    #
                  </th>

                  <th style={styles.th}>
                    Élève
                  </th>

                  <th style={styles.th}>
                    Matricule
                  </th>

                  <th style={styles.th}>
                    Sexe
                  </th>

                  <th style={styles.th}>
                    Classe
                  </th>

                  <th style={styles.th}>
                    Téléphone
                  </th>

                  <th style={styles.th}>
                    Statut
                  </th>

                  <th
                    style={styles.th}
                    className="no-print"
                  >
                    Action
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredEleves.map(
                  (eleve, index) => (
                    <tr
                      key={eleve.id}
                      style={styles.tr}
                    >
                      <td style={styles.td}>
                        {index + 1}
                      </td>

                      <td style={styles.td}>
                        <div
                          style={
                            styles.studentCell
                          }
                        >
                          <div
                            style={
                              styles.avatar
                            }
                          >
                            {getInitials(eleve)}
                          </div>

                          <div>
                            <div
                              style={
                                styles.studentName
                              }
                            >
                              {getFullName(
                                eleve,
                              ) ||
                                "Nom non renseigné"}
                            </div>

                            {eleve.email && (
                              <div
                                style={
                                  styles.studentEmail
                                }
                              >
                                {eleve.email}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td style={styles.td}>
                        <span
                          style={
                            styles.matricule
                          }
                        >
                          {eleve.matricule ||
                            "—"}
                        </span>
                      </td>

                      <td style={styles.td}>
                        <SexeBadge
                          sexe={eleve.sexe}
                        />
                      </td>

                      <td style={styles.td}>
                        <span
                          style={
                            styles.classBadge
                          }
                        >
                          {eleve.classe}
                        </span>
                      </td>

                      <td style={styles.td}>
                        {eleve.telephone ||
                          "—"}
                      </td>

                      <td style={styles.td}>
                        <StatusBadge
                          statut={eleve.statut}
                        />
                      </td>

                      <td
                        style={styles.td}
                        className="no-print"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedEleve(
                              eleve,
                            )
                          }
                          style={
                            styles.detailsButton
                          }
                        >
                          👁️ Détails
                        </button>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* =====================================================
          PIED DE PAGE
      ====================================================== */}

      <footer style={styles.footer}>
        <span>
          JM GESTION — Gestion scolaire
        </span>

        <span>
          Liste de {filteredEleves.length} élève(s)
        </span>
      </footer>

      {/* =====================================================
          MODAL DÉTAILS
      ====================================================== */}

      {selectedEleve && (
        <DetailsModal
          eleve={selectedEleve}
          onClose={() =>
            setSelectedEleve(null)
          }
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
}: {
  icon: string
  label: string
  value: string
  description: string
}) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statIcon}>
        {icon}
      </div>

      <div style={styles.statContent}>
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
// SEXE BADGE
// ============================================================

function SexeBadge({
  sexe,
}: {
  sexe: string
}) {
  const normalized = normalizeSexe(sexe)

  const isMasculin =
    normalized === "MASCULIN"

  return (
    <span
      style={{
        ...styles.badge,
        ...(isMasculin
          ? styles.maleBadge
          : styles.femaleBadge),
      }}
    >
      {isMasculin ? "👦" : "👧"}{" "}
      {isMasculin
        ? "Masculin"
        : normalized === "FEMININ"
          ? "Féminin"
          : sexe}
    </span>
  )
}

// ============================================================
// STATUS BADGE
// ============================================================

function StatusBadge({
  statut,
}: {
  statut: string
}) {
  const normalized =
    normalizeText(statut)

  const active =
    normalized === "actif" ||
    normalized === "active" ||
    normalized === "inscrit" ||
    normalized === "inscrite"

  return (
    <span
      style={{
        ...styles.badge,
        ...(active
          ? styles.activeBadge
          : styles.inactiveBadge),
      }}
    >
      {active ? "● Actif" : "● Inactif"}
    </span>
  )
}

// ============================================================
// MODAL DÉTAILS
// ============================================================

function DetailsModal({
  eleve,
  onClose,
}: {
  eleve: Eleve
  onClose: () => void
}) {
  return (
    <div
      style={styles.modalOverlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div style={styles.modal}>
        <div style={styles.modalHeader}>
          <div style={styles.modalProfile}>
            <div style={styles.modalAvatar}>
              {getInitials(eleve)}
            </div>

            <div>
              <div style={styles.modalEyebrow}>
                DOSSIER ÉLÈVE
              </div>

              <h2 style={styles.modalTitle}>
                {getFullName(eleve) ||
                  "Élève"}
              </h2>

              <div style={styles.modalSubtitle}>
                {eleve.matricule
                  ? `Matricule : ${eleve.matricule}`
                  : "Matricule non renseigné"}
              </div>
            </div>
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

        <div style={styles.modalBody}>
          <div style={styles.detailGrid}>
            <DetailItem
              label="Nom"
              value={eleve.nom}
            />

            <DetailItem
              label="Postnom"
              value={eleve.postnom}
            />

            <DetailItem
              label="Prénom"
              value={eleve.prenom}
            />

            <DetailItem
              label="Sexe"
              value={eleve.sexe}
            />

            <DetailItem
              label="Date de naissance"
              value={formatDate(
                eleve.dateNaissance,
              )}
            />

            <DetailItem
              label="Lieu de naissance"
              value={eleve.lieuNaissance}
            />

            <DetailItem
              label="Classe"
              value={eleve.classe}
            />

            <DetailItem
              label="Statut"
              value={eleve.statut}
            />

            <DetailItem
              label="Matricule"
              value={eleve.matricule}
            />

            <DetailItem
              label="Téléphone"
              value={eleve.telephone}
            />

            <DetailItem
              label="E-mail"
              value={eleve.email}
            />

            <DetailItem
              label="Nationalité"
              value={eleve.nationalite}
            />

            <DetailItem
              label="Adresse"
              value={eleve.adresse}
              full
            />

            <DetailItem
              label="Responsable"
              value={eleve.responsable}
            />

            <DetailItem
              label="Téléphone responsable"
              value={
                eleve.telephoneResponsable
              }
            />
          </div>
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
            onClick={() => window.print()}
            style={styles.primaryButton}
          >
            🖨️ Imprimer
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
  full = false,
}: {
  label: string
  value: string
  full?: boolean
}) {
  return (
    <div
      style={{
        ...styles.detailItem,
        ...(full
          ? styles.detailItemFull
          : {}),
      }}
    >
      <div style={styles.detailLabel}>
        {label}
      </div>

      <div style={styles.detailValue}>
        {value || "Non renseigné"}
      </div>
    </div>
  )
}

// ============================================================
// PRINT CSS
// ============================================================

const printStyles = `
  @media print {
    body {
      margin: 0 !important;
      background: white !important;
    }

    .no-print {
      display: none !important;
    }

    .print-header {
      display: flex !important;
    }

    .stats-grid {
      grid-template-columns: repeat(5, 1fr) !important;
    }

    table {
      font-size: 10px !important;
    }

    th,
    td {
      padding: 6px !important;
    }

    .table-card {
      box-shadow: none !important;
      border: 1px solid #ddd !important;
    }
  }
`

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
    color: "#172033",
    padding: "28px",
    boxSizing: "border-box",
    fontFamily:
      "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "20px",
    marginBottom: "24px",
  },

  headerLeft: {
    display: "flex",
    alignItems: "flex-start",
    gap: "16px",
  },

  backButton: {
    border: "1px solid #d7dee8",
    background: "#ffffff",
    color: "#263247",
    borderRadius: "12px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: "14px",
    whiteSpace: "nowrap",
  },

  eyebrow: {
    color: "#64748b",
    fontSize: "11px",
    fontWeight: 800,
    letterSpacing: "1.2px",
    marginBottom: "5px",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    lineHeight: 1.15,
    fontWeight: 850,
    color: "#111827",
  },

  subtitle: {
    margin: "8px 0 0",
    color: "#64748b",
    fontSize: "14px",
    lineHeight: 1.5,
  },

  headerActions: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
  },

  primaryButton: {
    border: "none",
    background:
      "linear-gradient(135deg, #2563eb, #1d4ed8)",
    color: "#ffffff",
    borderRadius: "12px",
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: "14px",
    boxShadow:
      "0 8px 20px rgba(37, 99, 235, 0.18)",
  },

  secondaryButton: {
    border: "1px solid #d7dee8",
    background: "#ffffff",
    color: "#263247",
    borderRadius: "12px",
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 750,
    fontSize: "14px",
  },

  errorBox: {
    display: "flex",
    gap: "14px",
    alignItems: "flex-start",
    padding: "16px",
    marginBottom: "20px",
    borderRadius: "16px",
    border: "1px solid #fecaca",
    background: "#fff7f7",
    color: "#991b1b",
  },

  errorIcon: {
    fontSize: "22px",
  },

  errorText: {
    margin: "6px 0 10px",
    fontSize: "13px",
    color: "#7f1d1d",
  },

  retryButton: {
    border: "1px solid #fecaca",
    background: "#ffffff",
    color: "#991b1b",
    borderRadius: "9px",
    padding: "7px 11px",
    cursor: "pointer",
    fontWeight: 700,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(5, minmax(0, 1fr))",
    gap: "14px",
    marginBottom: "20px",
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e3e8ef",
    borderRadius: "18px",
    padding: "17px",
    display: "flex",
    gap: "13px",
    alignItems: "center",
    boxShadow:
      "0 5px 18px rgba(15, 23, 42, 0.05)",
  },

  statIcon: {
    width: "45px",
    height: "45px",
    borderRadius: "13px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#eff6ff",
    fontSize: "22px",
    flexShrink: 0,
  },

  statContent: {
    minWidth: 0,
  },

  statLabel: {
    fontSize: "12px",
    color: "#64748b",
    fontWeight: 700,
  },

  statValue: {
    marginTop: "2px",
    fontSize: "25px",
    fontWeight: 850,
    color: "#111827",
  },

  statDescription: {
    marginTop: "1px",
    fontSize: "10px",
    color: "#94a3b8",
  },

  filterCard: {
    background: "#ffffff",
    border: "1px solid #e3e8ef",
    borderRadius: "18px",
    padding: "20px",
    marginBottom: "20px",
    boxShadow:
      "0 5px 18px rgba(15, 23, 42, 0.05)",
  },

  filterHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    marginBottom: "17px",
  },

  sectionTitle: {
    margin: 0,
    color: "#172033",
    fontSize: "18px",
    fontWeight: 850,
  },

  sectionDescription: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  resetButton: {
    border: "none",
    background: "#f1f5f9",
    color: "#475569",
    borderRadius: "9px",
    padding: "8px 12px",
    cursor: "pointer",
    fontWeight: 750,
  },

  filtersGrid: {
    display: "grid",
    gridTemplateColumns:
      "minmax(220px, 2fr) repeat(3, minmax(150px, 1fr))",
    gap: "13px",
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  label: {
    fontSize: "12px",
    color: "#475569",
    fontWeight: 800,
  },

  searchWrapper: {
    position: "relative",
  },

  searchIcon: {
    position: "absolute",
    left: "12px",
    top: "50%",
    transform: "translateY(-50%)",
    fontSize: "14px",
    pointerEvents: "none",
  },

  searchInput: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #d7dee8",
    borderRadius: "11px",
    padding: "11px 12px 11px 37px",
    outline: "none",
    fontSize: "13px",
    color: "#172033",
    background: "#ffffff",
  },

  select: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #d7dee8",
    borderRadius: "11px",
    padding: "11px 12px",
    outline: "none",
    fontSize: "13px",
    color: "#172033",
    background: "#ffffff",
    cursor: "pointer",
  },

  resultBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "10px",
    marginTop: "16px",
    paddingTop: "14px",
    borderTop: "1px solid #edf1f5",
    color: "#64748b",
    fontSize: "13px",
  },

  activeFilter: {
    color: "#1d4ed8",
    background: "#eff6ff",
    borderRadius: "999px",
    padding: "5px 9px",
    fontWeight: 750,
    fontSize: "11px",
  },

  tableCard: {
    background: "#ffffff",
    border: "1px solid #e3e8ef",
    borderRadius: "18px",
    overflow: "hidden",
    boxShadow:
      "0 5px 18px rgba(15, 23, 42, 0.05)",
  },

  tableHeader: {
    padding: "19px 20px",
    borderBottom: "1px solid #edf1f5",
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "980px",
  },

  th: {
    textAlign: "left",
    padding: "13px 14px",
    background: "#f8fafc",
    color: "#64748b",
    fontSize: "11px",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
    fontWeight: 850,
    borderBottom: "1px solid #e5eaf0",
    whiteSpace: "nowrap",
  },

  tr: {
    borderBottom: "1px solid #eef2f6",
  },

  td: {
    padding: "12px 14px",
    color: "#334155",
    fontSize: "13px",
    verticalAlign: "middle",
  },

  studentCell: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },

  avatar: {
    width: "38px",
    height: "38px",
    borderRadius: "11px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background:
      "linear-gradient(135deg, #dbeafe, #bfdbfe)",
    color: "#1d4ed8",
    fontSize: "12px",
    fontWeight: 850,
    flexShrink: 0,
  },

  studentName: {
    fontWeight: 800,
    color: "#172033",
    fontSize: "13px",
  },

  studentEmail: {
    marginTop: "2px",
    fontSize: "11px",
    color: "#94a3b8",
  },

  matricule: {
    fontWeight: 750,
    color: "#475569",
  },

  classBadge: {
    display: "inline-flex",
    alignItems: "center",
    borderRadius: "8px",
    padding: "5px 8px",
    background: "#f1f5f9",
    color: "#334155",
    fontSize: "11px",
    fontWeight: 750,
    whiteSpace: "nowrap",
  },

  badge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    borderRadius: "999px",
    padding: "5px 8px",
    fontSize: "11px",
    fontWeight: 750,
    whiteSpace: "nowrap",
  },

  maleBadge: {
    background: "#eff6ff",
    color: "#1d4ed8",
  },

  femaleBadge: {
    background: "#fdf2f8",
    color: "#be185d",
  },

  activeBadge: {
    background: "#ecfdf5",
    color: "#047857",
  },

  inactiveBadge: {
    background: "#fef2f2",
    color: "#b91c1c",
  },

  detailsButton: {
    border: "1px solid #dbe3ec",
    background: "#ffffff",
    color: "#334155",
    borderRadius: "9px",
    padding: "7px 10px",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: 750,
    whiteSpace: "nowrap",
  },

  emptyState: {
    padding: "65px 25px",
    textAlign: "center",
  },

  emptyIcon: {
    fontSize: "42px",
    marginBottom: "10px",
  },

  emptyTitle: {
    margin: 0,
    fontSize: "19px",
    color: "#172033",
  },

  emptyText: {
    color: "#64748b",
    fontSize: "13px",
    margin: "8px 0 18px",
  },

  footer: {
    display: "flex",
    justifyContent: "space-between",
    gap: "15px",
    padding: "18px 4px 5px",
    color: "#94a3b8",
    fontSize: "11px",
  },

  loadingContainer: {
    minHeight: "70vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
  },

  loadingIcon: {
    width: "70px",
    height: "70px",
    borderRadius: "20px",
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "32px",
    marginBottom: "18px",
  },

  loadingTitle: {
    margin: 0,
    fontSize: "22px",
    color: "#172033",
  },

  loadingText: {
    marginTop: "8px",
    color: "#64748b",
    fontSize: "13px",
  },

  printHeader: {
    display: "none",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: "18px",
    fontSize: "11px",
  },

  printTitle: {
    margin: 0,
    fontSize: "18px",
  },

  modalOverlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    background:
      "rgba(15, 23, 42, 0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
  },

  modal: {
    width: "100%",
    maxWidth: "780px",
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "20px",
    boxShadow:
      "0 25px 70px rgba(15, 23, 42, 0.25)",
  },

  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    padding: "20px",
    borderBottom: "1px solid #edf1f5",
  },

  modalProfile: {
    display: "flex",
    alignItems: "center",
    gap: "13px",
  },

  modalAvatar: {
    width: "52px",
    height: "52px",
    borderRadius: "15px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background:
      "linear-gradient(135deg, #dbeafe, #bfdbfe)",
    color: "#1d4ed8",
    fontSize: "15px",
    fontWeight: 850,
  },

  modalEyebrow: {
    fontSize: "10px",
    color: "#64748b",
    letterSpacing: "1px",
    fontWeight: 850,
  },

  modalTitle: {
    margin: "3px 0 2px",
    fontSize: "20px",
    color: "#111827",
  },

  modalSubtitle: {
    color: "#64748b",
    fontSize: "12px",
  },

  closeButton: {
    border: "none",
    background: "#f1f5f9",
    color: "#475569",
    width: "35px",
    height: "35px",
    borderRadius: "10px",
    cursor: "pointer",
    fontSize: "22px",
    lineHeight: 1,
  },

  modalBody: {
    padding: "20px",
  },

  detailGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "12px",
  },

  detailItem: {
    border: "1px solid #e7ecf2",
    borderRadius: "12px",
    padding: "12px",
    background: "#fbfcfe",
  },

  detailItemFull: {
    gridColumn: "1 / -1",
  },

  detailLabel: {
    color: "#94a3b8",
    fontSize: "10px",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
    fontWeight: 800,
    marginBottom: "5px",
  },

  detailValue: {
    color: "#263247",
    fontSize: "13px",
    fontWeight: 700,
    overflowWrap: "anywhere",
  },

  modalFooter: {
    display: "flex",
    justifyContent: "flex-end",
    gap: "10px",
    padding: "16px 20px",
    borderTop: "1px solid #edf1f5",
  },
}