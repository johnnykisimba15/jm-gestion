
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

interface AlertesPromoteurProps {
  establishmentId: string
  onBack: () => void
}

type NiveauAlerte = "info" | "attention" | "urgent"

type StatutAlerte =
  | "non_lue"
  | "lue"
  | "traitee"
  | "archivee"

interface Alerte {
  id: string
  establishment_id: string
  source_table: string
  source_id: string
  type_alerte: string
  titre: string
  message: string
  niveau: NiveauAlerte
  statut: StatutAlerte
  date_evenement: string | null
  lu_at: string | null
  traite_at: string | null
  archive_at: string | null
  created_at: string
  updated_at: string
}

type FiltreStatut = "tous" | StatutAlerte
type FiltreNiveau = "tous" | NiveauAlerte

// ============================================================
// CONSTANTES
// ============================================================

const STATUTS: Record<StatutAlerte, string> = {
  non_lue: "Non lue",
  lue: "Lue",
  traitee: "Traitée",
  archivee: "Archivée",
}

const NIVEAUX: Record<NiveauAlerte, string> = {
  info: "Information",
  attention: "Attention",
  urgent: "Urgent",
}

const ICONES: Record<string, string> = {
  abonnement_expire: "⛔",
  abonnement_expire_bientot: "📅",
  paiement_abonnement_en_attente: "⏳",
  paiement_abonnement_refuse: "❌",
  facture_reste_a_payer: "🧾",
}

const COULEURS_NIVEAU: Record<NiveauAlerte, string> = {
  info: "#2563eb",
  attention: "#d97706",
  urgent: "#dc2626",
}

// ============================================================
// HELPERS
// ============================================================

function formatDate(date: string | null): string {
  if (!date) return "—"

  const value = new Date(date)

  if (Number.isNaN(value.getTime())) return "—"

  return value.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function getIcone(type: string): string {
  return ICONES[type] || "🔔"
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function AlertesPromoteur({
  establishmentId,
  onBack,
}: AlertesPromoteurProps) {
  const [alertes, setAlertes] = useState<Alerte[]>([])
  const [chargement, setChargement] = useState(true)
  const [actualisation, setActualisation] = useState(false)
  const [erreur, setErreur] = useState("")
  const [messageSucces, setMessageSucces] = useState("")
  const [filtreStatut, setFiltreStatut] =
    useState<FiltreStatut>("tous")
  const [filtreNiveau, setFiltreNiveau] =
    useState<FiltreNiveau>("tous")
  const [filtreArchives, setFiltreArchives] =
    useState(false)
  const [alerteSelectionnee, setAlerteSelectionnee] =
    useState<Alerte | null>(null)
  const [miseAJourId, setMiseAJourId] =
    useState<string | null>(null)

  // ----------------------------------------------------------
  // CHARGEMENT DES ALERTES
  // ----------------------------------------------------------

  const chargerAlertes = useCallback(
    async (generer = false) => {
      if (!establishmentId) {
        setErreur("Identifiant de l'établissement manquant.")
        setChargement(false)
        return
      }

      setErreur("")

      try {
        if (generer) {
          setActualisation(true)
        } else {
          setChargement(true)
        }

        // Générer ou actualiser les alertes automatiques.
        const { error: generationError } = await supabase.rpc(
          "jm_generer_alertes_promoteur",
          {
            p_establishment_id: establishmentId,
          },
        )

        if (generationError) {
          throw generationError
        }

        // Charger uniquement les alertes de cet établissement.
        const { data, error: lectureError } = await supabase
          .from("alertes_promoteur")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("created_at", { ascending: false })

        if (lectureError) {
          throw lectureError
        }

        setAlertes((data || []) as Alerte[])
      } catch (err) {
        console.error("Erreur chargement alertes :", err)

        setErreur(
          err instanceof Error
            ? err.message
            : "Impossible de charger les alertes.",
        )
      } finally {
        setChargement(false)
        setActualisation(false)
      }
    },
    [establishmentId],
  )

  useEffect(() => {
    void chargerAlertes()
  }, [chargerAlertes])

  // ----------------------------------------------------------
  // STATISTIQUES
  // ----------------------------------------------------------

  const statistiques = useMemo(() => {
    return {
      total: alertes.filter(
        (a) => a.statut !== "archivee",
      ).length,

      nonLues: alertes.filter(
        (a) => a.statut === "non_lue",
      ).length,

      urgentes: alertes.filter(
        (a) =>
          a.niveau === "urgent" &&
          a.statut !== "archivee",
      ).length,

      traitees: alertes.filter(
        (a) => a.statut === "traitee",
      ).length,
    }
  }, [alertes])

  // ----------------------------------------------------------
  // FILTRAGE
  // ----------------------------------------------------------

  const alertesFiltrees = useMemo(() => {
    return alertes.filter((alerte) => {
      if (
        filtreArchives
          ? alerte.statut !== "archivee"
          : alerte.statut === "archivee"
      ) {
        return false
      }

      if (
        filtreStatut !== "tous" &&
        alerte.statut !== filtreStatut
      ) {
        return false
      }

      if (
        filtreNiveau !== "tous" &&
        alerte.niveau !== filtreNiveau
      ) {
        return false
      }

      return true
    })
  }, [
    alertes,
    filtreStatut,
    filtreNiveau,
    filtreArchives,
  ])

  // ----------------------------------------------------------
  // MODIFICATION DU STATUT
  // ----------------------------------------------------------

  const modifierStatut = async (
    alerte: Alerte,
    nouveauStatut: StatutAlerte,
  ) => {
    if (miseAJourId) return

    setMiseAJourId(alerte.id)
    setErreur("")
    setMessageSucces("")

    const maintenant = new Date().toISOString()

    const modifications: Partial<Alerte> = {
      statut: nouveauStatut,
      updated_at: maintenant,
    }

    if (nouveauStatut === "lue") {
      modifications.lu_at = maintenant
    }

    if (nouveauStatut === "traitee") {
      modifications.lu_at = alerte.lu_at || maintenant
      modifications.traite_at = maintenant
    }

    if (nouveauStatut === "archivee") {
      modifications.archive_at = maintenant
    }

    try {
      const { error } = await supabase
        .from("alertes_promoteur")
        .update(modifications)
        .eq("id", alerte.id)
        .eq("establishment_id", establishmentId)

      if (error) throw error

      setAlertes((precedentes) =>
        precedentes.map((item) =>
          item.id === alerte.id
            ? { ...item, ...modifications }
            : item,
        ),
      )

      setAlerteSelectionnee((precedente) =>
        precedente?.id === alerte.id
          ? { ...precedente, ...modifications }
          : precedente,
      )

      setMessageSucces(
        `Alerte mise à jour : ${STATUTS[nouveauStatut]}.`,
      )
    } catch (err) {
      console.error("Erreur modification alerte :", err)

      setErreur(
        err instanceof Error
          ? err.message
          : "Impossible de modifier cette alerte.",
      )
    } finally {
      setMiseAJourId(null)
    }
  }

  // ----------------------------------------------------------
  // INTERFACE
  // ----------------------------------------------------------

  return (
    <div style={styles.page}>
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
            <div style={styles.headerTitle}>
              Alertes au promoteur
            </div>

            <div style={styles.headerSubtitle}>
              Suivi des événements importants de votre établissement
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void chargerAlertes(true)}
          disabled={actualisation || chargement}
          style={styles.refreshButton}
        >
          {actualisation ? "Actualisation..." : "↻ Actualiser"}
        </button>
      </header>

      <main style={styles.container}>
        {erreur && (
          <div style={styles.errorBox}>
            <strong>Erreur</strong>
            <div>{erreur}</div>
          </div>
        )}

        {messageSucces && (
          <div style={styles.successBox}>
            {messageSucces}
            <button
              type="button"
              onClick={() => setMessageSucces("")}
              style={styles.closeMessage}
            >
              ×
            </button>
          </div>
        )}

        <section style={styles.hero}>
          <div style={styles.heroIcon}>🔔</div>

          <div style={{ flex: 1 }}>
            <h1 style={styles.heroTitle}>
              Centre des alertes
            </h1>

            <p style={styles.heroText}>
              Retrouvez les notifications concernant vos abonnements,
              paiements et factures. Consultez-les et suivez leur traitement.
            </p>
          </div>

          <div style={styles.heroCounter}>
            <strong>{statistiques.nonLues}</strong>
            <span>Non lues</span>
          </div>
        </section>

        <section style={styles.statsGrid}>
          <StatCard
            icon="🔔"
            title="Alertes actives"
            value={statistiques.total}
            color="#2563eb"
          />

          <StatCard
            icon="📩"
            title="Non lues"
            value={statistiques.nonLues}
            color="#d97706"
          />

          <StatCard
            icon="🚨"
            title="Urgentes"
            value={statistiques.urgentes}
            color="#dc2626"
          />

          <StatCard
            icon="✅"
            title="Traitées"
            value={statistiques.traitees}
            color="#16a34a"
          />
        </section>

        <section style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h2 style={styles.cardTitle}>
                Liste des alertes
              </h2>

              <p style={styles.cardSubtitle}>
                {alertesFiltrees.length} résultat(s)
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setFiltreArchives(!filtreArchives)
                setFiltreStatut("tous")
              }}
              style={styles.archiveButton}
            >
              {filtreArchives
                ? "Voir les alertes actives"
                : "Voir les archives"}
            </button>
          </div>

          <div style={styles.filters}>
            <label style={styles.filterLabel}>
              Statut

              <select
                value={filtreStatut}
                onChange={(e) =>
                  setFiltreStatut(e.target.value as FiltreStatut)
                }
                style={styles.select}
              >
                <option value="tous">Tous les statuts</option>
                <option value="non_lue">Non lues</option>
                <option value="lue">Lues</option>
                <option value="traitee">Traitées</option>
                <option value="archivee">Archivées</option>
              </select>
            </label>

            <label style={styles.filterLabel}>
              Niveau

              <select
                value={filtreNiveau}
                onChange={(e) =>
                  setFiltreNiveau(e.target.value as FiltreNiveau)
                }
                style={styles.select}
              >
                <option value="tous">Tous les niveaux</option>
                <option value="info">Information</option>
                <option value="attention">Attention</option>
                <option value="urgent">Urgent</option>
              </select>
            </label>
          </div>

          {chargement ? (
            <div style={styles.loading}>
              <div style={{ fontSize: 35 }}>⏳</div>
              Chargement des alertes...
            </div>
          ) : alertesFiltrees.length === 0 ? (
            <div style={styles.empty}>
              <div style={{ fontSize: 48 }}>🔔</div>

              <h3>Aucune alerte trouvée</h3>

              <p>
                Aucune notification ne correspond aux filtres sélectionnés.
              </p>

              <button
                type="button"
                onClick={() => {
                  setFiltreStatut("tous")
                  setFiltreNiveau("tous")
                }}
                style={styles.primaryButton}
              >
                Réinitialiser les filtres
              </button>
            </div>
          ) : (
            <div style={styles.alertList}>
              {alertesFiltrees.map((alerte) => (
                <article
                  key={alerte.id}
                  style={{
                    ...styles.alertCard,
                    borderLeft: `5px solid ${COULEURS_NIVEAU[alerte.niveau]}`,
                  }}
                >
                  <div style={styles.alertIcon}>
                    {getIcone(alerte.type_alerte)}
                  </div>

                  <div style={styles.alertContent}>
                    <div style={styles.alertTop}>
                      <h3 style={styles.alertTitle}>
                        {alerte.titre}
                      </h3>

                      <span
                        style={{
                          ...styles.levelBadge,
                          color: COULEURS_NIVEAU[alerte.niveau],
                        }}
                      >
                        {NIVEAUX[alerte.niveau]}
                      </span>
                    </div>

                    <p style={styles.alertMessage}>
                      {alerte.message}
                    </p>

                    <div style={styles.alertMeta}>
                      <span>
                        {formatDate(
                          alerte.date_evenement || alerte.created_at,
                        )}
                      </span>

                      <span style={styles.statusBadge}>
                        {STATUTS[alerte.statut]}
                      </span>
                    </div>

                    <div style={styles.alertActions}>
                      <button
                        type="button"
                        onClick={() => setAlerteSelectionnee(alerte)}
                        style={styles.detailButton}
                      >
                        Détails
                      </button>

                      {alerte.statut === "non_lue" && (
                        <button
                          type="button"
                          disabled={miseAJourId === alerte.id}
                          onClick={() =>
                            void modifierStatut(alerte, "lue")
                          }
                          style={styles.actionButton}
                        >
                          Marquer comme lue
                        </button>
                      )}

                      {(alerte.statut === "non_lue" ||
                        alerte.statut === "lue") && (
                        <button
                          type="button"
                          disabled={miseAJourId === alerte.id}
                          onClick={() =>
                            void modifierStatut(alerte, "traitee")
                          }
                          style={styles.actionButton}
                        >
                          Traiter
                        </button>
                      )}

                      {alerte.statut !== "archivee" && (
                        <button
                          type="button"
                          disabled={miseAJourId === alerte.id}
                          onClick={() =>
                            void modifierStatut(alerte, "archivee")
                          }
                          style={styles.archiveAction}
                        >
                          Archiver
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {alerteSelectionnee && (
        <div
          style={styles.overlay}
          onClick={() => setAlerteSelectionnee(null)}
        >
          <div
            style={styles.modal}
            onClick={(event) => event.stopPropagation()}
          >
            <div style={styles.modalHeader}>
              <div>
                <div style={{ fontSize: 30 }}>
                  {getIcone(alerteSelectionnee.type_alerte)}
                </div>

                <h2 style={styles.modalTitle}>
                  Détails de l'alerte
                </h2>

                <p style={styles.cardSubtitle}>
                  {alerteSelectionnee.titre}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setAlerteSelectionnee(null)}
                style={styles.closeButton}
              >
                ×
              </button>
            </div>

            <div style={styles.modalBody}>
              <DetailRow
                label="Titre"
                value={alerteSelectionnee.titre}
              />

              <DetailRow
                label="Message"
                value={alerteSelectionnee.message}
              />

              <DetailRow
                label="Source"
                value={alerteSelectionnee.source_table}
              />

              <DetailRow
                label="Type"
                value={alerteSelectionnee.type_alerte}
              />

              <DetailRow
                label="Niveau"
                value={NIVEAUX[alerteSelectionnee.niveau]}
              />

              <DetailRow
                label="Statut"
                value={STATUTS[alerteSelectionnee.statut]}
              />

              <DetailRow
                label="Date de l'événement"
                value={formatDate(alerteSelectionnee.date_evenement)}
              />

              <DetailRow
                label="Date de création"
                value={formatDate(alerteSelectionnee.created_at)}
              />

              <DetailRow
                label="Date de lecture"
                value={formatDate(alerteSelectionnee.lu_at)}
              />

              <DetailRow
                label="Date de traitement"
                value={formatDate(alerteSelectionnee.traite_at)}
              />
            </div>

            <div style={styles.modalFooter}>
              <button
                type="button"
                onClick={() => setAlerteSelectionnee(null)}
                style={styles.primaryButton}
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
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
  color,
}: {
  icon: string
  title: string
  value: number
  color: string
}) {
  return (
    <div style={styles.statCard}>
      <div style={{ ...styles.statIcon, color }}>
        {icon}
      </div>

      <div>
        <div style={styles.statTitle}>{title}</div>
        <div style={styles.statValue}>{value}</div>
      </div>
    </div>
  )
}

// ============================================================
// LIGNE DE DÉTAIL
// ============================================================

function DetailRow({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div style={styles.detailRow}>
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
    background: "#f3f6fb",
    color: "#111827",
    fontFamily: "Inter, system-ui, sans-serif",
  },

  header: {
    minHeight: 76,
    padding: "14px 24px",
    background: "#fff",
    borderBottom: "1px solid #e5e7eb",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 15,
    flexWrap: "wrap",
    position: "sticky",
    top: 0,
    zIndex: 20,
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: 15,
  },

  backButton: {
    border: "1px solid #d1d5db",
    background: "#fff",
    borderRadius: 10,
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
  },

  headerTitle: {
    fontSize: 19,
    fontWeight: 850,
  },

  headerSubtitle: {
    marginTop: 4,
    color: "#6b7280",
    fontSize: 12,
  },

  refreshButton: {
    border: "none",
    background: "#111827",
    color: "#fff",
    borderRadius: 10,
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 750,
  },

  container: {
    maxWidth: 1450,
    margin: "0 auto",
    padding: 24,
  },

  hero: {
    display: "flex",
    alignItems: "center",
    gap: 20,
    padding: 26,
    borderRadius: 20,
    background: "linear-gradient(135deg, #111827, #334155)",
    color: "#fff",
    marginBottom: 22,
    flexWrap: "wrap",
  },

  heroIcon: {
    width: 65,
    height: 65,
    borderRadius: 18,
    background: "rgba(255,255,255,.12)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 35,
  },

  heroTitle: {
    margin: 0,
    fontSize: 27,
    fontWeight: 850,
  },

  heroText: {
    maxWidth: 700,
    color: "#cbd5e1",
    lineHeight: 1.6,
    margin: "8px 0 0",
    fontSize: 14,
  },

  heroCounter: {
    marginLeft: "auto",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    minWidth: 90,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: 15,
    marginBottom: 22,
  },

  statCard: {
    display: "flex",
    alignItems: "center",
    gap: 15,
    padding: 20,
    borderRadius: 16,
    background: "#fff",
    border: "1px solid #e5e7eb",
  },

  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    background: "#f3f4f6",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 23,
  },

  statTitle: {
    fontSize: 12,
    color: "#6b7280",
    fontWeight: 700,
  },

  statValue: {
    fontSize: 25,
    fontWeight: 850,
    marginTop: 4,
  },

  card: {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 18,
    overflow: "hidden",
  },

  cardHeader: {
    padding: 21,
    borderBottom: "1px solid #e5e7eb",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 15,
    flexWrap: "wrap",
  },

  cardTitle: {
    margin: 0,
    fontSize: 19,
    fontWeight: 800,
  },

  cardSubtitle: {
    margin: "5px 0 0",
    fontSize: 13,
    color: "#6b7280",
  },

  archiveButton: {
    border: "1px solid #d1d5db",
    background: "#fff",
    padding: "10px 14px",
    borderRadius: 9,
    cursor: "pointer",
    fontWeight: 700,
  },

  filters: {
    padding: "17px 21px",
    display: "flex",
    gap: 18,
    flexWrap: "wrap",
    borderBottom: "1px solid #e5e7eb",
  },

  filterLabel: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
    fontSize: 12,
    color: "#6b7280",
    fontWeight: 750,
  },

  select: {
    minWidth: 190,
    height: 40,
    padding: "0 10px",
    border: "1px solid #d1d5db",
    borderRadius: 9,
    background: "#fff",
    color: "#111827",
  },

  alertList: {
    padding: 18,
    display: "flex",
    flexDirection: "column",
    gap: 13,
  },

  alertCard: {
    display: "flex",
    alignItems: "flex-start",
    gap: 15,
    padding: 17,
    border: "1px solid #e5e7eb",
    borderRadius: 13,
    background: "#fff",
  },

  alertIcon: {
    width: 43,
    height: 43,
    borderRadius: 12,
    background: "#f3f4f6",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 22,
    flexShrink: 0,
  },

  alertContent: {
    flex: 1,
    minWidth: 0,
  },

  alertTop: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
  },

  alertTitle: {
    margin: 0,
    fontSize: 16,
    fontWeight: 800,
  },

  levelBadge: {
    fontSize: 11,
    fontWeight: 850,
    textTransform: "uppercase",
  },

  alertMessage: {
    margin: "9px 0",
    color: "#4b5563",
    fontSize: 14,
    lineHeight: 1.6,
  },

  alertMeta: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
    color: "#6b7280",
    fontSize: 12,
  },

  statusBadge: {
    background: "#f3f4f6",
    borderRadius: 20,
    padding: "5px 9px",
    fontWeight: 750,
  },

  alertActions: {
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
    marginTop: 13,
  },

  detailButton: {
    border: "1px solid #d1d5db",
    background: "#fff",
    borderRadius: 8,
    padding: "8px 11px",
    cursor: "pointer",
    fontWeight: 700,
  },

  actionButton: {
    border: "none",
    background: "#eff6ff",
    color: "#1d4ed8",
    borderRadius: 8,
    padding: "8px 11px",
    cursor: "pointer",
    fontWeight: 750,
  },

  archiveAction: {
    border: "none",
    background: "#f3f4f6",
    color: "#374151",
    borderRadius: 8,
    padding: "8px 11px",
    cursor: "pointer",
    fontWeight: 700,
  },

  loading: {
    padding: 60,
    textAlign: "center",
    color: "#6b7280",
  },

  empty: {
    padding: 55,
    textAlign: "center",
    color: "#6b7280",
  },

  primaryButton: {
    border: "none",
    background: "#111827",
    color: "#fff",
    borderRadius: 9,
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 750,
  },

  errorBox: {
    padding: 15,
    marginBottom: 17,
    borderRadius: 12,
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#991b1b",
  },

  successBox: {
    padding: 14,
    marginBottom: 17,
    borderRadius: 12,
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#166534",
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
  },

  closeMessage: {
    border: "none",
    background: "transparent",
    cursor: "pointer",
    fontSize: 20,
  },

  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(15,23,42,.65)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
    zIndex: 100,
  },

  modal: {
    width: "100%",
    maxWidth: 650,
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#fff",
    borderRadius: 18,
  },

  modalHeader: {
    padding: 22,
    borderBottom: "1px solid #e5e7eb",
    display: "flex",
    justifyContent: "space-between",
    gap: 15,
  },

  modalTitle: {
    margin: "5px 0",
    fontSize: 21,
    fontWeight: 850,
  },

  closeButton: {
    width: 37,
    height: 37,
    border: "none",
    borderRadius: 9,
    background: "#f3f4f6",
    fontSize: 23,
    cursor: "pointer",
  },

  modalBody: {
    padding: 22,
  },

  modalFooter: {
    padding: 18,
    borderTop: "1px solid #e5e7eb",
    display: "flex",
    justifyContent: "flex-end",
  },

  detailRow: {
    display: "grid",
    gridTemplateColumns: "170px 1fr",
    gap: 12,
    padding: "13px 0",
    borderBottom: "1px solid #f3f4f6",
  },

  detailLabel: {
    color: "#6b7280",
    fontSize: 13,
  },

  detailValue: {
    textAlign: "right",
    fontSize: 13,
    fontWeight: 700,
    overflowWrap: "anywhere",
  },
}
