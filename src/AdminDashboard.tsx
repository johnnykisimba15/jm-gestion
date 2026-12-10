
import { useCallback, useEffect, useMemo, useState } from "react"
import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type AdminStats = {
  etablissements: number
  utilisateurs: number
  abonnements_actifs: number
  paiements: number
  expirations_proches: number
}

type ClientRow = {
  id: string
  nom: string | null
  type_activite: string | null
  ville: string | null
  telephone: string | null
  responsable_nom: string | null
  email: string | null
}

type SubscriptionRow = {
  establishment_id: string
  formule: string | null
  statut: string | null
  date_expiration: string | null
  created_at?: string | null
}

type ClientFilter = "tous" | "actifs" | "essai" | "expires"

// ============================================================
// CONSTANTES
// ============================================================

const EMPTY_STATS: AdminStats = {
  etablissements: 0,
  utilisateurs: 0,
  abonnements_actifs: 0,
  paiements: 0,
  expirations_proches: 0,
}

const LOGO_SRC = "/jm-digital-logo.png"

// ============================================================
// OUTILS
// ============================================================

function normalizeActivity(value?: string | null) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
}

function isSchoolActivity(value?: string | null) {
  const activity = normalizeActivity(value)

  return (
    activity.includes("ecole") ||
    activity.includes("école") ||
    activity.includes("school") ||
    activity.includes("scolaire") ||
    activity.includes("enseignement")
  )
}

function getBrand(value?: string | null) {
  return isSchoolActivity(value) ? "JM SCHOOL" : "JM GESTION"
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("fr-FR").format(value)
}

function formatDate(value?: string | null) {
  if (!value) return "Non définie"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return String(value)

  return date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
}

function normalizePhoneForWhatsApp(value?: string | null) {
  let digits = String(value ?? "").replace(/\D/g, "")

  if (!digits) return ""

  if (digits.startsWith("00")) {
    digits = digits.slice(2)
  }

  if (digits.startsWith("0")) {
    digits = `243${digits.slice(1)}`
  }

  return digits
}

// ============================================================
// ABONNEMENTS
// ============================================================

function getSubscriptionLabel(subscription?: SubscriptionRow) {
  if (!subscription) return "Aucun abonnement"

  const status = String(subscription.statut ?? "").toLowerCase()

  if (status.includes("essai") || status.includes("trial")) {
    return "Essai gratuit"
  }

  if (
    status.includes("expire") ||
    status.includes("inactif") ||
    status.includes("suspend")
  ) {
    return "Expiré"
  }

  if (status.includes("actif") || status.includes("valide")) {
    return subscription.formule
      ? `Actif · ${subscription.formule}`
      : "Actif"
  }

  return subscription.formule || "Non configuré"
}

function getSubscriptionCategory(
  subscription?: SubscriptionRow,
): ClientFilter | "aucun" {
  if (!subscription) return "aucun"

  const status = String(subscription.statut ?? "").toLowerCase()

  if (status.includes("essai") || status.includes("trial")) {
    return "essai"
  }

  if (
    status.includes("expire") ||
    status.includes("inactif") ||
    status.includes("suspend")
  ) {
    return "expires"
  }

  if (status.includes("actif") || status.includes("valide")) {
    return "actifs"
  }

  return "aucun"
}

function getTrialDaysRemaining(subscription?: SubscriptionRow) {
  if (!subscription?.date_expiration) return null

  const status = String(subscription.statut ?? "").toLowerCase()

  if (!status.includes("essai") && !status.includes("trial")) {
    return null
  }

  const expiration = new Date(subscription.date_expiration)

  if (Number.isNaN(expiration.getTime())) return null

  return Math.max(
    0,
    Math.ceil(
      (expiration.getTime() - Date.now()) / 86400000,
    ),
  )
}

// ============================================================
// COMMUNICATION WHATSAPP
// ============================================================

function buildWhatsappMessage(
  client: ClientRow,
  subscription?: SubscriptionRow,
) {
  const brand = getBrand(client.type_activite)
  const recipient = client.responsable_nom?.trim() || "Client"
  const establishment = client.nom?.trim() || "votre établissement"

  const days = getTrialDaysRemaining(subscription)

  const expiration = subscription?.date_expiration
    ? formatDate(subscription.date_expiration)
    : null

  const trialText =
    days !== null && expiration
      ? `Il vous reste ${days} jour${days > 1 ? "s" : ""} d’essai gratuit, jusqu’au ${expiration}.`
      : "Nous souhaitons également savoir où vous en êtes avec votre abonnement."

  return `Bonjour ${recipient},

Nous espérons que votre découverte de ${brand} avec ${establishment} se passe bien.

Comment trouvez-vous l’utilisation de la plateforme ? Rencontrez-vous une difficulté ou avez-vous besoin d’un accompagnement sur une fonctionnalité ? Vous pouvez nous répondre directement.

${trialText}

Votre avis nous aide à améliorer la plateforme et à mieux vous accompagner.

Si vous souhaitez poursuivre avec ${brand}, notre équipe peut également vous accompagner pour préparer votre activation sans interruption.

JM DIGITAL — ${brand}
Assistance : répondez directement à ce message.`
}

function openWhatsApp(
  client: ClientRow,
  subscription?: SubscriptionRow,
) {
  const phone = normalizePhoneForWhatsApp(client.telephone)

  if (!phone) {
    window.alert(
      "Aucun numéro de téléphone valide n’est renseigné pour ce client.",
    )
    return
  }

  const message = buildWhatsappMessage(client, subscription)
  const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`

  window.open(url, "_blank", "noopener,noreferrer")
}

// ============================================================
// COMPOSANTS
// ============================================================

function StatCard({
  label,
  value,
  description,
  icon,
  variant = "",
  onClick,
}: {
  label: string
  value: number
  description: string
  icon: string
  variant?: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={`admin-stat-card ${variant}`}
      onClick={onClick}
      aria-label={`${label} : ${formatNumber(value)}. Ouvrir le module correspondant.`}
      title={`Ouvrir : ${label}`}
    >
      <div className="admin-stat-top">
        <span className="admin-stat-icon">{icon}</span>
        <span className="admin-stat-indicator">●</span>
      </div>

      <div className="admin-stat-label">{label}</div>

      <div className="admin-stat-value">
        {formatNumber(value)}
      </div>

      <div className="admin-stat-description">
        {description}
      </div>

      <div className="admin-stat-action">
        Voir les détails <span>→</span>
      </div>
    </button>
  )
}

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string
  title: string
  description?: string
}) {
  return (
    <div>
      <div className="admin-eyebrow">{eyebrow}</div>

      <h2 className="admin-section-title">{title}</h2>

      {description && (
        <p className="admin-section-description">
          {description}
        </p>
      )}
    </div>
  )
}

// ============================================================
// TABLEAU DE BORD ADMINISTRATEUR
// ============================================================

export default function AdminDashboard({
  onNavigate,
}: {
  onNavigate: (page: string) => void
}) {
  const [stats, setStats] = useState<AdminStats>(EMPTY_STATS)
  const [clients, setClients] = useState<ClientRow[]>([])
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([])
  const [loading, setLoading] = useState(true)
  const [clientsLoading, setClientsLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<ClientFilter>("tous")
  const [showCommunication, setShowCommunication] = useState(false)

  // ==========================================================
  // CHARGEMENT DES STATISTIQUES
  // ==========================================================

  const loadStats = useCallback(async () => {
    const { data, error: rpcError } = await supabase.rpc(
      "dashboard_admin_stats",
    )

    if (rpcError) {
      console.error("Erreur dashboard admin :", rpcError)

      setError((previous) =>
        previous
          ? `${previous} | Statistiques : ${rpcError.message}`
          : `Statistiques : ${rpcError.message}`,
      )

      return
    }

    const rawRow = Array.isArray(data) ? data[0] : data
    const row = (rawRow ?? {}) as Partial<AdminStats>

    setStats({
      etablissements: Number(row.etablissements ?? 0),
      utilisateurs: Number(row.utilisateurs ?? 0),
      abonnements_actifs: Number(row.abonnements_actifs ?? 0),
      paiements: Number(row.paiements ?? 0),
      expirations_proches: Number(row.expirations_proches ?? 0),
    })
  }, [])

  // ==========================================================
  // CHARGEMENT DES CLIENTS ET ABONNEMENTS
  // ==========================================================

  const loadClients = useCallback(async () => {
    setClientsLoading(true)

    try {
      const { data, error: establishmentError } = await supabase
        .from("etablissements")
        .select(
          "id, nom, type_activite, ville, telephone, responsable_nom, email",
        )
        .order("nom", { ascending: true })

      if (establishmentError) {
        throw establishmentError
      }

      const rows = (data ?? []) as ClientRow[]

      setClients(rows)

      const ids = rows.map((row) => row.id)

      if (!ids.length) {
        setSubscriptions([])
        return
      }

      const { data: subscriptionData, error: subscriptionError } =
        await supabase
          .from("abonnements")
          .select(
            "establishment_id, formule, statut, date_expiration, created_at",
          )
          .in("establishment_id", ids)
          .order("created_at", { ascending: false })

      if (subscriptionError) {
        console.error(
          "Erreur chargement abonnements :",
          subscriptionError,
        )

        setSubscriptions([])

        setError((previous) =>
          previous
            ? `${previous} | Abonnements : ${subscriptionError.message}`
            : `Abonnements : ${subscriptionError.message}`,
        )

        return
      }

      setSubscriptions(
        (subscriptionData ?? []) as SubscriptionRow[],
      )
    } catch (err) {
      console.error("Erreur chargement clients :", err)

      setError((previous) => {
        const message =
          err instanceof Error
            ? err.message
            : "Impossible de charger les clients."

        return previous
          ? `${previous} | Clients : ${message}`
          : `Clients : ${message}`
      })

      setClients([])
      setSubscriptions([])
    } finally {
      setClientsLoading(false)
    }
  }, [])

  // ==========================================================
  // ACTUALISATION GÉNÉRALE
  // ==========================================================

  const refresh = useCallback(async () => {
    setLoading(true)
    setError("")

    try {
      await Promise.all([
        loadStats(),
        loadClients(),
      ])
    } finally {
      setLoading(false)
    }
  }, [loadStats, loadClients])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // ==========================================================
  // DERNIER ABONNEMENT DE CHAQUE ÉTABLISSEMENT
  // ==========================================================

  const subscriptionByEstablishment = useMemo(() => {
    const map = new Map<string, SubscriptionRow>()

    for (const subscription of subscriptions) {
      if (!map.has(subscription.establishment_id)) {
        map.set(subscription.establishment_id, subscription)
      }
    }

    return map
  }, [subscriptions])

  // ==========================================================
  // RECHERCHE ET FILTRES
  // ==========================================================

  const filteredClients = useMemo(() => {
    const query = search.trim().toLowerCase()

    return clients.filter((client) => {
      const subscription =
        subscriptionByEstablishment.get(client.id)

      const searchableText = [
        client.nom,
        client.responsable_nom,
        client.email,
        client.telephone,
        client.ville,
        client.type_activite,
      ]
        .map((value) => value ?? "")
        .join(" ")
        .toLowerCase()

      const matchesSearch =
        !query || searchableText.includes(query)

      const category =
        getSubscriptionCategory(subscription)

      const matchesFilter =
        filter === "tous" || category === filter

      return matchesSearch && matchesFilter
    })
  }, [
    clients,
    filter,
    search,
    subscriptionByEstablishment,
  ])

  const clientsWithPhone = useMemo(
    () =>
      clients.filter((client) =>
        Boolean(normalizePhoneForWhatsApp(client.telephone)),
      ).length,
    [clients],
  )

  // ==========================================================
  // AFFICHAGE
  // ==========================================================

  return (
    <div className="jm-admin-dashboard">
      <style>{adminCss}</style>

      <header className="admin-hero">
        <div className="admin-hero-inner">
          <div className="admin-brand">
            <div className="admin-logo-frame">
              <img
                src={LOGO_SRC}
                alt="JM DIGITAL"
                onError={(event) => {
                  event.currentTarget.style.display = "none"
                }}
              />

              <span>JM</span>
            </div>

            <div>
              <div className="admin-brand-eyebrow">
                JM DIGITAL · CONCEPTEUR
              </div>

              <h1>Tableau de bord</h1>

              <p>
                Centre de pilotage de votre plateforme
              </p>
            </div>
          </div>

          <div className="admin-profile">
            <span className="admin-profile-dot" />

            <div>
              <strong>SUPER ADMIN</strong>
              <small>Accès concepteur</small>
            </div>
          </div>
        </div>
      </header>

      <main className="admin-content">
        <section className="admin-toolbar">
          <SectionHeading
            eyebrow="ESPACE CONCEPTEUR"
            title="Vue d’ensemble"
            description="Suivez l’activité globale de vos établissements et de vos abonnements."
          />

          <button
            type="button"
            className="admin-refresh-button"
            onClick={() => void refresh()}
            disabled={loading}
          >
            <span className={loading ? "admin-spin" : ""}>
              ↻
            </span>

            {loading
              ? "Actualisation…"
              : "Actualiser les données"}
          </button>
        </section>

        {error && (
          <div className="admin-error" role="alert">
            <strong>Attention</strong>

            <span>{error}</span>

            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Fermer le message d'erreur"
            >
              Fermer
            </button>
          </div>
        )}

        <section className="admin-stats-grid">
          <StatCard
            label="Établissements"
            value={stats.etablissements}
            description="Clients enregistrés"
            icon="01"
            onClick={() => onNavigate("admin-etablissements")}
          />

          <StatCard
            label="Utilisateurs"
            value={stats.utilisateurs}
            description="Comptes rattachés"
            icon="02"
            onClick={() => onNavigate("admin-clients")}
          />

          <StatCard
            label="Abonnements actifs"
            value={stats.abonnements_actifs}
            description="Abonnements en cours"
            icon="03"
            variant="stat-red"
            onClick={() => onNavigate("admin-abonnements")}
          />

          <StatCard
            label="Paiements validés"
            value={stats.paiements}
            description="Demandes confirmées"
            icon="04"
            onClick={() => onNavigate("admin-paiements")}
          />

          <StatCard
            label="Expirations proches"
            value={stats.expirations_proches}
            description="Dans les 30 prochains jours"
            icon="05"
            variant="stat-warning"
            onClick={() => onNavigate("admin-abonnements")}
          />
        </section>

        <section className="admin-communication-hero">
          <div className="admin-communication-content">
            <div className="admin-communication-eyebrow">
              RELATION CLIENT · ASSISTANCE
            </div>

            <h2>Restez proche de vos clients</h2>

            <p>
              Contactez les établissements, prenez leurs avis,
              accompagnez leurs équipes et suivez leur expérience
              sur JM GESTION et JM SCHOOL.
            </p>

            <div className="admin-communication-points">
              <span>✓ Messages personnalisés</span>
              <span>✓ Suivi des essais gratuits</span>
              <span>✓ Assistance directe</span>
            </div>
          </div>

          <button
            type="button"
            className="admin-whatsapp-main"
            onClick={() =>
              setShowCommunication((value) => !value)
            }
            aria-expanded={showCommunication}
          >
            <span className="admin-whatsapp-symbol">◉</span>

            {showCommunication
              ? "Masquer les clients"
              : "Ouvrir la communication"}

            <span className="admin-button-arrow">→</span>
          </button>
        </section>

        {showCommunication && (
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <SectionHeading
                eyebrow="CENTRE DE COMMUNICATION"
                title="Vos établissements"
                description="Sélectionnez un client pour préparer un message WhatsApp personnalisé."
              />

              <div className="admin-client-counter">
                <strong>
                  {formatNumber(filteredClients.length)}
                </strong>

                <span>clients affichés</span>
              </div>
            </div>

            <div className="admin-client-summary">
              <span>
                <strong>
                  {formatNumber(clients.length)}
                </strong>{" "}
                établissements enregistrés
              </span>

              <span>
                <strong>
                  {formatNumber(clientsWithPhone)}
                </strong>{" "}
                numéros WhatsApp disponibles
              </span>
            </div>

            <div className="admin-filters">
              <div className="admin-search">
                <span>⌕</span>

                <input
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="Rechercher un client, une ville, un téléphone…"
                  aria-label="Rechercher un client"
                />

                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Effacer la recherche"
                  >
                    ×
                  </button>
                )}
              </div>

              <div className="admin-filter-buttons">
                {(
                  [
                    ["tous", "Tous"],
                    ["actifs", "Actifs"],
                    ["essai", "Essai gratuit"],
                    ["expires", "Expirés"],
                  ] as [ClientFilter, string][]
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={
                      filter === value ? "selected" : ""
                    }
                    onClick={() => setFilter(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {clientsLoading ? (
              <div className="admin-empty">
                <span className="admin-loader" />
                Chargement des établissements…
              </div>
            ) : filteredClients.length === 0 ? (
              <div className="admin-empty">
                <strong>Aucun résultat</strong>

                <span>
                  Aucun établissement ne correspond à votre recherche.
                </span>
              </div>
            ) : (
              <div className="admin-clients-list">
                {filteredClients.map((client) => {
                  const subscription =
                    subscriptionByEstablishment.get(client.id)

                  const phone =
                    normalizePhoneForWhatsApp(client.telephone)

                  const trialDays =
                    getTrialDaysRemaining(subscription)

                  const category =
                    getSubscriptionCategory(subscription)

                  return (
                    <article
                      className="admin-client-card"
                      key={client.id}
                    >
                      <div className="admin-client-identity">
                        <div className="admin-client-avatar">
                          {(client.nom || "J")
                            .trim()
                            .slice(0, 1)
                            .toUpperCase()}
                        </div>

                        <div className="admin-client-info">
                          <strong>
                            {client.nom ||
                              "Établissement sans nom"}
                          </strong>

                          <span>
                            {client.responsable_nom ||
                              "Responsable non renseigné"}
                          </span>

                          <small>
                            {client.type_activite ||
                              "Activité non renseignée"}

                            {client.ville
                              ? ` · ${client.ville}`
                              : ""}
                          </small>

                          {client.email && (
                            <small className="admin-client-email">
                              {client.email}
                            </small>
                          )}
                        </div>
                      </div>

                      <div className="admin-client-subscription">
                        <span className="admin-mini-label">
                          ABONNEMENT
                        </span>

                        <strong>
                          {getSubscriptionLabel(subscription)}
                        </strong>

                        <span
                          className={`admin-status status-${category}`}
                        >
                          {category === "actifs"
                            ? "ACTIF"
                            : category === "essai"
                              ? "PÉRIODE D’ESSAI"
                              : category === "expires"
                                ? "EXPIRÉ"
                                : "NON CONFIGURÉ"}
                        </span>

                        {trialDays !== null && (
                          <small>
                            {trialDays} jour
                            {trialDays > 1 ? "s" : ""} restant
                            {trialDays > 1 ? "s" : ""}
                          </small>
                        )}

                        {subscription?.date_expiration && (
                          <small>
                            Expiration :{" "}
                            {formatDate(subscription.date_expiration)}
                          </small>
                        )}
                      </div>

                      <div className="admin-client-contact">
                        <span>
                          {client.telephone ||
                            "Téléphone non renseigné"}
                        </span>

                        <button
                          type="button"
                          disabled={!phone}
                          onClick={() =>
                            openWhatsApp(client, subscription)
                          }
                        >
                          <span>◉</span> WhatsApp
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        )}

        <section className="admin-modules-section">
          <div className="admin-modules-heading">
            <SectionHeading
              eyebrow="GESTION DE LA PLATEFORME"
              title="Administration & supervision"
              description="Accédez aux différents espaces de gestion de JM DIGITAL."
            />
          </div>

          <div className="admin-modules-grid">
            <article className="admin-module-card">
              <div className="admin-module-heading">
                <span className="admin-module-icon">01</span>

                <div>
                  <span className="admin-module-eyebrow">
                    GESTION COMMERCIALE
                  </span>

                  <h3>Clients & abonnements</h3>
                </div>
              </div>

              <p>
                Gérez vos clients, leurs établissements,
                les succursales, les contrats et les paiements
                de la plateforme.
              </p>

              <div className="admin-module-links">
                <button
                  type="button"
                  onClick={() => onNavigate("admin-clients")}
                >
                  <span>Clients JM GESTION</span>
                  <b>→</b>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate("admin-etablissements")}
                >
                  <span>Établissements</span>
                  <b>→</b>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate("admin-succursales")}
                >
                  <span>Succursales</span>
                  <b>→</b>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate("admin-abonnements")}
                >
                  <span>Abonnements</span>
                  <b>→</b>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate("admin-paiements")}
                >
                  <span>Paiements</span>
                  <b>→</b>
                </button>
              </div>
            </article>

            <article className="admin-module-card">
              <div className="admin-module-heading">
                <span className="admin-module-icon">02</span>

                <div>
                  <span className="admin-module-eyebrow">
                    GESTION PRODUIT
                  </span>

                  <h3>Configuration & suivi</h3>
                </div>
              </div>

              <p>
                Pilotez les informations publiques,
                les annonces, les versions, les paramètres
                et le suivi des opérations.
              </p>

              <div className="admin-module-links">
                <button
                  type="button"
                  onClick={() => onNavigate("admin-nouveautes")}
                >
                  <span>Nouveautés</span>
                  <b>→</b>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate("admin-annonces")}
                >
                  <span>Annonces</span>
                  <b>→</b>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate("admin-versions")}
                >
                  <span>Versions</span>
                  <b>→</b>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate("admin-audit")}
                >
                  <span>Audit global</span>
                  <b>→</b>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate("admin-parametres")}
                >
                  <span>Paramètres</span>
                  <b>→</b>
                </button>
              </div>
            </article>
          </div>
        </section>

        <section className="admin-notice">
          <div className="admin-notice-logo">JM</div>

          <div>
            <strong>Espace réservé au concepteur</strong>

            <p>
              Cet espace centralise le pilotage de JM DIGITAL,
              JM GESTION et JM SCHOOL : établissements,
              utilisateurs, abonnements, paiements et
              communication client.
            </p>
          </div>
        </section>

        <footer className="admin-footer">
          <strong>JM DIGITAL</strong>
          <span>·</span>
          <span>JM GESTION</span>
          <span>·</span>
          <span>Administration de la plateforme</span>
        </footer>
      </main>
    </div>
  )
}

// ============================================================
// STYLES
// ============================================================

const adminCss = `
  .jm-admin-dashboard {
    --red: #8F1D1D;
    --red-dark: #5F0F0F;
    --red-light: #F4E2E2;
    --black: #111214;
    --muted: #777B84;
    --border: #E8E9ED;

    min-height: 100vh;
    background: #F5F6F8;
    color: #17181B;
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    padding-bottom: 35px;
  }

  .jm-admin-dashboard * {
    box-sizing: border-box;
  }

  .jm-admin-dashboard button,
  .jm-admin-dashboard input {
    font: inherit;
  }

  .jm-admin-dashboard button {
    cursor: pointer;
  }

  .jm-admin-dashboard button:disabled {
    opacity: .5;
    cursor: not-allowed;
  }

  /* EN-TÊTE */

  .admin-hero {
    background:
      radial-gradient(ellipse at 90% 10%, rgba(143,29,29,.32), transparent 38%),
      linear-gradient(120deg, #101114 0%, #191A1E 65%, #300D0D 100%);
    color: white;
    border-bottom: 4px solid var(--red);
    padding: 28px 0;
  }

  .admin-hero-inner {
    width: min(1500px, calc(100% - 48px));
    margin: auto;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 24px;
  }

  .admin-brand {
    display: flex;
    align-items: center;
    gap: 18px;
    min-width: 0;
  }

  .admin-logo-frame {
    position: relative;
    width: 70px;
    height: 70px;
    flex-shrink: 0;
    border-radius: 18px;
    background: white;
    display: grid;
    place-items: center;
    overflow: hidden;
    box-shadow: 0 12px 30px #0005;
  }

  .admin-logo-frame img {
    position: relative;
    z-index: 2;
    width: 84%;
    height: 84%;
    object-fit: contain;
  }

  .admin-logo-frame span {
    position: absolute;
    color: var(--red);
    font-size: 23px;
    font-weight: 950;
  }

  .admin-brand-eyebrow,
  .admin-communication-eyebrow {
    color: #E5AAAA;
    font-size: 10px;
    font-weight: 900;
    letter-spacing: .17em;
    margin-bottom: 7px;
  }

  .admin-brand h1 {
    margin: 0;
    font-size: clamp(25px, 3vw, 38px);
    line-height: 1.1;
    font-weight: 900;
    letter-spacing: -1.2px;
  }

  .admin-brand p {
    color: #C8C8CA;
    font-size: 13px;
    margin: 8px 0 0;
  }

  .admin-profile {
    display: flex;
    align-items: center;
    gap: 11px;
    border: 1px solid #FFFFFF30;
    background: #FFFFFF0C;
    border-radius: 13px;
    padding: 11px 15px;
  }

  .admin-profile-dot {
    width: 9px;
    height: 9px;
    background: #36C98B;
    border-radius: 50%;
    box-shadow: 0 0 0 4px #36C98B20;
  }

  .admin-profile strong {
    display: block;
    font-size: 10px;
    letter-spacing: .1em;
  }

  .admin-profile small {
    display: block;
    color: #AAAAAA;
    font-size: 10px;
    margin-top: 3px;
  }

  /* CONTENU */

  .admin-content {
    width: min(1500px, calc(100% - 48px));
    margin: auto;
    padding-top: 24px;
  }

  .admin-toolbar {
    background: white;
    border: 1px solid var(--border);
    border-radius: 17px;
    padding: 21px 23px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    box-shadow: 0 5px 18px #17181B06;
  }

  .admin-eyebrow {
    color: var(--red);
    font-size: 10px;
    font-weight: 900;
    letter-spacing: .15em;
    margin-bottom: 6px;
  }

  .admin-section-title {
    margin: 0;
    font-size: 22px;
    font-weight: 900;
    letter-spacing: -.5px;
  }

  .admin-section-description {
    margin: 6px 0 0;
    color: var(--muted);
    font-size: 12px;
    line-height: 1.5;
  }

  .admin-refresh-button {
    border: 1px solid #D8B5B5;
    color: var(--red-dark);
    background: #FFFAFA;
    border-radius: 10px;
    padding: 11px 15px;
    font-size: 12px;
    font-weight: 800;
    white-space: nowrap;
    transition: .2s;
  }

  .admin-refresh-button:hover:not(:disabled) {
    background: var(--red);
    border-color: var(--red);
    color: white;
  }

  .admin-refresh-button span {
    display: inline-block;
    margin-right: 7px;
    font-size: 17px;
    vertical-align: -1px;
  }

  .admin-spin {
    animation: adminSpin 1s linear infinite;
  }

  @keyframes adminSpin {
    to { transform: rotate(360deg); }
  }

  /* ERREURS */

  .admin-error {
    margin-top: 13px;
    padding: 13px 15px;
    border: 1px solid #F1C4C7;
    border-left: 4px solid var(--red);
    border-radius: 10px;
    background: #FFF1F2;
    color: var(--red-dark);
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 12px;
  }

  .admin-error button {
    margin-left: auto;
    border: 0;
    background: transparent;
    color: inherit;
    font-weight: 800;
  }

  /* STATISTIQUES */

  .admin-stats-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 13px;
    margin-top: 15px;
  }

  .admin-stat-card {
    appearance: none;
    width: 100%;
    display: block;
    background: white;
    border: 1px solid var(--border);
    border-radius: 15px;
    padding: 17px;
    min-width: 0;
    color: #17181B;
    text-align: left;
    box-shadow: 0 4px 15px #17181B05;
    transition: transform .2s, box-shadow .2s, border-color .2s;
  }

  .admin-stat-card:hover {
    transform: translateY(-3px);
    border-color: #D7A0A0;
    box-shadow: 0 10px 24px #17181B0C;
  }

  .admin-stat-card:focus-visible {
    outline: 3px solid #8F1D1D55;
    outline-offset: 3px;
  }

  .admin-stat-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 17px;
  }

  .admin-stat-icon {
    width: 38px;
    height: 38px;
    display: grid;
    place-items: center;
    border-radius: 11px;
    background: #17181B;
    color: white;
    border-bottom: 3px solid var(--red);
    font-size: 11px;
    font-weight: 900;
  }

  .admin-stat-indicator {
    color: #D8DADD;
    font-size: 10px;
  }

  .stat-red .admin-stat-icon {
    background: var(--red);
    border-color: var(--red-dark);
  }

  .stat-red .admin-stat-indicator {
    color: var(--red);
  }

  .stat-warning .admin-stat-icon {
    background: #8C5B14;
    border-color: #D99A2B;
  }

  .stat-warning .admin-stat-indicator {
    color: #D99A2B;
  }

  .admin-stat-label {
    color: #666A73;
    font-size: 10px;
    font-weight: 850;
    text-transform: uppercase;
    letter-spacing: .055em;
  }

  .admin-stat-value {
    margin-top: 7px;
    font-size: clamp(24px, 2.2vw, 32px);
    font-weight: 950;
    letter-spacing: -1px;
    line-height: 1;
    overflow-wrap: anywhere;
  }

  .admin-stat-description {
    margin-top: 8px;
    color: #999CA3;
    font-size: 10px;
    line-height: 1.4;
  }

  .admin-stat-action {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-top: 13px;
    padding-top: 10px;
    border-top: 1px solid #F0F0F1;
    color: var(--red);
    font-size: 10px;
    font-weight: 850;
  }

  .admin-stat-action span {
    font-size: 15px;
  }

  /* COMMUNICATION */

  .admin-communication-hero {
    margin-top: 15px;
    border-radius: 18px;
    padding: 25px 27px;
    color: white;
    background:
      radial-gradient(ellipse at 90% 20%, #8F1D1D55, transparent 38%),
      linear-gradient(115deg, #111214, #242429 70%, #3B1010);
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 24px;
    box-shadow: 0 10px 25px #11121417;
  }

  .admin-communication-content {
    min-width: 0;
  }

  .admin-communication-hero h2 {
    margin: 0;
    font-size: clamp(20px, 2.4vw, 29px);
    font-weight: 900;
    letter-spacing: -.8px;
  }

  .admin-communication-hero p {
    max-width: 760px;
    color: #D0D0D2;
    font-size: 12px;
    line-height: 1.6;
    margin: 8px 0 0;
  }

  .admin-communication-points {
    display: flex;
    flex-wrap: wrap;
    gap: 9px 18px;
    margin-top: 14px;
    color: #F2DADD;
    font-size: 10px;
    font-weight: 700;
  }

  .admin-whatsapp-main {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 9px;
    border: 0;
    border-radius: 11px;
    background: var(--red);
    color: white;
    padding: 14px 17px;
    font-size: 11px;
    font-weight: 900;
    box-shadow: 0 7px 20px #8F1D1D44;
    transition: .2s;
  }

  .admin-whatsapp-main:hover {
    background: var(--red-dark);
    transform: translateY(-2px);
  }

  .admin-whatsapp-symbol {
    font-size: 17px;
  }

  .admin-button-arrow {
    font-size: 16px;
    margin-left: 3px;
  }

  /* PANNEAU CLIENTS */

  .admin-panel {
    margin-top: 14px;
    background: white;
    border: 1px solid var(--border);
    border-radius: 17px;
    padding: 21px;
    box-shadow: 0 5px 18px #17181B06;
  }

  .admin-panel-heading {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 18px;
  }

  .admin-client-counter {
    background: #17181B;
    color: white;
    border-radius: 11px;
    padding: 9px 13px;
    text-align: center;
    flex-shrink: 0;
  }

  .admin-client-counter strong {
    display: block;
    font-size: 18px;
  }

  .admin-client-counter span {
    display: block;
    color: #C5C5C5;
    font-size: 9px;
  }

  .admin-client-summary {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 25px;
    padding: 12px 0;
    margin-top: 14px;
    border-top: 1px solid #F0F0F1;
    border-bottom: 1px solid #F0F0F1;
    color: #777B84;
    font-size: 11px;
  }

  .admin-client-summary strong {
    color: #17181B;
  }

  /* RECHERCHE */

  .admin-filters {
    margin-top: 15px;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
  }

  .admin-search {
    display: flex;
    align-items: center;
    flex: 1 1 300px;
    min-width: 180px;
    border: 1px solid #E3E4E8;
    border-radius: 10px;
    background: #FAFAFB;
    padding: 0 11px;
  }

  .admin-search > span {
    color: #999999;
    font-size: 21px;
  }

  .admin-search input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: 0;
    background: transparent;
    padding: 12px 10px;
    font-size: 11px;
    color: #17181B;
  }

  .admin-search button {
    border: 0;
    background: transparent;
    color: #777777;
    font-size: 19px;
  }

  .admin-filter-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .admin-filter-buttons button {
    border: 1px solid #E3E4E8;
    background: white;
    color: #60636A;
    border-radius: 9px;
    padding: 9px 12px;
    font-size: 10px;
    font-weight: 800;
  }

  .admin-filter-buttons button.selected {
    background: var(--red);
    color: white;
    border-color: var(--red);
  }

  /* CARTES CLIENTS */

  .admin-clients-list {
    display: grid;
    gap: 9px;
    margin-top: 14px;
  }

  .admin-client-card {
    display: grid;
    grid-template-columns: minmax(230px, 1.6fr) minmax(160px, 1fr) auto;
    align-items: center;
    gap: 17px;
    padding: 14px;
    border: 1px solid #E9EAED;
    border-radius: 13px;
    background: white;
    transition: border-color .2s, box-shadow .2s;
  }

  .admin-client-card:hover {
    border-color: #D7A0A0;
    box-shadow: 0 5px 15px #17181B08;
  }

  .admin-client-identity {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .admin-client-avatar {
    width: 43px;
    height: 43px;
    flex-shrink: 0;
    border-radius: 12px;
    background: #17181B;
    color: white;
    border-bottom: 3px solid var(--red);
    display: grid;
    place-items: center;
    font-size: 16px;
    font-weight: 900;
  }

  .admin-client-info {
    min-width: 0;
  }

  .admin-client-info strong {
    display: block;
    font-size: 12px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .admin-client-info > span {
    display: block;
    margin-top: 4px;
    color: #42454C;
    font-size: 10px;
  }

  .admin-client-info small {
    display: block;
    margin-top: 4px;
    color: #92959C;
    font-size: 9px;
    overflow-wrap: anywhere;
  }

  .admin-client-email {
    color: #A0A2A8 !important;
  }

  /* ABONNEMENT CLIENT */

  .admin-client-subscription {
    min-width: 0;
  }

  .admin-mini-label {
    display: block;
    color: #999CA3;
    font-size: 9px;
    font-weight: 900;
    letter-spacing: .12em;
  }

  .admin-client-subscription > strong {
    display: block;
    margin-top: 5px;
    font-size: 11px;
    overflow-wrap: anywhere;
  }

  .admin-status {
    display: inline-block;
    margin-top: 6px;
    padding: 4px 7px;
    border-radius: 5px;
    font-size: 8px;
    font-weight: 900;
    letter-spacing: .04em;
  }

  .status-actifs {
    background: #F4E2E2;
    color: #5F0F0F;
  }

  .status-essai {
    background: #F4E2E2;
    color: #8F1D1D;
  }

  .status-expires {
    background: #5F0F0F;
    color: #FFFFFF;
  }

  .status-aucun {
    background: #EEEEEE;
    color: #555555;
  }

  .admin-client-subscription small {
    display: block;
    margin-top: 5px;
    color: #858991;
    font-size: 9px;
  }

  /* CONTACT CLIENT */

  .admin-client-contact {
    display: flex;
    align-items: flex-end;
    flex-direction: column;
    gap: 8px;
  }

  .admin-client-contact > span {
    color: #737780;
    font-size: 10px;
    white-space: nowrap;
  }

  .admin-client-contact button {
    border: 0;
    border-radius: 8px;
    padding: 9px 12px;
    background: #17181B;
    color: white;
    font-size: 10px;
    font-weight: 850;
    white-space: nowrap;
    transition: .2s;
  }

  .admin-client-contact button:hover:not(:disabled) {
    background: #8F1D1D;
  }

  .admin-client-contact button:disabled {
    opacity: .35;
  }

  /* ÉTATS VIDES */

  .admin-empty {
    min-height: 110px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    margin-top: 14px;
    padding: 22px;
    border: 1px dashed #D8D9DE;
    border-radius: 12px;
    color: #777B84;
    text-align: center;
    font-size: 11px;
  }

  .admin-empty strong {
    color: #24252A;
  }

  .admin-loader {
    width: 22px;
    height: 22px;
    border: 2px solid #EEEEEE;
    border-top-color: var(--red);
    border-radius: 50%;
    animation: adminSpin .8s linear infinite;
  }

  /* MODULES */

  .admin-modules-section {
    margin-top: 24px;
  }

  .admin-modules-heading {
    margin-bottom: 13px;
  }

  .admin-modules-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
  }

  .admin-module-card {
    min-width: 0;
    padding: 21px;
    background: white;
    border: 1px solid var(--border);
    border-radius: 16px;
    box-shadow: 0 4px 15px #17181B05;
  }

  .admin-module-heading {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .admin-module-icon {
    width: 43px;
    height: 43px;
    display: grid;
    place-items: center;
    flex-shrink: 0;
    border-radius: 12px;
    background: #17181B;
    color: white;
    border-bottom: 3px solid var(--red);
    font-size: 11px;
    font-weight: 900;
  }

  .admin-module-eyebrow {
    color: var(--red);
    font-size: 8px;
    font-weight: 900;
    letter-spacing: .13em;
  }

  .admin-module-heading h3 {
    margin: 4px 0 0;
    font-size: 17px;
    font-weight: 900;
  }

  .admin-module-card > p {
    min-height: 35px;
    color: #777B84;
    font-size: 11px;
    line-height: 1.55;
    margin: 13px 0;
  }

  .admin-module-links {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .admin-module-links button {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    padding: 12px;
    border: 1px solid #E8E9ED;
    border-radius: 9px;
    background: #FAFAFB;
    color: #292A2E;
    text-align: left;
    font-size: 10px;
    font-weight: 800;
    transition: .2s;
  }

  .admin-module-links button:hover {
    background: #F4E2E2;
    border-color: #8F1D1D;
    color: #5F0F0F;
    transform: translateX(2px);
  }

  .admin-module-links b {
    color: var(--red);
    font-size: 15px;
  }

  /* NOTICE */

  .admin-notice {
    display: flex;
    align-items: center;
    gap: 14px;
    margin-top: 16px;
    padding: 17px 19px;
    border-radius: 14px;
    background: #17181B;
    color: white;
  }

  .admin-notice-logo {
    width: 43px;
    height: 43px;
    display: grid;
    place-items: center;
    flex-shrink: 0;
    border-radius: 11px;
    background: #8F1D1D;
    font-size: 12px;
    font-weight: 950;
  }

  .admin-notice strong {
    font-size: 12px;
  }

  .admin-notice p {
    margin: 5px 0 0;
    color: #BCBEC3;
    font-size: 10px;
    line-height: 1.5;
  }

  /* PIED DE PAGE */

  .admin-footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 9px;
    margin-top: 20px;
    color: #9699A0;
    font-size: 9px;
    font-weight: 700;
  }

  .admin-footer strong {
    color: #555860;
  }

  /* RESPONSIVE */

  @media (max-width: 1200px) {
    .admin-stats-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    .admin-client-card {
      grid-template-columns: minmax(200px, 1.4fr) minmax(150px, 1fr);
    }

    .admin-client-contact {
      grid-column: 1 / -1;
      flex-direction: row;
      justify-content: space-between;
      align-items: center;
      border-top: 1px solid #F0F0F1;
      padding-top: 10px;
    }
  }

  @media (max-width: 850px) {
    .admin-stats-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .admin-modules-grid {
      grid-template-columns: 1fr;
    }

    .admin-communication-hero {
      align-items: flex-start;
      flex-direction: column;
    }

    .admin-whatsapp-main {
      width: 100%;
      justify-content: center;
    }
  }

  @media (max-width: 600px) {
    .admin-hero {
      padding: 20px 0;
    }

    .admin-hero-inner,
    .admin-content {
      width: calc(100% - 26px);
    }

    .admin-hero-inner {
      align-items: flex-start;
      flex-direction: column;
      gap: 15px;
    }

    .admin-logo-frame {
      width: 54px;
      height: 54px;
      border-radius: 14px;
    }

    .admin-brand {
      gap: 12px;
    }

    .admin-brand h1 {
      font-size: 24px;
    }

    .admin-brand p {
      font-size: 11px;
    }

    .admin-profile {
      padding: 8px 11px;
    }

    .admin-content {
      padding-top: 14px;
    }

    .admin-toolbar {
      align-items: stretch;
      flex-direction: column;
      padding: 16px;
      gap: 14px;
    }

    .admin-refresh-button {
      width: 100%;
    }

    .admin-stats-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
      margin-top: 10px;
    }

    .admin-stat-card {
      padding: 12px;
      min-height: 145px;
      border-top: 3px solid #8F1D1D;
    }

    .admin-stat-top {
      margin-bottom: 12px;
    }

    .admin-stat-value {
      font-size: 25px;
    }

    .admin-communication-hero {
      padding: 19px;
      margin-top: 10px;
    }

    .admin-communication-hero h2 {
      font-size: 21px;
    }

    .admin-communication-points {
      gap: 8px 12px;
    }

    .admin-panel {
      padding: 14px;
    }

    .admin-panel-heading {
      flex-direction: column;
    }

    .admin-client-counter {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .admin-client-counter strong {
      font-size: 14px;
    }

    .admin-filters {
      align-items: stretch;
      flex-direction: column;
    }

    .admin-search {
      flex-basis: auto;
      width: 100%;
    }

    .admin-filter-buttons {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
    }

    .admin-filter-buttons button {
      padding: 10px 7px;
    }

    .admin-client-card {
      grid-template-columns: 1fr;
      gap: 13px;
      padding: 12px;
    }

    .admin-client-subscription {
      padding: 11px 0;
      border-top: 1px solid #F0F0F1;
      border-bottom: 1px solid #F0F0F1;
    }

    .admin-client-contact {
      grid-column: auto;
      border-top: 0;
      padding-top: 0;
    }

    .admin-module-card {
      padding: 15px;
    }

    .admin-module-links {
      grid-template-columns: 1fr;
    }

    .admin-module-card > p {
      min-height: auto;
    }

    .admin-notice {
      align-items: flex-start;
      padding: 14px;
    }

    .admin-footer {
      font-size: 8px;
      gap: 6px;
    }
  }

  @media (max-width: 360px) {
    .admin-stats-grid {
      grid-template-columns: 1fr;
    }

    .admin-client-contact {
      align-items: stretch;
      flex-direction: column;
    }

    .admin-client-contact button {
      width: 100%;
    }
  }

  /* ==========================================================
     HARMONISATION VISUELLE JM DIGITAL
     ========================================================== */

  .admin-stat-card {
    border-top: 3px solid #8F1D1D;
  }

  .admin-stat-icon,
  .stat-red .admin-stat-icon,
  .stat-warning .admin-stat-icon {
    background: #8F1D1D;
    border-bottom-color: #5F0F0F;
  }

  .admin-stat-indicator,
  .stat-red .admin-stat-indicator,
  .stat-warning .admin-stat-indicator {
    color: #8F1D1D;
  }

  .stat-warning .admin-stat-value {
    color: #8F1D1D;
  }

  .admin-whatsapp-main {
    background: #8F1D1D;
  }

  .admin-whatsapp-main:hover {
    background: #5F0F0F;
  }

  .admin-client-contact button:hover:not(:disabled) {
    background: #8F1D1D;
  }

  .admin-filter-buttons button.selected {
    background: #8F1D1D;
    border-color: #8F1D1D;
  }

  .admin-search:focus-within {
    border-color: #8F1D1D;
    box-shadow: 0 0 0 3px #F4E2E2;
  }

  .admin-logo-frame {
    border: 2px solid #8F1D1D;
  }
`
