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

interface MesPaiementsRecusProps {
  establishmentId: string
  onBack: () => void
}

interface PaiementAbonnement {
  id: string
  establishment_id: string
  abonnement_id: string | null
  reference: string
  formule: string
  duree_mois: number
  montant: number
  devise: string
  moyen_paiement: string
  numero_paiement: string | null
  statut: "en_attente" | "confirme" | "refuse" | "annule"
  date_demande: string
  date_confirmation: string | null
  commentaire: string | null
  created_at: string
  updated_at: string
}

// ============================================================
// CONSTANTES
// ============================================================

const statusLabels: Record<string, string> = {
  en_attente: "En attente",
  confirme: "Confirmé",
  refuse: "Refusé",
  annule: "Annulé",
}

const statusIcons: Record<string, string> = {
  en_attente: "⏳",
  confirme: "✅",
  refuse: "❌",
  annule: "🚫",
}

// ============================================================
// HELPERS
// ============================================================

function formatMoney(
  montant: number,
  devise: string,
): string {
  return `${new Intl.NumberFormat("fr-FR").format(
    Number(montant || 0),
  )} ${devise || "USD"}`
}

/** Convertit un nombre entier en toutes lettres (français). */
function nombreEnLettres(valeur: number): string {
  const n = Math.floor(Math.abs(Number(valeur) || 0))

  const unites = [
    "zéro", "un", "deux", "trois", "quatre", "cinq", "six",
    "sept", "huit", "neuf", "dix", "onze", "douze",
    "treize", "quatorze", "quinze", "seize",
  ]

  function moinsDeCent(nombre: number): string {
    if (nombre <= 16) return unites[nombre]
    if (nombre < 20) return `dix-${unites[nombre - 10]}`

    const dizaines = [
      "", "", "vingt", "trente", "quarante", "cinquante",
      "soixante", "", "quatre-vingt", "",
    ]
    const dizaine = Math.floor(nombre / 10)
    const unite = nombre % 10

    if (dizaine === 7) {
      return unite === 1
        ? "soixante et onze"
        : `soixante-${moinsDeCent(10 + unite)}`
    }
    if (dizaine === 9) return `quatre-vingt-${moinsDeCent(10 + unite)}`
    if (dizaine === 8) {
      return unite === 0 ? "quatre-vingts" : `quatre-vingt-${unites[unite]}`
    }
    if (unite === 0) return dizaines[dizaine]
    if (unite === 1 && dizaine >= 2 && dizaine <= 6) {
      return `${dizaines[dizaine]} et un`
    }
    return `${dizaines[dizaine]}-${unites[unite]}`
  }

  function moinsDeMille(nombre: number): string {
    if (nombre < 100) return moinsDeCent(nombre)
    const centaines = Math.floor(nombre / 100)
    const reste = nombre % 100
    const prefixe = centaines === 1 ? "cent" : `${unites[centaines]} cent`
    if (reste === 0) return centaines > 1 ? `${prefixe}s` : prefixe
    return `${prefixe} ${moinsDeCent(reste)}`
  }

  if (n < 1000) return moinsDeMille(n)
  if (n < 1_000_000) {
    const milliers = Math.floor(n / 1000)
    const reste = n % 1000
    const prefixe = milliers === 1 ? "mille" : `${moinsDeMille(milliers)} mille`
    return reste ? `${prefixe} ${moinsDeMille(reste)}` : prefixe
  }
  if (n < 1_000_000_000) {
    const millions = Math.floor(n / 1_000_000)
    const reste = n % 1_000_000
    const prefixe = `${moinsDeMille(millions)} million${millions > 1 ? "s" : ""}`
    return reste ? `${prefixe} ${nombreEnLettres(reste)}` : prefixe
  }
  if (n < 1_000_000_000_000) {
    const milliards = Math.floor(n / 1_000_000_000)
    const reste = n % 1_000_000_000
    const prefixe = `${moinsDeMille(milliards)} milliard${milliards > 1 ? "s" : ""}`
    return reste ? `${prefixe} ${nombreEnLettres(reste)}` : prefixe
  }
  return String(n)
}

/** Formulation du montant en lettres selon la devise enregistrée. */
function montantEnLettres(montant: number, devise: string): string {
  const valeur = Math.max(0, Number(montant) || 0)
  const entier = Math.floor(valeur)
  const centimes = Math.round((valeur - entier) * 100)
  const code = (devise || "USD").toUpperCase()

  const unite = code === "CDF"
    ? "franc congolais"
    : code === "USD"
      ? "dollar américain"
      : code
  const unitePluriel = code === "CDF"
    ? "francs congolais"
    : code === "USD"
      ? "dollars américains"
      : code

  let resultat = `${nombreEnLettres(entier)} ${entier > 1 ? unitePluriel : unite}`
  if (centimes > 0) {
    resultat += ` et ${nombreEnLettres(centimes)} centime${centimes > 1 ? "s" : ""}`
  }
  return `${resultat} seulement`
}

function formatDate(date: string | null): string {
  if (!date) return "—"

  const parsed = new Date(date)

  if (Number.isNaN(parsed.getTime())) {
    return "—"
  }

  return parsed.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

function formatDateTime(date: string | null): string {
  if (!date) return "—"

  const parsed = new Date(date)

  if (Number.isNaN(parsed.getTime())) {
    return "—"
  }

  return parsed.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function maskPhone(phone: string | null): string {
  if (!phone) return "—"

  const clean = phone.trim()

  if (clean.length <= 4) {
    return "••••"
  }

  return `•••• ${clean.slice(-4)}`
}

function getStatusClass(status: string): string {
  switch (status) {
    case "confirme":
      return "confirmed"

    case "refuse":
      return "refused"

    case "annule":
      return "cancelled"

    default:
      return "pending"
  }
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function MesPaiementsRecus({
  establishmentId,
  onBack,
}: MesPaiementsRecusProps) {
  const [paiements, setPaiements] = useState<
    PaiementAbonnement[]
  >([])

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState("")

  const [search, setSearch] = useState("")

  const [statusFilter, setStatusFilter] =
    useState("tous")

  const [methodFilter, setMethodFilter] =
    useState("tous")

  const [selectedPayment, setSelectedPayment] =
    useState<PaiementAbonnement | null>(null)

  const [showDetails, setShowDetails] = useState(false)

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  useEffect(() => {
    void loadPaiements()
  }, [establishmentId])

  async function loadPaiements() {
    setLoading(true)
    setError("")

    const { data, error: supabaseError } =
      await supabase
        .from("paiements_abonnements")
        .select("*")
        .eq("establishment_id", establishmentId)
        .order("date_demande", {
          ascending: false,
        })

    if (supabaseError) {
      console.error(supabaseError)

      setError(
        supabaseError.message ||
          "Impossible de charger les paiements.",
      )

      setPaiements([])
      setLoading(false)

      return
    }

    setPaiements(
      (data || []) as PaiementAbonnement[],
    )

    setLoading(false)
  }

  // ==========================================================
  // MOYENS DE PAIEMENT DISPONIBLES
  // ==========================================================

  const paymentMethods = useMemo(() => {
    const methods = paiements
      .map((paiement) => paiement.moyen_paiement)
      .filter(Boolean)

    return Array.from(new Set(methods))
  }, [paiements])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const filteredPayments = useMemo(() => {
    const query = search.trim().toLowerCase()

    return paiements.filter((paiement) => {
      const matchesSearch =
        !query ||
        paiement.reference
          .toLowerCase()
          .includes(query) ||
        paiement.formule
          .toLowerCase()
          .includes(query) ||
        paiement.moyen_paiement
          .toLowerCase()
          .includes(query)

      const matchesStatus =
        statusFilter === "tous" ||
        paiement.statut === statusFilter

      const matchesMethod =
        methodFilter === "tous" ||
        paiement.moyen_paiement === methodFilter

      return (
        matchesSearch &&
        matchesStatus &&
        matchesMethod
      )
    })
  }, [
    paiements,
    search,
    statusFilter,
    methodFilter,
  ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const statistics = useMemo(() => {
    const total = paiements.length

    const confirmed = paiements.filter(
      (paiement) =>
        paiement.statut === "confirme",
    ).length

    const pending = paiements.filter(
      (paiement) =>
        paiement.statut === "en_attente",
    ).length

    const refused = paiements.filter(
      (paiement) =>
        paiement.statut === "refuse",
    ).length

    const cancelled = paiements.filter(
      (paiement) =>
        paiement.statut === "annule",
    ).length

    const confirmedPayments =
      paiements.filter(
        (paiement) =>
          paiement.statut === "confirme",
      )

    const usdTotal =
      confirmedPayments
        .filter(
          (paiement) =>
            paiement.devise === "USD",
        )
        .reduce(
          (sum, paiement) =>
            sum + Number(paiement.montant || 0),
          0,
        )

    const cdfTotal =
      confirmedPayments
        .filter(
          (paiement) =>
            paiement.devise === "CDF",
        )
        .reduce(
          (sum, paiement) =>
            sum + Number(paiement.montant || 0),
          0,
        )

    return {
      total,
      confirmed,
      pending,
      refused,
      cancelled,
      usdTotal,
      cdfTotal,
    }
  }, [paiements])

  // ==========================================================
  // OUVRIR DÉTAIL
  // ==========================================================

  function openDetails(
    paiement: PaiementAbonnement,
  ) {
    setSelectedPayment(paiement)
    setShowDetails(true)
  }

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function printPayment(
    paiement: PaiementAbonnement,
  ) {
    const isConfirmed =
      paiement.statut === "confirme"

    const title = isConfirmed
      ? "REÇU DE PAIEMENT"
      : "DEMANDE DE PAIEMENT"

    const status =
      statusLabels[paiement.statut] ||
      paiement.statut

    const phone = maskPhone(
      paiement.numero_paiement,
    )

    const printWindow = window.open(
      "",
      "_blank",
      "width=900,height=800",
    )

    if (!printWindow) {
      setError(
        "Impossible d'ouvrir la fenêtre d'impression. Vérifie que les fenêtres pop-up sont autorisées.",
      )

      return
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8" />
        <title>${title} - ${
          paiement.reference
        }</title>

        <style>
          * {
            box-sizing: border-box;
          }

          body {
            margin: 0;
            padding: 30px;
            font-family: Arial, Helvetica, sans-serif;
            background: #ffffff;
            color: #111827;
          }

          .receipt {
            max-width: 760px;
            margin: 0 auto;
            border: 1px solid #d1d5db;
            border-radius: 18px;
            overflow: hidden;
          }

          .header {
            background: #111827;
            color: white;
            padding: 28px;
            text-align: center;
          }

          .logo {
            font-size: 30px;
            font-weight: 800;
            margin-bottom: 8px;
          }

          .subtitle {
            font-size: 14px;
            opacity: .85;
          }

          .title {
            padding: 24px;
            text-align: center;
            border-bottom: 1px solid #e5e7eb;
          }

          .title h1 {
            margin: 0 0 8px;
            font-size: 24px;
          }

          .reference {
            font-size: 14px;
            color: #6b7280;
          }

          .content {
            padding: 25px;
          }

          .status {
            display: inline-block;
            padding: 8px 14px;
            border-radius: 999px;
            background: ${
              isConfirmed
                ? "#dcfce7"
                : "#fef3c7"
            };
            color: ${
              isConfirmed
                ? "#166534"
                : "#92400e"
            };
            font-weight: 700;
            margin-bottom: 22px;
          }

          .row {
            display: flex;
            justify-content: space-between;
            gap: 20px;
            padding: 12px 0;
            border-bottom: 1px solid #f3f4f6;
          }

          .label {
            color: #6b7280;
          }

          .value {
            font-weight: 700;
            text-align: right;
          }

          .amount {
            margin-top: 20px;
            padding: 20px;
            background: #f9fafb;
            border-radius: 12px;
            text-align: center;
          }

          .amount-label {
            color: #6b7280;
            margin-bottom: 8px;
          }

          .amount-value {
            font-size: 30px;
            font-weight: 800;
          }

          .amount-words {
            margin-top: 12px;
            font-size: 13px;
            line-height: 1.6;
            color: #374151;
            font-style: italic;
          }

          .amount-words strong {
            display: block;
            margin-top: 4px;
            color: #111827;
            font-style: normal;
          }

          .footer {
            padding: 20px 25px;
            background: #f9fafb;
            color: #6b7280;
            font-size: 12px;
            text-align: center;
          }

          @media print {
            body {
              padding: 0;
            }

            .receipt {
              border: none;
            }
          }
        </style>
      </head>

      <body>
        <div class="receipt">

          <div class="header">
            <div class="logo">
              JM GESTION
            </div>

            <div class="subtitle">
              Gestion professionnelle de votre établissement
            </div>
          </div>

          <div class="title">
            <h1>${title}</h1>

            <div class="reference">
              Référence : ${
                paiement.reference
              }
            </div>
          </div>

          <div class="content">

            <div class="status">
              ${status}
            </div>

            <div class="row">
              <div class="label">
                Formule
              </div>

              <div class="value">
                ${paiement.formule}
              </div>
            </div>

            <div class="row">
              <div class="label">
                Durée
              </div>

              <div class="value">
                ${
                  paiement.duree_mois
                } mois
              </div>
            </div>

            <div class="row">
              <div class="label">
                Moyen de paiement
              </div>

              <div class="value">
                ${
                  paiement.moyen_paiement
                }
              </div>
            </div>

            <div class="row">
              <div class="label">
                Numéro
              </div>

              <div class="value">
                ${phone}
              </div>
            </div>

            <div class="row">
              <div class="label">
                Date de demande
              </div>

              <div class="value">
                ${
                  formatDateTime(
                    paiement.date_demande,
                  )
                }
              </div>
            </div>

            <div class="row">
              <div class="label">
                Date de confirmation
              </div>

              <div class="value">
                ${
                  formatDateTime(
                    paiement.date_confirmation,
                  )
                }
              </div>
            </div>

            <div class="amount">
              <div class="amount-label">
                Montant
              </div>

              <div class="amount-value">
                ${
                  formatMoney(
                    Number(
                      paiement.montant,
                    ),
                    paiement.devise,
                  )
                }
              </div>

              <div class="amount-words">
                Arrêté le présent montant à la somme de :
                <strong>${
                  montantEnLettres(
                    Number(paiement.montant),
                    paiement.devise,
                  )
                }</strong>
              </div>
            </div>

          </div>

          <div class="footer">
            ${
              isConfirmed
                ? "Merci pour votre confiance."
                : "Ce document confirme uniquement la demande de paiement. Il ne constitue pas une confirmation de paiement."
            }

            <br />

            Document généré par JM GESTION.
          </div>

        </div>

        <script>
          window.onload = function() {
            window.print();
          };
        </script>

      </body>
      </html>
    `)

    printWindow.document.close()
  }

  // ==========================================================
  // RAFRAÎCHIR
  // ==========================================================

  async function refresh() {
    await loadPaiements()
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>

      {/* ======================================================
          HEADER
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
            <div style={styles.headerTitle}>
              🧾 Mes paiements / reçus
            </div>

            <div style={styles.headerSubtitle}>
              Historique des paiements d'abonnement
            </div>
          </div>

        </div>

        <button
          type="button"
          onClick={refresh}
          style={styles.refreshButton}
        >
          🔄 Actualiser
        </button>

      </header>

      {/* ======================================================
          CONTENU
      ====================================================== */}

      <main style={styles.container}>

        {error && (
          <div style={styles.errorBox}>
            <span>⚠️</span>

            <div>
              <strong>
                Une erreur est survenue
              </strong>

              <div style={styles.errorText}>
                {error}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setError("")}
              style={styles.closeMessage}
            >
              ×
            </button>
          </div>
        )}

        {/* ====================================================
            INTRO
        ==================================================== */}

        <section style={styles.hero}>

          <div>

            <div style={styles.heroIcon}>
              🧾
            </div>

            <div>

              <h1 style={styles.heroTitle}>
                Mes paiements / reçus
              </h1>

              <p style={styles.heroText}>
                Consultez l'historique de vos
                demandes de paiement,
                paiements confirmés et reçus.
              </p>

            </div>

          </div>

        </section>

        {/* ====================================================
            STATISTIQUES
        ==================================================== */}

        <section style={styles.statsGrid}>

          <StatCard
            icon="🧾"
            title="Total"
            value={String(
              statistics.total,
            )}
            description="Toutes les opérations"
          />

          <StatCard
            icon="✅"
            title="Confirmés"
            value={String(
              statistics.confirmed,
            )}
            description="Paiements validés"
          />

          <StatCard
            icon="⏳"
            title="En attente"
            value={String(
              statistics.pending,
            )}
            description="Demandes en cours"
          />

          <StatCard
            icon="💰"
            title="Total USD"
            value={`${new Intl.NumberFormat(
              "fr-FR",
            ).format(
              statistics.usdTotal,
            )} USD`}
            description="Paiements confirmés"
          />

        </section>

        {/* ====================================================
            FILTRES
        ==================================================== */}

        <section style={styles.filterCard}>

          <div style={styles.searchWrapper}>

            <span style={styles.searchIcon}>
              🔎
            </span>

            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Rechercher une référence, formule..."
              style={styles.searchInput}
            />

          </div>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(
                event.target.value,
              )
            }
            style={styles.select}
          >
            <option value="tous">
              Tous les statuts
            </option>

            <option value="confirme">
              Confirmés
            </option>

            <option value="en_attente">
              En attente
            </option>

            <option value="refuse">
              Refusés
            </option>

            <option value="annule">
              Annulés
            </option>
          </select>

          <select
            value={methodFilter}
            onChange={(event) =>
              setMethodFilter(
                event.target.value,
              )
            }
            style={styles.select}
          >
            <option value="tous">
              Tous les moyens
            </option>

            {paymentMethods.map(
              (method) => (
                <option
                  key={method}
                  value={method}
                >
                  {method}
                </option>
              ),
            )}
          </select>

          <button
            type="button"
            onClick={() => {
              setSearch("")
              setStatusFilter("tous")
              setMethodFilter("tous")
            }}
            style={styles.resetButton}
          >
            Réinitialiser
          </button>

        </section>

        {/* ====================================================
            TABLEAU
        ==================================================== */}

        <section style={styles.card}>

          <div style={styles.cardHeader}>

            <div>

              <h2 style={styles.cardTitle}>
                Historique des opérations
              </h2>

              <p style={styles.cardSubtitle}>
                {filteredPayments.length} opération
                {filteredPayments.length > 1
                  ? "s"
                  : ""}{" "}
                affichée
                {filteredPayments.length > 1
                  ? "s"
                  : ""}
              </p>

            </div>

          </div>

          {loading ? (
            <div style={styles.loading}>
              <div style={styles.spinner}>
                ⏳
              </div>

              <p>
                Chargement des paiements...
              </p>
            </div>
          ) : filteredPayments.length === 0 ? (
            <div style={styles.empty}>

              <div style={styles.emptyIcon}>
                🧾
              </div>

              <h3 style={styles.emptyTitle}>
                Aucun paiement trouvé
              </h3>

              <p style={styles.emptyText}>
                Aucun paiement ne correspond
                aux critères sélectionnés.
              </p>

            </div>
          ) : (
            <div style={styles.tableWrapper}>

              <table style={styles.table}>

                <thead>
                  <tr>
                    <th style={styles.th}>
                      Référence
                    </th>

                    <th style={styles.th}>
                      Formule
                    </th>

                    <th style={styles.th}>
                      Montant
                    </th>

                    <th style={styles.th}>
                      Moyen
                    </th>

                    <th style={styles.th}>
                      Date
                    </th>

                    <th style={styles.th}>
                      Statut
                    </th>

                    <th style={styles.th}>
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>

                  {filteredPayments.map(
                    (paiement) => (
                      <tr
                        key={paiement.id}
                        style={styles.tr}
                      >

                        <td style={styles.td}>

                          <strong>
                            {
                              paiement.reference
                            }
                          </strong>

                        </td>

                        <td style={styles.td}>

                          <div
                            style={
                              styles.formuleName
                            }
                          >
                            {paiement.formule}
                          </div>

                          <small
                            style={
                              styles.smallText
                            }
                          >
                            {
                              paiement.duree_mois
                            }{" "}
                            mois
                          </small>

                        </td>

                        <td style={styles.td}>

                          <strong>
                            {formatMoney(
                              Number(
                                paiement.montant,
                              ),
                              paiement.devise,
                            )}
                          </strong>

                        </td>

                        <td style={styles.td}>
                          {
                            paiement.moyen_paiement
                          }
                        </td>

                        <td style={styles.td}>
                          {formatDate(
                            paiement.date_demande,
                          )}
                        </td>

                        <td style={styles.td}>

                          <span
                            className={`status-badge ${getStatusClass(
                              paiement.statut,
                            )}`}
                            style={
                              styles.statusBadge
                            }
                          >
                            {
                              statusIcons[
                                paiement.statut
                              ]
                            }{" "}
                            {
                              statusLabels[
                                paiement.statut
                              ]
                            }
                          </span>

                        </td>

                        <td style={styles.td}>

                          <div
                            style={
                              styles.actions
                            }
                          >

                            <button
                              type="button"
                              onClick={() =>
                                openDetails(
                                  paiement,
                                )
                              }
                              style={
                                styles.actionButton
                              }
                              title="Voir les détails"
                            >
                              👁️
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                printPayment(
                                  paiement,
                                )
                              }
                              style={
                                styles.actionButton
                              }
                              title="Imprimer"
                            >
                              🖨️
                            </button>

                          </div>

                        </td>

                      </tr>
                    ),
                  )}

                </tbody>

              </table>

            </div>
          )}

        </section>

      </main>

      {/* ======================================================
          MODAL DÉTAILS
      ====================================================== */}

      {showDetails &&
        selectedPayment && (
          <div
            style={styles.overlay}
            onClick={() =>
              setShowDetails(false)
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

                  <div style={styles.modalIcon}>
                    🧾
                  </div>

                  <h2 style={styles.modalTitle}>
                    Détails du paiement
                  </h2>

                  <p
                    style={
                      styles.modalSubtitle
                    }
                  >
                    {
                      selectedPayment.reference
                    }
                  </p>

                </div>

                <button
                  type="button"
                  onClick={() =>
                    setShowDetails(false)
                  }
                  style={styles.modalClose}
                >
                  ×
                </button>

              </div>

              <div style={styles.modalBody}>

                <div
                  style={
                    styles.detailStatusBox
                  }
                >

                  <span
                    style={
                      styles.detailStatusIcon
                    }
                  >
                    {
                      statusIcons[
                        selectedPayment
                          .statut
                      ]
                    }
                  </span>

                  <div>

                    <strong>
                      {
                        statusLabels[
                          selectedPayment
                            .statut
                        ]
                      }
                    </strong>

                    <div
                      style={
                        styles.smallText
                      }
                    >
                      Statut de l'opération
                    </div>

                  </div>

                </div>

                <DetailRow
                  label="Référence"
                  value={
                    selectedPayment.reference
                  }
                />

                <DetailRow
                  label="Formule"
                  value={
                    selectedPayment.formule
                  }
                />

                <DetailRow
                  label="Durée"
                  value={`${selectedPayment.duree_mois} mois`}
                />

                <DetailRow
                  label="Montant"
                  value={formatMoney(
                    Number(
                      selectedPayment.montant,
                    ),
                    selectedPayment.devise,
                  )}
                />

                <DetailRow
                  label="Moyen de paiement"
                  value={
                    selectedPayment.moyen_paiement
                  }
                />

                <DetailRow
                  label="Numéro"
                  value={maskPhone(
                    selectedPayment.numero_paiement,
                  )}
                />

                <DetailRow
                  label="Date de demande"
                  value={formatDateTime(
                    selectedPayment.date_demande,
                  )}
                />

                <DetailRow
                  label="Date de confirmation"
                  value={formatDateTime(
                    selectedPayment.date_confirmation,
                  )}
                />

                {selectedPayment
                  .commentaire && (
                  <DetailRow
                    label="Commentaire"
                    value={
                      selectedPayment.commentaire
                    }
                  />
                )}

              </div>

              <div style={styles.modalFooter}>

                <button
                  type="button"
                  onClick={() =>
                    printPayment(
                      selectedPayment,
                    )
                  }
                  style={
                    styles.printButton
                  }
                >
                  🖨️{" "}
                  {selectedPayment.statut ===
                  "confirme"
                    ? "Imprimer le reçu"
                    : "Imprimer la demande"}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setShowDetails(false)
                  }
                  style={
                    styles.cancelButton
                  }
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
// STAT CARD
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

        <div style={styles.statTitle}>
          {title}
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
// DETAIL ROW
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

      <div style={styles.detailLabel}>
        {label}
      </div>

      <div style={styles.detailValue}>
        {value || "—"}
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
    background:
      "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
    color: "#111827",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  header: {
    minHeight: 76,
    padding: "14px 24px",
    background: "#ffffff",
    borderBottom:
      "1px solid #e5e7eb",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    position: "sticky",
    top: 0,
    zIndex: 20,
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: 16,
  },

  backButton: {
    border: "1px solid #d1d5db",
    background: "#ffffff",
    color: "#111827",
    borderRadius: 10,
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: 800,
  },

  headerSubtitle: {
    marginTop: 3,
    color: "#6b7280",
    fontSize: 13,
  },

  refreshButton: {
    border: "none",
    background: "#111827",
    color: "#ffffff",
    borderRadius: 10,
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 700,
  },

  container: {
    width: "100%",
    maxWidth: 1450,
    margin: "0 auto",
    padding: 24,
  },

  errorBox: {
    marginBottom: 18,
    padding: 16,
    borderRadius: 14,
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#991b1b",
    display: "flex",
    alignItems: "flex-start",
    gap: 12,
  },

  errorText: {
    marginTop: 4,
    fontSize: 14,
  },

  closeMessage: {
    marginLeft: "auto",
    border: "none",
    background: "transparent",
    color: "#991b1b",
    fontSize: 22,
    cursor: "pointer",
  },

  hero: {
    padding: 26,
    borderRadius: 20,
    background:
      "linear-gradient(135deg, #111827, #374151)",
    color: "#ffffff",
    marginBottom: 22,
  },

  heroIcon: {
    fontSize: 38,
    marginBottom: 10,
  },

  heroTitle: {
    margin: 0,
    fontSize: 30,
    fontWeight: 850,
  },

  heroText: {
    margin: "8px 0 0",
    color: "#d1d5db",
    maxWidth: 700,
    lineHeight: 1.6,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 16,
    marginBottom: 22,
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 18,
    padding: 20,
    display: "flex",
    alignItems: "center",
    gap: 16,
    boxShadow:
      "0 6px 18px rgba(15, 23, 42, 0.05)",
  },

  statIcon: {
    width: 52,
    height: 52,
    borderRadius: 15,
    background: "#f3f4f6",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 25,
    flexShrink: 0,
  },

  statContent: {
    minWidth: 0,
  },

  statTitle: {
    fontSize: 13,
    color: "#6b7280",
    fontWeight: 700,
  },

  statValue: {
    marginTop: 3,
    fontSize: 22,
    fontWeight: 850,
  },

  statDescription: {
    marginTop: 3,
    fontSize: 12,
    color: "#9ca3af",
  },

  filterCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 18,
    padding: 16,
    marginBottom: 22,
    display: "grid",
    gridTemplateColumns:
      "minmax(250px, 1fr) repeat(2, minmax(170px, 220px)) auto",
    gap: 12,
    alignItems: "center",
  },

  searchWrapper: {
    position: "relative",
  },

  searchIcon: {
    position: "absolute",
    left: 13,
    top: "50%",
    transform: "translateY(-50%)",
    pointerEvents: "none",
  },

  searchInput: {
    width: "100%",
    height: 44,
    border: "1px solid #d1d5db",
    borderRadius: 10,
    padding: "0 14px 0 40px",
    outline: "none",
    fontSize: 14,
    boxSizing: "border-box",
  },

  select: {
    width: "100%",
    height: 44,
    border: "1px solid #d1d5db",
    borderRadius: 10,
    padding: "0 12px",
    background: "#ffffff",
    fontSize: 14,
    outline: "none",
  },

  resetButton: {
    height: 44,
    padding: "0 15px",
    border: "1px solid #d1d5db",
    background: "#ffffff",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 700,
    whiteSpace: "nowrap",
  },

  card: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 18,
    overflow: "hidden",
    boxShadow:
      "0 8px 24px rgba(15, 23, 42, 0.05)",
  },

  cardHeader: {
    padding: "20px 22px",
    borderBottom:
      "1px solid #e5e7eb",
  },

  cardTitle: {
    margin: 0,
    fontSize: 19,
    fontWeight: 800,
  },

  cardSubtitle: {
    margin: "5px 0 0",
    color: "#6b7280",
    fontSize: 13,
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 1000,
  },

  th: {
    textAlign: "left",
    padding: "14px 16px",
    background: "#f9fafb",
    borderBottom:
      "1px solid #e5e7eb",
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    color: "#6b7280",
    whiteSpace: "nowrap",
  },

  tr: {
    borderBottom:
      "1px solid #f3f4f6",
  },

  td: {
    padding: "15px 16px",
    fontSize: 14,
    verticalAlign: "middle",
  },

  formuleName: {
    fontWeight: 750,
  },

  smallText: {
    color: "#6b7280",
    fontSize: 12,
    marginTop: 3,
  },

  statusBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: 5,
    padding: "6px 10px",
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 800,
    whiteSpace: "nowrap",
    background: "#f3f4f6",
  },

  actions: {
    display: "flex",
    gap: 7,
  },

  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 9,
    border: "1px solid #d1d5db",
    background: "#ffffff",
    cursor: "pointer",
    fontSize: 15,
  },

  loading: {
    padding: 70,
    textAlign: "center",
    color: "#6b7280",
  },

  spinner: {
    fontSize: 30,
    marginBottom: 10,
  },

  empty: {
    padding: 70,
    textAlign: "center",
  },

  emptyIcon: {
    fontSize: 50,
    marginBottom: 10,
  },

  emptyTitle: {
    margin: 0,
    fontSize: 19,
  },

  emptyText: {
    color: "#6b7280",
    marginTop: 8,
  },

  overlay: {
    position: "fixed",
    inset: 0,
    background:
      "rgba(15, 23, 42, 0.62)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    zIndex: 100,
  },

  modal: {
    width: "100%",
    maxWidth: 650,
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: 20,
    boxShadow:
      "0 25px 70px rgba(0, 0, 0, 0.25)",
  },

  modalHeader: {
    padding: 22,
    borderBottom:
      "1px solid #e5e7eb",
    display: "flex",
    justifyContent: "space-between",
    gap: 20,
  },

  modalIcon: {
    fontSize: 30,
    marginBottom: 6,
  },

  modalTitle: {
    margin: 0,
    fontSize: 21,
    fontWeight: 850,
  },

  modalSubtitle: {
    margin: "5px 0 0",
    color: "#6b7280",
    fontSize: 13,
  },

  modalClose: {
    width: 38,
    height: 38,
    border: "none",
    borderRadius: 10,
    background: "#f3f4f6",
    cursor: "pointer",
    fontSize: 23,
  },

  modalBody: {
    padding: 22,
  },

  detailStatusBox: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: 15,
    borderRadius: 14,
    background: "#f9fafb",
    marginBottom: 15,
  },

  detailStatusIcon: {
    fontSize: 25,
  },

  detailRow: {
    display: "grid",
    gridTemplateColumns:
      "190px 1fr",
    gap: 15,
    padding: "13px 0",
    borderBottom:
      "1px solid #f3f4f6",
  },

  detailLabel: {
    color: "#6b7280",
    fontSize: 14,
  },

  detailValue: {
    fontWeight: 700,
    fontSize: 14,
    textAlign: "right",
    overflowWrap: "anywhere",
  },

  modalFooter: {
    padding: 18,
    borderTop:
      "1px solid #e5e7eb",
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
  },

  printButton: {
    border: "none",
    background: "#111827",
    color: "#ffffff",
    borderRadius: 10,
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 750,
  },

  cancelButton: {
    border: "1px solid #d1d5db",
    background: "#ffffff",
    color: "#111827",
    borderRadius: 10,
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 750,
  },
}