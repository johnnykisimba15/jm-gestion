import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react"

import { supabase } from "./lib/supabaseClient"

type Client = {
  id: string
  nom: string
  postnom: string | null
  prenom: string | null
  telephone: string | null
}

type ReservationClient = {
  id: string
  nom: string
  postnom: string | null
  prenom: string | null
  telephone: string | null
}

type Reservation = {
  id: string
  etablissement_id: string
  client_id: string | null
  date_reservation: string
  heure_debut: string | null
  heure_fin: string | null
  type_evenement: string
  nombre_personnes: number | null
  montant_total: number
  acompte: number
  reste_a_payer: number
  devise: "CDF" | "USD"
  statut:
    | "en_attente"
    | "confirmee"
    | "annulee"
    | "terminee"
  description: string | null
  created_at: string
  updated_at: string
  client?: ReservationClient | null
}

type ReservationsProps = {
  establishmentId: string
  onBack: () => void
}

type FormData = {
  client_id: string
  date_reservation: string
  heure_debut: string
  heure_fin: string
  type_evenement: string
  nombre_personnes: string
  montant_total: string
  acompte: string
  devise: "CDF" | "USD"
  statut:
    | "en_attente"
    | "confirmee"
    | "annulee"
    | "terminee"
  description: string
}

type ReservationStatus =
  | "en_attente"
  | "confirmee"
  | "annulee"
  | "terminee"

const emptyForm: FormData = {
  client_id: "",
  date_reservation: "",
  heure_debut: "",
  heure_fin: "",
  type_evenement: "",
  nombre_personnes: "",
  montant_total: "",
  acompte: "0",
  devise: "CDF",
  statut: "en_attente",
  description: "",
}

function formatMoney(
  value: number,
  devise: "CDF" | "USD" | string,
) {
  return `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)} ${devise}`
}

function getClientName(
  client?: Client | ReservationClient | null,
) {
  if (!client) {
    return "Client non renseigné"
  }

  return [
    client.nom,
    client.postnom,
    client.prenom,
  ]
    .filter(Boolean)
    .join(" ")
}

function getStatusLabel(
  status: ReservationStatus,
) {
  const labels: Record<
    ReservationStatus,
    string
  > = {
    en_attente: "En attente",
    confirmee: "Confirmée",
    annulee: "Annulée",
    terminee: "Terminée",
  }

  return labels[status]
}

function getStatusStyle(
  status: ReservationStatus,
): CSSProperties {
  const styles: Record<
    ReservationStatus,
    CSSProperties
  > = {
    en_attente: {
      background: "#fef3c7",
      color: "#92400e",
    },
    confirmee: {
      background: "#dcfce7",
      color: "#166534",
    },
    annulee: {
      background: "#fee2e2",
      color: "#991b1b",
    },
    terminee: {
      background: "#e0e7ff",
      color: "#3730a3",
    },
  }

  return styles[status]
}

export default function Reservations({
  establishmentId,
  onBack,
}: ReservationsProps) {
  const [
    reservations,
    setReservations,
  ] = useState<Reservation[]>([])

  const [clients, setClients] =
    useState<Client[]>([])

  const [loading, setLoading] =
    useState(true)

  const [saving, setSaving] =
    useState(false)

  const [showForm, setShowForm] =
    useState(false)

  const [editingId, setEditingId] =
    useState<string | null>(null)

  const [form, setForm] =
    useState<FormData>(emptyForm)

  const [search, setSearch] =
    useState("")

  const [statusFilter, setStatusFilter] =
    useState<"tous" | ReservationStatus>(
      "tous",
    )

  const [deviseFilter, setDeviseFilter] =
    useState<"toutes" | "CDF" | "USD">(
      "toutes",
    )

  const [errorMessage, setErrorMessage] =
    useState("")

  const [successMessage, setSuccessMessage] =
    useState("")

  async function loadData() {
    try {
      setLoading(true)
      setErrorMessage("")

      const [
        reservationsResponse,
        clientsResponse,
      ] = await Promise.all([
        supabase
          .from("reservations")
          .select(`
            *,
            client:clients(
              id,
              nom,
              postnom,
              prenom,
              telephone
            )
          `)
          .eq(
            "etablissement_id",
            establishmentId,
          )
          .order("date_reservation", {
            ascending: true,
          })
          .order("heure_debut", {
            ascending: true,
          }),

        supabase
          .from("clients")
          .select(
            "id, nom, postnom, prenom, telephone",
          )
          .eq(
            "etablissement_id",
            establishmentId,
          )
          .order("nom", {
            ascending: true,
          }),
      ])

      if (reservationsResponse.error) {
        throw reservationsResponse.error
      }

      if (clientsResponse.error) {
        throw clientsResponse.error
      }

      setReservations(
        (reservationsResponse.data ||
          []) as Reservation[],
      )

      setClients(
        (clientsResponse.data ||
          []) as Client[],
      )
    } catch (error: unknown) {
      console.error(
        "Erreur chargement réservations :",
        error,
      )

      if (error instanceof Error) {
        setErrorMessage(error.message)
      } else {
        setErrorMessage(
          "Impossible de charger les réservations.",
        )
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [establishmentId])

  const filteredReservations =
    useMemo(() => {
      const term = search
        .toLowerCase()
        .trim()

      return reservations.filter(
        (reservation) => {
          const clientName =
            getClientName(
              reservation.client,
            ).toLowerCase()

          const matchesSearch =
            !term ||
            clientName.includes(term) ||
            reservation.type_evenement
              .toLowerCase()
              .includes(term) ||
            reservation.date_reservation.includes(
              term,
            )

          const matchesStatus =
            statusFilter === "tous" ||
            reservation.statut ===
              statusFilter

          const matchesDevise =
            deviseFilter === "toutes" ||
            reservation.devise ===
              deviseFilter

          return (
            matchesSearch &&
            matchesStatus &&
            matchesDevise
          )
        },
      )
    }, [
      reservations,
      search,
      statusFilter,
      deviseFilter,
    ])

  const statistics = useMemo(() => {
    const activeReservations =
      reservations.filter(
        (item) =>
          item.statut !== "annulee",
      )

    const confirmed =
      reservations.filter(
        (item) =>
          item.statut === "confirmee",
      ).length

    const pending =
      reservations.filter(
        (item) =>
          item.statut === "en_attente",
      ).length

    const cancelled =
      reservations.filter(
        (item) =>
          item.statut === "annulee",
      ).length

    const cdfTotal =
      activeReservations
        .filter(
          (item) =>
            item.devise === "CDF",
        )
        .reduce(
          (sum, item) =>
            sum +
            Number(
              item.montant_total || 0,
            ),
          0,
        )

    const usdTotal =
      activeReservations
        .filter(
          (item) =>
            item.devise === "USD",
        )
        .reduce(
          (sum, item) =>
            sum +
            Number(
              item.montant_total || 0,
            ),
          0,
        )

    const cdfRestant =
      activeReservations
        .filter(
          (item) =>
            item.devise === "CDF",
        )
        .reduce(
          (sum, item) =>
            sum +
            Number(
              item.reste_a_payer || 0,
            ),
          0,
        )

    const usdRestant =
      activeReservations
        .filter(
          (item) =>
            item.devise === "USD",
        )
        .reduce(
          (sum, item) =>
            sum +
            Number(
              item.reste_a_payer || 0,
            ),
          0,
        )

    return {
      total: reservations.length,
      confirmed,
      pending,
      cancelled,
      cdfTotal,
      usdTotal,
      cdfRestant,
      usdRestant,
    }
  }, [reservations])

  function updateField<K extends keyof FormData>(
    field: K,
    value: FormData[K],
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  function openCreateForm() {
    setEditingId(null)

    setForm({
      ...emptyForm,
      date_reservation:
        new Date()
          .toISOString()
          .split("T")[0],
    })

    setErrorMessage("")
    setSuccessMessage("")
    setShowForm(true)
  }

  function openEditForm(
    reservation: Reservation,
  ) {
    setEditingId(reservation.id)

    setForm({
      client_id:
        reservation.client_id || "",

      date_reservation:
        reservation.date_reservation || "",

      heure_debut:
        reservation.heure_debut || "",

      heure_fin:
        reservation.heure_fin || "",

      type_evenement:
        reservation.type_evenement || "",

      nombre_personnes:
        reservation.nombre_personnes !=
        null
          ? String(
              reservation.nombre_personnes,
            )
          : "",

      montant_total: String(
        reservation.montant_total || 0,
      ),

      acompte: String(
        reservation.acompte || 0,
      ),

      devise: reservation.devise,

      statut: reservation.statut,

      description:
        reservation.description || "",
    })

    setErrorMessage("")
    setSuccessMessage("")
    setShowForm(true)
  }

  function closeForm() {
    if (saving) {
      return
    }

    setShowForm(false)
    setEditingId(null)
    setForm(emptyForm)
  }

  function calculateRemainder() {
    const total =
      Number(form.montant_total) || 0

    const acompte =
      Number(form.acompte) || 0

    return Math.max(
      0,
      total - acompte,
    )
  }

  async function checkDateConflict() {
    let query = supabase
      .from("reservations")
      .select(
        "id, date_reservation, heure_debut, heure_fin, statut",
      )
      .eq(
        "etablissement_id",
        establishmentId,
      )
      .eq(
        "date_reservation",
        form.date_reservation,
      )
      .neq("statut", "annulee")

    if (editingId) {
      query = query.neq(
        "id",
        editingId,
      )
    }

    const { data, error } =
      await query

    if (error) {
      throw error
    }

    if (!data || data.length === 0) {
      return false
    }

    /*
     * Si aucune heure n'est renseignée,
     * la réservation bloque toute la journée.
     */

    if (
      !form.heure_debut ||
      !form.heure_fin
    ) {
      return true
    }

    const newStart =
      form.heure_debut

    const newEnd =
      form.heure_fin

    return data.some(
      (existing) => {
        if (
          !existing.heure_debut ||
          !existing.heure_fin
        ) {
          return true
        }

        return (
          newStart <
            existing.heure_fin &&
          newEnd >
            existing.heure_debut
        )
      },
    )
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    try {
      setSaving(true)
      setErrorMessage("")
      setSuccessMessage("")

      if (!form.client_id) {
        throw new Error(
          "Veuillez sélectionner un client.",
        )
      }

      if (!form.date_reservation) {
        throw new Error(
          "Veuillez sélectionner la date.",
        )
      }

      if (!form.type_evenement.trim()) {
        throw new Error(
          "Veuillez indiquer le type d'événement.",
        )
      }

      const total =
        Number(form.montant_total)

      const acompte =
        Number(form.acompte)

      if (
        Number.isNaN(total) ||
        total < 0
      ) {
        throw new Error(
          "Le montant total est invalide.",
        )
      }

      if (
        Number.isNaN(acompte) ||
        acompte < 0
      ) {
        throw new Error(
          "L'acompte est invalide.",
        )
      }

      if (acompte > total) {
        throw new Error(
          "L'acompte ne peut pas dépasser le montant total.",
        )
      }

      const nombrePersonnes =
        form.nombre_personnes
          ? Number(
              form.nombre_personnes,
            )
          : null

      if (
        nombrePersonnes !== null &&
        (!Number.isInteger(
          nombrePersonnes,
        ) ||
          nombrePersonnes <= 0)
      ) {
        throw new Error(
          "Le nombre de personnes est invalide.",
        )
      }

      if (
        form.heure_debut &&
        form.heure_fin &&
        form.heure_fin <=
          form.heure_debut
      ) {
        throw new Error(
          "L'heure de fin doit être après l'heure de début.",
        )
      }

      const conflict =
        await checkDateConflict()

      if (conflict) {
        throw new Error(
          "Cette date ou cette plage horaire est déjà réservée.",
        )
      }

      const reste = Math.max(
        0,
        total - acompte,
      )

      const payload = {
        etablissement_id:
          establishmentId,

        client_id:
          form.client_id,

        date_reservation:
          form.date_reservation,

        heure_debut:
          form.heure_debut || null,

        heure_fin:
          form.heure_fin || null,

        type_evenement:
          form.type_evenement.trim(),

        nombre_personnes:
          nombrePersonnes,

        montant_total: total,

        acompte,

        reste_a_payer: reste,

        devise: form.devise,

        statut: form.statut,

        description:
          form.description.trim() ||
          null,

        updated_at:
          new Date().toISOString(),
      }

      if (editingId) {
        const { error } =
          await supabase
            .from("reservations")
            .update(payload)
            .eq(
              "id",
              editingId,
            )
            .eq(
              "etablissement_id",
              establishmentId,
            )

        if (error) {
          throw error
        }

        setSuccessMessage(
          "Réservation modifiée avec succès.",
        )
      } else {
        const { error } =
          await supabase
            .from("reservations")
            .insert(payload)

        if (error) {
          throw error
        }

        setSuccessMessage(
          "Réservation enregistrée avec succès.",
        )
      }

      setShowForm(false)
      setEditingId(null)
      setForm(emptyForm)

      await loadData()
    } catch (error: unknown) {
      console.error(
        "Erreur réservation :",
        error,
      )

      if (error instanceof Error) {
        setErrorMessage(error.message)
      } else {
        setErrorMessage(
          "Impossible d'enregistrer la réservation.",
        )
      }
    } finally {
      setSaving(false)
    }
  }

  async function deleteReservation(
    reservation: Reservation,
  ) {
    const confirmed =
      window.confirm(
        `Voulez-vous vraiment supprimer la réservation de ${getClientName(
          reservation.client,
        )} ?`,
      )

    if (!confirmed) {
      return
    }

    try {
      setErrorMessage("")

      const { error } =
        await supabase
          .from("reservations")
          .delete()
          .eq(
            "id",
            reservation.id,
          )
          .eq(
            "etablissement_id",
            establishmentId,
          )

      if (error) {
        throw error
      }

      setSuccessMessage(
        "Réservation supprimée.",
      )

      await loadData()
    } catch (error: unknown) {
      console.error(
        "Erreur suppression réservation :",
        error,
      )

      if (error instanceof Error) {
        setErrorMessage(error.message)
      } else {
        setErrorMessage(
          "Impossible de supprimer la réservation.",
        )
      }
    }
  }

  async function changeStatus(
    reservation: Reservation,
    status: ReservationStatus,
  ) {
    try {
      setErrorMessage("")

      const { error } =
        await supabase
          .from("reservations")
          .update({
            statut: status,
            updated_at:
              new Date().toISOString(),
          })
          .eq(
            "id",
            reservation.id,
          )
          .eq(
            "etablissement_id",
            establishmentId,
          )

      if (error) {
        throw error
      }

      setSuccessMessage(
        `Réservation ${getStatusLabel(
          status,
        ).toLowerCase()}.`,
      )

      await loadData()
    } catch (error: unknown) {
      console.error(
        "Erreur changement statut :",
        error,
      )

      if (error instanceof Error) {
        setErrorMessage(error.message)
      } else {
        setErrorMessage(
          "Impossible de modifier le statut.",
        )
      }
    }
  }

  function escapeHtml(
    value: string,
  ) {
    return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;")
  }

  function printReservation(
    reservation: Reservation,
  ) {
    const client = getClientName(
      reservation.client,
    )

    const telephone =
      reservation.client
        ?.telephone || ""

    const description =
      reservation.description || ""

    const printWindow =
      window.open(
        "",
        "_blank",
        "width=900,height=700",
      )

    if (!printWindow) {
      window.alert(
        "Impossible d'ouvrir la fenêtre d'impression.",
      )
      return
    }

    const safeClient =
      escapeHtml(client)

    const safeTelephone =
      escapeHtml(telephone)

    const safeDescription =
      escapeHtml(description)

    const safeEvent =
      escapeHtml(
        reservation.type_evenement,
      )

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8" />

        <title>
          Réservation - ${safeClient}
        </title>

        <style>
          @page {
            size: A4;
            margin: 15mm;
          }

          body {
            font-family: Arial, sans-serif;
            color: #111827;
            margin: 0;
            padding: 0;
          }

          .document {
            max-width: 800px;
            margin: auto;
          }

          .header {
            border-bottom: 2px solid #2563eb;
            padding-bottom: 15px;
            margin-bottom: 25px;
          }

          h1 {
            margin: 0;
            font-size: 26px;
          }

          h2 {
            margin-top: 0;
          }

          .subtitle {
            color: #64748b;
            margin-top: 5px;
          }

          .box {
            border: 1px solid #e5e7eb;
            border-radius: 10px;
            padding: 18px;
            margin-bottom: 15px;
          }

          .row {
            display: flex;
            justify-content: space-between;
            gap: 20px;
            padding: 7px 0;
            border-bottom: 1px solid #f1f5f9;
          }

          .row:last-child {
            border-bottom: none;
          }

          .label {
            color: #64748b;
          }

          .value {
            font-weight: bold;
            text-align: right;
          }

          .total {
            font-size: 20px;
            font-weight: bold;
          }

          .footer {
            margin-top: 45px;
            text-align: center;
            color: #64748b;
            font-size: 12px;
          }
        </style>
      </head>

      <body>
        <div class="document">

          <div class="header">
            <h1>
              RÉSERVATION DE SALLE
            </h1>

            <div class="subtitle">
              JM GESTION — Salle de fête
            </div>
          </div>

          <div class="box">
            <h2>
              Informations du client
            </h2>

            <div class="row">
              <span class="label">
                Client
              </span>

              <span class="value">
                ${safeClient}
              </span>
            </div>

            <div class="row">
              <span class="label">
                Téléphone
              </span>

              <span class="value">
                ${safeTelephone}
              </span>
            </div>
          </div>

          <div class="box">
            <h2>
              Détails de la réservation
            </h2>

            <div class="row">
              <span class="label">
                Date
              </span>

              <span class="value">
                ${escapeHtml(
                  reservation.date_reservation,
                )}
              </span>
            </div>

            <div class="row">
              <span class="label">
                Heure
              </span>

              <span class="value">
                ${
                  reservation.heure_debut ||
                  "--:--"
                }
                -
                ${
                  reservation.heure_fin ||
                  "--:--"
                }
              </span>
            </div>

            <div class="row">
              <span class="label">
                Événement
              </span>

              <span class="value">
                ${safeEvent}
              </span>
            </div>

            <div class="row">
              <span class="label">
                Nombre de personnes
              </span>

              <span class="value">
                ${
                  reservation.nombre_personnes ||
                  "Non renseigné"
                }
              </span>
            </div>

            <div class="row">
              <span class="label">
                Statut
              </span>

              <span class="value">
                ${getStatusLabel(
                  reservation.statut,
                )}
              </span>
            </div>
          </div>

          <div class="box">
            <h2>
              Situation financière
            </h2>

            <div class="row">
              <span class="label">
                Montant total
              </span>

              <span class="value total">
                ${formatMoney(
                  Number(
                    reservation.montant_total,
                  ),
                  reservation.devise,
                )}
              </span>
            </div>

            <div class="row">
              <span class="label">
                Acompte
              </span>

              <span class="value">
                ${formatMoney(
                  Number(
                    reservation.acompte,
                  ),
                  reservation.devise,
                )}
              </span>
            </div>

            <div class="row">
              <span class="label">
                Reste à payer
              </span>

              <span class="value">
                ${formatMoney(
                  Number(
                    reservation.reste_a_payer,
                  ),
                  reservation.devise,
                )}
              </span>
            </div>
          </div>

          ${
            description
              ? `
                <div class="box">
                  <h2>
                    Observation
                  </h2>

                  <p>
                    ${safeDescription}
                  </p>
                </div>
              `
              : ""
          }

          <div class="footer">
            Document généré par JM GESTION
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

  return (
    <div style={styles.page}>
      <div style={styles.container}>

        <header style={styles.header}>
          <div>
            <button
              type="button"
              onClick={onBack}
              style={styles.backButton}
            >
              ← Retour
            </button>

            <div style={styles.titleRow}>
              <div style={styles.titleIcon}>
                📅
              </div>

              <div>
                <h1 style={styles.title}>
                  Réservations
                </h1>

                <p style={styles.subtitle}>
                  Gestion des réservations de la
                  salle
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateForm}
            style={styles.primaryButton}
          >
            + Nouvelle réservation
          </button>
        </header>

        {errorMessage && (
          <div style={styles.errorMessage}>
            ⚠️ {errorMessage}
          </div>
        )}

        {successMessage && (
          <div style={styles.successMessage}>
            ✅ {successMessage}
          </div>
        )}

        <section style={styles.statsGrid}>
          <StatCard
            icon="📅"
            label="Réservations"
            value={String(
              statistics.total,
            )}
          />

          <StatCard
            icon="✅"
            label="Confirmées"
            value={String(
              statistics.confirmed,
            )}
          />

          <StatCard
            icon="⏳"
            label="En attente"
            value={String(
              statistics.pending,
            )}
          />

          <StatCard
            icon="❌"
            label="Annulées"
            value={String(
              statistics.cancelled,
            )}
          />

          <StatCard
            icon="💵"
            label="Total CDF"
            value={formatMoney(
              statistics.cdfTotal,
              "CDF",
            )}
          />

          <StatCard
            icon="💲"
            label="Total USD"
            value={formatMoney(
              statistics.usdTotal,
              "USD",
            )}
          />

          <StatCard
            icon="⏰"
            label="Reste CDF"
            value={formatMoney(
              statistics.cdfRestant,
              "CDF",
            )}
          />

          <StatCard
            icon="⏰"
            label="Reste USD"
            value={formatMoney(
              statistics.usdRestant,
              "USD",
            )}
          />
        </section>

        <section style={styles.filterCard}>
          <div style={styles.searchBox}>
            <span>🔎</span>

            <input
              value={search}
              onChange={(event) =>
                setSearch(
                  event.target.value,
                )
              }
              placeholder="Rechercher un client, événement ou date..."
              style={styles.searchInput}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(
                event.target.value as
                  | "tous"
                  | ReservationStatus,
              )
            }
            style={styles.select}
          >
            <option value="tous">
              Tous les statuts
            </option>

            <option value="en_attente">
              En attente
            </option>

            <option value="confirmee">
              Confirmées
            </option>

            <option value="annulee">
              Annulées
            </option>

            <option value="terminee">
              Terminées
            </option>
          </select>

          <select
            value={deviseFilter}
            onChange={(event) =>
              setDeviseFilter(
                event.target.value as
                  | "toutes"
                  | "CDF"
                  | "USD",
              )
            }
            style={styles.select}
          >
            <option value="toutes">
              Toutes les devises
            </option>

            <option value="CDF">
              CDF
            </option>

            <option value="USD">
              USD
            </option>
          </select>
        </section>

        <section style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h2
                style={styles.sectionTitle}
              >
                Liste des réservations
              </h2>

              <p style={styles.sectionText}>
                {filteredReservations.length}{" "}
                réservation(s)
              </p>
            </div>
          </div>

          {loading ? (
            <div style={styles.emptyState}>
              <div style={styles.spinner} />

              <p>
                Chargement des réservations...
              </p>
            </div>
          ) : filteredReservations.length ===
            0 ? (
            <div style={styles.emptyState}>
              <div style={styles.emptyIcon}>
                📅
              </div>

              <h3>
                Aucune réservation
              </h3>

              <p>
                Commencez par enregistrer une
                nouvelle réservation.
              </p>

              <button
                type="button"
                onClick={openCreateForm}
                style={styles.primaryButton}
              >
                + Nouvelle réservation
              </button>
            </div>
          ) : (
            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>
                      Date
                    </th>

                    <th style={styles.th}>
                      Client
                    </th>

                    <th style={styles.th}>
                      Événement
                    </th>

                    <th style={styles.th}>
                      Heure
                    </th>

                    <th style={styles.th}>
                      Montant
                    </th>

                    <th style={styles.th}>
                      Reste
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
                  {filteredReservations.map(
                    (reservation) => (
                      <tr
                        key={
                          reservation.id
                        }
                      >
                        <td
                          style={styles.td}
                        >
                          <strong>
                            {
                              reservation.date_reservation
                            }
                          </strong>
                        </td>

                        <td
                          style={styles.td}
                        >
                          <strong>
                            {getClientName(
                              reservation.client,
                            )}
                          </strong>

                          {reservation.client
                            ?.telephone && (
                            <div
                              style={
                                styles.smallText
                              }
                            >
                              {
                                reservation
                                  .client
                                  .telephone
                              }
                            </div>
                          )}
                        </td>

                        <td
                          style={styles.td}
                        >
                          {
                            reservation.type_evenement
                          }

                          {reservation.nombre_personnes && (
                            <div
                              style={
                                styles.smallText
                              }
                            >
                              {
                                reservation.nombre_personnes
                              }{" "}
                              personne(s)
                            </div>
                          )}
                        </td>

                        <td
                          style={styles.td}
                        >
                          {reservation.heure_debut ||
                            "--:--"}

                          {" - "}

                          {reservation.heure_fin ||
                            "--:--"}
                        </td>

                        <td
                          style={styles.td}
                        >
                          <strong>
                            {formatMoney(
                              Number(
                                reservation.montant_total,
                              ),
                              reservation.devise,
                            )}
                          </strong>

                          <div
                            style={
                              styles.smallText
                            }
                          >
                            Acompte :{" "}
                            {formatMoney(
                              Number(
                                reservation.acompte,
                              ),
                              reservation.devise,
                            )}
                          </div>
                        </td>

                        <td
                          style={styles.td}
                        >
                          <strong>
                            {formatMoney(
                              Number(
                                reservation.reste_a_payer,
                              ),
                              reservation.devise,
                            )}
                          </strong>
                        </td>

                        <td
                          style={styles.td}
                        >
                          <span
                            style={{
                              ...styles.statusBadge,
                              ...getStatusStyle(
                                reservation.statut,
                              ),
                            }}
                          >
                            {getStatusLabel(
                              reservation.statut,
                            )}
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
                              title="Modifier"
                              onClick={() =>
                                openEditForm(
                                  reservation,
                                )
                              }
                              style={
                                styles.actionButton
                              }
                            >
                              ✏️
                            </button>

                            <button
                              type="button"
                              title="Imprimer"
                              onClick={() =>
                                printReservation(
                                  reservation,
                                )
                              }
                              style={
                                styles.actionButton
                              }
                            >
                              🖨️
                            </button>

                            {reservation.statut ===
                              "en_attente" && (
                              <button
                                type="button"
                                onClick={() =>
                                  changeStatus(
                                    reservation,
                                    "confirmee",
                                  )
                                }
                                style={
                                  styles.confirmButton
                                }
                              >
                                Confirmer
                              </button>
                            )}

                            {reservation.statut ===
                              "confirmee" && (
                              <button
                                type="button"
                                onClick={() =>
                                  changeStatus(
                                    reservation,
                                    "terminee",
                                  )
                                }
                                style={
                                  styles.finishButton
                                }
                              >
                                Terminer
                              </button>
                            )}

                            {reservation.statut !==
                              "annulee" &&
                              reservation.statut !==
                                "terminee" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    changeStatus(
                                      reservation,
                                      "annulee",
                                    )
                                  }
                                  style={
                                    styles.cancelButton
                                  }
                                >
                                  Annuler
                                </button>
                              )}

                            <button
                              type="button"
                              title="Supprimer"
                              onClick={() =>
                                deleteReservation(
                                  reservation,
                                )
                              }
                              style={
                                styles.deleteButton
                              }
                            >
                              🗑️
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

        {showForm && (
          <div style={styles.overlay}>
            <div style={styles.modal}>
              <div
                style={styles.modalHeader}
              >
                <div>
                  <h2
                    style={styles.modalTitle}
                  >
                    {editingId
                      ? "Modifier la réservation"
                      : "Nouvelle réservation"}
                  </h2>

                  <p
                    style={
                      styles.modalSubtitle
                    }
                  >
                    Enregistrez les informations
                    de l'événement.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  style={styles.closeButton}
                >
                  ✕
                </button>
              </div>

              <form
                onSubmit={handleSubmit}
                style={styles.form}
              >
                <div style={styles.formGrid}>
                  <div style={styles.field}>
                    <label
                      style={styles.label}
                    >
                      Client *
                    </label>

                    <select
                      value={
                        form.client_id
                      }
                      onChange={(event) =>
                        updateField(
                          "client_id",
                          event.target
                            .value,
                        )
                      }
                      style={styles.input}
                      required
                    >
                      <option value="">
                        Sélectionner un client
                      </option>

                      {clients.map(
                        (client) => (
                          <option
                            key={
                              client.id
                            }
                            value={
                              client.id
                            }
                          >
                            {getClientName(
                              client,
                            )}

                            {client.telephone
                              ? ` — ${client.telephone}`
                              : ""}
                          </option>
                        ),
                      )}
                    </select>

                    {clients.length ===
                      0 && (
                      <small
                        style={
                          styles.warningText
                        }
                      >
                        Aucun client trouvé.
                        Ajoutez d'abord un
                        client.
                      </small>
                    )}
                  </div>

                  <div style={styles.field}>
                    <label
                      style={styles.label}
                    >
                      Type d'événement *
                    </label>

                    <select
                      value={
                        form.type_evenement
                      }
                      onChange={(event) =>
                        updateField(
                          "type_evenement",
                          event.target
                            .value,
                        )
                      }
                      style={styles.input}
                      required
                    >
                      <option value="">
                        Sélectionner
                      </option>

                      <option value="Mariage">
                        Mariage
                      </option>

                      <option value="Anniversaire">
                        Anniversaire
                      </option>

                      <option value="Baptême">
                        Baptême
                      </option>

                      <option value="Conférence">
                        Conférence
                      </option>

                      <option value="Réunion">
                        Réunion
                      </option>

                      <option value="Dot">
                        Dot
                      </option>

                      <option value="Cérémonie">
                        Cérémonie
                      </option>

                      <option value="Autre">
                        Autre
                      </option>
                    </select>
                  </div>

                  <div style={styles.field}>
                    <label
                      style={styles.label}
                    >
                      Date de réservation *
                    </label>

                    <input
                      type="date"
                      value={
                        form.date_reservation
                      }
                      onChange={(event) =>
                        updateField(
                          "date_reservation",
                          event.target
                            .value,
                        )
                      }
                      style={styles.input}
                      required
                    />
                  </div>

                  <div style={styles.field}>
                    <label
                      style={styles.label}
                    >
                      Nombre de personnes
                    </label>

                    <input
                      type="number"
                      min="1"
                      value={
                        form.nombre_personnes
                      }
                      onChange={(event) =>
                        updateField(
                          "nombre_personnes",
                          event.target
                            .value,
                        )
                      }
                      style={styles.input}
                      placeholder="Ex. 200"
                    />
                  </div>

                  <div style={styles.field}>
                    <label
                      style={styles.label}
                    >
                      Heure de début
                    </label>

                    <input
                      type="time"
                      value={
                        form.heure_debut
                      }
                      onChange={(event) =>
                        updateField(
                          "heure_debut",
                          event.target
                            .value,
                        )
                      }
                      style={styles.input}
                    />
                  </div>

                  <div style={styles.field}>
                    <label
                      style={styles.label}
                    >
                      Heure de fin
                    </label>

                    <input
                      type="time"
                      value={
                        form.heure_fin
                      }
                      onChange={(event) =>
                        updateField(
                          "heure_fin",
                          event.target
                            .value,
                        )
                      }
                      style={styles.input}
                    />
                  </div>

                  <div style={styles.field}>
                    <label
                      style={styles.label}
                    >
                      Montant total *
                    </label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={
                        form.montant_total
                      }
                      onChange={(event) =>
                        updateField(
                          "montant_total",
                          event.target
                            .value,
                        )
                      }
                      style={styles.input}
                      placeholder="0"
                      required
                    />
                  </div>

                  <div style={styles.field}>
                    <label
                      style={styles.label}
                    >
                      Devise *
                    </label>

                    <select
                      value={form.devise}
                      onChange={(event) =>
                        updateField(
                          "devise",
                          event.target
                            .value as
                            | "CDF"
                            | "USD",
                        )
                      }
                      style={styles.input}
                    >
                      <option value="CDF">
                        CDF
                      </option>

                      <option value="USD">
                        USD
                      </option>
                    </select>
                  </div>

                  <div style={styles.field}>
                    <label
                      style={styles.label}
                    >
                      Acompte
                    </label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={
                        form.acompte
                      }
                      onChange={(event) =>
                        updateField(
                          "acompte",
                          event.target
                            .value,
                        )
                      }
                      style={styles.input}
                    />
                  </div>

                  <div style={styles.field}>
                    <label
                      style={styles.label}
                    >
                      Statut
                    </label>

                    <select
                      value={form.statut}
                      onChange={(event) =>
                        updateField(
                          "statut",
                          event.target
                            .value as ReservationStatus,
                        )
                      }
                      style={styles.input}
                    >
                      <option value="en_attente">
                        En attente
                      </option>

                      <option value="confirmee">
                        Confirmée
                      </option>

                      <option value="annulee">
                        Annulée
                      </option>

                      <option value="terminee">
                        Terminée
                      </option>
                    </select>
                  </div>

                  <div
                    style={{
                      ...styles.field,
                      gridColumn:
                        "1 / -1",
                    }}
                  >
                    <label
                      style={styles.label}
                    >
                      Description /
                      Observation
                    </label>

                    <textarea
                      value={
                        form.description
                      }
                      onChange={(event) =>
                        updateField(
                          "description",
                          event.target
                            .value,
                        )
                      }
                      style={
                        styles.textarea
                      }
                      rows={4}
                      placeholder="Informations complémentaires..."
                    />
                  </div>
                </div>

                <div
                  style={styles.summaryBox}
                >
                  <div>
                    <span>
                      Montant total
                    </span>

                    <strong>
                      {formatMoney(
                        Number(
                          form.montant_total,
                        ) || 0,
                        form.devise,
                      )}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Acompte
                    </span>

                    <strong>
                      {formatMoney(
                        Number(
                          form.acompte,
                        ) || 0,
                        form.devise,
                      )}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Reste à payer
                    </span>

                    <strong>
                      {formatMoney(
                        calculateRemainder(),
                        form.devise,
                      )}
                    </strong>
                  </div>
                </div>

                <div
                  style={styles.modalActions}
                >
                  <button
                    type="button"
                    onClick={closeForm}
                    disabled={saving}
                    style={
                      styles.secondaryButton
                    }
                  >
                    Annuler
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    style={
                      styles.primaryButton
                    }
                  >
                    {saving
                      ? "Enregistrement..."
                      : editingId
                        ? "Enregistrer les modifications"
                        : "Enregistrer la réservation"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: string
  label: string
  value: string
}) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statIcon}>
        {icon}
      </div>

      <div>
        <div style={styles.statLabel}>
          {label}
        </div>

        <div style={styles.statValue}>
          {value}
        </div>
      </div>
    </div>
  )
}

const styles: Record<
  string,
  CSSProperties
> = {
  page: {
    minHeight: "100vh",
    background: "#f8fafc",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
    color: "#0f172a",
  },

  container: {
    maxWidth: 1500,
    margin: "0 auto",
    padding: "25px 24px 50px",
  },

  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
    marginBottom: 25,
  },

  backButton: {
    border: "none",
    background: "transparent",
    color: "#2563eb",
    fontWeight: 800,
    cursor: "pointer",
    padding: 0,
    marginBottom: 15,
  },

  titleRow: {
    display: "flex",
    alignItems: "center",
    gap: 14,
  },

  titleIcon: {
    width: 58,
    height: 58,
    borderRadius: 17,
    background: "#dbeafe",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 30,
  },

  title: {
    margin: 0,
    fontSize: 28,
    fontWeight: 900,
  },

  subtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: 14,
  },

  primaryButton: {
    border: "none",
    background: "#2563eb",
    color: "#ffffff",
    padding: "12px 18px",
    borderRadius: 11,
    cursor: "pointer",
    fontWeight: 800,
    fontSize: 14,
  },

  secondaryButton: {
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#0f172a",
    padding: "12px 18px",
    borderRadius: 11,
    cursor: "pointer",
    fontWeight: 800,
  },

  errorMessage: {
    background: "#fef2f2",
    color: "#991b1b",
    border: "1px solid #fecaca",
    padding: 14,
    borderRadius: 12,
    marginBottom: 16,
    fontWeight: 700,
  },

  successMessage: {
    background: "#f0fdf4",
    color: "#166534",
    border: "1px solid #bbf7d0",
    padding: 14,
    borderRadius: 12,
    marginBottom: 16,
    fontWeight: 700,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 14,
    marginBottom: 20,
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 16,
    padding: 17,
    display: "flex",
    alignItems: "center",
    gap: 13,
  },

  statIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 22,
    flexShrink: 0,
  },

  statLabel: {
    fontSize: 12,
    color: "#64748b",
    marginBottom: 4,
  },

  statValue: {
    fontSize: 17,
    fontWeight: 900,
  },

  filterCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 16,
    padding: 14,
    display: "flex",
    gap: 12,
    flexWrap: "wrap",
    marginBottom: 20,
  },

  searchBox: {
    flex: 1,
    minWidth: 260,
    display: "flex",
    alignItems: "center",
    gap: 9,
    border: "1px solid #cbd5e1",
    borderRadius: 10,
    padding: "0 12px",
    background: "#ffffff",
  },

  searchInput: {
    width: "100%",
    border: "none",
    outline: "none",
    padding: "11px 0",
    fontSize: 14,
  },

  select: {
    border: "1px solid #cbd5e1",
    borderRadius: 10,
    padding: "10px 12px",
    background: "#ffffff",
    fontSize: 14,
    outline: "none",
  },

  card: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 18,
    overflow: "hidden",
  },

  cardHeader: {
    padding: "20px 22px",
    borderBottom:
      "1px solid #e2e8f0",
  },

  sectionTitle: {
    margin: 0,
    fontSize: 20,
    fontWeight: 900,
  },

  sectionText: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: 13,
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 1100,
  },

  th: {
    background: "#f8fafc",
    color: "#64748b",
    fontSize: 12,
    fontWeight: 900,
    textAlign: "left",
    padding: "13px 14px",
    borderBottom:
      "1px solid #e2e8f0",
    whiteSpace: "nowrap",
  },

  td: {
    padding: "14px",
    borderBottom:
      "1px solid #f1f5f9",
    fontSize: 13,
    verticalAlign: "top",
  },

  smallText: {
    color: "#64748b",
    fontSize: 11,
    marginTop: 4,
  },

  statusBadge: {
    display: "inline-flex",
    padding: "5px 9px",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 900,
    whiteSpace: "nowrap",
  },

  actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: 6,
  },

  actionButton: {
    border:
      "1px solid #cbd5e1",
    background: "#ffffff",
    borderRadius: 8,
    padding: "7px 9px",
    cursor: "pointer",
  },

  confirmButton: {
    border: "none",
    background: "#dcfce7",
    color: "#166534",
    borderRadius: 8,
    padding: "7px 9px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: 11,
  },

  finishButton: {
    border: "none",
    background: "#e0e7ff",
    color: "#3730a3",
    borderRadius: 8,
    padding: "7px 9px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: 11,
  },

  cancelButton: {
    border: "none",
    background: "#fff7ed",
    color: "#9a3412",
    borderRadius: 8,
    padding: "7px 9px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: 11,
  },

  deleteButton: {
    border: "none",
    background: "#fee2e2",
    color: "#991b1b",
    borderRadius: 8,
    padding: "7px 9px",
    cursor: "pointer",
  },

  emptyState: {
    padding: "70px 20px",
    textAlign: "center",
    color: "#64748b",
  },

  emptyIcon: {
    fontSize: 50,
    marginBottom: 10,
  },

  spinner: {
    width: 30,
    height: 30,
    borderRadius: "50%",
    border: "3px solid #dbeafe",
    borderTopColor: "#2563eb",
    animation:
      "reservation-spin 1s linear infinite",
    margin: "0 auto 15px",
  },

  warningText: {
    color: "#b45309",
    display: "block",
    marginTop: 5,
  },

  overlay: {
    position: "fixed",
    inset: 0,
    background:
      "rgba(15,23,42,0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    zIndex: 100,
    overflowY: "auto",
  },

  modal: {
    width: "100%",
    maxWidth: 850,
    maxHeight: "94vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: 20,
    boxShadow:
      "0 25px 80px rgba(15,23,42,0.25)",
  },

  modalHeader: {
    padding: "22px 24px",
    borderBottom:
      "1px solid #e2e8f0",
    display: "flex",
    justifyContent: "space-between",
    gap: 15,
  },

  modalTitle: {
    margin: 0,
    fontSize: 21,
    fontWeight: 900,
  },

  modalSubtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: 13,
  },

  closeButton: {
    width: 36,
    height: 36,
    border: "none",
    background: "#f1f5f9",
    borderRadius: 9,
    cursor: "pointer",
    fontWeight: 900,
  },

  form: {
    padding: 24,
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: 16,
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
  },

  label: {
    fontSize: 13,
    fontWeight: 800,
    color: "#334155",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    border:
      "1px solid #cbd5e1",
    borderRadius: 10,
    padding: "11px 12px",
    background: "#ffffff",
    color: "#0f172a",
    outline: "none",
    fontSize: 14,
  },

  textarea: {
    width: "100%",
    boxSizing: "border-box",
    border:
      "1px solid #cbd5e1",
    borderRadius: 10,
    padding: "11px 12px",
    background: "#ffffff",
    color: "#0f172a",
    outline: "none",
    fontSize: 14,
    resize: "vertical",
  },

  summaryBox: {
    marginTop: 20,
    background: "#f8fafc",
    border:
      "1px solid #e2e8f0",
    borderRadius: 14,
    padding: 16,
    display: "grid",
    gridTemplateColumns:
      "repeat(3, 1fr)",
    gap: 15,
  },

  modalActions: {
    marginTop: 22,
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
  },
}

if (
  typeof document !== "undefined"
) {
  const styleId =
    "jm-reservations-animation"

  if (
    !document.getElementById(
      styleId,
    )
  ) {
    const style =
      document.createElement(
        "style",
      )

    style.id = styleId

    style.innerHTML = `
      @keyframes reservation-spin {
        from {
          transform: rotate(0deg);
        }

        to {
          transform: rotate(360deg);
        }
      }

      @media (max-width: 700px) {
        .reservation-mobile-grid {
          grid-template-columns: 1fr !important;
        }
      }
    `

    document.head.appendChild(
      style,
    )
  }
}