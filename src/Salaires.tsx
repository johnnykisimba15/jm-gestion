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

type Personnel = {
  id: string
  nom: string
  postnom?: string | null
  prenom?: string | null
  fonction?: string | null
  salaire_base?: number | null
}

type Salaire = {
  id: string
  establishment_id: string
  personnel_id: string | null
  mois: string
  date_paiement: string | null

  salaire_base: number
  primes: number
  heures_supplementaires: number
  allocations: number

  retenues: number
  avances: number

  devise: string
  statut: string
  observation: string | null

  created_at: string
}

type FormData = {
  personnel_id: string
  mois: string
  date_paiement: string

  salaire_base: string
  primes: string
  heures_supplementaires: string
  allocations: string

  retenues: string
  avances: string

  devise: string
  statut: string
  observation: string
}

// ============================================================
// PROPS
// ============================================================

type Props = {
  establishmentId: string
  onBack: () => void
}

// ============================================================
// CONSTANTES
// ============================================================

const STATUTS = [
  "EN_ATTENTE",
  "PAYE",
  "PARTIEL",
  "ANNULE",
]

const DEVISES = [
  "CDF",
  "USD",
]

// ============================================================
// OUTILS
// ============================================================

function numberValue(value: string | number | null | undefined) {
  const n = Number(value ?? 0)

  return Number.isFinite(n) ? n : 0
}

function formatMoney(
  value: number,
  devise: string = "CDF",
) {
  return `${value.toLocaleString("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${devise}`
}

function getPersonnelName(personnel?: Personnel | null) {
  if (!personnel) {
    return "Personnel supprimé"
  }

  return [
    personnel.nom,
    personnel.postnom,
    personnel.prenom,
  ]
    .filter(Boolean)
    .join(" ")
}

function currentMonth() {
  const date = new Date()

  return `${date.getFullYear()}-${String(
    date.getMonth() + 1,
  ).padStart(2, "0")}`
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

function emptyForm(): FormData {
  return {
    personnel_id: "",
    mois: currentMonth(),
    date_paiement: today(),

    salaire_base: "",
    primes: "0",
    heures_supplementaires: "0",
    allocations: "0",

    retenues: "0",
    avances: "0",

    devise: "CDF",
    statut: "EN_ATTENTE",
    observation: "",
  }
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function Salaires({
  establishmentId,
  onBack,
}: Props) {
  const [personnel, setPersonnel] = useState<Personnel[]>([])
  const [salaires, setSalaires] = useState<Salaire[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [search, setSearch] = useState("")
  const [filterMois, setFilterMois] = useState("")
  const [filterStatut, setFilterStatut] = useState("TOUS")
  const [filterDevise, setFilterDevise] = useState("TOUS")

  const [form, setForm] = useState<FormData>(
    emptyForm(),
  )

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  async function loadData() {
    try {
      setLoading(true)

      const [
        personnelResult,
        salairesResult,
      ] = await Promise.all([
        supabase
          .from("personnel_rh")
          .select(
            `
              id,
              nom,
              postnom,
              prenom,
              fonction,
              salaire_base
            `,
          )
          .eq("establishment_id", establishmentId)
          .order("nom"),

        supabase
          .from("salaires")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("mois", {
            ascending: false,
          })
          .order("created_at", {
            ascending: false,
          }),
      ])

      if (personnelResult.error) {
        console.warn(
          "Personnel RH non chargé :",
          personnelResult.error.message,
        )
      } else {
        setPersonnel(
          (personnelResult.data ?? []) as Personnel[],
        )
      }

      if (salairesResult.error) {
        throw salairesResult.error
      }

      setSalaires(
        (salairesResult.data ?? []) as Salaire[],
      )
    } catch (error) {
      console.error(error)

      alert(
        "Impossible de charger les données des salaires.",
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [establishmentId])

  // ==========================================================
  // PERSONNEL PAR ID
  // ==========================================================

  const personnelMap = useMemo(() => {
    const map = new Map<string, Personnel>()

    for (const item of personnel) {
      map.set(item.id, item)
    }

    return map
  }, [personnel])

  // ==========================================================
  // CALCUL NET
  // ==========================================================

  function calculateNet(data: {
    salaire_base: number
    primes: number
    heures_supplementaires: number
    allocations: number
    retenues: number
    avances: number
  }) {
    return (
      data.salaire_base +
      data.primes +
      data.heures_supplementaires +
      data.allocations -
      data.retenues -
      data.avances
    )
  }

  // ==========================================================
  // NET DU FORMULAIRE
  // ==========================================================

  const formNet = useMemo(() => {
    return calculateNet({
      salaire_base: numberValue(form.salaire_base),
      primes: numberValue(form.primes),
      heures_supplementaires: numberValue(
        form.heures_supplementaires,
      ),
      allocations: numberValue(form.allocations),
      retenues: numberValue(form.retenues),
      avances: numberValue(form.avances),
    })
  }, [form])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const filteredSalaires = useMemo(() => {
    const text = search.trim().toLowerCase()

    return salaires.filter((item) => {
      const person = item.personnel_id
        ? personnelMap.get(item.personnel_id)
        : null

      const personName = getPersonnelName(
        person,
      ).toLowerCase()

      const matchesSearch =
        !text ||
        personName.includes(text) ||
        item.mois.toLowerCase().includes(text) ||
        item.statut.toLowerCase().includes(text)

      const matchesMonth =
        !filterMois ||
        item.mois === filterMois

      const matchesStatus =
        filterStatut === "TOUS" ||
        item.statut === filterStatut

      const matchesCurrency =
        filterDevise === "TOUS" ||
        item.devise === filterDevise

      return (
        matchesSearch &&
        matchesMonth &&
        matchesStatus &&
        matchesCurrency
      )
    })
  }, [
    salaires,
    personnelMap,
    search,
    filterMois,
    filterStatut,
    filterDevise,
  ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const statistics = useMemo(() => {
    const result = {
      cdf: {
        brut: 0,
        retenues: 0,
        net: 0,
        paye: 0,
        attente: 0,
      },

      usd: {
        brut: 0,
        retenues: 0,
        net: 0,
        paye: 0,
        attente: 0,
      },
    }

    for (const item of filteredSalaires) {
      const brut =
        numberValue(item.salaire_base) +
        numberValue(item.primes) +
        numberValue(
          item.heures_supplementaires,
        ) +
        numberValue(item.allocations)

      const retenues =
        numberValue(item.retenues) +
        numberValue(item.avances)

      const net = brut - retenues

      const bucket =
        item.devise === "USD"
          ? result.usd
          : result.cdf

      bucket.brut += brut
      bucket.retenues += retenues
      bucket.net += net

      if (item.statut === "PAYE") {
        bucket.paye += net
      }

      if (
        item.statut === "EN_ATTENTE" ||
        item.statut === "PARTIEL"
      ) {
        bucket.attente += net
      }
    }

    return result
  }, [filteredSalaires])

  // ==========================================================
  // MODIFIER FORMULAIRE
  // ==========================================================

  function updateForm(
    field: keyof FormData,
    value: string,
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  // ==========================================================
  // SELECTION PERSONNEL
  // ==========================================================

  function handlePersonnelChange(
    personnelId: string,
  ) {
    const person = personnelMap.get(
      personnelId,
    )

    setForm((previous) => ({
      ...previous,
      personnel_id: personnelId,
      salaire_base:
        person?.salaire_base != null
          ? String(person.salaire_base)
          : previous.salaire_base,
    }))
  }

  // ==========================================================
  // NOUVEAU SALAIRE
  // ==========================================================

  function openNewForm() {
    setEditingId(null)
    setForm(emptyForm())
    setShowForm(true)
  }

  // ==========================================================
  // MODIFIER SALAIRE
  // ==========================================================

  function openEditForm(item: Salaire) {
    setEditingId(item.id)

    setForm({
      personnel_id:
        item.personnel_id ?? "",

      mois: item.mois,

      date_paiement:
        item.date_paiement ?? today(),

      salaire_base: String(
        item.salaire_base ?? 0,
      ),

      primes: String(
        item.primes ?? 0,
      ),

      heures_supplementaires: String(
        item.heures_supplementaires ?? 0,
      ),

      allocations: String(
        item.allocations ?? 0,
      ),

      retenues: String(
        item.retenues ?? 0,
      ),

      avances: String(
        item.avances ?? 0,
      ),

      devise: item.devise,

      statut: item.statut,

      observation:
        item.observation ?? "",
    })

    setShowForm(true)
  }

  // ==========================================================
  // ENREGISTRER
  // ==========================================================

  async function saveSalaire() {
    if (!form.personnel_id) {
      alert(
        "Veuillez sélectionner un membre du personnel.",
      )
      return
    }

    if (!form.mois) {
      alert(
        "Veuillez sélectionner le mois.",
      )
      return
    }

    const salaireBase = numberValue(
      form.salaire_base,
    )

    if (salaireBase < 0) {
      alert(
        "Le salaire de base ne peut pas être négatif.",
      )
      return
    }

    const payload = {
      establishment_id: establishmentId,

      personnel_id:
        form.personnel_id || null,

      mois: form.mois,

      date_paiement:
        form.date_paiement || null,

      salaire_base: salaireBase,

      primes: numberValue(
        form.primes,
      ),

      heures_supplementaires:
        numberValue(
          form.heures_supplementaires,
        ),

      allocations: numberValue(
        form.allocations,
      ),

      retenues: numberValue(
        form.retenues,
      ),

      avances: numberValue(
        form.avances,
      ),

      devise: form.devise,

      statut: form.statut,

      observation:
        form.observation.trim() || null,
    }

    try {
      setSaving(true)

      if (editingId) {
        const { error } =
          await supabase
            .from("salaires")
            .update(payload)
            .eq("id", editingId)
            .eq(
              "establishment_id",
              establishmentId,
            )

        if (error) {
          throw error
        }
      } else {
        const { error } =
          await supabase
            .from("salaires")
            .insert(payload)

        if (error) {
          throw error
        }
      }

      alert(
        editingId
          ? "Salaire modifié avec succès."
          : "Salaire enregistré avec succès.",
      )

      setShowForm(false)
      setEditingId(null)
      setForm(emptyForm())

      await loadData()
    } catch (error) {
      console.error(error)

      alert(
        "Erreur lors de l'enregistrement du salaire.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // SUPPRIMER
  // ==========================================================

  async function deleteSalaire(
    item: Salaire,
  ) {
    const person =
      item.personnel_id
        ? personnelMap.get(
            item.personnel_id,
          )
        : null

    const name =
      getPersonnelName(person)

    const confirmed = window.confirm(
      `Supprimer le salaire de ${name} pour ${item.mois} ?`,
    )

    if (!confirmed) {
      return
    }

    try {
      const { error } =
        await supabase
          .from("salaires")
          .delete()
          .eq("id", item.id)
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (error) {
        throw error
      }

      await loadData()
    } catch (error) {
      console.error(error)

      alert(
        "Impossible de supprimer ce salaire.",
      )
    }
  }

  // ==========================================================
  // IMPRIMER
  // ==========================================================

  function printSalary(item: Salaire) {
    const person =
      item.personnel_id
        ? personnelMap.get(
            item.personnel_id,
          )
        : null

    const brut =
      numberValue(item.salaire_base) +
      numberValue(item.primes) +
      numberValue(
        item.heures_supplementaires,
      ) +
      numberValue(item.allocations)

    const totalRetenues =
      numberValue(item.retenues) +
      numberValue(item.avances)

    const net = brut - totalRetenues

    const popup =
      window.open(
        "",
        "_blank",
        "width=900,height=700",
      )

    if (!popup) {
      alert(
        "Veuillez autoriser les fenêtres pop-up pour imprimer.",
      )
      return
    }

    popup.document.write(`
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8" />
        <title>Bulletin de salaire</title>

        <style>
          * {
            box-sizing: border-box;
          }

          body {
            font-family: Arial, sans-serif;
            margin: 0;
            padding: 40px;
            color: #111827;
            background: white;
          }

          .header {
            display: flex;
            justify-content: space-between;
            border-bottom: 3px solid #111827;
            padding-bottom: 18px;
            margin-bottom: 25px;
          }

          h1 {
            margin: 0 0 5px;
            font-size: 25px;
          }

          .subtitle {
            color: #6b7280;
          }

          .info {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 15px;
            margin-bottom: 25px;
          }

          .box {
            border: 1px solid #d1d5db;
            padding: 14px;
            border-radius: 8px;
          }

          .label {
            font-size: 12px;
            color: #6b7280;
            margin-bottom: 5px;
          }

          .value {
            font-weight: bold;
            font-size: 15px;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
          }

          th,
          td {
            border: 1px solid #d1d5db;
            padding: 12px;
            text-align: left;
          }

          th {
            background: #f3f4f6;
          }

          .net {
            font-size: 22px;
            font-weight: bold;
            text-align: right;
            margin-top: 25px;
            border: 2px solid #111827;
            padding: 18px;
          }

          .footer {
            margin-top: 50px;
            color: #6b7280;
            font-size: 12px;
            text-align: center;
          }

          @media print {
            body {
              padding: 20px;
            }
          }
        </style>
      </head>

      <body>

        <div class="header">
          <div>
            <h1>JM GESTION</h1>
            <div class="subtitle">
              Bulletin de salaire
            </div>
          </div>

          <div>
            <strong>${item.mois}</strong>
          </div>
        </div>

        <div class="info">

          <div class="box">
            <div class="label">
              EMPLOYÉ
            </div>

            <div class="value">
              ${getPersonnelName(person)}
            </div>
          </div>

          <div class="box">
            <div class="label">
              FONCTION
            </div>

            <div class="value">
              ${person?.fonction ?? "-"}
            </div>
          </div>

          <div class="box">
            <div class="label">
              STATUT
            </div>

            <div class="value">
              ${item.statut}
            </div>
          </div>

          <div class="box">
            <div class="label">
              DATE DE PAIEMENT
            </div>

            <div class="value">
              ${item.date_paiement ?? "-"}
            </div>
          </div>

        </div>

        <table>
          <thead>
            <tr>
              <th>Élément</th>
              <th>Montant</th>
            </tr>
          </thead>

          <tbody>

            <tr>
              <td>Salaire de base</td>
              <td>
                ${formatMoney(
                  item.salaire_base,
                  item.devise,
                )}
              </td>
            </tr>

            <tr>
              <td>Primes</td>
              <td>
                ${formatMoney(
                  item.primes,
                  item.devise,
                )}
              </td>
            </tr>

            <tr>
              <td>Heures supplémentaires</td>
              <td>
                ${formatMoney(
                  item.heures_supplementaires,
                  item.devise,
                )}
              </td>
            </tr>

            <tr>
              <td>Allocations</td>
              <td>
                ${formatMoney(
                  item.allocations,
                  item.devise,
                )}
              </td>
            </tr>

            <tr>
              <td>Retenues</td>
              <td>
                - ${formatMoney(
                  item.retenues,
                  item.devise,
                )}
              </td>
            </tr>

            <tr>
              <td>Avances</td>
              <td>
                - ${formatMoney(
                  item.avances,
                  item.devise,
                )}
              </td>
            </tr>

            <tr>
              <th>TOTAL BRUT</th>
              <th>
                ${formatMoney(
                  brut,
                  item.devise,
                )}
              </th>
            </tr>

            <tr>
              <th>TOTAL RETENUES</th>
              <th>
                ${formatMoney(
                  totalRetenues,
                  item.devise,
                )}
              </th>
            </tr>

          </tbody>
        </table>

        <div class="net">
          NET À PAYER :
          ${formatMoney(
            net,
            item.devise,
          )}
        </div>

        ${
          item.observation
            ? `
              <div class="box" style="margin-top:20px;">
                <div class="label">
                  OBSERVATION
                </div>
                <div>
                  ${item.observation}
                </div>
              </div>
            `
            : ""
        }

        <div class="footer">
          Document généré par JM GESTION
        </div>

        <script>
          window.onload = function() {
            window.print();
          }
        </script>

      </body>
      </html>
    `)

    popup.document.close()
  }

  // ==========================================================
  // RESET FILTRES
  // ==========================================================

  function resetFilters() {
    setSearch("")
    setFilterMois("")
    setFilterStatut("TOUS")
    setFilterDevise("TOUS")
  }

  // ==========================================================
  // RENDU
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

          <div>
            <div style={styles.eyebrow}>
              DIRECTION & RESSOURCES
            </div>

            <h1 style={styles.title}>
              💵 Salaires
            </h1>

            <p style={styles.subtitle}>
              Gestion des rémunérations du personnel
            </p>
          </div>

        </div>

        <button
          type="button"
          onClick={openNewForm}
          style={styles.primaryButton}
        >
          ＋ Nouveau salaire
        </button>

      </div>

      {/* ======================================================
          STATISTIQUES
      ====================================================== */}

      <div style={styles.statsGrid}>

        <StatCard
          icon="💰"
          title="Net à payer CDF"
          value={formatMoney(
            statistics.cdf.net,
            "CDF",
          )}
          description="Total des salaires"
        />

        <StatCard
          icon="💵"
          title="Net à payer USD"
          value={formatMoney(
            statistics.usd.net,
            "USD",
          )}
          description="Total des salaires"
        />

        <StatCard
          icon="✅"
          title="Déjà payé"
          value={`${formatMoney(
            statistics.cdf.paye,
            "CDF",
          )} + ${formatMoney(
            statistics.usd.paye,
            "USD",
          )}`}
          description="Salaires payés"
        />

        <StatCard
          icon="⏳"
          title="En attente"
          value={`${formatMoney(
            statistics.cdf.attente,
            "CDF",
          )} + ${formatMoney(
            statistics.usd.attente,
            "USD",
          )}`}
          description="À payer"
        />

      </div>

      {/* ======================================================
          FILTRES
      ====================================================== */}

      <div style={styles.filterCard}>

        <div style={styles.filterTitle}>
          🔎 Rechercher et filtrer
        </div>

        <div style={styles.filters}>

          <input
            value={search}
            onChange={(event) =>
              setSearch(
                event.target.value,
              )
            }
            placeholder="Rechercher un employé..."
            style={styles.input}
          />

          <input
            type="month"
            value={filterMois}
            onChange={(event) =>
              setFilterMois(
                event.target.value,
              )
            }
            style={styles.input}
          />

          <select
            value={filterStatut}
            onChange={(event) =>
              setFilterStatut(
                event.target.value,
              )
            }
            style={styles.input}
          >
            <option value="TOUS">
              Tous les statuts
            </option>

            {STATUTS.map(
              (status) => (
                <option
                  key={status}
                  value={status}
                >
                  {status}
                </option>
              ),
            )}
          </select>

          <select
            value={filterDevise}
            onChange={(event) =>
              setFilterDevise(
                event.target.value,
              )
            }
            style={styles.input}
          >
            <option value="TOUS">
              Toutes les devises
            </option>

            {DEVISES.map(
              (devise) => (
                <option
                  key={devise}
                  value={devise}
                >
                  {devise}
                </option>
              ),
            )}
          </select>

          <button
            type="button"
            onClick={resetFilters}
            style={styles.secondaryButton}
          >
            Réinitialiser
          </button>

        </div>

      </div>

      {/* ======================================================
          TABLEAU
      ====================================================== */}

      <div style={styles.tableCard}>

        <div style={styles.tableHeader}>

          <div>
            <h2 style={styles.sectionTitle}>
              Historique des salaires
            </h2>

            <p style={styles.sectionDescription}>
              {filteredSalaires.length} salaire(s)
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            style={styles.refreshButton}
          >
            ↻ Actualiser
          </button>

        </div>

        {loading ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>
              ⏳
            </div>

            <h3>
              Chargement...
            </h3>

            <p>
              Récupération des données.
            </p>
          </div>
        ) : filteredSalaires.length === 0 ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>
              💵
            </div>

            <h3>
              Aucun salaire trouvé
            </h3>

            <p>
              Commence par enregistrer le salaire
              d'un membre du personnel.
            </p>

            <button
              type="button"
              onClick={openNewForm}
              style={styles.primaryButton}
            >
              ＋ Ajouter un salaire
            </button>
          </div>
        ) : (
          <div style={styles.tableWrapper}>

            <table style={styles.table}>

              <thead>
                <tr>
                  <th style={styles.th}>
                    Employé
                  </th>

                  <th style={styles.th}>
                    Mois
                  </th>

                  <th style={styles.th}>
                    Brut
                  </th>

                  <th style={styles.th}>
                    Retenues
                  </th>

                  <th style={styles.th}>
                    Net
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

                {filteredSalaires.map(
                  (item) => {
                    const person =
                      item.personnel_id
                        ? personnelMap.get(
                            item.personnel_id,
                          )
                        : null

                    const brut =
                      numberValue(
                        item.salaire_base,
                      ) +
                      numberValue(
                        item.primes,
                      ) +
                      numberValue(
                        item.heures_supplementaires,
                      ) +
                      numberValue(
                        item.allocations,
                      )

                    const retenues =
                      numberValue(
                        item.retenues,
                      ) +
                      numberValue(
                        item.avances,
                      )

                    const net =
                      brut - retenues

                    return (
                      <tr key={item.id}>

                        <td style={styles.td}>
                          <div style={styles.personCell}>

                            <div
                              style={
                                styles.avatar
                              }
                            >
                              {(
                                person?.nom ??
                                "?"
                              )
                                .charAt(0)
                                .toUpperCase()}
                            </div>

                            <div>
                              <strong>
                                {getPersonnelName(
                                  person,
                                )}
                              </strong>

                              <div
                                style={
                                  styles.smallText
                                }
                              >
                                {
                                  person?.fonction ??
                                  "Personnel"
                                }
                              </div>
                            </div>

                          </div>
                        </td>

                        <td style={styles.td}>
                          <strong>
                            {item.mois}
                          </strong>
                        </td>

                        <td style={styles.td}>
                          {formatMoney(
                            brut,
                            item.devise,
                          )}
                        </td>

                        <td style={styles.td}>
                          {formatMoney(
                            retenues,
                            item.devise,
                          )}
                        </td>

                        <td style={styles.td}>
                          <strong>
                            {formatMoney(
                              net,
                              item.devise,
                            )}
                          </strong>
                        </td>

                        <td style={styles.td}>
                          <StatusBadge
                            status={
                              item.statut
                            }
                          />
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
                                printSalary(
                                  item,
                                )
                              }
                              style={
                                styles.actionButton
                              }
                              title="Imprimer"
                            >
                              🖨️
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                openEditForm(
                                  item,
                                )
                              }
                              style={
                                styles.actionButton
                              }
                              title="Modifier"
                            >
                              ✏️
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                void deleteSalaire(
                                  item,
                                )
                              }
                              style={
                                styles.deleteButton
                              }
                              title="Supprimer"
                            >
                              🗑️
                            </button>

                          </div>

                        </td>

                      </tr>
                    )
                  },
                )}

              </tbody>

            </table>

          </div>
        )}

      </div>

      {/* ======================================================
          FORMULAIRE
      ====================================================== */}

      {showForm && (
        <div style={styles.overlay}>

          <div style={styles.modal}>

            <div style={styles.modalHeader}>

              <div>
                <div style={styles.eyebrow}>
                  GESTION DES SALAIRES
                </div>

                <h2 style={styles.modalTitle}>
                  {editingId
                    ? "Modifier le salaire"
                    : "Nouveau salaire"}
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowForm(false)
                }
                style={styles.closeButton}
              >
                ×
              </button>

            </div>

            <div style={styles.modalBody}>

              {/* PERSONNEL */}

              <div style={styles.fieldFull}>

                <label style={styles.label}>
                  Membre du personnel *
                </label>

                <select
                  value={form.personnel_id}
                  onChange={(event) =>
                    handlePersonnelChange(
                      event.target.value,
                    )
                  }
                  style={styles.input}
                >

                  <option value="">
                    Sélectionner un employé
                  </option>

                  {personnel.map(
                    (person) => (
                      <option
                        key={person.id}
                        value={person.id}
                      >
                        {getPersonnelName(
                          person,
                        )}
                        {person.fonction
                          ? ` — ${person.fonction}`
                          : ""}
                      </option>
                    ),
                  )}

                </select>

                {personnel.length === 0 && (
                  <div style={styles.warning}>
                    ⚠️ Aucun personnel RH trouvé.
                    Crée d'abord le personnel dans
                    le module Personnel / RH.
                  </div>
                )}

              </div>

              {/* MOIS / DEVISE */}

              <div style={styles.formGrid}>

                <div>
                  <label style={styles.label}>
                    Mois *
                  </label>

                  <input
                    type="month"
                    value={form.mois}
                    onChange={(event) =>
                      updateForm(
                        "mois",
                        event.target.value,
                      )
                    }
                    style={styles.input}
                  />
                </div>

                <div>
                  <label style={styles.label}>
                    Devise *
                  </label>

                  <select
                    value={form.devise}
                    onChange={(event) =>
                      updateForm(
                        "devise",
                        event.target.value,
                      )
                    }
                    style={styles.input}
                  >
                    {DEVISES.map(
                      (devise) => (
                        <option
                          key={devise}
                          value={devise}
                        >
                          {devise}
                        </option>
                      ),
                    )}
                  </select>
                </div>

              </div>

              {/* DATE / STATUT */}

              <div style={styles.formGrid}>

                <div>
                  <label style={styles.label}>
                    Date de paiement
                  </label>

                  <input
                    type="date"
                    value={
                      form.date_paiement
                    }
                    onChange={(event) =>
                      updateForm(
                        "date_paiement",
                        event.target.value,
                      )
                    }
                    style={styles.input}
                  />
                </div>

                <div>
                  <label style={styles.label}>
                    Statut
                  </label>

                  <select
                    value={form.statut}
                    onChange={(event) =>
                      updateForm(
                        "statut",
                        event.target.value,
                      )
                    }
                    style={styles.input}
                  >
                    {STATUTS.map(
                      (status) => (
                        <option
                          key={status}
                          value={status}
                        >
                          {status}
                        </option>
                      ),
                    )}
                  </select>
                </div>

              </div>

              {/* GAINS */}

              <div style={styles.formSection}>

                <h3 style={styles.formSectionTitle}>
                  ➕ Éléments du salaire
                </h3>

                <div style={styles.formGrid}>

                  <MoneyField
                    label="Salaire de base"
                    value={
                      form.salaire_base
                    }
                    onChange={(value) =>
                      updateForm(
                        "salaire_base",
                        value,
                      )
                    }
                  />

                  <MoneyField
                    label="Primes"
                    value={
                      form.primes
                    }
                    onChange={(value) =>
                      updateForm(
                        "primes",
                        value,
                      )
                    }
                  />

                  <MoneyField
                    label="Heures supplémentaires"
                    value={
                      form.heures_supplementaires
                    }
                    onChange={(value) =>
                      updateForm(
                        "heures_supplementaires",
                        value,
                      )
                    }
                  />

                  <MoneyField
                    label="Allocations"
                    value={
                      form.allocations
                    }
                    onChange={(value) =>
                      updateForm(
                        "allocations",
                        value,
                      )
                    }
                  />

                </div>

              </div>

              {/* RETENUES */}

              <div style={styles.formSection}>

                <h3 style={styles.formSectionTitle}>
                  ➖ Retenues
                </h3>

                <div style={styles.formGrid}>

                  <MoneyField
                    label="Retenues"
                    value={
                      form.retenues
                    }
                    onChange={(value) =>
                      updateForm(
                        "retenues",
                        value,
                      )
                    }
                  />

                  <MoneyField
                    label="Avances"
                    value={
                      form.avances
                    }
                    onChange={(value) =>
                      updateForm(
                        "avances",
                        value,
                      )
                    }
                  />

                </div>

              </div>

              {/* NET */}

              <div style={styles.netBox}>

                <div>
                  <span style={styles.netLabel}>
                    NET À PAYER
                  </span>

                  <small
                    style={
                      styles.netDescription
                    }
                  >
                    Brut - retenues - avances
                  </small>
                </div>

                <strong style={styles.netValue}>
                  {formatMoney(
                    formNet,
                    form.devise,
                  )}
                </strong>

              </div>

              {/* OBSERVATION */}

              <div style={styles.fieldFull}>

                <label style={styles.label}>
                  Observation
                </label>

                <textarea
                  value={
                    form.observation
                  }
                  onChange={(event) =>
                    updateForm(
                      "observation",
                      event.target.value,
                    )
                  }
                  placeholder="Observation ou remarque..."
                  rows={3}
                  style={
                    styles.textarea
                  }
                />

              </div>

            </div>

            {/* FOOTER */}

            <div style={styles.modalFooter}>

              <button
                type="button"
                onClick={() =>
                  setShowForm(false)
                }
                style={
                  styles.secondaryButton
                }
              >
                Annuler
              </button>

              <button
                type="button"
                onClick={() =>
                  void saveSalaire()
                }
                disabled={saving}
                style={
                  styles.primaryButton
                }
              >
                {saving
                  ? "Enregistrement..."
                  : editingId
                    ? "Enregistrer les modifications"
                    : "Enregistrer le salaire"}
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
// MONEY FIELD
// ============================================================

function MoneyField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div>
      <label style={styles.label}>
        {label}
      </label>

      <input
        type="number"
        min="0"
        step="0.01"
        value={value}
        onChange={(event) =>
          onChange(
            event.target.value,
          )
        }
        style={styles.input}
      />
    </div>
  )
}

// ============================================================
// STATUS BADGE
// ============================================================

function StatusBadge({
  status,
}: {
  status: string
}) {
  const statusStyle =
    status === "PAYE"
      ? styles.statusPaid
      : status === "PARTIEL"
        ? styles.statusPartial
        : status === "ANNULE"
          ? styles.statusCancelled
          : styles.statusPending

  return (
    <span
      style={{
        ...styles.statusBadge,
        ...statusStyle,
      }}
    >
      {status === "PAYE"
        ? "✓ Payé"
        : status === "PARTIEL"
          ? "◐ Partiel"
          : status === "ANNULE"
            ? "× Annulé"
            : "⏳ En attente"}
    </span>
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
    padding: "28px",
    color: "#172033",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "20px",
    marginBottom: "28px",
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: "18px",
  },

  backButton: {
    border: "1px solid #d7dee8",
    background: "#ffffff",
    color: "#374151",
    borderRadius: "12px",
    padding: "11px 15px",
    cursor: "pointer",
    fontWeight: 700,
  },

  eyebrow: {
    fontSize: "11px",
    fontWeight: 800,
    letterSpacing: "1.5px",
    color: "#64748b",
    marginBottom: "5px",
    textTransform: "uppercase",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    lineHeight: 1.1,
    fontWeight: 850,
  },

  subtitle: {
    margin: "7px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  primaryButton: {
    border: "none",
    background: "#111827",
    color: "#ffffff",
    borderRadius: "12px",
    padding: "12px 18px",
    cursor: "pointer",
    fontWeight: 800,
    boxShadow:
      "0 8px 20px rgba(15, 23, 42, 0.12)",
  },

  secondaryButton: {
    border: "1px solid #d5dce5",
    background: "#ffffff",
    color: "#374151",
    borderRadius: "11px",
    padding: "11px 15px",
    cursor: "pointer",
    fontWeight: 700,
  },

  refreshButton: {
    border: "1px solid #d5dce5",
    background: "#ffffff",
    color: "#374151",
    borderRadius: "10px",
    padding: "9px 13px",
    cursor: "pointer",
    fontWeight: 700,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "16px",
    marginBottom: "20px",
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e1e7ef",
    borderRadius: "18px",
    padding: "19px",
    display: "flex",
    gap: "14px",
    alignItems: "flex-start",
    boxShadow:
      "0 8px 24px rgba(15, 23, 42, 0.05)",
  },

  statIcon: {
    width: "44px",
    height: "44px",
    borderRadius: "13px",
    background: "#f1f5f9",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "22px",
    flexShrink: 0,
  },

  statContent: {
    minWidth: 0,
  },

  statTitle: {
    fontSize: "12px",
    fontWeight: 700,
    color: "#64748b",
  },

  statValue: {
    fontSize: "19px",
    fontWeight: 850,
    marginTop: "5px",
    overflowWrap: "anywhere",
  },

  statDescription: {
    fontSize: "11px",
    color: "#94a3b8",
    marginTop: "4px",
  },

  filterCard: {
    background: "#ffffff",
    border: "1px solid #e1e7ef",
    borderRadius: "18px",
    padding: "18px",
    marginBottom: "20px",
    boxShadow:
      "0 8px 24px rgba(15, 23, 42, 0.04)",
  },

  filterTitle: {
    fontSize: "14px",
    fontWeight: 800,
    marginBottom: "14px",
  },

  filters: {
    display: "grid",
    gridTemplateColumns:
      "minmax(200px, 2fr) repeat(3, minmax(130px, 1fr)) auto",
    gap: "10px",
    alignItems: "center",
  },

  input: {
    width: "100%",
    border: "1px solid #d6dde7",
    borderRadius: "10px",
    background: "#ffffff",
    color: "#172033",
    padding: "11px 12px",
    outline: "none",
    fontSize: "14px",
    boxSizing: "border-box",
  },

  textarea: {
    width: "100%",
    border: "1px solid #d6dde7",
    borderRadius: "10px",
    background: "#ffffff",
    color: "#172033",
    padding: "11px 12px",
    outline: "none",
    fontSize: "14px",
    resize: "vertical",
    boxSizing: "border-box",
    fontFamily: "inherit",
  },

  tableCard: {
    background: "#ffffff",
    border: "1px solid #e1e7ef",
    borderRadius: "18px",
    overflow: "hidden",
    boxShadow:
      "0 8px 24px rgba(15, 23, 42, 0.05)",
  },

  tableHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    padding: "20px",
    borderBottom: "1px solid #edf1f5",
  },

  sectionTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: 850,
  },

  sectionDescription: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "12px",
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "920px",
  },

  th: {
    background: "#f8fafc",
    color: "#64748b",
    fontSize: "11px",
    textTransform: "uppercase",
    letterSpacing: "0.6px",
    fontWeight: 800,
    textAlign: "left",
    padding: "13px 15px",
    borderBottom:
      "1px solid #e5eaf0",
    whiteSpace: "nowrap",
  },

  td: {
    padding: "14px 15px",
    borderBottom:
      "1px solid #edf1f5",
    fontSize: "13px",
    verticalAlign: "middle",
  },

  personCell: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    minWidth: "190px",
  },

  avatar: {
    width: "38px",
    height: "38px",
    borderRadius: "11px",
    background: "#111827",
    color: "#ffffff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 800,
    flexShrink: 0,
  },

  smallText: {
    color: "#94a3b8",
    fontSize: "11px",
    marginTop: "3px",
  },

  actions: {
    display: "flex",
    gap: "6px",
  },

  actionButton: {
    width: "34px",
    height: "34px",
    borderRadius: "9px",
    border: "1px solid #dce3eb",
    background: "#ffffff",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  deleteButton: {
    width: "34px",
    height: "34px",
    borderRadius: "9px",
    border: "1px solid #fecaca",
    background: "#fff7f7",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  statusBadge: {
    display: "inline-flex",
    alignItems: "center",
    borderRadius: "999px",
    padding: "6px 9px",
    fontSize: "11px",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  statusPaid: {
    background: "#dcfce7",
    color: "#166534",
  },

  statusPartial: {
    background: "#fef3c7",
    color: "#92400e",
  },

  statusPending: {
    background: "#e0f2fe",
    color: "#075985",
  },

  statusCancelled: {
    background: "#fee2e2",
    color: "#991b1b",
  },

  empty: {
    textAlign: "center",
    padding: "70px 25px",
    color: "#64748b",
  },

  emptyIcon: {
    fontSize: "44px",
    marginBottom: "12px",
  },

  overlay: {
    position: "fixed",
    inset: 0,
    background:
      "rgba(15, 23, 42, 0.52)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    padding: "20px",
    zIndex: 1000,
  },

  modal: {
    width: "min(760px, 100%)",
    maxHeight: "92vh",
    background: "#ffffff",
    borderRadius: "20px",
    overflow: "hidden",
    boxShadow:
      "0 30px 80px rgba(0, 0, 0, 0.25)",
    display: "flex",
    flexDirection: "column",
  },

  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "20px 22px",
    borderBottom:
      "1px solid #edf1f5",
  },

  modalTitle: {
    margin: 0,
    fontSize: "21px",
    fontWeight: 850,
  },

  closeButton: {
    border: "none",
    background: "#f1f5f9",
    width: "38px",
    height: "38px",
    borderRadius: "10px",
    fontSize: "25px",
    cursor: "pointer",
    color: "#475569",
  },

  modalBody: {
    padding: "22px",
    overflowY: "auto",
  },

  modalFooter: {
    padding: "16px 22px",
    borderTop:
      "1px solid #edf1f5",
    display: "flex",
    justifyContent: "flex-end",
    gap: "10px",
    background: "#f8fafc",
  },

  fieldFull: {
    marginBottom: "16px",
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "14px",
    marginBottom: "16px",
  },

  label: {
    display: "block",
    fontSize: "12px",
    fontWeight: 800,
    color: "#475569",
    marginBottom: "7px",
  },

  formSection: {
    borderTop:
      "1px solid #edf1f5",
    paddingTop: "18px",
    marginTop: "18px",
    marginBottom: "5px",
  },

  formSectionTitle: {
    margin: "0 0 13px",
    fontSize: "14px",
    fontWeight: 850,
  },

  netBox: {
    marginTop: "20px",
    marginBottom: "20px",
    borderRadius: "15px",
    background: "#111827",
    color: "#ffffff",
    padding: "18px 20px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
  },

  netLabel: {
    display: "block",
    fontSize: "12px",
    fontWeight: 800,
    letterSpacing: "1px",
  },

  netDescription: {
    display: "block",
    marginTop: "4px",
    color: "#cbd5e1",
    fontSize: "11px",
  },

  netValue: {
    fontSize: "23px",
    fontWeight: 900,
    textAlign: "right",
  },

  warning: {
    marginTop: "8px",
    padding: "10px 12px",
    borderRadius: "9px",
    background: "#fff7ed",
    border: "1px solid #fed7aa",
    color: "#9a3412",
    fontSize: "12px",
  },
}