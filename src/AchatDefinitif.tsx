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

interface AchatDefinitifProps {
  establishmentId: string
  onBack: () => void
}

interface DemandeAchat {
  id: string
  establishment_id: string
  reference: string
  formule: string
  montant: number
  devise: string
  moyen_paiement: string
  numero_paiement: string | null
  statut: "en_attente" | "confirme" | "refuse" | "annule"
  date_demande: string
  date_confirmation: string | null
  commentaire: string | null
  created_at: string
}

// ============================================================
// CONSTANTES
// ============================================================

const PRIX_ACHAT_DEFINITIF = 250

const DEVISE = "USD"

const MOYENS_PAIEMENT = [
  "M-Pesa",
  "Airtel Money",
  "Orange Money",
  "Virement bancaire",
  "Espèces",
  "Autre",
]

const STATUTS: Record<string, string> = {
  en_attente: "En attente",
  confirme: "Confirmé",
  refuse: "Refusé",
  annule: "Annulé",
}

const STATUT_ICONS: Record<string, string> = {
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
  devise = "USD",
): string {
  return `${new Intl.NumberFormat("fr-FR").format(
    Number(montant || 0),
  )} ${devise}`
}

function formatDate(
  date: string | null,
): string {
  if (!date) return "—"

  const value = new Date(date)

  if (Number.isNaN(value.getTime())) {
    return "—"
  }

  return value.toLocaleDateString(
    "fr-FR",
    {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    },
  )
}

function formatDateTime(
  date: string | null,
): string {
  if (!date) return "—"

  const value = new Date(date)

  if (Number.isNaN(value.getTime())) {
    return "—"
  }

  return value.toLocaleString(
    "fr-FR",
    {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    },
  )
}

function maskPhone(
  phone: string | null,
): string {
  if (!phone) return "—"

  const clean = phone.trim()

  if (clean.length <= 4) {
    return "••••"
  }

  return `•••• ${clean.slice(-4)}`
}

function generateReference(): string {
  const date = new Date()

  const year = date.getFullYear()

  const month = String(
    date.getMonth() + 1,
  ).padStart(2, "0")

  const day = String(
    date.getDate(),
  ).padStart(2, "0")

  const random = Math.floor(
    100000 + Math.random() * 900000,
  )

  return `JM-ACH-${year}${month}${day}-${random}`
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function AchatDefinitif({
  establishmentId,
  onBack,
}: AchatDefinitifProps) {
  const [demandes, setDemandes] = useState<
    DemandeAchat[]
  >([])

  const [loading, setLoading] =
    useState(true)

  const [submitting, setSubmitting] =
    useState(false)

  const [error, setError] =
    useState("")

  const [success, setSuccess] =
    useState("")

  const [showForm, setShowForm] =
    useState(false)

  const [selectedDemande, setSelectedDemande] =
    useState<DemandeAchat | null>(null)

  const [showDetails, setShowDetails] =
    useState(false)

  // ==========================================================
  // FORMULAIRE
  // ==========================================================

  const [moyenPaiement, setMoyenPaiement] =
    useState("")

  const [numeroPaiement, setNumeroPaiement] =
    useState("")

  const [commentaire, setCommentaire] =
    useState("")

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  useEffect(() => {
    void loadDemandes()
  }, [establishmentId])

  async function loadDemandes() {
    setLoading(true)
    setError("")

    const { data, error: supabaseError } =
      await supabase
        .from("achats_definitifs")
        .select("*")
        .eq(
          "establishment_id",
          establishmentId,
        )
        .order("date_demande", {
          ascending: false,
        })

    if (supabaseError) {
      console.error(supabaseError)

      setError(
        supabaseError.message ||
          "Impossible de charger les demandes d'achat.",
      )

      setDemandes([])
      setLoading(false)

      return
    }

    setDemandes(
      (data || []) as DemandeAchat[],
    )

    setLoading(false)
  }

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const statistics = useMemo(() => {
    const total = demandes.length

    const confirmed = demandes.filter(
      (demande) =>
        demande.statut === "confirme",
    ).length

    const pending = demandes.filter(
      (demande) =>
        demande.statut === "en_attente",
    ).length

    const refused = demandes.filter(
      (demande) =>
        demande.statut === "refuse",
    ).length

    return {
      total,
      confirmed,
      pending,
      refused,
    }
  }, [demandes])

  // ==========================================================
  // RÉINITIALISER FORMULAIRE
  // ==========================================================

  function resetForm() {
    setMoyenPaiement("")
    setNumeroPaiement("")
    setCommentaire("")
    setError("")
    setSuccess("")
  }

  // ==========================================================
  // OUVRIR FORMULAIRE
  // ==========================================================

  function openPurchaseForm() {
    resetForm()
    setShowForm(true)
  }

  // ==========================================================
  // FERMER FORMULAIRE
  // ==========================================================

  function closePurchaseForm() {
    if (submitting) return

    setShowForm(false)
    resetForm()
  }

  // ==========================================================
  // ENVOYER DEMANDE
  // ==========================================================

  async function submitPurchase() {
    setError("")
    setSuccess("")

    if (!moyenPaiement) {
      setError(
        "Veuillez sélectionner un moyen de paiement.",
      )

      return
    }

    const mobilePayment =
      moyenPaiement === "M-Pesa" ||
      moyenPaiement === "Airtel Money" ||
      moyenPaiement === "Orange Money"

    if (
      mobilePayment &&
      !numeroPaiement.trim()
    ) {
      setError(
        "Veuillez saisir le numéro utilisé pour le paiement.",
      )

      return
    }

    setSubmitting(true)

    const reference =
      generateReference()

    const { error: insertError } =
      await supabase
        .from("achats_definitifs")
        .insert({
          establishment_id:
            establishmentId,
          reference,
          formule:
            "Achat définitif JM GESTION",
          montant:
            PRIX_ACHAT_DEFINITIF,
          devise: DEVISE,
          moyen_paiement:
            moyenPaiement,
          numero_paiement:
            numeroPaiement.trim() ||
            null,
          statut: "en_attente",
          date_demande:
            new Date().toISOString(),
          commentaire:
            commentaire.trim() ||
            null,
        })

    if (insertError) {
      console.error(insertError)

      setError(
        insertError.message ||
          "Impossible d'envoyer la demande.",
      )

      setSubmitting(false)

      return
    }

    setSuccess(
      `Votre demande d'achat a été envoyée. Référence : ${reference}`,
    )

    setShowForm(false)

    resetForm()

    await loadDemandes()

    setSubmitting(false)
  }

  // ==========================================================
  // VOIR DÉTAILS
  // ==========================================================

  function openDetails(
    demande: DemandeAchat,
  ) {
    setSelectedDemande(demande)
    setShowDetails(true)
  }

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function printDocument(
    demande: DemandeAchat,
  ) {
    const confirmed =
      demande.statut === "confirme"

    const title = confirmed
      ? "CERTIFICAT D'ACHAT DÉFINITIF"
      : "DEMANDE D'ACHAT DÉFINITIF"

    const printWindow =
      window.open(
        "",
        "_blank",
        "width=900,height=800",
      )

    if (!printWindow) {
      setError(
        "Impossible d'ouvrir la fenêtre d'impression. Vérifiez les fenêtres pop-up.",
      )

      return
    }

    printWindow.document.write(`
      <!DOCTYPE html>

      <html lang="fr">

      <head>

        <meta charset="UTF-8" />

        <title>
          ${title} - ${demande.reference}
        </title>

        <style>

          * {
            box-sizing: border-box;
          }

          body {
            margin: 0;
            padding: 30px;
            font-family:
              Arial,
              Helvetica,
              sans-serif;
            color: #111827;
            background: #ffffff;
          }

          .document {
            max-width: 760px;
            margin: 0 auto;
            border: 1px solid #d1d5db;
            border-radius: 18px;
            overflow: hidden;
          }

          .header {
            padding: 30px;
            background: #111827;
            color: #ffffff;
            text-align: center;
          }

          .logo {
            font-size: 30px;
            font-weight: 800;
          }

          .subtitle {
            margin-top: 7px;
            color: #d1d5db;
            font-size: 13px;
          }

          .title {
            padding: 25px;
            text-align: center;
            border-bottom:
              1px solid #e5e7eb;
          }

          .title h1 {
            margin: 0;
            font-size: 23px;
          }

          .reference {
            margin-top: 9px;
            color: #6b7280;
            font-size: 13px;
          }

          .content {
            padding: 25px;
          }

          .status {
            display: inline-block;
            padding: 8px 14px;
            border-radius: 999px;
            background:
              ${
                confirmed
                  ? "#dcfce7"
                  : "#fef3c7"
              };
            color:
              ${
                confirmed
                  ? "#166534"
                  : "#92400e"
              };
            font-weight: 700;
            margin-bottom: 22px;
          }

          .row {
            display: flex;
            justify-content:
              space-between;
            gap: 20px;
            padding: 13px 0;
            border-bottom:
              1px solid #f3f4f6;
          }

          .label {
            color: #6b7280;
          }

          .value {
            font-weight: 700;
            text-align: right;
          }

          .amount {
            margin-top: 22px;
            padding: 22px;
            background: #f9fafb;
            border-radius: 13px;
            text-align: center;
          }

          .amount-label {
            color: #6b7280;
          }

          .amount-value {
            margin-top: 8px;
            font-size: 32px;
            font-weight: 800;
          }

          .warning {
            margin-top: 20px;
            padding: 14px;
            border-radius: 10px;
            background: #fff7ed;
            color: #9a3412;
            font-size: 13px;
            line-height: 1.5;
          }

          .footer {
            padding: 20px;
            background: #f9fafb;
            text-align: center;
            color: #6b7280;
            font-size: 12px;
          }

          @media print {

            body {
              padding: 0;
            }

            .document {
              border: none;
            }

          }

        </style>

      </head>

      <body>

        <div class="document">

          <div class="header">

            <div class="logo">
              JM GESTION
            </div>

            <div class="subtitle">
              Plateforme professionnelle de gestion
            </div>

          </div>

          <div class="title">

            <h1>
              ${title}
            </h1>

            <div class="reference">
              Référence :
              ${demande.reference}
            </div>

          </div>

          <div class="content">

            <div class="status">
              ${
                STATUT_ICONS[
                  demande.statut
                ]
              }
              ${
                STATUTS[
                  demande.statut
                ]
              }
            </div>

            <div class="row">
              <div class="label">
                Produit
              </div>

              <div class="value">
                Achat définitif JM GESTION
              </div>
            </div>

            <div class="row">
              <div class="label">
                Moyen de paiement
              </div>

              <div class="value">
                ${demande.moyen_paiement}
              </div>
            </div>

            <div class="row">
              <div class="label">
                Numéro
              </div>

              <div class="value">
                ${maskPhone(
                  demande.numero_paiement,
                )}
              </div>
            </div>

            <div class="row">
              <div class="label">
                Date de demande
              </div>

              <div class="value">
                ${formatDateTime(
                  demande.date_demande,
                )}
              </div>
            </div>

            <div class="row">
              <div class="label">
                Date de confirmation
              </div>

              <div class="value">
                ${formatDateTime(
                  demande.date_confirmation,
                )}
              </div>
            </div>

            <div class="amount">

              <div class="amount-label">
                Montant d'achat définitif
              </div>

              <div class="amount-value">
                ${formatMoney(
                  demande.montant,
                  demande.devise,
                )}
              </div>

            </div>

            ${
              !confirmed
                ? `
                  <div class="warning">
                    Cette impression constitue
                    uniquement une demande d'achat.
                    Elle ne confirme pas encore
                    le paiement ni l'activation
                    définitive de la licence.
                  </div>
                `
                : `
                  <div class="warning">
                    Achat définitif confirmé.
                    Conservez ce document
                    comme justificatif.
                  </div>
                `
            }

          </div>

          <div class="footer">
            Document généré par JM GESTION.
            <br />
            Merci pour votre confiance.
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
              🔓 Achat définitif
            </div>

            <div
              style={
                styles.headerSubtitle
              }
            >
              Acquérir définitivement
              JM GESTION
            </div>

          </div>

        </div>

        <button
          type="button"
          onClick={openPurchaseForm}
          style={styles.headerAction}
        >
          🔓 Faire une demande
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

              <div
                style={
                  styles.messageText
                }
              >
                {error}
              </div>

            </div>

            <button
              type="button"
              onClick={() =>
                setError("")
              }
              style={
                styles.closeMessage
              }
            >
              ×
            </button>

          </div>
        )}

        {success && (
          <div style={styles.successBox}>

            <span>✅</span>

            <div>

              <strong>
                Demande envoyée
              </strong>

              <div
                style={
                  styles.messageText
                }
              >
                {success}
              </div>

            </div>

            <button
              type="button"
              onClick={() =>
                setSuccess("")
              }
              style={
                styles.closeMessageSuccess
              }
            >
              ×
            </button>

          </div>
        )}

        {/* ====================================================
            HERO
        ==================================================== */}

        <section style={styles.hero}>

          <div style={styles.heroContent}>

            <div style={styles.heroIcon}>
              🔓
            </div>

            <div>

              <h1 style={styles.heroTitle}>
                Achat définitif
              </h1>

              <p style={styles.heroText}>
                Passez d'un abonnement
                temporaire à une licence
                définitive de JM GESTION.
              </p>

            </div>

          </div>

          <div style={styles.heroPrice}>

            <div
              style={
                styles.heroPriceLabel
              }
            >
              Prix de la licence
            </div>

            <div
              style={
                styles.heroPriceValue
              }
            >
              {formatMoney(
                PRIX_ACHAT_DEFINITIF,
                DEVISE,
              )}
            </div>

            <div
              style={
                styles.heroPriceSmall
              }
            >
              Paiement unique
            </div>

          </div>

        </section>

        {/* ====================================================
            AVANTAGES
        ==================================================== */}

        <section
          style={
            styles.advantagesGrid
          }
        >

          <AdvantageCard
            icon="♾️"
            title="Licence définitive"
            description="Un paiement unique pour acquérir définitivement la licence."
          />

          <AdvantageCard
            icon="🚫"
            title="Sans renouvellement"
            description="Plus besoin de renouveler votre abonnement périodiquement."
          />

          <AdvantageCard
            icon="💼"
            title="Usage professionnel"
            description="Continuez à gérer votre établissement avec vos modules."
          />

          <AdvantageCard
            icon="🔐"
            title="Activation sécurisée"
            description="L'activation définitive intervient après confirmation du paiement."
          />

        </section>

        {/* ====================================================
            STATISTIQUES
        ==================================================== */}

        <section style={styles.statsGrid}>

          <StatCard
            icon="🧾"
            title="Demandes"
            value={String(
              statistics.total,
            )}
            description="Demandes envoyées"
          />

          <StatCard
            icon="⏳"
            title="En attente"
            value={String(
              statistics.pending,
            )}
            description="À confirmer"
          />

          <StatCard
            icon="✅"
            title="Confirmées"
            value={String(
              statistics.confirmed,
            )}
            description="Achats validés"
          />

          <StatCard
            icon="❌"
            title="Refusées"
            value={String(
              statistics.refused,
            )}
            description="Demandes refusées"
          />

        </section>

        {/* ====================================================
            ACTION
        ==================================================== */}

        <section style={styles.purchaseCard}>

          <div>

            <div
              style={
                styles.purchaseIcon
              }
            >
              🔓
            </div>

            <h2
              style={
                styles.purchaseTitle
              }
            >
              Vous souhaitez acheter
              JM GESTION définitivement ?
            </h2>

            <p
              style={
                styles.purchaseText
              }
            >
              Envoyez votre demande.
              Après vérification et
              confirmation du paiement,
              votre licence pourra être
              activée définitivement.
            </p>

          </div>

          <button
            type="button"
            onClick={openPurchaseForm}
            style={
              styles.purchaseButton
            }
          >
            🔓 Demander l'achat définitif
          </button>

        </section>

        {/* ====================================================
            HISTORIQUE
        ==================================================== */}

        <section style={styles.card}>

          <div style={styles.cardHeader}>

            <div>

              <h2 style={styles.cardTitle}>
                Historique des demandes
              </h2>

              <p
                style={
                  styles.cardSubtitle
                }
              >
                Suivez l'état de vos
                demandes d'achat définitif.
              </p>

            </div>

            <button
              type="button"
              onClick={() =>
                void loadDemandes()
              }
              style={
                styles.refreshButton
              }
            >
              🔄 Actualiser
            </button>

          </div>

          {loading ? (
            <div style={styles.loading}>

              <div
                style={
                  styles.loadingIcon
                }
              >
                ⏳
              </div>

              Chargement...

            </div>
          ) : demandes.length === 0 ? (
            <div style={styles.empty}>

              <div
                style={
                  styles.emptyIcon
                }
              >
                🔓
              </div>

              <h3
                style={
                  styles.emptyTitle
                }
              >
                Aucune demande
              </h3>

              <p
                style={
                  styles.emptyText
                }
              >
                Vous n'avez pas encore
                effectué de demande d'achat
                définitif.
              </p>

              <button
                type="button"
                onClick={
                  openPurchaseForm
                }
                style={
                  styles.emptyButton
                }
              >
                Faire une demande
              </button>

            </div>
          ) : (
            <div
              style={
                styles.tableWrapper
              }
            >

              <table style={styles.table}>

                <thead>

                  <tr>

                    <th style={styles.th}>
                      Référence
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

                  {demandes.map(
                    (demande) => (
                      <tr
                        key={demande.id}
                        style={styles.tr}
                      >

                        <td
                          style={styles.td}
                        >

                          <strong>
                            {
                              demande.reference
                            }
                          </strong>

                        </td>

                        <td
                          style={styles.td}
                        >

                          <strong>
                            {formatMoney(
                              demande.montant,
                              demande.devise,
                            )}
                          </strong>

                        </td>

                        <td
                          style={styles.td}
                        >
                          {
                            demande.moyen_paiement
                          }
                        </td>

                        <td
                          style={styles.td}
                        >
                          {formatDate(
                            demande.date_demande,
                          )}
                        </td>

                        <td
                          style={styles.td}
                        >

                          <span
                            style={
                              styles.statusBadge
                            }
                          >
                            {
                              STATUT_ICONS[
                                demande
                                  .statut
                              ]
                            }{" "}
                            {
                              STATUTS[
                                demande
                                  .statut
                              ]
                            }
                          </span>

                        </td>

                        <td
                          style={styles.td}
                        >

                          <div
                            style={
                              styles.actions
                            }
                          >

                            <button
                              type="button"
                              onClick={() =>
                                openDetails(
                                  demande,
                                )
                              }
                              style={
                                styles.actionButton
                              }
                              title="Détails"
                            >
                              👁️
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                printDocument(
                                  demande,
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
          MODAL ACHAT
      ====================================================== */}

      {showForm && (
        <div
          style={styles.overlay}
          onClick={closePurchaseForm}
        >

          <div
            style={styles.modal}
            onClick={(event) =>
              event.stopPropagation()
            }
          >

            <div
              style={
                styles.modalHeader
              }
            >

              <div>

                <div
                  style={
                    styles.modalIcon
                  }
                >
                  🔓
                </div>

                <h2
                  style={
                    styles.modalTitle
                  }
                >
                  Demande d'achat définitif
                </h2>

                <p
                  style={
                    styles.modalSubtitle
                  }
                >
                  Paiement unique :{" "}
                  <strong>
                    {formatMoney(
                      PRIX_ACHAT_DEFINITIF,
                      DEVISE,
                    )}
                  </strong>
                </p>

              </div>

              <button
                type="button"
                onClick={
                  closePurchaseForm
                }
                style={
                  styles.modalClose
                }
              >
                ×
              </button>

            </div>

            <div
              style={
                styles.modalBody
              }
            >

              <div
                style={
                  styles.infoBox
                }
              >

                <span>ℹ️</span>

                <div>

                  <strong>
                    Important
                  </strong>

                  <p
                    style={
                      styles.infoText
                    }
                  >
                    Cette étape crée une
                    demande de paiement.
                    L'achat ne sera considéré
                    comme confirmé qu'après
                    validation du paiement.
                  </p>

                </div>

              </div>

              {/* Moyen */}

              <label
                style={
                  styles.label
                }
              >
                Moyen de paiement *
              </label>

              <select
                value={moyenPaiement}
                onChange={(event) =>
                  setMoyenPaiement(
                    event.target.value,
                  )
                }
                style={
                  styles.input
                }
                disabled={submitting}
              >

                <option value="">
                  Sélectionner...
                </option>

                {MOYENS_PAIEMENT.map(
                  (moyen) => (
                    <option
                      key={moyen}
                      value={moyen}
                    >
                      {moyen}
                    </option>
                  ),
                )}

              </select>

              {/* Numéro */}

              {(moyenPaiement ===
                "M-Pesa" ||
                moyenPaiement ===
                  "Airtel Money" ||
                moyenPaiement ===
                  "Orange Money") && (
                <>
                  <label
                    style={
                      styles.label
                    }
                  >
                    Numéro utilisé *
                  </label>

                  <input
                    type="tel"
                    value={
                      numeroPaiement
                    }
                    onChange={(event) =>
                      setNumeroPaiement(
                        event.target.value,
                      )
                    }
                    placeholder="Ex. 08XXXXXXXX"
                    style={
                      styles.input
                    }
                    disabled={
                      submitting
                    }
                  />
                </>
              )}

              {/* Commentaire */}

              <label
                style={
                  styles.label
                }
              >
                Commentaire
              </label>

              <textarea
                value={commentaire}
                onChange={(event) =>
                  setCommentaire(
                    event.target.value,
                  )
                }
                placeholder="Informations complémentaires..."
                rows={4}
                style={
                  styles.textarea
                }
                disabled={submitting}
              />

              {/* Résumé */}

              <div
                style={
                  styles.summary
                }
              >

                <div
                  style={
                    styles.summaryRow
                  }
                >
                  <span>
                    Licence définitive
                  </span>

                  <strong>
                    {formatMoney(
                      PRIX_ACHAT_DEFINITIF,
                      DEVISE,
                    )}
                  </strong>
                </div>

                <div
                  style={
                    styles.summaryRow
                  }
                >
                  <span>
                    Paiement
                  </span>

                  <strong>
                    Unique
                  </strong>
                </div>

              </div>

            </div>

            <div
              style={
                styles.modalFooter
              }
            >

              <button
                type="button"
                onClick={
                  closePurchaseForm
                }
                style={
                  styles.cancelButton
                }
                disabled={submitting}
              >
                Annuler
              </button>

              <button
                type="button"
                onClick={() =>
                  void submitPurchase()
                }
                style={
                  styles.submitButton
                }
                disabled={submitting}
              >
                {submitting
                  ? "Envoi..."
                  : "🔓 Envoyer la demande"}
              </button>

            </div>

          </div>

        </div>
      )}

      {/* ======================================================
          MODAL DÉTAILS
      ====================================================== */}

      {showDetails &&
        selectedDemande && (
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

              <div
                style={
                  styles.modalHeader
                }
              >

                <div>

                  <div
                    style={
                      styles.modalIcon
                    }
                  >
                    🧾
                  </div>

                  <h2
                    style={
                      styles.modalTitle
                    }
                  >
                    Détails de la demande
                  </h2>

                  <p
                    style={
                      styles.modalSubtitle
                    }
                  >
                    {
                      selectedDemande.reference
                    }
                  </p>

                </div>

                <button
                  type="button"
                  onClick={() =>
                    setShowDetails(false)
                  }
                  style={
                    styles.modalClose
                  }
                >
                  ×
                </button>

              </div>

              <div
                style={
                  styles.modalBody
                }
              >

                <div
                  style={
                    styles.detailStatus
                  }
                >

                  <span
                    style={
                      styles.detailStatusIcon
                    }
                  >
                    {
                      STATUT_ICONS[
                        selectedDemande
                          .statut
                      ]
                    }
                  </span>

                  <div>

                    <strong>
                      {
                        STATUTS[
                          selectedDemande
                            .statut
                        ]
                      }
                    </strong>

                    <div
                      style={
                        styles.smallText
                      }
                    >
                      État de la demande
                    </div>

                  </div>

                </div>

                <DetailRow
                  label="Référence"
                  value={
                    selectedDemande.reference
                  }
                />

                <DetailRow
                  label="Produit"
                  value="Achat définitif JM GESTION"
                />

                <DetailRow
                  label="Montant"
                  value={formatMoney(
                    selectedDemande.montant,
                    selectedDemande.devise,
                  )}
                />

                <DetailRow
                  label="Moyen de paiement"
                  value={
                    selectedDemande.moyen_paiement
                  }
                />

                <DetailRow
                  label="Numéro"
                  value={maskPhone(
                    selectedDemande.numero_paiement,
                  )}
                />

                <DetailRow
                  label="Date de demande"
                  value={formatDateTime(
                    selectedDemande.date_demande,
                  )}
                />

                <DetailRow
                  label="Date de confirmation"
                  value={formatDateTime(
                    selectedDemande.date_confirmation,
                  )}
                />

                {selectedDemande
                  .commentaire && (
                  <DetailRow
                    label="Commentaire"
                    value={
                      selectedDemande.commentaire
                    }
                  />
                )}

              </div>

              <div
                style={
                  styles.modalFooter
                }
              >

                <button
                  type="button"
                  onClick={() =>
                    printDocument(
                      selectedDemande,
                    )
                  }
                  style={
                    styles.submitButton
                  }
                >
                  🖨️ Imprimer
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
// ADVANTAGE CARD
// ============================================================

function AdvantageCard({
  icon,
  title,
  description,
}: {
  icon: string
  title: string
  description: string
}) {
  return (
    <div
      style={
        styles.advantageCard
      }
    >

      <div
        style={
          styles.advantageIcon
        }
      >
        {icon}
      </div>

      <h3
        style={
          styles.advantageTitle
        }
      >
        {title}
      </h3>

      <p
        style={
          styles.advantageDescription
        }
      >
        {description}
      </p>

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

      <div>

        <div style={styles.statTitle}>
          {title}
        </div>

        <div style={styles.statValue}>
          {value}
        </div>

        <div
          style={
            styles.statDescription
          }
        >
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
    <div
      style={
        styles.detailRow
      }
    >

      <div
        style={
          styles.detailLabel
        }
      >
        {label}
      </div>

      <div
        style={
          styles.detailValue
        }
      >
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
    border:
      "1px solid #d1d5db",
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

  headerAction: {
    border: "none",
    background: "#111827",
    color: "#ffffff",
    borderRadius: 10,
    padding: "11px 17px",
    cursor: "pointer",
    fontWeight: 750,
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
    border:
      "1px solid #fecaca",
    color: "#991b1b",
    display: "flex",
    alignItems: "flex-start",
    gap: 12,
  },

  successBox: {
    marginBottom: 18,
    padding: 16,
    borderRadius: 14,
    background: "#f0fdf4",
    border:
      "1px solid #bbf7d0",
    color: "#166534",
    display: "flex",
    alignItems: "flex-start",
    gap: 12,
  },

  messageText: {
    marginTop: 5,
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

  closeMessageSuccess: {
    marginLeft: "auto",
    border: "none",
    background: "transparent",
    color: "#166534",
    fontSize: 22,
    cursor: "pointer",
  },

  hero: {
    padding: 28,
    borderRadius: 22,
    background:
      "linear-gradient(135deg, #111827, #374151)",
    color: "#ffffff",
    marginBottom: 22,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 25,
  },

  heroContent: {
    display: "flex",
    alignItems: "center",
    gap: 18,
  },

  heroIcon: {
    width: 70,
    height: 70,
    borderRadius: 20,
    background:
      "rgba(255,255,255,.12)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 38,
    flexShrink: 0,
  },

  heroTitle: {
    margin: 0,
    fontSize: 31,
    fontWeight: 850,
  },

  heroText: {
    margin: "8px 0 0",
    maxWidth: 650,
    color: "#d1d5db",
    lineHeight: 1.6,
  },

  heroPrice: {
    minWidth: 210,
    textAlign: "right",
  },

  heroPriceLabel: {
    color: "#d1d5db",
    fontSize: 13,
  },

  heroPriceValue: {
    marginTop: 4,
    fontSize: 30,
    fontWeight: 850,
  },

  heroPriceSmall: {
    marginTop: 4,
    color: "#d1d5db",
    fontSize: 12,
  },

  advantagesGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 16,
    marginBottom: 22,
  },

  advantageCard: {
    background: "#ffffff",
    border:
      "1px solid #e5e7eb",
    borderRadius: 18,
    padding: 20,
    boxShadow:
      "0 6px 18px rgba(15,23,42,.04)",
  },

  advantageIcon: {
    fontSize: 30,
    marginBottom: 12,
  },

  advantageTitle: {
    margin: 0,
    fontSize: 17,
    fontWeight: 800,
  },

  advantageDescription: {
    margin: "8px 0 0",
    color: "#6b7280",
    fontSize: 13,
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
    border:
      "1px solid #e5e7eb",
    borderRadius: 18,
    padding: 20,
    display: "flex",
    alignItems: "center",
    gap: 15,
    boxShadow:
      "0 6px 18px rgba(15,23,42,.04)",
  },

  statIcon: {
    width: 52,
    height: 52,
    borderRadius: 15,
    background: "#f3f4f6",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 24,
    flexShrink: 0,
  },

  statTitle: {
    fontSize: 12,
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
    color: "#9ca3af",
    fontSize: 12,
  },

  purchaseCard: {
    marginBottom: 22,
    padding: 26,
    borderRadius: 20,
    background: "#ffffff",
    border:
      "1px solid #e5e7eb",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 25,
    boxShadow:
      "0 8px 24px rgba(15,23,42,.05)",
  },

  purchaseIcon: {
    fontSize: 34,
    marginBottom: 8,
  },

  purchaseTitle: {
    margin: 0,
    fontSize: 21,
    fontWeight: 850,
  },

  purchaseText: {
    maxWidth: 760,
    margin: "8px 0 0",
    color: "#6b7280",
    lineHeight: 1.6,
  },

  purchaseButton: {
    border: "none",
    background: "#111827",
    color: "#ffffff",
    borderRadius: 12,
    padding: "14px 20px",
    cursor: "pointer",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  card: {
    background: "#ffffff",
    border:
      "1px solid #e5e7eb",
    borderRadius: 18,
    overflow: "hidden",
    boxShadow:
      "0 8px 24px rgba(15,23,42,.05)",
  },

  cardHeader: {
    padding: "20px 22px",
    borderBottom:
      "1px solid #e5e7eb",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 15,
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

  refreshButton: {
    border:
      "1px solid #d1d5db",
    background: "#ffffff",
    color: "#111827",
    borderRadius: 10,
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    minWidth: 900,
    borderCollapse: "collapse",
  },

  th: {
    textAlign: "left",
    padding: "14px 16px",
    background: "#f9fafb",
    borderBottom:
      "1px solid #e5e7eb",
    fontSize: 12,
    textTransform: "uppercase",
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

  statusBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: 5,
    padding: "6px 10px",
    borderRadius: 999,
    background: "#f3f4f6",
    fontSize: 12,
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  actions: {
    display: "flex",
    gap: 7,
  },

  actionButton: {
    width: 36,
    height: 36,
    border:
      "1px solid #d1d5db",
    borderRadius: 9,
    background: "#ffffff",
    cursor: "pointer",
  },

  loading: {
    padding: 70,
    textAlign: "center",
    color: "#6b7280",
  },

  loadingIcon: {
    fontSize: 30,
    marginBottom: 8,
  },

  empty: {
    padding: 65,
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
    margin: "8px auto 18px",
  },

  emptyButton: {
    border: "none",
    background: "#111827",
    color: "#ffffff",
    borderRadius: 10,
    padding: "11px 17px",
    cursor: "pointer",
    fontWeight: 750,
  },

  overlay: {
    position: "fixed",
    inset: 0,
    background:
      "rgba(15,23,42,.62)",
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
      "0 25px 70px rgba(0,0,0,.25)",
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

  infoBox: {
    display: "flex",
    gap: 12,
    padding: 15,
    marginBottom: 20,
    borderRadius: 13,
    background: "#eff6ff",
    border:
      "1px solid #bfdbfe",
    color: "#1e40af",
  },

  infoText: {
    margin: "5px 0 0",
    fontSize: 13,
    lineHeight: 1.5,
  },

  label: {
    display: "block",
    marginTop: 15,
    marginBottom: 7,
    fontSize: 13,
    fontWeight: 750,
    color: "#374151",
  },

  input: {
    width: "100%",
    height: 45,
    border:
      "1px solid #d1d5db",
    borderRadius: 10,
    padding: "0 12px",
    background: "#ffffff",
    fontSize: 14,
    outline: "none",
    boxSizing: "border-box",
  },

  textarea: {
    width: "100%",
    border:
      "1px solid #d1d5db",
    borderRadius: 10,
    padding: 12,
    background: "#ffffff",
    fontSize: 14,
    outline: "none",
    resize: "vertical",
    boxSizing: "border-box",
  },

  summary: {
    marginTop: 20,
    padding: 17,
    borderRadius: 13,
    background: "#f9fafb",
  },

  summaryRow: {
    display: "flex",
    justifyContent: "space-between",
    gap: 15,
    padding: "8px 0",
  },

  modalFooter: {
    padding: 18,
    borderTop:
      "1px solid #e5e7eb",
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
  },

  cancelButton: {
    border:
      "1px solid #d1d5db",
    background: "#ffffff",
    color: "#111827",
    borderRadius: 10,
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 750,
  },

  submitButton: {
    border: "none",
    background: "#111827",
    color: "#ffffff",
    borderRadius: 10,
    padding: "11px 17px",
    cursor: "pointer",
    fontWeight: 800,
  },

  detailStatus: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: 15,
    borderRadius: 13,
    background: "#f9fafb",
    marginBottom: 15,
  },

  detailStatusIcon: {
    fontSize: 27,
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
    textAlign: "right",
    fontWeight: 700,
    fontSize: 14,
    overflowWrap: "anywhere",
  },

  smallText: {
    marginTop: 3,
    color: "#6b7280",
    fontSize: 12,
  },
}