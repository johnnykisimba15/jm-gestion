import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// PROPS
// ============================================================

interface PayerRenouvelerProps {
  establishmentId: string
  onBack: () => void
}

// ============================================================
// TYPES
// ============================================================

interface Abonnement {
  id: string
  formule: string
  montant: number
  devise: string
  duree_mois: number
  date_expiration: string
  statut: string
}

interface Paiement {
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
  statut: string
  date_demande: string
  date_confirmation: string | null
  commentaire: string | null
  created_at: string
}

// ============================================================
// FORMULES
// ============================================================

const formules = [
  {
    nom: "Essentiel",
    description:
      "Pour les petits établissements qui commencent avec JM GESTION.",
    prix: 10,
    devise: "USD",
  },
  {
    nom: "Professionnel",
    description:
      "Pour les établissements qui utilisent régulièrement la gestion numérique.",
    prix: 25,
    devise: "USD",
  },
  {
    nom: "Entreprise",
    description:
      "Pour les établissements ayant plusieurs activités ou besoins avancés.",
    prix: 50,
    devise: "USD",
  },
]

// ============================================================
// MOYENS DE PAIEMENT
// ============================================================

const moyensPaiement = [
  {
    nom: "M-Pesa",
    icon: "📱",
  },
  {
    nom: "Airtel Money",
    icon: "📱",
  },
  {
    nom: "Orange Money",
    icon: "📱",
  },
  {
    nom: "Virement bancaire",
    icon: "🏦",
  },
  {
    nom: "Espèces",
    icon: "💵",
  },
  {
    nom: "Autre",
    icon: "💳",
  },
]

// ============================================================
// OUTILS
// ============================================================

function formatMontant(
  montant: number,
  devise: string,
) {
  return (
    new Intl.NumberFormat("fr-FR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(montant) +
    ` ${devise}`
  )
}

function formatDate(
  date: string | null | undefined,
) {
  if (!date) return "—"

  const valeur = new Date(date)

  if (Number.isNaN(valeur.getTime())) {
    return date
  }

  return valeur.toLocaleDateString(
    "fr-FR",
    {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    },
  )
}

function genererReference() {
  const date = new Date()

  const annee =
    date.getFullYear()

  const mois =
    String(
      date.getMonth() + 1,
    ).padStart(2, "0")

  const jour =
    String(
      date.getDate(),
    ).padStart(2, "0")

  const aleatoire =
    Math.random()
      .toString(36)
      .substring(2, 8)
      .toUpperCase()

  return `JM-${annee}${mois}${jour}-${aleatoire}`
}

// ============================================================
// COMPOSANT
// ============================================================

export default function PayerRenouveler({
  establishmentId,
  onBack,
}: PayerRenouvelerProps) {
  // ----------------------------------------------------------
  // DONNÉES
  // ----------------------------------------------------------

  const [abonnement, setAbonnement] =
    useState<Abonnement | null>(null)

  const [paiements, setPaiements] =
    useState<Paiement[]>([])

  // ----------------------------------------------------------
  // FORMULAIRE
  // ----------------------------------------------------------

  const [
    formuleSelectionnee,
    setFormuleSelectionnee,
  ] = useState("")

  const [
    dureeSelectionnee,
    setDureeSelectionnee,
  ] = useState(1)

  const [
    moyenPaiement,
    setMoyenPaiement,
  ] = useState("")

  const [
    numeroPaiement,
    setNumeroPaiement,
  ] = useState("")

  const [
    commentaire,
    setCommentaire,
  ] = useState("")

  // ----------------------------------------------------------
  // ÉTAT
  // ----------------------------------------------------------

  const [loading, setLoading] =
    useState(true)

  const [saving, setSaving] =
    useState(false)

  const [error, setError] =
    useState("")

  const [message, setMessage] =
    useState("")

  const [referenceCreee, setReferenceCreee] =
    useState("")

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  const chargerDonnees =
    useCallback(async () => {
      if (!establishmentId) {
        setError(
          "Identifiant de l'établissement manquant.",
        )

        setLoading(false)

        return
      }

      setLoading(true)
      setError("")

      try {
        // ----------------------------------------------------
        // ABONNEMENT ACTUEL
        // ----------------------------------------------------

        const {
          data: abonnementData,
          error: abonnementError,
        } = await supabase
          .from("abonnements")
          .select(
            `
            id,
            formule,
            montant,
            devise,
            duree_mois,
            date_expiration,
            statut
          `,
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order(
            "created_at",
            {
              ascending: false,
            },
          )
          .limit(1)
          .maybeSingle()

        if (abonnementError) {
          throw abonnementError
        }

        setAbonnement(
          abonnementData as Abonnement | null,
        )

        // ----------------------------------------------------
        // HISTORIQUE PAIEMENTS
        // ----------------------------------------------------

        const {
          data: paiementsData,
          error: paiementsError,
        } = await supabase
          .from(
            "paiements_abonnements",
          )
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order(
            "date_demande",
            {
              ascending: false,
            },
          )

        if (paiementsError) {
          throw paiementsError
        }

        setPaiements(
          (paiementsData ||
            []) as Paiement[],
        )
      } catch (err) {
        console.error(
          "Erreur chargement paiements :",
          err,
        )

        setError(
          "Impossible de charger les informations de paiement.",
        )
      } finally {
        setLoading(false)
      }
    }, [establishmentId])

  useEffect(() => {
    void chargerDonnees()
  }, [chargerDonnees])

  // ==========================================================
  // FORMULE ACTUELLE
  // ==========================================================

  const formule =
    useMemo(
      () =>
        formules.find(
          (item) =>
            item.nom ===
            formuleSelectionnee,
        ),
      [formuleSelectionnee],
    )

  // ==========================================================
  // MONTANT TOTAL
  // ==========================================================

  const montantTotal =
    useMemo(() => {
      if (!formule) return 0

      return (
        formule.prix *
        dureeSelectionnee
      )
    }, [
      formule,
      dureeSelectionnee,
    ])

  // ==========================================================
  // SOUMISSION
  // ==========================================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    setError("")
    setMessage("")
    setReferenceCreee("")

    // --------------------------------------------------------
    // VALIDATIONS
    // --------------------------------------------------------

    if (!formule) {
      setError(
        "Veuillez sélectionner une formule.",
      )

      return
    }

    if (!moyenPaiement) {
      setError(
        "Veuillez sélectionner un moyen de paiement.",
      )

      return
    }

    if (
      (moyenPaiement === "M-Pesa" ||
        moyenPaiement ===
          "Airtel Money" ||
        moyenPaiement ===
          "Orange Money") &&
      !numeroPaiement.trim()
    ) {
      setError(
        "Veuillez saisir le numéro utilisé pour le paiement mobile.",
      )

      return
    }

    if (montantTotal <= 0) {
      setError(
        "Le montant du paiement est invalide.",
      )

      return
    }

    setSaving(true)

    try {
      const reference =
        genererReference()

      // ------------------------------------------------------
      // CRÉATION DE LA DEMANDE
      // ------------------------------------------------------

      const {
        data,
        error: insertError,
      } = await supabase
        .from(
          "paiements_abonnements",
        )
        .insert({
          establishment_id:
            establishmentId,

          abonnement_id:
            abonnement?.id ||
            null,

          reference,

          formule:
            formule.nom,

          duree_mois:
            dureeSelectionnee,

          montant:
            montantTotal,

          devise:
            formule.devise,

          moyen_paiement:
            moyenPaiement,

          numero_paiement:
            numeroPaiement.trim() ||
            null,

          statut:
            "en_attente",

          commentaire:
            commentaire.trim() ||
            null,
        })
        .select()
        .single()

      if (insertError) {
        throw insertError
      }

      setReferenceCreee(
        data.reference,
      )

      setMessage(
        "Votre demande de paiement a été enregistrée avec succès.",
      )

      setPaiements((ancien) => [
        data as Paiement,
        ...ancien,
      ])

      // ------------------------------------------------------
      // RÉINITIALISATION
      // ------------------------------------------------------

      setNumeroPaiement("")
      setCommentaire("")
    } catch (err) {
      console.error(
        "Erreur création paiement :",
        err,
      )

      setError(
        "Impossible d'enregistrer la demande de paiement.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // STATUT
  // ==========================================================

  function afficherStatut(
    statut: string,
  ) {
    switch (statut) {
      case "confirme":
        return {
          texte: "Confirmé",
          style:
            styles.statusConfirmed,
          icon: "✅",
        }

      case "refuse":
        return {
          texte: "Refusé",
          style:
            styles.statusRefused,
          icon: "❌",
        }

      case "annule":
        return {
          texte: "Annulé",
          style:
            styles.statusCancelled,
          icon: "⚫",
        }

      default:
        return {
          texte: "En attente",
          style:
            styles.statusPending,
          icon: "⏳",
        }
    }
  }

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingCard}>
          <div style={styles.loadingIcon}>
            💳
          </div>

          <h2>
            Chargement...
          </h2>

          <p>
            Préparation de votre espace de
            paiement.
          </p>
        </div>
      </div>
    )
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        {/* ================================================= */}
        {/* HEADER */}
        {/* ================================================= */}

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
                💳
              </div>

              <div>
                <h1 style={styles.title}>
                  Payer / Renouveler
                </h1>

                <p style={styles.subtitle}>
                  Choisissez votre abonnement
                  et envoyez votre demande de
                  paiement.
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* ================================================= */}
        {/* MESSAGES */}
        {/* ================================================= */}

        {error && (
          <div style={styles.error}>
            <span>⚠️</span>

            <span>{error}</span>
          </div>
        )}

        {message && (
          <div style={styles.success}>
            <span>✅</span>

            <span>{message}</span>
          </div>
        )}

        {/* ================================================= */}
        {/* RÉFÉRENCE */}
        {/* ================================================= */}

        {referenceCreee && (
          <div style={styles.referenceCard}>
            <div style={styles.referenceIcon}>
              🧾
            </div>

            <div>
              <span
                style={
                  styles.referenceLabel
                }
              >
                Référence de votre demande
              </span>

              <strong
                style={
                  styles.referenceValue
                }
              >
                {referenceCreee}
              </strong>

              <p
                style={
                  styles.referenceText
                }
              >
                Conservez cette référence.
                Elle permettra de retrouver
                votre demande de paiement.
              </p>
            </div>
          </div>
        )}

        {/* ================================================= */}
        {/* ABONNEMENT ACTUEL */}
        {/* ================================================= */}

        {abonnement && (
          <section style={styles.currentCard}>
            <div>
              <span
                style={styles.smallLabel}
              >
                ABONNEMENT ACTUEL
              </span>

              <h2
                style={
                  styles.currentTitle
                }
              >
                {abonnement.formule}
              </h2>

              <p
                style={
                  styles.currentText
                }
              >
                Expiration :{" "}
                {new Date(
                  `${abonnement.date_expiration}T00:00:00`,
                ).toLocaleDateString(
                  "fr-FR",
                )}
              </p>
            </div>

            <div
              style={
                styles.currentPrice
              }
            >
              {formatMontant(
                Number(
                  abonnement.montant,
                ),
                abonnement.devise,
              )}
            </div>
          </section>
        )}

        {/* ================================================= */}
        {/* FORMULAIRE */}
        {/* ================================================= */}

        <form
          onSubmit={handleSubmit}
        >
          {/* ----------------------------------------------- */}
          {/* FORMULES */}
          {/* ----------------------------------------------- */}

          <section style={styles.section}>
            <div style={styles.sectionHeader}>
              <div>
                <h2
                  style={
                    styles.sectionTitle
                  }
                >
                  1. Choisissez votre formule
                </h2>

                <p
                  style={
                    styles.sectionText
                  }
                >
                  Sélectionnez la formule qui
                  correspond à votre
                  établissement.
                </p>
              </div>
            </div>

            <div style={styles.formules}>
              {formules.map(
                (item) => {
                  const selected =
                    formuleSelectionnee ===
                    item.nom

                  return (
                    <button
                      key={item.nom}
                      type="button"
                      onClick={() =>
                        setFormuleSelectionnee(
                          item.nom,
                        )
                      }
                      style={{
                        ...styles.formuleCard,
                        ...(selected
                          ? styles.formuleSelected
                          : {}),
                      }}
                    >
                      <div
                        style={
                          styles.formuleTop
                        }
                      >
                        <div
                          style={
                            styles.radio
                          }
                        >
                          {selected
                            ? "✓"
                            : ""}
                        </div>

                        <div>
                          <strong
                            style={
                              styles.formuleName
                            }
                          >
                            {item.nom}
                          </strong>

                          <p
                            style={
                              styles.formuleDescription
                            }
                          >
                            {
                              item.description
                            }
                          </p>
                        </div>
                      </div>

                      <div
                        style={
                          styles.price
                        }
                      >
                        {item.prix}{" "}
                        {item.devise}
                        <span>
                          / mois
                        </span>
                      </div>
                    </button>
                  )
                },
              )}
            </div>
          </section>

          {/* ----------------------------------------------- */}
          {/* DURÉE */}
          {/* ----------------------------------------------- */}

          <section style={styles.section}>
            <h2
              style={
                styles.sectionTitle
              }
            >
              2. Choisissez la durée
            </h2>

            <div
              style={
                styles.durationGrid
              }
            >
              {[1, 3, 6, 12].map(
                (mois) => {
                  const selected =
                    dureeSelectionnee ===
                    mois

                  return (
                    <button
                      key={mois}
                      type="button"
                      onClick={() =>
                        setDureeSelectionnee(
                          mois,
                        )
                      }
                      style={{
                        ...styles.durationButton,
                        ...(selected
                          ? styles.durationSelected
                          : {}),
                      }}
                    >
                      <strong>
                        {mois}
                      </strong>

                      <span>
                        mois
                      </span>
                    </button>
                  )
                },
              )}
            </div>
          </section>

          {/* ----------------------------------------------- */}
          {/* RÉSUMÉ */}
          {/* ----------------------------------------------- */}

          {formule && (
            <section
              style={
                styles.summaryCard
              }
            >
              <div>
                <span
                  style={
                    styles.summaryLabel
                  }
                >
                  RÉSUMÉ
                </span>

                <h2
                  style={
                    styles.summaryTitle
                  }
                >
                  {formule.nom}
                </h2>

                <p
                  style={
                    styles.summaryText
                  }
                >
                  {dureeSelectionnee} mois
                </p>
              </div>

              <div
                style={
                  styles.summaryAmount
                }
              >
                {formatMontant(
                  montantTotal,
                  formule.devise,
                )}
              </div>
            </section>
          )}

          {/* ----------------------------------------------- */}
          {/* MOYEN DE PAIEMENT */}
          {/* ----------------------------------------------- */}

          <section style={styles.section}>
            <h2
              style={
                styles.sectionTitle
              }
            >
              3. Choisissez le moyen de paiement
            </h2>

            <div
              style={
                styles.paymentGrid
              }
            >
              {moyensPaiement.map(
                (item) => {
                  const selected =
                    moyenPaiement ===
                    item.nom

                  return (
                    <button
                      key={item.nom}
                      type="button"
                      onClick={() =>
                        setMoyenPaiement(
                          item.nom,
                        )
                      }
                      style={{
                        ...styles.paymentButton,
                        ...(selected
                          ? styles.paymentSelected
                          : {}),
                      }}
                    >
                      <span
                        style={
                          styles.paymentIcon
                        }
                      >
                        {item.icon}
                      </span>

                      <span>
                        {item.nom}
                      </span>
                    </button>
                  )
                },
              )}
            </div>
          </section>

          {/* ----------------------------------------------- */}
          {/* NUMÉRO PAIEMENT */}
          {/* ----------------------------------------------- */}

          {(
            moyenPaiement ===
              "M-Pesa" ||
            moyenPaiement ===
              "Airtel Money" ||
            moyenPaiement ===
              "Orange Money"
          ) && (
            <section style={styles.section}>
              <label
                style={
                  styles.fieldLabel
                }
              >
                Numéro utilisé pour le paiement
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
                placeholder="Ex. 0970000000"
                style={
                  styles.input
                }
              />

              <p
                style={
                  styles.fieldHelp
                }
              >
                Saisissez uniquement le numéro
                utilisé pour effectuer le
                paiement.
              </p>
            </section>
          )}

          {/* ----------------------------------------------- */}
          {/* COMMENTAIRE */}
          {/* ----------------------------------------------- */}

          <section style={styles.section}>
            <label
              style={
                styles.fieldLabel
              }
            >
              Commentaire
              <span
                style={
                  styles.optional
                }
              >
                (facultatif)
              </span>
            </label>

            <textarea
              value={
                commentaire
              }
              onChange={(event) =>
                setCommentaire(
                  event.target.value,
                )
              }
              placeholder="Une information supplémentaire..."
              rows={4}
              style={
                styles.textarea
              }
            />
          </section>

          {/* ----------------------------------------------- */}
          {/* BOUTON */}
          {/* ----------------------------------------------- */}

          <div
            style={
              styles.submitArea
            }
          >
            <button
              type="submit"
              disabled={
                saving ||
                !formule ||
                !moyenPaiement
              }
              style={{
                ...styles.submitButton,
                ...(saving ||
                !formule ||
                !moyenPaiement
                  ? styles.submitDisabled
                  : {}),
              }}
            >
              {saving
                ? "Enregistrement..."
                : "💳 Envoyer la demande de paiement"}
            </button>
          </div>
        </form>

        {/* ================================================= */}
        {/* HISTORIQUE */}
        {/* ================================================= */}

        <section
          style={
            styles.historySection
          }
        >
          <div
            style={
              styles.sectionHeader
            }
          >
            <div>
              <h2
                style={
                  styles.sectionTitle
                }
              >
                🧾 Mes demandes de paiement
              </h2>

              <p
                style={
                  styles.sectionText
                }
              >
                Retrouvez toutes vos demandes
                précédentes.
              </p>
            </div>

            <span
              style={
                styles.countBadge
              }
            >
              {paiements.length}
            </span>
          </div>

          {paiements.length === 0 ? (
            <div
              style={
                styles.emptyHistory
              }
            >
              <div>
                📋
              </div>

              <p>
                Aucune demande de paiement
                pour le moment.
              </p>
            </div>
          ) : (
            <div
              style={
                styles.tableWrapper
              }
            >
              <table
                style={
                  styles.table
                }
              >
                <thead>
                  <tr>
                    <th>
                      Référence
                    </th>

                    <th>
                      Formule
                    </th>

                    <th>
                      Montant
                    </th>

                    <th>
                      Paiement
                    </th>

                    <th>
                      Date
                    </th>

                    <th>
                      Statut
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {paiements.map(
                    (item) => {
                      const statut =
                        afficherStatut(
                          item.statut,
                        )

                      return (
                        <tr
                          key={
                            item.id
                          }
                        >
                          <td>
                            <strong>
                              {
                                item.reference
                              }
                            </strong>
                          </td>

                          <td>
                            {
                              item.formule
                            }
                            <br />
                            <small>
                              {
                                item.duree_mois
                              }{" "}
                              mois
                            </small>
                          </td>

                          <td>
                            {formatMontant(
                              Number(
                                item.montant,
                              ),
                              item.devise,
                            )}
                          </td>

                          <td>
                            {
                              item.moyen_paiement
                            }
                          </td>

                          <td>
                            {formatDate(
                              item.date_demande,
                            )}
                          </td>

                          <td>
                            <span
                              style={{
                                ...styles.status,
                                ...statut.style,
                              }}
                            >
                              {
                                statut.icon
                              }{" "}
                              {
                                statut.texte
                              }
                            </span>
                          </td>
                        </tr>
                      )
                    },
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ================================================= */}
        {/* NOTE */}
        {/* ================================================= */}

        <div style={styles.note}>
          <span>ℹ️</span>

          <p>
            Cette page enregistre votre demande
            de paiement. La confirmation du
            paiement sera effectuée par le système
            de gestion des paiements. Tant que le
            paiement n'est pas confirmé, son statut
            reste <strong>En attente</strong>.
          </p>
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
    minHeight: "100%",
    background:
      "linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%)",
    padding: "24px",
    boxSizing: "border-box",
  },

  container: {
    width: "100%",
    maxWidth: "1200px",
    margin: "0 auto",
  },

  header: {
    marginBottom: "24px",
  },

  backButton: {
    border: "none",
    background: "transparent",
    color: "#475569",
    cursor: "pointer",
    padding: "4px 0",
    fontSize: "14px",
    marginBottom: "12px",
  },

  titleRow: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
  },

  titleIcon: {
    width: "56px",
    height: "56px",
    borderRadius: "16px",
    background:
      "linear-gradient(135deg, #4f46e5, #7c3aed)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "27px",
    boxShadow:
      "0 10px 25px rgba(79,70,229,0.25)",
  },

  title: {
    margin: 0,
    fontSize: "28px",
    fontWeight: 800,
    color: "#0f172a",
  },

  subtitle: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  error: {
    display: "flex",
    gap: "10px",
    alignItems: "center",
    background: "#fef2f2",
    color: "#b91c1c",
    border: "1px solid #fecaca",
    padding: "13px 16px",
    borderRadius: "12px",
    marginBottom: "18px",
  },

  success: {
    display: "flex",
    gap: "10px",
    alignItems: "center",
    background: "#f0fdf4",
    color: "#15803d",
    border: "1px solid #bbf7d0",
    padding: "13px 16px",
    borderRadius: "12px",
    marginBottom: "18px",
  },

  loadingCard: {
    maxWidth: "500px",
    margin: "80px auto",
    background: "#ffffff",
    borderRadius: "20px",
    padding: "45px",
    textAlign: "center",
    boxShadow:
      "0 15px 40px rgba(15,23,42,0.08)",
  },

  loadingIcon: {
    fontSize: "48px",
    marginBottom: "12px",
  },

  referenceCard: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
    background: "#ecfdf5",
    border:
      "1px solid #a7f3d0",
    borderRadius: "18px",
    padding: "18px",
    marginBottom: "20px",
  },

  referenceIcon: {
    width: "50px",
    height: "50px",
    borderRadius: "14px",
    background: "#d1fae5",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "24px",
  },

  referenceLabel: {
    display: "block",
    color: "#047857",
    fontSize: "12px",
    fontWeight: 700,
    marginBottom: "4px",
  },

  referenceValue: {
    display: "block",
    color: "#065f46",
    fontSize: "20px",
    letterSpacing: "1px",
  },

  referenceText: {
    margin: "5px 0 0",
    color: "#047857",
    fontSize: "12px",
  },

  currentCard: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "20px",
    flexWrap: "wrap",
    background:
      "linear-gradient(135deg, #111827, #312e81)",
    color: "#ffffff",
    borderRadius: "20px",
    padding: "24px",
    marginBottom: "20px",
    boxShadow:
      "0 18px 40px rgba(15,23,42,0.16)",
  },

  smallLabel: {
    fontSize: "11px",
    letterSpacing: "1.4px",
    opacity: 0.65,
    fontWeight: 800,
  },

  currentTitle: {
    margin: "7px 0 5px",
    fontSize: "24px",
  },

  currentText: {
    margin: 0,
    fontSize: "13px",
    opacity: 0.75,
  },

  currentPrice: {
    fontSize: "23px",
    fontWeight: 800,
  },

  section: {
    background: "#ffffff",
    borderRadius: "18px",
    padding: "24px",
    marginBottom: "18px",
    boxShadow:
      "0 8px 25px rgba(15,23,42,0.06)",
  },

  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    marginBottom: "18px",
  },

  sectionTitle: {
    margin: 0,
    color: "#0f172a",
    fontSize: "19px",
    fontWeight: 800,
  },

  sectionText: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  formules: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit,minmax(240px,1fr))",
    gap: "14px",
  },

  formuleCard: {
    textAlign: "left",
    border:
      "2px solid #e2e8f0",
    background: "#ffffff",
    borderRadius: "16px",
    padding: "18px",
    cursor: "pointer",
  },

  formuleSelected: {
    border:
      "2px solid #4f46e5",
    background: "#eef2ff",
  },

  formuleTop: {
    display: "flex",
    gap: "12px",
  },

  radio: {
    flexShrink: 0,
    width: "25px",
    height: "25px",
    borderRadius: "50%",
    border:
      "2px solid #cbd5e1",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#ffffff",
    color: "#ffffff",
    fontSize: "12px",
    fontWeight: 800,
  },

  formuleName: {
    color: "#0f172a",
    fontSize: "17px",
  },

  formuleDescription: {
    color: "#64748b",
    fontSize: "12px",
    lineHeight: 1.5,
    margin: "6px 0 0",
  },

  price: {
    marginTop: "18px",
    color: "#4338ca",
    fontSize: "20px",
    fontWeight: 800,
  },

  durationGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit,minmax(120px,1fr))",
    gap: "12px",
    marginTop: "16px",
  },

  durationButton: {
    border:
      "2px solid #e2e8f0",
    background: "#ffffff",
    borderRadius: "14px",
    padding: "17px",
    cursor: "pointer",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "3px",
    color: "#475569",
  },

  durationSelected: {
    border:
      "2px solid #4f46e5",
    background: "#eef2ff",
    color: "#4338ca",
  },

  summaryCard: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "20px",
    flexWrap: "wrap",
    background: "#ffffff",
    border:
      "1px solid #c7d2fe",
    borderRadius: "18px",
    padding: "22px",
    marginBottom: "18px",
    boxShadow:
      "0 8px 25px rgba(79,70,229,0.07)",
  },

  summaryLabel: {
    fontSize: "10px",
    color: "#6366f1",
    letterSpacing: "1.4px",
    fontWeight: 800,
  },

  summaryTitle: {
    margin: "6px 0 2px",
    color: "#0f172a",
  },

  summaryText: {
    margin: 0,
    color: "#64748b",
    fontSize: "13px",
  },

  summaryAmount: {
    color: "#4338ca",
    fontSize: "25px",
    fontWeight: 900,
  },

  paymentGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit,minmax(180px,1fr))",
    gap: "12px",
    marginTop: "16px",
  },

  paymentButton: {
    border:
      "2px solid #e2e8f0",
    background: "#ffffff",
    borderRadius: "14px",
    padding: "16px",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    color: "#334155",
    fontWeight: 700,
  },

  paymentSelected: {
    border:
      "2px solid #4f46e5",
    background: "#eef2ff",
    color: "#4338ca",
  },

  paymentIcon: {
    fontSize: "21px",
  },

  fieldLabel: {
    display: "block",
    color: "#334155",
    fontWeight: 700,
    fontSize: "13px",
    marginBottom: "8px",
  },

  optional: {
    color: "#94a3b8",
    fontWeight: 400,
    marginLeft: "5px",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    border:
      "1px solid #cbd5e1",
    borderRadius: "12px",
    padding: "13px 14px",
    fontSize: "14px",
    outline: "none",
  },

  textarea: {
    width: "100%",
    boxSizing: "border-box",
    border:
      "1px solid #cbd5e1",
    borderRadius: "12px",
    padding: "13px 14px",
    fontSize: "14px",
    outline: "none",
    resize: "vertical",
    fontFamily:
      "inherit",
  },

  fieldHelp: {
    margin: "6px 0 0",
    color: "#94a3b8",
    fontSize: "11px",
  },

  submitArea: {
    display: "flex",
    justifyContent: "flex-end",
    marginBottom: "25px",
  },

  submitButton: {
    border: "none",
    borderRadius: "13px",
    background:
      "linear-gradient(135deg,#4f46e5,#7c3aed)",
    color: "#ffffff",
    padding: "14px 22px",
    fontSize: "14px",
    fontWeight: 800,
    cursor: "pointer",
    boxShadow:
      "0 10px 25px rgba(79,70,229,0.22)",
  },

  submitDisabled: {
    opacity: 0.5,
    cursor: "not-allowed",
  },

  historySection: {
    background: "#ffffff",
    borderRadius: "18px",
    padding: "24px",
    boxShadow:
      "0 8px 25px rgba(15,23,42,0.06)",
  },

  countBadge: {
    minWidth: "32px",
    height: "32px",
    padding: "0 9px",
    borderRadius: "999px",
    background: "#eef2ff",
    color: "#4338ca",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 800,
    fontSize: "13px",
  },

  emptyHistory: {
    textAlign: "center",
    padding: "35px",
    color: "#64748b",
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    minWidth: "850px",
    borderCollapse: "collapse",
  },

  status: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    borderRadius: "999px",
    padding: "6px 10px",
    fontSize: "11px",
    fontWeight: 800,
  },

  statusPending: {
    background: "#fef3c7",
    color: "#92400e",
  },

  statusConfirmed: {
    background: "#dcfce7",
    color: "#166534",
  },

  statusRefused: {
    background: "#fee2e2",
    color: "#991b1b",
  },

  statusCancelled: {
    background: "#f1f5f9",
    color: "#475569",
  },

  note: {
    display: "flex",
    gap: "10px",
    alignItems: "flex-start",
    marginTop: "18px",
    padding: "15px",
    background: "#eff6ff",
    border:
      "1px solid #bfdbfe",
    borderRadius: "13px",
    color: "#1e40af",
    fontSize: "12px",
  },
}