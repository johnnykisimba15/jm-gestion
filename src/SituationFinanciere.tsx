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

type SituationFinanciereProps = {
  establishmentId: string
  onBack: () => void
}

type Eleve = {
  id: string
  nom: string
  postnom: string
  prenom: string
  classe_id: string | null
  parent_id: string | null
  statut: string
}

type Classe = {
  id: string
  nom: string
  niveau: string
}

type Frais = {
  id: string
  eleve_id: string | null
  classe_id: string | null
  libelle: string
  montant: number
  devise: string
  obligatoire: boolean
  actif: boolean
}

type Paiement = {
  id: string
  eleve_id: string | null
  montant: number
  devise: string
  date_paiement: string
  statut: string
}

type Situation = {
  eleve: Eleve
  classe: Classe | null
  totalFraisCDF: number
  totalFraisUSD: number
  totalPayeCDF: number
  totalPayeUSD: number
  resteCDF: number
  resteUSD: number
  tauxPaiement: number
  statut: "SOLDE" | "PARTIEL" | "IMPAYÉ"
}

// ============================================================
// OUTILS
// ============================================================

function nombre(value: unknown): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

function normaliserTexte(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
}

function formatMontant(value: number, devise: string): string {
  return `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(value)} ${devise}`
}

function nomEleve(eleve: Eleve): string {
  return [eleve.nom, eleve.postnom, eleve.prenom]
    .filter(Boolean)
    .join(" ")
}

function statutPaiement(
  reste: number,
  total: number,
): "SOLDE" | "PARTIEL" | "IMPAYÉ" {
  if (total <= 0 || reste <= 0) {
    return "SOLDE"
  }

  if (reste < total) {
    return "PARTIEL"
  }

  return "IMPAYÉ"
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function SituationFinanciere({
  establishmentId,
  onBack,
}: SituationFinanciereProps) {
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [frais, setFrais] = useState<Frais[]>([])
  const [paiements, setPaiements] = useState<Paiement[]>([])

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState("")

  const [search, setSearch] = useState("")
  const [classeFilter, setClasseFilter] = useState("toutes")
  const [statutFilter, setStatutFilter] = useState("tous")
  const [deviseFilter, setDeviseFilter] = useState("toutes")

  const [selectedEleve, setSelectedEleve] =
    useState<Situation | null>(null)

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  async function chargerDonnees(showLoader = true) {
    if (showLoader) {
      setLoading(true)
    } else {
      setRefreshing(true)
    }

    setError("")

    try {
      const [
        elevesResult,
        classesResult,
        fraisResult,
        paiementsResult,
      ] = await Promise.all([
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
          .from("frais_scolaires")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("created_at", { ascending: false }),

        supabase
          .from("paiements_scolaires")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("date_paiement", { ascending: false }),
      ])

      if (elevesResult.error) {
        throw new Error(
          `Élèves : ${elevesResult.error.message}`,
        )
      }

      if (classesResult.error) {
        throw new Error(
          `Classes : ${classesResult.error.message}`,
        )
      }

      if (fraisResult.error) {
        throw new Error(
          `Frais scolaires : ${fraisResult.error.message}`,
        )
      }

      if (paiementsResult.error) {
        throw new Error(
          `Paiements scolaires : ${paiementsResult.error.message}`,
        )
      }

      setEleves(
        ((elevesResult.data ?? []) as Record<string, unknown>[]).map(
          (row) => ({
            id: String(row.id),
            nom: String(row.nom ?? ""),
            postnom: String(row.postnom ?? ""),
            prenom: String(row.prenom ?? ""),
            classe_id:
              row.classe_id != null
                ? String(row.classe_id)
                : null,
            parent_id:
              row.parent_id != null
                ? String(row.parent_id)
                : null,
            statut: String(row.statut ?? "actif"),
          }),
        ),
      )

      setClasses(
        ((classesResult.data ?? []) as Record<string, unknown>[]).map(
          (row) => ({
            id: String(row.id),
            nom: String(row.nom ?? ""),
            niveau: String(row.niveau ?? ""),
          }),
        ),
      )

      setFrais(
        ((fraisResult.data ?? []) as Record<string, unknown>[]).map(
          (row) => ({
            id: String(row.id),
            eleve_id:
              row.eleve_id != null
                ? String(row.eleve_id)
                : null,
            classe_id:
              row.classe_id != null
                ? String(row.classe_id)
                : null,
            libelle: String(
              row.libelle ??
                row.nom ??
                row.designation ??
                "Frais scolaire",
            ),
            montant: nombre(
              row.montant ??
                row.montant_du ??
                row.amount,
            ),
            devise: String(
              row.devise ??
                row.currency ??
                "CDF",
            ).toUpperCase(),
            obligatoire:
              row.obligatoire !== false,
            actif:
              row.actif !== false,
          }),
        ),
      )

      setPaiements(
        ((paiementsResult.data ?? []) as Record<string, unknown>[]).map(
          (row) => ({
            id: String(row.id),
            eleve_id:
              row.eleve_id != null
                ? String(row.eleve_id)
                : null,
            montant: nombre(
              row.montant ??
                row.amount ??
                row.montant_paye,
            ),
            devise: String(
              row.devise ??
                row.currency ??
                "CDF",
            ).toUpperCase(),
            date_paiement: String(
              row.date_paiement ??
                row.date ??
                row.created_at ??
                "",
            ),
            statut: String(
              row.statut ??
                row.status ??
                "payé",
            ),
          }),
        ),
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les données financières.",
      )
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    void chargerDonnees()
  }, [establishmentId])

  // ==========================================================
  // CALCUL DES SITUATIONS
  // ==========================================================

  const situations = useMemo<Situation[]>(() => {
    const classesMap = new Map(
      classes.map((classe) => [classe.id, classe]),
    )

    return eleves.map((eleve) => {
      const fraisEleve = frais.filter(
        (item) =>
          item.actif &&
          (
            item.eleve_id === eleve.id ||
            (
              item.eleve_id == null &&
              item.classe_id === eleve.classe_id
            )
          ),
      )

      const totalFraisCDF = fraisEleve
        .filter(
          (item) =>
            normaliserTexte(item.devise) === "cdf",
        )
        .reduce(
          (total, item) => total + item.montant,
          0,
        )

      const totalFraisUSD = fraisEleve
        .filter(
          (item) =>
            normaliserTexte(item.devise) === "usd" ||
            normaliserTexte(item.devise) === "$",
        )
        .reduce(
          (total, item) => total + item.montant,
          0,
        )

      const paiementsEleve = paiements.filter(
        (item) =>
          item.eleve_id === eleve.id &&
          !["annulé", "annule", "cancelled"].includes(
            normaliserTexte(item.statut),
          ),
      )

      const totalPayeCDF = paiementsEleve
        .filter(
          (item) =>
            normaliserTexte(item.devise) === "cdf",
        )
        .reduce(
          (total, item) => total + item.montant,
          0,
        )

      const totalPayeUSD = paiementsEleve
        .filter(
          (item) =>
            normaliserTexte(item.devise) === "usd" ||
            normaliserTexte(item.devise) === "$",
        )
        .reduce(
          (total, item) => total + item.montant,
          0,
        )

      const resteCDF = Math.max(
        totalFraisCDF - totalPayeCDF,
        0,
      )

      const resteUSD = Math.max(
        totalFraisUSD - totalPayeUSD,
        0,
      )

      const totalDu =
        totalFraisCDF + totalFraisUSD

      const totalPaye =
        totalPayeCDF + totalPayeUSD

      const tauxPaiement =
        totalDu > 0
          ? Math.min(
              (totalPaye / totalDu) * 100,
              100,
            )
          : 0

      const totalReste =
        resteCDF + resteUSD

      return {
        eleve,
        classe:
          eleve.classe_id
            ? classesMap.get(eleve.classe_id) ?? null
            : null,
        totalFraisCDF,
        totalFraisUSD,
        totalPayeCDF,
        totalPayeUSD,
        resteCDF,
        resteUSD,
        tauxPaiement,
        statut: statutPaiement(
          totalReste,
          totalDu,
        ),
      }
    })
  }, [
    eleves,
    classes,
    frais,
    paiements,
  ])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const situationsFiltrees = useMemo(() => {
    const recherche =
      normaliserTexte(search)

    return situations.filter((situation) => {
      const nom = normaliserTexte(
        nomEleve(situation.eleve),
      )

      const classe = normaliserTexte(
        situation.classe?.nom,
      )

      const correspondRecherche =
        !recherche ||
        nom.includes(recherche) ||
        classe.includes(recherche)

      const correspondClasse =
        classeFilter === "toutes" ||
        situation.eleve.classe_id === classeFilter

      const correspondStatut =
        statutFilter === "tous" ||
        situation.statut === statutFilter

      const correspondDevise =
        deviseFilter === "toutes" ||
        (
          deviseFilter === "cdf" &&
          (
            situation.totalFraisCDF > 0 ||
            situation.totalPayeCDF > 0
          )
        ) ||
        (
          deviseFilter === "usd" &&
          (
            situation.totalFraisUSD > 0 ||
            situation.totalPayeUSD > 0
          )
        )

      return (
        correspondRecherche &&
        correspondClasse &&
        correspondStatut &&
        correspondDevise
      )
    })
  }, [
    situations,
    search,
    classeFilter,
    statutFilter,
    deviseFilter,
  ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const statistiques = useMemo(() => {
    const totalEleves =
      situations.length

    const soldes =
      situations.filter(
        (item) => item.statut === "SOLDE",
      ).length

    const partiels =
      situations.filter(
        (item) => item.statut === "PARTIEL",
      ).length

    const impayes =
      situations.filter(
        (item) => item.statut === "IMPAYÉ",
      ).length

    const totalDuCDF =
      situations.reduce(
        (total, item) =>
          total + item.totalFraisCDF,
        0,
      )

    const totalDuUSD =
      situations.reduce(
        (total, item) =>
          total + item.totalFraisUSD,
        0,
      )

    const totalPayeCDF =
      situations.reduce(
        (total, item) =>
          total + item.totalPayeCDF,
        0,
      )

    const totalPayeUSD =
      situations.reduce(
        (total, item) =>
          total + item.totalPayeUSD,
        0,
      )

    const resteCDF =
      situations.reduce(
        (total, item) =>
          total + item.resteCDF,
        0,
      )

    const resteUSD =
      situations.reduce(
        (total, item) =>
          total + item.resteUSD,
        0,
      )

    return {
      totalEleves,
      soldes,
      partiels,
      impayes,
      totalDuCDF,
      totalDuUSD,
      totalPayeCDF,
      totalPayeUSD,
      resteCDF,
      resteUSD,
    }
  }, [situations])

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function imprimer() {
    window.print()
  }

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.loadingPage}>
        <div style={styles.loadingIcon}>💰</div>
        <h2>Situation financière</h2>
        <p>Chargement des données...</p>
      </div>
    )
  }

  // ==========================================================
  // AFFICHAGE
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
              💰 FINANCES SCOLAIRES
            </div>

            <h1 style={styles.title}>
              Situation financière
            </h1>

            <p style={styles.subtitle}>
              Suivi des frais, paiements et soldes
              des élèves.
            </p>
          </div>
        </div>

        <div style={styles.headerActions}>
          <button
            type="button"
            onClick={() =>
              void chargerDonnees(false)
            }
            style={styles.secondaryButton}
            disabled={refreshing}
          >
            {refreshing
              ? "Actualisation..."
              : "↻ Actualiser"}
          </button>

          <button
            type="button"
            onClick={imprimer}
            style={styles.primaryButton}
          >
            🖨️ Imprimer
          </button>
        </div>
      </header>

      {/* ======================================================
          ERREUR
      ====================================================== */}

      {error && (
        <div style={styles.errorBox}>
          <strong>⚠️ Erreur</strong>
          <span>{error}</span>
        </div>
      )}

      {/* ======================================================
          STATISTIQUES
      ====================================================== */}

      <section style={styles.statsGrid}>
        <StatCard
          icon="👨‍🎓"
          title="Élèves"
          value={String(
            statistiques.totalEleves,
          )}
          description="élèves suivis"
        />

        <StatCard
          icon="✅"
          title="Soldés"
          value={String(
            statistiques.soldes,
          )}
          description="frais entièrement payés"
        />

        <StatCard
          icon="🟠"
          title="Paiements partiels"
          value={String(
            statistiques.partiels,
          )}
          description="reste à payer"
        />

        <StatCard
          icon="🔴"
          title="Impayés"
          value={String(
            statistiques.impayes,
          )}
          description="aucun paiement"
        />
      </section>

      {/* ======================================================
          RÉSUMÉ FINANCIER
      ====================================================== */}

      <section style={styles.financeGrid}>
        <FinanceCard
          icon="📋"
          title="Total dû"
          cdf={statistiques.totalDuCDF}
          usd={statistiques.totalDuUSD}
        />

        <FinanceCard
          icon="💳"
          title="Total payé"
          cdf={statistiques.totalPayeCDF}
          usd={statistiques.totalPayeUSD}
        />

        <FinanceCard
          icon="⚠️"
          title="Reste à payer"
          cdf={statistiques.resteCDF}
          usd={statistiques.resteUSD}
        />
      </section>

      {/* ======================================================
          FILTRES
      ====================================================== */}

      <section style={styles.filterPanel}>
        <div style={styles.filterHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              Situation des élèves
            </h2>

            <p style={styles.sectionSubtitle}>
              {situationsFiltrees.length} résultat(s)
              affiché(s)
            </p>
          </div>
        </div>

        <div style={styles.filters}>
          <div style={styles.searchWrapper}>
            <span style={styles.searchIcon}>
              🔍
            </span>

            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Rechercher un élève..."
              style={styles.searchInput}
            />
          </div>

          <select
            value={classeFilter}
            onChange={(event) =>
              setClasseFilter(
                event.target.value,
              )
            }
            style={styles.select}
          >
            <option value="toutes">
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

          <select
            value={statutFilter}
            onChange={(event) =>
              setStatutFilter(
                event.target.value,
              )
            }
            style={styles.select}
          >
            <option value="tous">
              Tous les statuts
            </option>

            <option value="SOLDE">
              Soldé
            </option>

            <option value="PARTIEL">
              Paiement partiel
            </option>

            <option value="IMPAYÉ">
              Impayé
            </option>
          </select>

          <select
            value={deviseFilter}
            onChange={(event) =>
              setDeviseFilter(
                event.target.value,
              )
            }
            style={styles.select}
          >
            <option value="toutes">
              Toutes les devises
            </option>

            <option value="cdf">
              CDF
            </option>

            <option value="usd">
              USD
            </option>
          </select>
        </div>
      </section>

      {/* ======================================================
          TABLEAU
      ====================================================== */}

      <section style={styles.tableCard}>
        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>
                  Élève
                </th>

                <th style={styles.th}>
                  Classe
                </th>

                <th style={styles.th}>
                  Total dû
                </th>

                <th style={styles.th}>
                  Payé
                </th>

                <th style={styles.th}>
                  Reste
                </th>

                <th style={styles.th}>
                  Progression
                </th>

                <th style={styles.th}>
                  Statut
                </th>

                <th style={styles.th}>
                  Action
                </th>
              </tr>
            </thead>

            <tbody>
              {situationsFiltrees.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    style={styles.emptyCell}
                  >
                    <div style={styles.emptyIcon}>
                      🔎
                    </div>

                    <strong>
                      Aucun résultat
                    </strong>

                    <span>
                      Aucune situation financière
                      ne correspond aux filtres.
                    </span>
                  </td>
                </tr>
              ) : (
                situationsFiltrees.map(
                  (situation) => (
                    <SituationRow
                      key={
                        situation.eleve.id
                      }
                      situation={situation}
                      onDetails={() =>
                        setSelectedEleve(
                          situation,
                        )
                      }
                    />
                  ),
                )
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ======================================================
          MODAL DÉTAIL
      ====================================================== */}

      {selectedEleve && (
        <DetailsModal
          situation={selectedEleve}
          onClose={() =>
            setSelectedEleve(null)
          }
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
  title,
  value,
  description,
}: {
  icon: string
  title: string
  value: string
  description: string
}) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statIcon}>
        {icon}
      </div>

      <div style={styles.statContent}>
        <span style={styles.statTitle}>
          {title}
        </span>

        <strong style={styles.statValue}>
          {value}
        </strong>

        <span style={styles.statDescription}>
          {description}
        </span>
      </div>
    </div>
  )
}

// ============================================================
// CARTE FINANCIÈRE
// ============================================================

function FinanceCard({
  icon,
  title,
  cdf,
  usd,
}: {
  icon: string
  title: string
  cdf: number
  usd: number
}) {
  return (
    <div style={styles.financeCard}>
      <div style={styles.financeIcon}>
        {icon}
      </div>

      <div>
        <span style={styles.financeTitle}>
          {title}
        </span>

        <div style={styles.financeAmounts}>
          <strong>
            {formatMontant(cdf, "CDF")}
          </strong>

          <strong>
            {formatMontant(usd, "USD")}
          </strong>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// LIGNE SITUATION
// ============================================================

function SituationRow({
  situation,
  onDetails,
}: {
  situation: Situation
  onDetails: () => void
}) {
  const totalCDF =
    situation.totalFraisCDF

  const totalUSD =
    situation.totalFraisUSD

  const payeCDF =
    situation.totalPayeCDF

  const payeUSD =
    situation.totalPayeUSD

  return (
    <tr>
      <td style={styles.td}>
        <div style={styles.studentCell}>
          <div style={styles.avatar}>
            {situation.eleve.prenom
              ?.charAt(0)
              .toUpperCase() || "E"}
          </div>

          <div>
            <strong>
              {nomEleve(
                situation.eleve,
              )}
            </strong>

            <small>
              {situation.eleve.statut}
            </small>
          </div>
        </div>
      </td>

      <td style={styles.td}>
        {situation.classe?.nom ||
          "Non affectée"}
      </td>

      <td style={styles.td}>
        <div style={styles.amountCell}>
          {totalCDF > 0 && (
            <span>
              {formatMontant(
                totalCDF,
                "CDF",
              )}
            </span>
          )}

          {totalUSD > 0 && (
            <span>
              {formatMontant(
                totalUSD,
                "USD",
              )}
            </span>
          )}

          {totalCDF === 0 &&
            totalUSD === 0 && (
              <span>—</span>
            )}
        </div>
      </td>

      <td style={styles.td}>
        <div style={styles.amountCell}>
          {payeCDF > 0 && (
            <span>
              {formatMontant(
                payeCDF,
                "CDF",
              )}
            </span>
          )}

          {payeUSD > 0 && (
            <span>
              {formatMontant(
                payeUSD,
                "USD",
              )}
            </span>
          )}

          {payeCDF === 0 &&
            payeUSD === 0 && (
              <span>—</span>
            )}
        </div>
      </td>

      <td style={styles.td}>
        <div style={styles.amountCell}>
          {situation.resteCDF > 0 && (
            <span style={styles.reste}>
              {formatMontant(
                situation.resteCDF,
                "CDF",
              )}
            </span>
          )}

          {situation.resteUSD > 0 && (
            <span style={styles.reste}>
              {formatMontant(
                situation.resteUSD,
                "USD",
              )}
            </span>
          )}

          {situation.resteCDF === 0 &&
            situation.resteUSD === 0 && (
              <span style={styles.paye}>
                Soldé
              </span>
            )}
        </div>
      </td>

      <td style={styles.td}>
        <div style={styles.progressWrapper}>
          <div style={styles.progressTrack}>
            <div
              style={{
                ...styles.progressBar,
                width: `${Math.min(
                  situation.tauxPaiement,
                  100,
                )}%`,
              }}
            />
          </div>

          <span>
            {Math.round(
              situation.tauxPaiement,
            )}
            %
          </span>
        </div>
      </td>

      <td style={styles.td}>
        <StatusBadge
          statut={situation.statut}
        />
      </td>

      <td style={styles.td}>
        <button
          type="button"
          onClick={onDetails}
          style={styles.detailsButton}
        >
          Voir
        </button>
      </td>
    </tr>
  )
}

// ============================================================
// BADGE STATUT
// ============================================================

function StatusBadge({
  statut,
}: {
  statut: Situation["statut"]
}) {
  const config = {
    SOLDE: {
      icon: "✓",
      label: "Soldé",
      style: styles.badgeSuccess,
    },
    PARTIEL: {
      icon: "!",
      label: "Partiel",
      style: styles.badgeWarning,
    },
    IMPAYÉ: {
      icon: "×",
      label: "Impayé",
      style: styles.badgeDanger,
    },
  }

  const item = config[statut]

  return (
    <span
      style={{
        ...styles.badge,
        ...item.style,
      }}
    >
      {item.icon} {item.label}
    </span>
  )
}

// ============================================================
// MODAL DÉTAIL
// ============================================================

function DetailsModal({
  situation,
  onClose,
}: {
  situation: Situation
  onClose: () => void
}) {
  return (
    <div
      style={styles.modalOverlay}
      onMouseDown={(event) => {
        if (
          event.target ===
          event.currentTarget
        ) {
          onClose()
        }
      }}
    >
      <div style={styles.modal}>
        <div style={styles.modalHeader}>
          <div>
            <span style={styles.modalEyebrow}>
              SITUATION FINANCIÈRE
            </span>

            <h2 style={styles.modalTitle}>
              {nomEleve(
                situation.eleve,
              )}
            </h2>

            <p style={styles.modalSubtitle}>
              {situation.classe?.nom ||
                "Classe non affectée"}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={styles.closeButton}
          >
            ×
          </button>
        </div>

        <div style={styles.modalStats}>
          <DetailBox
            title="Total dû"
            cdf={
              situation.totalFraisCDF
            }
            usd={
              situation.totalFraisUSD
            }
          />

          <DetailBox
            title="Total payé"
            cdf={
              situation.totalPayeCDF
            }
            usd={
              situation.totalPayeUSD
            }
          />

          <DetailBox
            title="Reste"
            cdf={
              situation.resteCDF
            }
            usd={
              situation.resteUSD
            }
          />
        </div>

        <div style={styles.progressLarge}>
          <div style={styles.progressLargeHeader}>
            <strong>
              Progression des paiements
            </strong>

            <span>
              {Math.round(
                situation.tauxPaiement,
              )}
              %
            </span>
          </div>

          <div
            style={
              styles.progressLargeTrack
            }
          >
            <div
              style={{
                ...styles.progressLargeBar,
                width: `${Math.min(
                  situation.tauxPaiement,
                  100,
                )}%`,
              }}
            />
          </div>
        </div>

        <div style={styles.infoGrid}>
          <InfoItem
            label="Nom"
            value={
              situation.eleve.nom ||
              "—"
            }
          />

          <InfoItem
            label="Postnom"
            value={
              situation.eleve.postnom ||
              "—"
            }
          />

          <InfoItem
            label="Prénom"
            value={
              situation.eleve.prenom ||
              "—"
            }
          />

          <InfoItem
            label="Classe"
            value={
              situation.classe?.nom ||
              "Non affectée"
            }
          />

          <InfoItem
            label="Statut financier"
            value={
              situation.statut
            }
          />
        </div>

        <div style={styles.modalFooter}>
          <button
            type="button"
            onClick={() =>
              window.print()
            }
            style={styles.primaryButton}
          >
            🖨️ Imprimer
          </button>

          <button
            type="button"
            onClick={onClose}
            style={styles.secondaryButton}
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// DETAIL BOX
// ============================================================

function DetailBox({
  title,
  cdf,
  usd,
}: {
  title: string
  cdf: number
  usd: number
}) {
  return (
    <div style={styles.detailBox}>
      <span>{title}</span>

      <strong>
        {formatMontant(cdf, "CDF")}
      </strong>

      <strong>
        {formatMontant(usd, "USD")}
      </strong>
    </div>
  )
}

// ============================================================
// INFO ITEM
// ============================================================

function InfoItem({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div style={styles.infoItem}>
      <span>{label}</span>
      <strong>{value}</strong>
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
    padding: "24px",
    color: "#172033",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  loadingPage: {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    background: "#f8fafc",
    color: "#172033",
  },

  loadingIcon: {
    width: 72,
    height: 72,
    borderRadius: 22,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#e8eefc",
    fontSize: 34,
    marginBottom: 18,
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 20,
    marginBottom: 24,
    flexWrap: "wrap",
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: 18,
  },

  backButton: {
    border: "1px solid #d7dee9",
    background: "#ffffff",
    color: "#334155",
    padding: "11px 15px",
    borderRadius: 12,
    cursor: "pointer",
    fontWeight: 700,
  },

  eyebrow: {
    color: "#2563eb",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: 1.2,
    marginBottom: 5,
  },

  title: {
    margin: 0,
    fontSize: 30,
    lineHeight: 1.2,
    fontWeight: 850,
  },

  subtitle: {
    margin: "7px 0 0",
    color: "#64748b",
    fontSize: 14,
  },

  headerActions: {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
  },

  primaryButton: {
    border: "none",
    background: "#2563eb",
    color: "#ffffff",
    padding: "11px 16px",
    borderRadius: 12,
    cursor: "pointer",
    fontWeight: 800,
  },

  secondaryButton: {
    border: "1px solid #d7dee9",
    background: "#ffffff",
    color: "#334155",
    padding: "11px 16px",
    borderRadius: 12,
    cursor: "pointer",
    fontWeight: 700,
  },

  errorBox: {
    display: "flex",
    gap: 10,
    alignItems: "center",
    padding: "14px 16px",
    marginBottom: 20,
    borderRadius: 14,
    background: "#fff1f2",
    border: "1px solid #fecdd3",
    color: "#9f1239",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 15,
    marginBottom: 16,
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 18,
    padding: 18,
    display: "flex",
    alignItems: "center",
    gap: 14,
    boxShadow:
      "0 6px 20px rgba(15, 23, 42, 0.05)",
  },

  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#eff6ff",
    fontSize: 23,
    flexShrink: 0,
  },

  statContent: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
  },

  statTitle: {
    color: "#64748b",
    fontSize: 12,
    fontWeight: 700,
  },

  statValue: {
    fontSize: 25,
    lineHeight: 1.1,
  },

  statDescription: {
    color: "#94a3b8",
    fontSize: 11,
  },

  financeGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(250px, 1fr))",
    gap: 15,
    marginBottom: 22,
  },

  financeCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 18,
    padding: 20,
    display: "flex",
    alignItems: "center",
    gap: 15,
    boxShadow:
      "0 6px 20px rgba(15, 23, 42, 0.04)",
  },

  financeIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#f1f5f9",
    fontSize: 22,
  },

  financeTitle: {
    color: "#64748b",
    fontSize: 12,
    fontWeight: 800,
  },

  financeAmounts: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    marginTop: 5,
    fontSize: 14,
  },

  filterPanel: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 18,
    padding: 20,
    marginBottom: 16,
    boxShadow:
      "0 6px 20px rgba(15, 23, 42, 0.04)",
  },

  filterHeader: {
    marginBottom: 16,
  },

  sectionTitle: {
    margin: 0,
    fontSize: 19,
    fontWeight: 850,
  },

  sectionSubtitle: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: 13,
  },

  filters: {
    display: "grid",
    gridTemplateColumns:
      "minmax(220px, 2fr) repeat(3, minmax(150px, 1fr))",
    gap: 10,
  },

  searchWrapper: {
    position: "relative",
    display: "flex",
    alignItems: "center",
  },

  searchIcon: {
    position: "absolute",
    left: 13,
    fontSize: 15,
  },

  searchInput: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #dbe2ea",
    borderRadius: 11,
    padding: "12px 12px 12px 38px",
    outline: "none",
    fontSize: 14,
  },

  select: {
    border: "1px solid #dbe2ea",
    background: "#ffffff",
    borderRadius: 11,
    padding: "12px",
    outline: "none",
    fontSize: 13,
    color: "#334155",
  },

  tableCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 18,
    overflow: "hidden",
    boxShadow:
      "0 6px 20px rgba(15, 23, 42, 0.04)",
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 1050,
  },

  th: {
    background: "#f8fafc",
    color: "#64748b",
    fontSize: 11,
    fontWeight: 850,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    textAlign: "left",
    padding: "14px 15px",
    borderBottom:
      "1px solid #e2e8f0",
  },

  td: {
    padding: "14px 15px",
    borderBottom:
      "1px solid #edf1f5",
    fontSize: 13,
    verticalAlign: "middle",
  },

  studentCell: {
    display: "flex",
    alignItems: "center",
    gap: 10,
  },

  avatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    background: "#e8eefc",
    color: "#1d4ed8",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 850,
    flexShrink: 0,
  },

  amountCell: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
  },

  reste: {
    color: "#dc2626",
    fontWeight: 750,
  },

  paye: {
    color: "#16a34a",
    fontWeight: 800,
  },

  progressWrapper: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    minWidth: 120,
  },

  progressTrack: {
    width: 75,
    height: 7,
    borderRadius: 20,
    background: "#e2e8f0",
    overflow: "hidden",
  },

  progressBar: {
    height: "100%",
    borderRadius: 20,
    background: "#16a34a",
  },

  badge: {
    display: "inline-flex",
    alignItems: "center",
    gap: 5,
    padding: "6px 9px",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 850,
  },

  badgeSuccess: {
    background: "#dcfce7",
    color: "#166534",
  },

  badgeWarning: {
    background: "#fef3c7",
    color: "#92400e",
  },

  badgeDanger: {
    background: "#fee2e2",
    color: "#991b1b",
  },

  detailsButton: {
    border: "1px solid #dbe2ea",
    background: "#ffffff",
    color: "#2563eb",
    borderRadius: 9,
    padding: "7px 11px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: 12,
  },

  emptyCell: {
    padding: "60px 20px",
    textAlign: "center",
    color: "#64748b",
  },

  emptyIcon: {
    fontSize: 35,
    marginBottom: 10,
  },

  modalOverlay: {
    position: "fixed",
    inset: 0,
    background:
      "rgba(15, 23, 42, 0.58)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    zIndex: 1000,
  },

  modal: {
    width: "min(760px, 100%)",
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: 22,
    padding: 24,
    boxShadow:
      "0 30px 80px rgba(15, 23, 42, 0.25)",
  },

  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: 20,
    marginBottom: 22,
  },

  modalEyebrow: {
    color: "#2563eb",
    fontSize: 11,
    fontWeight: 850,
    letterSpacing: 1,
  },

  modalTitle: {
    margin: "5px 0 2px",
    fontSize: 24,
  },

  modalSubtitle: {
    margin: 0,
    color: "#64748b",
    fontSize: 13,
  },

  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    border: "1px solid #dbe2ea",
    background: "#ffffff",
    cursor: "pointer",
    fontSize: 23,
    color: "#475569",
  },

  modalStats: {
    display: "grid",
    gridTemplateColumns:
      "repeat(3, 1fr)",
    gap: 12,
    marginBottom: 20,
  },

  detailBox: {
    border: "1px solid #e2e8f0",
    borderRadius: 15,
    padding: 15,
    display: "flex",
    flexDirection: "column",
    gap: 4,
    background: "#f8fafc",
  },

  progressLarge: {
    padding: 17,
    borderRadius: 15,
    background: "#f8fafc",
    marginBottom: 20,
  },

  progressLargeHeader: {
    display: "flex",
    justifyContent: "space-between",
    marginBottom: 9,
    fontSize: 13,
  },

  progressLargeTrack: {
    height: 10,
    borderRadius: 20,
    background: "#e2e8f0",
    overflow: "hidden",
  },

  progressLargeBar: {
    height: "100%",
    borderRadius: 20,
    background: "#16a34a",
  },

  infoGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, 1fr)",
    gap: 10,
  },

  infoItem: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    padding: 13,
    border: "1px solid #e2e8f0",
    borderRadius: 13,
  },

  modalFooter: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 22,
    paddingTop: 18,
    borderTop:
      "1px solid #e2e8f0",
  },
}

// ============================================================
// RESPONSIVE
// ============================================================

if (
  typeof document !== "undefined" &&
  !document.getElementById(
    "situation-financiere-responsive",
  )
) {
  const style =
    document.createElement("style")

  style.id =
    "situation-financiere-responsive"

  style.innerHTML = `
    @media (max-width: 900px) {
      .situation-financiere-page {
        padding: 15px;
      }
    }

    @media (max-width: 760px) {
      .situation-financiere-filters {
        grid-template-columns: 1fr !important;
      }

      .situation-financiere-modal-stats {
        grid-template-columns: 1fr !important;
      }

      .situation-financiere-info-grid {
        grid-template-columns: 1fr !important;
      }
    }

    @media print {
      body {
        background: white !important;
      }

      button {
        display: none !important;
      }

      .situation-financiere-page {
        padding: 0 !important;
        background: white !important;
      }
    }
  `

  document.head.appendChild(style)
}