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

interface EspaceClientProps {
  establishmentId: string
  onBack: () => void
}

interface Etablissement {
  id: string
  nom: string | null
  nom_etablissement: string | null
  type_activite: string | null
  ville: string | null
  adresse: string | null
  telephone: string | null
  email: string | null
  responsable: string | null
  logo_url: string | null
}

interface Abonnement {
  id: string
  formule: string | null
  montant: number | null
  devise: string | null
  duree_mois: number | null
  date_debut: string | null
  date_expiration: string | null
  statut: string | null
  renouvellement_auto: boolean | null
}

interface PaiementAbonnement {
  id: string
  reference: string
  formule: string
  montant: number
  devise: string
  moyen_paiement: string
  statut: string
  date_demande: string
}

// ============================================================
// UTILITAIRES
// ============================================================

function formatDate(dateString: string | null) {
  if (!dateString) {
    return "Non renseignée"
  }

  const date = new Date(dateString)

  if (Number.isNaN(date.getTime())) {
    return "Date inconnue"
  }

  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date)
}

function formatMontant(
  montant: number | null,
  devise: string | null,
) {
  const valeur = Number(montant ?? 0)

  return `${valeur.toLocaleString("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${devise || "USD"}`
}

function getJoursRestants(
  dateExpiration: string | null,
) {
  if (!dateExpiration) {
    return 0
  }

  const maintenant = new Date()
  const expiration = new Date(dateExpiration)

  maintenant.setHours(0, 0, 0, 0)
  expiration.setHours(0, 0, 0, 0)

  const difference =
    expiration.getTime() -
    maintenant.getTime()

  return Math.max(
    0,
    Math.ceil(
      difference / (1000 * 60 * 60 * 24),
    ),
  )
}

function getStatutLabel(
  statut: string | null,
) {
  switch (statut) {
    case "actif":
      return "Actif"

    case "expire":
      return "Expiré"

    case "suspendu":
      return "Suspendu"

    case "en_attente":
      return "En attente"

    case "confirme":
      return "Confirmé"

    case "refuse":
      return "Refusé"

    case "annule":
      return "Annulé"

    default:
      return statut || "Inconnu"
  }
}

function getStatutStyle(
  statut: string | null,
) {
  switch (statut) {
    case "actif":
    case "confirme":
      return styles.statusGreen

    case "en_attente":
      return styles.statusOrange

    case "expire":
    case "refuse":
      return styles.statusRed

    case "suspendu":
    case "annule":
      return styles.statusGray

    default:
      return styles.statusGray
  }
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function EspaceClient({
  establishmentId,
  onBack,
}: EspaceClientProps) {
  const [etablissement, setEtablissement] =
    useState<Etablissement | null>(null)

  const [abonnement, setAbonnement] =
    useState<Abonnement | null>(null)

  const [paiements, setPaiements] =
    useState<PaiementAbonnement[]>([])

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState("")

  const [activeSection, setActiveSection] =
    useState<
      "accueil" | "abonnement" | "paiements"
    >("accueil")

  // ==========================================================
  // CHARGEMENT DES DONNÉES
  // ==========================================================

  useEffect(() => {
    let actif = true

    async function chargerDonnees() {
      setLoading(true)
      setError("")

      try {
        const [
          etablissementResult,
          abonnementResult,
          paiementsResult,
        ] = await Promise.all([
          supabase
            .from("etablissements")
            .select(
              `
                id,
                nom,
                nom_etablissement,
                type_activite,
                ville,
                adresse,
                telephone,
                email,
                responsable,
                logo_url
              `,
            )
            .eq("id", establishmentId)
            .maybeSingle(),

          supabase
            .from("abonnements")
            .select(
              `
                id,
                formule,
                montant,
                devise,
                duree_mois,
                date_debut,
                date_expiration,
                statut,
                renouvellement_auto
              `,
            )
            .eq(
              "establishment_id",
              establishmentId,
            )
            .order("date_expiration", {
              ascending: false,
            })
            .limit(1)
            .maybeSingle(),

          supabase
            .from("paiements_abonnements")
            .select(
              `
                id,
                reference,
                formule,
                montant,
                devise,
                moyen_paiement,
                statut,
                date_demande
              `,
            )
            .eq(
              "establishment_id",
              establishmentId,
            )
            .order("date_demande", {
              ascending: false,
            })
            .limit(5),
        ])

        if (etablissementResult.error) {
          throw etablissementResult.error
        }

        if (abonnementResult.error) {
          throw abonnementResult.error
        }

        if (paiementsResult.error) {
          throw paiementsResult.error
        }

        if (!actif) {
          return
        }

        setEtablissement(
          etablissementResult.data as Etablissement | null,
        )

        setAbonnement(
          abonnementResult.data as Abonnement | null,
        )

        setPaiements(
          (paiementsResult.data ||
            []) as PaiementAbonnement[],
        )
      } catch (err) {
        console.error(
          "Erreur chargement espace client :",
          err,
        )

        if (actif) {
          setError(
            "Impossible de charger certaines informations de votre espace client.",
          )
        }
      } finally {
        if (actif) {
          setLoading(false)
        }
      }
    }

    chargerDonnees()

    return () => {
      actif = false
    }
  }, [establishmentId])

  // ==========================================================
  // DONNÉES CALCULÉES
  // ==========================================================

  const nomEtablissement = useMemo(() => {
    return (
      etablissement?.nom_etablissement ||
      etablissement?.nom ||
      "Mon établissement"
    )
  }, [etablissement])

  const joursRestants = getJoursRestants(
    abonnement?.date_expiration || null,
  )

  const paiementConfirme = paiements.filter(
    (paiement) =>
      paiement.statut === "confirme",
  ).length

  const paiementEnAttente = paiements.filter(
    (paiement) =>
      paiement.statut === "en_attente",
  ).length

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loading}>
          <div style={styles.loadingIcon}>
            ⟳
          </div>

          <h2 style={styles.loadingTitle}>
            Chargement de votre espace...
          </h2>

          <p style={styles.loadingText}>
            Nous préparons vos informations.
          </p>
        </div>
      </div>
    )
  }

  // ==========================================================
  // AFFICHAGE
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* ======================================================
          HEADER
      ====================================================== */}

      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <button
            type="button"
            onClick={onBack}
            style={styles.backButton}
          >
            ← Retour
          </button>

          <div style={styles.headerIdentity}>
            <div style={styles.logo}>
              {etablissement?.logo_url ? (
                <img
                  src={etablissement.logo_url}
                  alt={nomEtablissement}
                  style={styles.logoImage}
                />
              ) : (
                "JM"
              )}
            </div>

            <div>
              <div style={styles.eyebrow}>
                ESPACE CLIENT
              </div>

              <h1 style={styles.headerTitle}>
                {nomEtablissement}
              </h1>

              <p style={styles.headerSubtitle}>
                Gérez votre compte et retrouvez
                rapidement vos informations.
              </p>
            </div>
          </div>
        </div>

        <div style={styles.headerBadge}>
          👤 Client
        </div>
      </div>

      {/* ======================================================
          ERREUR
      ====================================================== */}

      {error && (
        <div style={styles.errorBox}>
          <span style={styles.errorIcon}>
            ⚠️
          </span>

          <div>
            <strong>Information</strong>

            <p style={styles.errorText}>
              {error}
            </p>
          </div>
        </div>
      )}

      {/* ======================================================
          NAVIGATION
      ====================================================== */}

      <div style={styles.navigation}>
        <button
          type="button"
          onClick={() =>
            setActiveSection("accueil")
          }
          style={{
            ...styles.navButton,
            ...(activeSection === "accueil"
              ? styles.navButtonActive
              : {}),
          }}
        >
          🏠 Accueil
        </button>

        <button
          type="button"
          onClick={() =>
            setActiveSection("abonnement")
          }
          style={{
            ...styles.navButton,
            ...(activeSection === "abonnement"
              ? styles.navButtonActive
              : {}),
          }}
        >
          📦 Mon abonnement
        </button>

        <button
          type="button"
          onClick={() =>
            setActiveSection("paiements")
          }
          style={{
            ...styles.navButton,
            ...(activeSection === "paiements"
              ? styles.navButtonActive
              : {}),
          }}
        >
          🧾 Mes paiements
        </button>
      </div>

      {/* ======================================================
          ACCUEIL
      ====================================================== */}

      {activeSection === "accueil" && (
        <>
          <div style={styles.welcomeCard}>
            <div>
              <div style={styles.welcomeLabel}>
                BIENVENUE
              </div>

              <h2 style={styles.welcomeTitle}>
                Votre espace de gestion
              </h2>

              <p style={styles.welcomeText}>
                Depuis cet espace, vous pouvez
                consulter votre établissement,
                suivre votre abonnement et
                vérifier vos paiements.
              </p>
            </div>

            <div style={styles.welcomeIcon}>
              👋
            </div>
          </div>

          {/* ==================================================
              CARTES RAPIDES
          ================================================== */}

          <div style={styles.quickGrid}>
            <QuickCard
              icon="🏫"
              title="Mon établissement"
              description="Consulter les informations de votre établissement."
              onClick={() =>
                setActiveSection("accueil")
              }
            />

            <QuickCard
              icon="📦"
              title="Mon abonnement"
              description="Voir votre formule, sa durée et son statut."
              onClick={() =>
                setActiveSection("abonnement")
              }
            />

            <QuickCard
              icon="💳"
              title="Paiements"
              description="Consulter vos demandes et paiements."
              onClick={() =>
                setActiveSection("paiements")
              }
            />

            <QuickCard
              icon="🔐"
              title="Compte sécurisé"
              description="Vos informations sont liées à votre établissement."
              onClick={() =>
                setActiveSection("accueil")
              }
            />
          </div>

          {/* ==================================================
              RÉSUMÉ
          ================================================== */}

          <section style={styles.section}>
            <div style={styles.sectionHeader}>
              <div>
                <div style={styles.sectionEyebrow}>
                  RÉSUMÉ
                </div>

                <h2 style={styles.sectionTitle}>
                  Situation actuelle
                </h2>
              </div>
            </div>

            <div style={styles.summaryGrid}>
              <SummaryCard
                icon="📦"
                label="Formule"
                value={
                  abonnement?.formule ||
                  "Aucun abonnement"
                }
              />

              <SummaryCard
                icon="⏳"
                label="Jours restants"
                value={
                  abonnement
                    ? String(joursRestants)
                    : "—"
                }
              />

              <SummaryCard
                icon="✅"
                label="Paiements confirmés"
                value={String(paiementConfirme)}
              />

              <SummaryCard
                icon="🕐"
                label="Paiements en attente"
                value={String(paiementEnAttente)}
              />
            </div>
          </section>

          {/* ==================================================
              INFORMATIONS ÉTABLISSEMENT
          ================================================== */}

          <section style={styles.section}>
            <div style={styles.sectionHeader}>
              <div>
                <div style={styles.sectionEyebrow}>
                  ÉTABLISSEMENT
                </div>

                <h2 style={styles.sectionTitle}>
                  Informations principales
                </h2>
              </div>
            </div>

            <div style={styles.infoGrid}>
              <InfoItem
                icon="🏫"
                label="Établissement"
                value={nomEtablissement}
              />

              <InfoItem
                icon="💼"
                label="Activité"
                value={
                  etablissement?.type_activite ||
                  "Non renseignée"
                }
              />

              <InfoItem
                icon="📍"
                label="Ville"
                value={
                  etablissement?.ville ||
                  "Non renseignée"
                }
              />

              <InfoItem
                icon="📞"
                label="Téléphone"
                value={
                  etablissement?.telephone ||
                  "Non renseigné"
                }
              />

              <InfoItem
                icon="✉️"
                label="E-mail"
                value={
                  etablissement?.email ||
                  "Non renseigné"
                }
              />

              <InfoItem
                icon="👤"
                label="Responsable"
                value={
                  etablissement?.responsable ||
                  "Non renseigné"
                }
              />
            </div>
          </section>
        </>
      )}

      {/* ======================================================
          ABONNEMENT
      ====================================================== */}

      {activeSection === "abonnement" && (
        <section style={styles.section}>
          <div style={styles.sectionHeader}>
            <div>
              <div style={styles.sectionEyebrow}>
                ABONNEMENT
              </div>

              <h2 style={styles.sectionTitle}>
                Mon abonnement
              </h2>
            </div>
          </div>

          {!abonnement ? (
            <div style={styles.empty}>
              <div style={styles.emptyIcon}>
                📦
              </div>

              <h3 style={styles.emptyTitle}>
                Aucun abonnement trouvé
              </h3>

              <p style={styles.emptyText}>
                Aucun abonnement n'est actuellement
                associé à cet établissement.
              </p>
            </div>
          ) : (
            <div style={styles.subscriptionCard}>
              <div style={styles.subscriptionTop}>
                <div>
                  <div style={styles.subscriptionLabel}>
                    FORMULE ACTUELLE
                  </div>

                  <h3
                    style={
                      styles.subscriptionTitle
                    }
                  >
                    {abonnement.formule ||
                      "Abonnement"}
                  </h3>
                </div>

                <div
                  style={{
                    ...styles.status,
                    ...getStatutStyle(
                      abonnement.statut,
                    ),
                  }}
                >
                  {getStatutLabel(
                    abonnement.statut,
                  )}
                </div>
              </div>

              <div style={styles.subscriptionPrice}>
                {formatMontant(
                  abonnement.montant,
                  abonnement.devise,
                )}
              </div>

              <div style={styles.subscriptionGrid}>
                <InfoItem
                  icon="📅"
                  label="Début"
                  value={formatDate(
                    abonnement.date_debut,
                  )}
                />

                <InfoItem
                  icon="🏁"
                  label="Expiration"
                  value={formatDate(
                    abonnement.date_expiration,
                  )}
                />

                <InfoItem
                  icon="⏳"
                  label="Durée"
                  value={`${abonnement.duree_mois || 1} mois`}
                />

                <InfoItem
                  icon="🔄"
                  label="Renouvellement"
                  value={
                    abonnement.renouvellement_auto
                      ? "Automatique"
                      : "Manuel"
                  }
                />
              </div>

              <div style={styles.remainingBox}>
                <div>
                  <strong>
                    {joursRestants}
                  </strong>{" "}
                  jour
                  {joursRestants !== 1
                    ? "s"
                    : ""}{" "}
                  restant
                  {joursRestants !== 1
                    ? "s"
                    : ""}
                </div>

                <div
                  style={styles.remainingBar}
                >
                  <div
                    style={{
                      ...styles.remainingProgress,
                      width: `${Math.min(
                        100,
                        Math.max(
                          4,
                          (joursRestants /
                            Math.max(
                              1,
                              (abonnement.duree_mois ||
                                1) *
                                30,
                            )) *
                            100,
                        ),
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ======================================================
          PAIEMENTS
      ====================================================== */}

      {activeSection === "paiements" && (
        <section style={styles.section}>
          <div style={styles.sectionHeader}>
            <div>
              <div style={styles.sectionEyebrow}>
                PAIEMENTS
              </div>

              <h2 style={styles.sectionTitle}>
                Mes derniers paiements
              </h2>
            </div>
          </div>

          {paiements.length === 0 ? (
            <div style={styles.empty}>
              <div style={styles.emptyIcon}>
                🧾
              </div>

              <h3 style={styles.emptyTitle}>
                Aucun paiement
              </h3>

              <p style={styles.emptyText}>
                Aucun paiement ou demande de paiement
                n'a encore été enregistré.
              </p>
            </div>
          ) : (
            <div style={styles.paymentList}>
              {paiements.map((paiement) => (
                <div
                  key={paiement.id}
                  style={styles.paymentCard}
                >
                  <div
                    style={styles.paymentIcon}
                  >
                    🧾
                  </div>

                  <div
                    style={
                      styles.paymentMain
                    }
                  >
                    <div
                      style={
                        styles.paymentReference
                      }
                    >
                      {paiement.reference}
                    </div>

                    <div
                      style={
                        styles.paymentDetails
                      }
                    >
                      <span>
                        📦 {paiement.formule}
                      </span>

                      <span>
                        💳{" "}
                        {
                          paiement.moyen_paiement
                        }
                      </span>

                      <span>
                        📅{" "}
                        {formatDate(
                          paiement.date_demande,
                        )}
                      </span>
                    </div>
                  </div>

                  <div
                    style={
                      styles.paymentRight
                    }
                  >
                    <strong>
                      {formatMontant(
                        paiement.montant,
                        paiement.devise,
                      )}
                    </strong>

                    <span
                      style={{
                        ...styles.status,
                        ...getStatutStyle(
                          paiement.statut,
                        ),
                      }}
                    >
                      {getStatutLabel(
                        paiement.statut,
                      )}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ======================================================
          FOOTER
      ====================================================== */}

      <div style={styles.footer}>
        <div>
          <strong>
            JM GESTION
          </strong>

          <span>
            {" "}
            — Votre plateforme de gestion
          </span>
        </div>

        <div style={styles.footerSecure}>
          🔐 Espace sécurisé
        </div>
      </div>
    </div>
  )
}

// ============================================================
// QUICK CARD
// ============================================================

function QuickCard({
  icon,
  title,
  description,
  onClick,
}: {
  icon: string
  title: string
  description: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={styles.quickCard}
    >
      <div style={styles.quickIcon}>
        {icon}
      </div>

      <div style={styles.quickContent}>
        <h3 style={styles.quickTitle}>
          {title}
        </h3>

        <p style={styles.quickDescription}>
          {description}
        </p>
      </div>

      <span style={styles.quickArrow}>
        →
      </span>
    </button>
  )
}

// ============================================================
// SUMMARY CARD
// ============================================================

function SummaryCard({
  icon,
  label,
  value,
}: {
  icon: string
  label: string
  value: string
}) {
  return (
    <div style={styles.summaryCard}>
      <div style={styles.summaryIcon}>
        {icon}
      </div>

      <div>
        <div style={styles.summaryLabel}>
          {label}
        </div>

        <div style={styles.summaryValue}>
          {value}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// INFO ITEM
// ============================================================

function InfoItem({
  icon,
  label,
  value,
}: {
  icon: string
  label: string
  value: string
}) {
  return (
    <div style={styles.infoItem}>
      <div style={styles.infoIcon}>
        {icon}
      </div>

      <div style={styles.infoContent}>
        <div style={styles.infoLabel}>
          {label}
        </div>

        <div style={styles.infoValue}>
          {value}
        </div>
      </div>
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
    padding: "24px",
    background:
      "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
    boxSizing: "border-box",
  },

  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "20px",
    padding: "25px",
    marginBottom: "20px",
    borderRadius: "22px",
    background:
      "linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)",
    color: "#ffffff",
    boxShadow:
      "0 14px 35px rgba(15, 23, 42, 0.18)",
  },

  headerLeft: {
    display: "flex",
    alignItems: "flex-start",
    gap: "18px",
    minWidth: 0,
  },

  backButton: {
    border:
      "1px solid rgba(255,255,255,0.25)",
    background:
      "rgba(255,255,255,0.10)",
    color: "#ffffff",
    borderRadius: "11px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  headerIdentity: {
    display: "flex",
    alignItems: "center",
    gap: "15px",
  },

  logo: {
    width: "64px",
    height: "64px",
    borderRadius: "18px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background:
      "rgba(255,255,255,0.14)",
    border:
      "1px solid rgba(255,255,255,0.18)",
    fontSize: "22px",
    fontWeight: 900,
    flexShrink: 0,
    overflow: "hidden",
  },

  logoImage: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
  },

  eyebrow: {
    fontSize: "11px",
    letterSpacing: "1.7px",
    fontWeight: 800,
    opacity: 0.7,
    marginBottom: "5px",
  },

  headerTitle: {
    margin: 0,
    fontSize: "28px",
    lineHeight: 1.2,
  },

  headerSubtitle: {
    margin: "7px 0 0",
    color:
      "rgba(255,255,255,0.75)",
    fontSize: "13px",
  },

  headerBadge: {
    padding: "9px 13px",
    borderRadius: "999px",
    background:
      "rgba(255,255,255,0.12)",
    border:
      "1px solid rgba(255,255,255,0.18)",
    fontSize: "12px",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  errorBox: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    padding: "14px 16px",
    marginBottom: "18px",
    borderRadius: "14px",
    background: "#fff7ed",
    border: "1px solid #fed7aa",
    color: "#9a3412",
  },

  errorIcon: {
    fontSize: "20px",
  },

  errorText: {
    margin: "4px 0 0",
    fontSize: "13px",
    lineHeight: 1.5,
  },

  navigation: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    padding: "8px",
    marginBottom: "20px",
    background: "#ffffff",
    border:
      "1px solid #e2e8f0",
    borderRadius: "15px",
    boxShadow:
      "0 5px 18px rgba(15,23,42,0.05)",
  },

  navButton: {
    border: "none",
    background: "transparent",
    color: "#64748b",
    padding: "10px 15px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: "12px",
  },

  navButtonActive: {
    background: "#1d4ed8",
    color: "#ffffff",
  },

  welcomeCard: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "20px",
    padding: "26px",
    marginBottom: "20px",
    borderRadius: "20px",
    background: "#ffffff",
    border:
      "1px solid #e2e8f0",
    boxShadow:
      "0 7px 22px rgba(15,23,42,0.06)",
  },

  welcomeLabel: {
    color: "#2563eb",
    fontSize: "11px",
    fontWeight: 900,
    letterSpacing: "1.5px",
  },

  welcomeTitle: {
    margin: "6px 0 8px",
    fontSize: "25px",
    color: "#0f172a",
  },

  welcomeText: {
    margin: 0,
    maxWidth: "700px",
    color: "#64748b",
    lineHeight: 1.6,
    fontSize: "14px",
  },

  welcomeIcon: {
    width: "78px",
    height: "78px",
    borderRadius: "24px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#eff6ff",
    fontSize: "38px",
    flexShrink: 0,
  },

  quickGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(4, minmax(0, 1fr))",
    gap: "14px",
    marginBottom: "20px",
  },

  quickCard: {
    position: "relative",
    display: "flex",
    alignItems: "flex-start",
    gap: "13px",
    textAlign: "left",
    padding: "18px",
    background: "#ffffff",
    border:
      "1px solid #e2e8f0",
    borderRadius: "17px",
    cursor: "pointer",
    boxShadow:
      "0 5px 18px rgba(15,23,42,0.05)",
  },

  quickIcon: {
    width: "45px",
    height: "45px",
    borderRadius: "13px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#eff6ff",
    fontSize: "20px",
    flexShrink: 0,
  },

  quickContent: {
    minWidth: 0,
    paddingRight: "15px",
  },

  quickTitle: {
    margin: 0,
    color: "#0f172a",
    fontSize: "14px",
  },

  quickDescription: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "11px",
    lineHeight: 1.5,
  },

  quickArrow: {
    position: "absolute",
    right: "12px",
    bottom: "12px",
    color: "#2563eb",
    fontWeight: 900,
  },

  section: {
    padding: "22px",
    marginBottom: "20px",
    background: "#ffffff",
    border:
      "1px solid #e2e8f0",
    borderRadius: "20px",
    boxShadow:
      "0 7px 22px rgba(15,23,42,0.05)",
  },

  sectionHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "18px",
  },

  sectionEyebrow: {
    color: "#2563eb",
    fontSize: "10px",
    fontWeight: 900,
    letterSpacing: "1.5px",
  },

  sectionTitle: {
    margin: "5px 0 0",
    color: "#0f172a",
    fontSize: "21px",
  },

  summaryGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(4, minmax(0, 1fr))",
    gap: "12px",
  },

  summaryCard: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "16px",
    border:
      "1px solid #e2e8f0",
    borderRadius: "15px",
    background: "#f8fafc",
  },

  summaryIcon: {
    width: "42px",
    height: "42px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "12px",
    background: "#ffffff",
    fontSize: "19px",
    flexShrink: 0,
  },

  summaryLabel: {
    color: "#64748b",
    fontSize: "11px",
    fontWeight: 700,
  },

  summaryValue: {
    marginTop: "3px",
    color: "#0f172a",
    fontSize: "16px",
    fontWeight: 900,
  },

  infoGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(3, minmax(0, 1fr))",
    gap: "12px",
  },

  infoItem: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    minWidth: 0,
    padding: "14px",
    border:
      "1px solid #e2e8f0",
    borderRadius: "14px",
    background: "#ffffff",
  },

  infoIcon: {
    width: "40px",
    height: "40px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "11px",
    background: "#eff6ff",
    fontSize: "17px",
    flexShrink: 0,
  },

  infoContent: {
    minWidth: 0,
  },

  infoLabel: {
    color: "#94a3b8",
    fontSize: "10px",
    fontWeight: 800,
    textTransform: "uppercase",
    letterSpacing: "0.6px",
  },

  infoValue: {
    marginTop: "4px",
    color: "#334155",
    fontSize: "13px",
    fontWeight: 700,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },

  subscriptionCard: {
    padding: "22px",
    borderRadius: "18px",
    background:
      "linear-gradient(135deg, #eff6ff 0%, #ffffff 70%)",
    border:
      "1px solid #bfdbfe",
  },

  subscriptionTop: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: "15px",
  },

  subscriptionLabel: {
    color: "#2563eb",
    fontSize: "10px",
    fontWeight: 900,
    letterSpacing: "1.4px",
  },

  subscriptionTitle: {
    margin: "5px 0 0",
    color: "#0f172a",
    fontSize: "25px",
  },

  status: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "6px 10px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: 900,
    whiteSpace: "nowrap",
  },

  statusGreen: {
    background: "#dcfce7",
    color: "#15803d",
  },

  statusOrange: {
    background: "#ffedd5",
    color: "#c2410c",
  },

  statusRed: {
    background: "#fee2e2",
    color: "#b91c1c",
  },

  statusGray: {
    background: "#f1f5f9",
    color: "#475569",
  },

  subscriptionPrice: {
    marginTop: "18px",
    color: "#1d4ed8",
    fontSize: "29px",
    fontWeight: 900,
  },

  subscriptionGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(4, minmax(0, 1fr))",
    gap: "10px",
    marginTop: "20px",
  },

  remainingBox: {
    marginTop: "20px",
    padding: "15px",
    borderRadius: "13px",
    background: "#ffffff",
    border:
      "1px solid #dbeafe",
    color: "#334155",
    fontSize: "13px",
  },

  remainingBar: {
    height: "8px",
    marginTop: "10px",
    overflow: "hidden",
    borderRadius: "999px",
    background: "#e2e8f0",
  },

  remainingProgress: {
    height: "100%",
    borderRadius: "999px",
    background: "#2563eb",
  },

  paymentList: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },

  paymentCard: {
    display: "flex",
    alignItems: "center",
    gap: "13px",
    padding: "15px",
    border:
      "1px solid #e2e8f0",
    borderRadius: "15px",
    background: "#ffffff",
  },

  paymentIcon: {
    width: "43px",
    height: "43px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "12px",
    background: "#f8fafc",
    fontSize: "18px",
    flexShrink: 0,
  },

  paymentMain: {
    flex: 1,
    minWidth: 0,
  },

  paymentReference: {
    color: "#0f172a",
    fontSize: "13px",
    fontWeight: 900,
  },

  paymentDetails: {
    display: "flex",
    flexWrap: "wrap",
    gap: "9px",
    marginTop: "5px",
    color: "#64748b",
    fontSize: "10px",
  },

  paymentRight: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: "6px",
    color: "#0f172a",
    fontSize: "13px",
    whiteSpace: "nowrap",
  },

  empty: {
    padding: "55px 20px",
    textAlign: "center",
    borderRadius: "17px",
    background: "#f8fafc",
    border:
      "1px dashed #cbd5e1",
  },

  emptyIcon: {
    fontSize: "40px",
    marginBottom: "10px",
  },

  emptyTitle: {
    margin: 0,
    color: "#0f172a",
  },

  emptyText: {
    maxWidth: "500px",
    margin: "8px auto 0",
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.6,
  },

  footer: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "15px",
    padding: "18px 4px 5px",
    color: "#94a3b8",
    fontSize: "11px",
  },

  footerSecure: {
    fontWeight: 700,
  },

  loading: {
    minHeight: "70vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
  },

  loadingIcon: {
    fontSize: "40px",
    animation: "jm-espace-client-spin 1s linear infinite",
  },

  loadingTitle: {
    margin: "15px 0 5px",
    color: "#0f172a",
  },

  loadingText: {
    margin: 0,
    color: "#64748b",
    fontSize: "13px",
  },
}

// ============================================================
// ANIMATION
// ============================================================

if (
  typeof document !== "undefined" &&
  !document.getElementById(
    "jm-espace-client-animation",
  )
) {
  const style =
    document.createElement("style")

  style.id =
    "jm-espace-client-animation"

  style.textContent = `
    @keyframes jm-espace-client-spin {
      from {
        transform: rotate(0deg);
      }

      to {
        transform: rotate(360deg);
      }
    }

    @media (max-width: 1100px) {
      .jm-espace-client-page {
        padding: 16px;
      }
    }
  `

  document.head.appendChild(style)
}