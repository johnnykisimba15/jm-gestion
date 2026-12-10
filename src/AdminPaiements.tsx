
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type PaymentRequest = {
  id: string
  establishment_id: string
  abonnement_id: string | null
  formule: string
  moyen_paiement: string
  montant: number
  devise: string
  statut: string
  reference_paiement: string | null
  numero_recu: string | null
  commentaire: string | null
  date_demande: string | null
  date_confirmation: string | null
  numero_paiement: string | null
  created_at: string | null
  establishment_nom?: string
}

type Establishment = {
  id: string
  nom: string
}

type PaymentFilter = "tous" | "attente" | "valide" | "refuse"

type SupabaseErrorDetails = {
  message?: string
  details?: string
  hint?: string
  code?: string
}

// ============================================================
// FORMATS ET HELPERS
// ============================================================

const formatMoney = (
  amount: number | null | undefined,
  devise = "USD",
) =>
  `${new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(amount ?? 0))} ${devise || "USD"}`

const formatDate = (value: string | null) => {
  if (!value) return "—"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return "—"

  return date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

const formatDateTime = (value: string | null) => {
  if (!value) return "—"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return "—"

  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

const normalizeStatus = (status: string | null | undefined) =>
  (status ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "_")

const isPending = (status: string) =>
  ["en_attente", "pending", "en_cours"].includes(
    normalizeStatus(status),
  )

const isValidated = (status: string) =>
  [
    "valide",
    "validee",
    "confirme",
    "confirmee",
    "paye",
    "payee",
    "approved",
    "paid",
  ].includes(normalizeStatus(status))

const isRejected = (status: string) =>
  [
    "refuse",
    "refusee",
    "rejete",
    "rejetee",
    "rejected",
  ].includes(normalizeStatus(status))

function getStatusLabel(status: string) {
  if (isPending(status)) return "En attente"
  if (isValidated(status)) return "Validé"
  if (isRejected(status)) return "Refusé"

  if (
    ["annule", "annulee", "cancelled", "canceled"].includes(
      normalizeStatus(status),
    )
  ) {
    return "Annulé"
  }

  return status || "Inconnu"
}

function getFormulaLabel(formule: string) {
  const normalized = normalizeStatus(formule)

  if (
    ["annuel", "annuelle", "annuel_12_mois"].includes(normalized)
  ) {
    return "Annuelle"
  }

  if (
    ["mensuel", "mensuelle", "mensuel_1_mois"].includes(normalized)
  ) {
    return "Mensuelle"
  }

  return formule || "Non précisée"
}

function getPaymentMethodLabel(method: string) {
  const normalized = normalizeStatus(method)

  if (normalized === "airtel_money") return "Airtel Money"

  if (normalized === "mpesa" || normalized === "m_pesa") {
    return "M-Pesa"
  }

  if (normalized === "orange_money") return "Orange Money"

  return method || "Non précisé"
}

function getCurrencyTotals(payments: PaymentRequest[]) {
  const totals = new Map<string, number>()

  for (const payment of payments) {
    const currency = (payment.devise || "USD").toUpperCase()

    totals.set(
      currency,
      (totals.get(currency) ?? 0) +
        Number(payment.montant ?? 0),
    )
  }

  if (totals.size === 0) return "0 USD"

  return [...totals.entries()]
    .map(([currency, amount]) => formatMoney(amount, currency))
    .join(" · ")
}

function getErrorDetails(error: unknown): SupabaseErrorDetails {
  if (error && typeof error === "object") {
    const value = error as SupabaseErrorDetails

    return {
      message:
        typeof value.message === "string"
          ? value.message
          : undefined,
      details:
        typeof value.details === "string"
          ? value.details
          : undefined,
      hint:
        typeof value.hint === "string"
          ? value.hint
          : undefined,
      code:
        typeof value.code === "string"
          ? value.code
          : undefined,
    }
  }

  if (typeof error === "string") {
    return { message: error }
  }

  return { message: "Erreur inconnue" }
}

function formatError(error: unknown) {
  const details = getErrorDetails(error)

  return [
    details.message,
    details.code ? `Code : ${details.code}` : "",
    details.details ? `Détails : ${details.details}` : "",
    details.hint ? `Conseil : ${details.hint}` : "",
  ]
    .filter(Boolean)
    .join(" — ")
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function AdminPaiements() {
  const [payments, setPayments] = useState<PaymentRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [processingId, setProcessingId] = useState<string | null>(null)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<PaymentFilter>("tous")

  // ==========================================================
  // CHARGEMENT DES PAIEMENTS
  // ==========================================================

  const loadPayments = useCallback(async () => {
    setLoading(true)
    setError("")

    try {
      const { data, error: queryError } = await supabase
        .from("demandes_paiement_abonnement")
        .select(`
          id,
          establishment_id,
          abonnement_id,
          formule,
          moyen_paiement,
          montant,
          devise,
          statut,
          reference_paiement,
          numero_recu,
          commentaire,
          date_demande,
          date_confirmation,
          numero_paiement,
          created_at
        `)
        .order("created_at", { ascending: false })

      if (queryError) throw queryError

      const rows: PaymentRequest[] = (data ?? []).map((row) => ({
        ...row,
        montant: Number(row.montant ?? 0),
        devise: row.devise || "USD",
        statut: row.statut || "en_attente",
      }))

      const establishmentIds = [
        ...new Set(
          rows
            .map((row) => row.establishment_id)
            .filter(Boolean),
        ),
      ]

      let establishmentNames = new Map<string, string>()

      if (establishmentIds.length > 0) {
        const {
          data: establishments,
          error: establishmentError,
        } = await supabase
          .from("etablissements")
          .select("id, nom")
          .in("id", establishmentIds)

        if (establishmentError) {
          console.error(
            "Erreur récupération des établissements :",
            establishmentError,
          )
        } else if (establishments) {
          establishmentNames = new Map(
            (establishments as Establishment[]).map((item) => [
              item.id,
              item.nom,
            ]),
          )
        }
      }

      setPayments(
        rows.map((row) => ({
          ...row,
          establishment_nom:
            establishmentNames.get(row.establishment_id) || "",
        })),
      )
    } catch (err: unknown) {
      console.error("Erreur chargement paiements :", err)

      setError(
        `Impossible de charger les demandes : ${formatError(err)}`,
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadPayments()
  }, [loadPayments])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const statistics = useMemo(() => {
    const receivedPayments = payments.filter((payment) =>
      isValidated(payment.statut),
    )

    const pendingPayments = payments.filter((payment) =>
      isPending(payment.statut),
    )

    const rejectedCount = payments.filter((payment) =>
      isRejected(payment.statut),
    ).length

    return {
      received: getCurrencyTotals(receivedPayments),
      pending: getCurrencyTotals(pendingPayments),
      failures: rejectedCount,
      pendingCount: pendingPayments.length,
    }
  }, [payments])

  // ==========================================================
  // RECHERCHE ET FILTRES
  // ==========================================================

  const filteredPayments = useMemo(() => {
    const query = search.trim().toLowerCase()

    return payments.filter((payment) => {
      let matchesFilter = true

      if (filter === "attente") {
        matchesFilter = isPending(payment.statut)
      } else if (filter === "valide") {
        matchesFilter = isValidated(payment.statut)
      } else if (filter === "refuse") {
        matchesFilter = isRejected(payment.statut)
      }

      if (!matchesFilter) return false
      if (!query) return true

      const searchable = [
        payment.id,
        payment.establishment_id,
        payment.establishment_nom,
        payment.formule,
        payment.moyen_paiement,
        payment.reference_paiement,
        payment.numero_recu,
        payment.numero_paiement,
        payment.statut,
        payment.commentaire,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()

      return searchable.includes(query)
    })
  }, [payments, search, filter])

  // ==========================================================
  // VALIDATION D'UN PAIEMENT
  // ==========================================================

  const validatePayment = async (payment: PaymentRequest) => {
    if (!isPending(payment.statut)) {
      setError("Cette demande n'est plus en attente.")
      return
    }

    if (!payment.numero_recu?.trim()) {
      setError(
        "La référence réelle de transaction n'est pas renseignée. Vérifiez le paiement et complétez cette information avant de valider.",
      )
      return
    }

    const confirmed = window.confirm(
      `Avant de valider, vérifiez réellement la transaction auprès du service Mobile Money.\n\nÉtablissement : ${payment.establishment_nom || payment.establishment_id}\nFormule : ${getFormulaLabel(payment.formule)}\nMoyen : ${getPaymentMethodLabel(payment.moyen_paiement)}\nTéléphone : ${payment.numero_paiement || "Non renseigné"}\nRéférence de transaction : ${payment.numero_recu}\nMontant déclaré : ${formatMoney(payment.montant, payment.devise)}\n\nConfirmez-vous que l'argent a bien été reçu ?`,
    )

    if (!confirmed) return

    setProcessingId(payment.id)
    setError("")
    setSuccess("")

    try {
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession()

      if (sessionError) {
        throw new Error(
          `Impossible de vérifier la session : ${sessionError.message}`,
        )
      }

      if (!sessionData.session) {
        throw new Error(
          "Votre session a expiré. Reconnectez-vous avant de valider ce paiement.",
        )
      }

      const { error: rpcError } = await supabase.rpc(
        "valider_demande_paiement_abonnement",
        {
          p_demande_id: payment.id,
        },
      )

      if (rpcError) {
        console.error("Erreur SQL validation paiement :", rpcError)
        throw rpcError
      }

      const { data: updatedPayment, error: verifyError } =
        await supabase
          .from("demandes_paiement_abonnement")
          .select("id, statut, date_confirmation")
          .eq("id", payment.id)
          .maybeSingle()

      if (verifyError) {
        console.error(
          "Erreur vérification après validation :",
          verifyError,
        )

        await loadPayments()

        setSuccess(
          "La fonction SQL s'est exécutée sans erreur, mais le statut n'a pas pu être vérifié. Actualisez les données avant de confirmer l'activation de l'abonnement.",
        )

        return
      }

      if (!updatedPayment) {
        await loadPayments()

        setError(
          "La fonction SQL a été exécutée, mais cette demande est introuvable lors de la vérification. Contrôlez les données dans Supabase.",
        )

        return
      }

      if (!isValidated(updatedPayment.statut)) {
        await loadPayments()

        setError(
          `La fonction SQL s'est exécutée, mais le paiement n'est pas confirmé. Statut actuel : ${updatedPayment.statut || "inconnu"}. Vérifiez la fonction SQL et les données de l'abonnement.`,
        )

        return
      }

      setSuccess(
        "Paiement validé. Le statut de la demande est confirmé dans Supabase. Vérifiez également que l'abonnement de l'établissement est actif.",
      )

      await loadPayments()
    } catch (err: unknown) {
      console.error(
        "Erreur détaillée de validation du paiement :",
        err,
      )

      setError(`Échec de validation : ${formatError(err)}`)
    } finally {
      setProcessingId(null)
    }
  }

  // ==========================================================
  // REFUS D'UN PAIEMENT
  // ==========================================================

  const rejectPayment = async (payment: PaymentRequest) => {
    if (!isPending(payment.statut)) {
      setError("Cette demande n'est plus en attente.")
      return
    }

    const reason = window.prompt(
      "Motif du refus du paiement :",
    )

    if (reason === null) return

    setProcessingId(payment.id)
    setError("")
    setSuccess("")

    try {
      const now = new Date().toISOString()

      const { data, error: updateError } = await supabase
        .from("demandes_paiement_abonnement")
        .update({
          statut: "refuse",
          commentaire:
            reason.trim() ||
            "Paiement refusé par le super-administrateur.",
          date_confirmation: now,
          updated_at: now,
        })
        .eq("id", payment.id)
        .eq("statut", payment.statut)
        .select("id, statut")

      if (updateError) throw updateError

      if (!data || data.length === 0) {
        throw new Error(
          "Aucune demande n'a été modifiée. Vérifiez les droits administrateur, les règles RLS et le statut actuel du paiement.",
        )
      }

      setSuccess("La demande de paiement a été refusée.")

      await loadPayments()
    } catch (err: unknown) {
      console.error("Erreur refus paiement :", err)

      setError(
        `Impossible de refuser cette demande : ${formatError(err)}`,
      )
    } finally {
      setProcessingId(null)
    }
  }

  // ==========================================================
  // AFFICHAGE
  // ==========================================================

  return (
    <div className="jm-payments-page" style={styles.page}>
      <style>{`
        .jm-payments-page,
        .jm-payments-page * {
          box-sizing: border-box;
        }

        .jm-payments-page {
          width: 100%;
          min-width: 0;
        }

        .jm-payments-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 18px;
          flex-wrap: wrap;
          margin-bottom: 25px;
        }

        .jm-payments-summary {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
          margin-bottom: 22px;
        }

        .jm-payments-toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 13px;
          margin-bottom: 17px;
        }

        .jm-payments-search {
          flex: 1;
          min-width: 220px;
          max-width: 420px;
          padding: 12px 14px;
          border: 1px solid #E5E7EB;
          border-radius: 10px;
          background: #FFFFFF;
          color: #111827;
          font-size: 13px;
          outline: none;
        }

        .jm-payments-search:focus {
          border-color: #8F1D1D;
          box-shadow: 0 0 0 3px #F4E2E2;
        }

        .jm-payments-filters {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
        }

        .jm-payments-filter {
          border: 1px solid #E5E7EB;
          border-radius: 9px;
          background: #FFFFFF;
          color: #4B5563;
          padding: 9px 12px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: .2s;
        }

        .jm-payments-filter:hover {
          border-color: #8F1D1D;
          color: #8F1D1D;
        }

        .jm-payments-filter.active {
          background: #8F1D1D;
          border-color: #8F1D1D;
          color: #FFFFFF;
        }

        .jm-payments-refresh {
          border: none;
          border-radius: 9px;
          background: #8F1D1D;
          color: #FFFFFF;
          padding: 11px 16px;
          font-weight: 800;
          font-size: 12px;
          cursor: pointer;
        }

        .jm-payments-refresh:hover {
          background: #5F0F0F;
        }

        .jm-payments-refresh:disabled {
          opacity: .55;
          cursor: not-allowed;
        }

        .jm-payments-table {
          width: 100%;
          min-width: 1120px;
          border-collapse: collapse;
        }

        .jm-payments-table th {
          padding: 14px;
          background: #5F0F0F;
          color: #FFFFFF;
          text-align: left;
          font-size: 12px;
          white-space: nowrap;
        }

        .jm-payments-table td {
          padding: 14px;
          border-bottom: 1px solid #EEEEEE;
          color: #374151;
          font-size: 12px;
          vertical-align: middle;
        }

        .jm-payments-table tbody tr:hover {
          background: #FFF9F9;
        }

        .jm-payments-table tbody tr:last-child td {
          border-bottom: none;
        }

        .jm-payments-table-wrapper {
          width: 100%;
          overflow-x: auto;
        }

        .jm-payments-action {
          border: none;
          border-radius: 8px;
          padding: 8px 10px;
          font-size: 11px;
          font-weight: 800;
          cursor: pointer;
          white-space: nowrap;
        }

        .jm-payments-action:disabled {
          opacity: .5;
          cursor: not-allowed;
        }

        .jm-payments-validate {
          background: #8F1D1D;
          color: #FFFFFF;
        }

        .jm-payments-validate:hover {
          background: #5F0F0F;
        }

        .jm-payments-reject {
          background: #FCE8E8;
          color: #A61B1B;
          border: 1px solid #F2CACA;
        }

        .jm-payments-reject:hover {
          background: #F5D5D5;
        }

        @media (max-width: 850px) {
          .jm-payments-summary {
            grid-template-columns: 1fr;
          }

          .jm-payments-toolbar {
            align-items: stretch;
            flex-direction: column;
          }

          .jm-payments-search {
            width: 100%;
            max-width: none;
          }

          .jm-payments-filters {
            width: 100%;
          }
        }

        @media (max-width: 520px) {
          .jm-payments-page {
            padding: 15px !important;
          }

          .jm-payments-filters {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .jm-payments-filter {
            width: 100%;
          }
        }
      `}</style>

      <div style={styles.content}>
        {/* EN-TÊTE */}

        <div className="jm-payments-header">
          <div>
            <div style={styles.eyebrow}>
              ESPACE CONCEPTEUR
            </div>

            <h1 style={styles.title}>Paiements</h1>

            <p style={styles.description}>
              Vérifiez les transactions Mobile Money avant
              d'activer les abonnements des établissements.
            </p>

            <div style={styles.adminBadge}>
              🛡️ Administrateur JM
            </div>
          </div>

          <button
            type="button"
            className="jm-payments-refresh"
            onClick={() => void loadPayments()}
            disabled={loading || processingId !== null}
          >
            ↻ {loading ? "Chargement..." : "Actualiser"}
          </button>
        </div>

        {/* MESSAGES */}

        {error && (
          <div role="alert" style={styles.errorBox}>
            <strong>⚠️ Erreur :</strong>
            <div>{error}</div>
          </div>
        )}

        {success && (
          <div role="status" style={styles.successBox}>
            <strong>✓ Opération :</strong>
            <div>{success}</div>
          </div>
        )}

        {/* STATISTIQUES */}

        <div className="jm-payments-summary">
          <Summary
            icon="💰"
            title="Montants validés"
            value={statistics.received}
            color="#16803C"
            background="#E7F7EC"
          />

          <Summary
            icon="⏳"
            title={`En attente (${statistics.pendingCount})`}
            value={statistics.pending}
            color="#A16207"
            background="#FFF4DB"
          />

          <Summary
            icon="❌"
            title="Demandes refusées"
            value={String(statistics.failures)}
            color="#B42318"
            background="#FCE8E8"
          />
        </div>

        {/* RECHERCHE ET FILTRES */}

        <div className="jm-payments-toolbar">
          <input
            className="jm-payments-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher un client, une référence, un téléphone..."
            aria-label="Rechercher une demande de paiement"
          />

          <div className="jm-payments-filters">
            <FilterButton
              active={filter === "tous"}
              onClick={() => setFilter("tous")}
            >
              Tous
            </FilterButton>

            <FilterButton
              active={filter === "attente"}
              onClick={() => setFilter("attente")}
            >
              En attente
            </FilterButton>

            <FilterButton
              active={filter === "valide"}
              onClick={() => setFilter("valide")}
            >
              Validés
            </FilterButton>

            <FilterButton
              active={filter === "refuse"}
              onClick={() => setFilter("refuse")}
            >
              Refusés
            </FilterButton>
          </div>
        </div>

        {/* TABLEAU */}

        <div style={styles.tableCard}>
          <div style={styles.tableHeader}>
            <div>
              <h2 style={styles.sectionTitle}>
                Demandes de paiement
              </h2>

              <p style={styles.sectionDescription}>
                Consultez et traitez les transactions des établissements.
              </p>
            </div>

            <span style={styles.countBadge}>
              {filteredPayments.length} demande(s)
            </span>
          </div>

          {loading ? (
            <div style={styles.empty}>
              <div style={styles.emptyIcon}>⏳</div>
              <strong>Chargement des paiements...</strong>
              <span>Veuillez patienter.</span>
            </div>
          ) : filteredPayments.length === 0 ? (
            <div style={styles.empty}>
              <div style={styles.emptyIcon}>💳</div>

              <strong style={styles.emptyTitle}>
                Aucune demande trouvée
              </strong>

              <span>
                Essayez un autre filtre ou cliquez sur Actualiser.
              </span>
            </div>
          ) : (
            <div className="jm-payments-table-wrapper">
              <table className="jm-payments-table">
                <thead>
                  <tr>
                    <th>Demande et références</th>
                    <th>Établissement</th>
                    <th>Formule</th>
                    <th>Paiement</th>
                    <th>Montant</th>
                    <th>Date</th>
                    <th>Statut</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredPayments.map((payment) => (
                    <tr key={payment.id}>
                      {/* RÉFÉRENCES */}

                      <td>
                        <strong style={styles.requestId}>
                          #{payment.id.slice(0, 8)}
                        </strong>

                        {payment.reference_paiement && (
                          <small style={styles.secondaryText}>
                            Réf. JM GESTION :
                            <strong>
                              {" "}{payment.reference_paiement}
                            </strong>
                          </small>
                        )}

                        {payment.numero_recu && (
                          <small style={styles.transactionReference}>
                            Réf. transaction :
                            <strong>
                              {" "}{payment.numero_recu}
                            </strong>
                          </small>
                        )}

                        {!payment.numero_recu?.trim() &&
                          isPending(payment.statut) && (
                            <small style={styles.missingReference}>
                              Référence de transaction non renseignée
                            </small>
                          )}
                      </td>

                      {/* ÉTABLISSEMENT */}

                      <td>
                        <strong style={styles.establishmentName}>
                          {payment.establishment_nom ||
                            `Établissement ${payment.establishment_id.slice(0, 8)}`}
                        </strong>

                        <small style={styles.secondaryText}>
                          ID : {payment.establishment_id.slice(0, 8)}
                        </small>
                      </td>

                      {/* FORMULE */}

                      <td>
                        <span style={styles.formule}>
                          {getFormulaLabel(payment.formule)}
                        </span>
                      </td>

                      {/* MOYEN DE PAIEMENT */}

                      <td>
                        <strong>
                          {getPaymentMethodLabel(
                            payment.moyen_paiement,
                          )}
                        </strong>

                        {payment.numero_paiement && (
                          <small style={styles.secondaryText}>
                            Téléphone : {payment.numero_paiement}
                          </small>
                        )}
                      </td>

                      {/* MONTANT */}

                      <td>
                        <strong style={styles.amount}>
                          {formatMoney(
                            payment.montant,
                            payment.devise,
                          )}
                        </strong>
                      </td>

                      {/* DATE */}

                      <td style={styles.dateCell}>
                        {formatDateTime(
                          payment.date_demande ?? payment.created_at,
                        )}
                      </td>

                      {/* STATUT */}

                      <td>
                        <StatusBadge status={payment.statut} />
                      </td>

                      {/* ACTIONS */}

                      <td>
                        {isPending(payment.statut) ? (
                          <div style={styles.actions}>
                            <button
                              type="button"
                              className="jm-payments-action jm-payments-validate"
                              disabled={processingId !== null}
                              onClick={() =>
                                void validatePayment(payment)
                              }
                            >
                              {processingId === payment.id
                                ? "Traitement..."
                                : "✓ Valider"}
                            </button>

                            <button
                              type="button"
                              className="jm-payments-action jm-payments-reject"
                              disabled={processingId !== null}
                              onClick={() =>
                                void rejectPayment(payment)
                              }
                            >
                              Refuser
                            </button>
                          </div>
                        ) : (
                          <span style={styles.noAction}>
                            {payment.date_confirmation
                              ? `Traité le ${formatDate(payment.date_confirmation)}`
                              : getStatusLabel(payment.statut)}
                          </span>
                        )}

                        {payment.commentaire && (
                          <small style={styles.comment}>
                            {payment.commentaire}
                          </small>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div style={styles.tableFooter}>
            {filteredPayments.length} résultat(s) affiché(s)
            sur {payments.length} demande(s).
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// CARTE STATISTIQUE
// ============================================================

function Summary({
  icon,
  title,
  value,
  color,
  background,
}: {
  icon: string
  title: string
  value: string
  color: string
  background: string
}) {
  return (
    <div style={styles.summaryCard}>
      <div
        style={{
          ...styles.summaryIcon,
          background,
        }}
      >
        {icon}
      </div>

      <div style={styles.summaryContent}>
        <span style={styles.summaryTitle}>{title}</span>

        <strong
          style={{
            ...styles.summaryValue,
            color,
          }}
        >
          {value}
        </strong>
      </div>
    </div>
  )
}

// ============================================================
// BOUTONS DE FILTRE
// ============================================================

function FilterButton({
  active,
  children,
  onClick,
}: {
  active: boolean
  children: ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`jm-payments-filter${active ? " active" : ""}`}
    >
      {children}
    </button>
  )
}

// ============================================================
// BADGE DE STATUT
// ============================================================

function StatusBadge({ status }: { status: string }) {
  let badgeStyle = styles.statusNeutral

  if (isPending(status)) {
    badgeStyle = styles.statusPending
  }

  if (isValidated(status)) {
    badgeStyle = styles.statusValidated
  }

  if (isRejected(status)) {
    badgeStyle = styles.statusRejected
  }

  return (
    <span style={badgeStyle}>
      {getStatusLabel(status)}
    </span>
  )
}

// ============================================================
// DESIGN JM GESTION
// ============================================================

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100%",
    width: "100%",
    padding: 0,
    background: "#F7F8FA",
    color: "#111827",
  },

  content: {
    maxWidth: 1600,
    margin: "0 auto",
    padding: 25,
  },

  eyebrow: {
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: 1.4,
    color: "#8F1D1D",
    marginBottom: 8,
  },

  title: {
    margin: 0,
    color: "#111111",
    fontSize: 28,
    fontWeight: 800,
  },

  description: {
    margin: "8px 0 12px",
    color: "#6B7280",
    fontSize: 13,
    lineHeight: 1.6,
    maxWidth: 650,
  },

  adminBadge: {
    display: "inline-flex",
    alignItems: "center",
    padding: "7px 11px",
    borderRadius: 8,
    background: "#F4E2E2",
    color: "#8F1D1D",
    fontSize: 11,
    fontWeight: 800,
  },

  errorBox: {
    padding: 15,
    marginBottom: 16,
    borderRadius: 11,
    border: "1px solid #F2CACA",
    background: "#FCE8E8",
    color: "#A61B1B",
    fontSize: 13,
    lineHeight: 1.7,
    overflowWrap: "anywhere",
  },

  successBox: {
    padding: 15,
    marginBottom: 16,
    borderRadius: 11,
    border: "1px solid #D1E7D7",
    background: "#EAF6ED",
    color: "#166534",
    fontSize: 13,
    lineHeight: 1.7,
    overflowWrap: "anywhere",
  },

  summaryCard: {
    display: "flex",
    alignItems: "center",
    gap: 14,
    minWidth: 0,
    padding: 19,
    background: "#FFFFFF",
    border: "1px solid #E5E7EB",
    borderRadius: 15,
    boxShadow: "0 2px 8px rgba(0,0,0,0.025)",
  },

  summaryIcon: {
    width: 48,
    height: 48,
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    fontSize: 22,
  },

  summaryContent: {
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },

  summaryTitle: {
    color: "#6B7280",
    fontSize: 12,
    fontWeight: 600,
  },

  summaryValue: {
    fontSize: 20,
    fontWeight: 800,
    overflowWrap: "anywhere",
  },

  tableCard: {
    background: "#FFFFFF",
    border: "1px solid #E5E7EB",
    borderRadius: 15,
    overflow: "hidden",
    boxShadow: "0 2px 8px rgba(0,0,0,0.025)",
  },

  tableHeader: {
    padding: "19px 20px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
    borderBottom: "1px solid #EEEEEE",
  },

  sectionTitle: {
    margin: 0,
    color: "#111111",
    fontSize: 17,
    fontWeight: 800,
  },

  sectionDescription: {
    margin: "6px 0 0",
    color: "#6B7280",
    fontSize: 12,
  },

  countBadge: {
    display: "inline-flex",
    padding: "7px 11px",
    borderRadius: 20,
    background: "#F4E2E2",
    color: "#8F1D1D",
    fontSize: 11,
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  requestId: {
    display: "block",
    color: "#111827",
    fontSize: 12,
  },

  establishmentName: {
    display: "block",
    color: "#111827",
    fontSize: 12,
  },

  secondaryText: {
    display: "block",
    marginTop: 5,
    color: "#6B7280",
    fontSize: 10,
    overflowWrap: "anywhere",
  },

  transactionReference: {
    display: "block",
    marginTop: 6,
    color: "#166534",
    fontSize: 10,
    fontWeight: 700,
    overflowWrap: "anywhere",
  },

  missingReference: {
    display: "block",
    marginTop: 6,
    color: "#A16207",
    fontSize: 10,
    fontWeight: 700,
    overflowWrap: "anywhere",
  },

  formule: {
    display: "inline-flex",
    padding: "6px 9px",
    borderRadius: 7,
    background: "#F4E2E2",
    color: "#8F1D1D",
    fontSize: 11,
    fontWeight: 800,
  },

  amount: {
    color: "#111827",
    fontSize: 12,
    whiteSpace: "nowrap",
  },

  dateCell: {
    whiteSpace: "nowrap",
    color: "#4B5563",
  },

  statusPending: {
    display: "inline-flex",
    padding: "6px 10px",
    borderRadius: 20,
    background: "#FFF4DB",
    color: "#A16207",
    fontSize: 10,
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  statusValidated: {
    display: "inline-flex",
    padding: "6px 10px",
    borderRadius: 20,
    background: "#E7F7EC",
    color: "#16803C",
    fontSize: 10,
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  statusRejected: {
    display: "inline-flex",
    padding: "6px 10px",
    borderRadius: 20,
    background: "#FCE8E8",
    color: "#B42318",
    fontSize: 10,
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  statusNeutral: {
    display: "inline-flex",
    padding: "6px 10px",
    borderRadius: 20,
    background: "#F3F4F6",
    color: "#4B5563",
    fontSize: 10,
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  actions: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 7,
  },

  noAction: {
    display: "block",
    color: "#6B7280",
    fontSize: 10,
    lineHeight: 1.5,
  },

  comment: {
    display: "block",
    maxWidth: 200,
    marginTop: 6,
    color: "#6B7280",
    fontSize: 10,
    overflowWrap: "anywhere",
  },

  empty: {
    minHeight: 240,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    padding: 30,
    textAlign: "center",
    color: "#6B7280",
    fontSize: 13,
  },

  emptyIcon: {
    fontSize: 36,
    marginBottom: 5,
  },

  emptyTitle: {
    color: "#374151",
    fontSize: 14,
  },

  tableFooter: {
    padding: "12px 18px",
    borderTop: "1px solid #EEEEEE",
    color: "#9CA3AF",
    fontSize: 11,
  },
}
