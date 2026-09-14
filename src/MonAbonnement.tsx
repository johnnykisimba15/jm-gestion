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

interface MonAbonnementProps {
  establishmentId: string
  onBack: () => void
}

interface Abonnement {
  id: string
  establishment_id: string
  formule: string
  description: string | null
  montant: number
  devise: string
  duree_mois: number
  date_debut: string
  date_expiration: string
  statut:
    | "actif"
    | "expire"
    | "suspendu"
    | "en_attente"
  renouvellement_auto: boolean
  created_at: string
  updated_at: string
}

interface HistoriqueAbonnement {
  id: string
  establishment_id: string
  abonnement_id: string | null
  formule: string
  montant: number
  devise: string
  duree_mois: number
  date_debut: string
  date_expiration: string
  statut: string
  created_at: string
}

type FormuleType =
  | "essai"
  | "mensuel"
  | "annuel"
  | "definitif"

type MoyenPaiement =
  | "Airtel Money"
  | "Vodacom M-Pesa"

// ============================================================
// FORMULES JM GESTION
// ============================================================

const formules: Array<{
  nom: string
  description: string
  montant: number
  devise: string
  duree_mois: number
  duree_jours: number
  type: FormuleType
}> = [
  {
    nom: "Essai gratuit",
    description:
      "Découvrez gratuitement JM GESTION pendant 7 jours.",
    montant: 0,
    devise: "USD",
    duree_mois: 0,
    duree_jours: 7,
    type: "essai",
  },

  {
    nom: "Abonnement mensuel",
    description:
      "Accès complet à JM GESTION pendant 1 mois.",
    montant: 25,
    devise: "USD",
    duree_mois: 1,
    duree_jours: 0,
    type: "mensuel",
  },

  {
    nom: "Abonnement annuel",
    description:
      "Accès complet à JM GESTION pendant 12 mois.",
    montant: 250,
    devise: "USD",
    duree_mois: 12,
    duree_jours: 0,
    type: "annuel",
  },

  {
    nom: "Licence définitive",
    description:
      "Licence définitive de JM GESTION pour votre établissement.",
    montant: 600,
    devise: "USD",
    duree_mois: 0,
    duree_jours: 0,
    type: "definitif",
  },
]

// ============================================================
// OUTILS
// ============================================================

function formatDate(
  date: string | null | undefined,
) {
  if (!date) return "—"

  const valeur = new Date(date)

  if (Number.isNaN(valeur.getTime())) {
    return date
  }

  return valeur.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
}

function formatMontant(
  montant: number,
  devise: string,
) {
  return (
    new Intl.NumberFormat("fr-FR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(montant) + ` ${devise}`
  )
}

function calculerJoursRestants(
  dateExpiration: string,
) {
  const aujourdHui = new Date()

  aujourdHui.setHours(
    0,
    0,
    0,
    0,
  )

  const expiration = new Date(
    `${dateExpiration}T00:00:00`,
  )

  expiration.setHours(
    0,
    0,
    0,
    0,
  )

  const difference =
    expiration.getTime() -
    aujourdHui.getTime()

  return Math.ceil(
    difference /
      (1000 * 60 * 60 * 24),
  )
}

function obtenirStatut(
  abonnement: Abonnement,
) {
  if (
    abonnement.statut ===
    "suspendu"
  ) {
    return {
      texte: "Suspendu",
      classe: "danger",
      icon: "⛔",
    }
  }

  if (
    abonnement.statut ===
    "en_attente"
  ) {
    return {
      texte: "En attente de confirmation",
      classe: "warning",
      icon: "🕐",
    }
  }

  const jours =
    calculerJoursRestants(
      abonnement.date_expiration,
    )

  if (jours < 0) {
    return {
      texte: "Expiré",
      classe: "danger",
      icon: "🔴",
    }
  }

  if (jours <= 7) {
    return {
      texte: "Expire bientôt",
      classe: "warning",
      icon: "⚠️",
    }
  }

  return {
    texte: "Actif",
    classe: "success",
    icon: "🟢",
  }
}

function obtenirFormule(
  nom: string,
) {
  return formules.find(
    (item) => item.nom === nom,
  )
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function MonAbonnement({
  establishmentId,
  onBack,
}: MonAbonnementProps) {
  const [abonnement, setAbonnement] =
    useState<Abonnement | null>(null)

  const [historique, setHistorique] =
    useState<HistoriqueAbonnement[]>(
      [],
    )

  const [loading, setLoading] =
    useState(true)

  const [error, setError] =
    useState("")

  const [message, setMessage] =
    useState("")

  const [showFormule, setShowFormule] =
    useState(false)

  const [selectedFormule, setSelectedFormule] =
    useState("")

  const [selectedPayment, setSelectedPayment] =
    useState<MoyenPaiement | "">("")

  const [saving, setSaving] =
    useState(false)

  // ==========================================================
  // CHARGER LES DONNÉES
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
        const {
          data: abonnementData,
          error: abonnementError,
        } = await supabase
          .from("abonnements")
          .select("*")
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

        const {
          data: historiqueData,
          error: historiqueError,
        } = await supabase
          .from(
            "abonnements_historique",
          )
          .select("*")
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

        if (historiqueError) {
          throw historiqueError
        }

        setAbonnement(
          abonnementData as
            | Abonnement
            | null,
        )

        setHistorique(
          (historiqueData || []) as
            HistoriqueAbonnement[],
        )
      } catch (err) {
        console.error(
          "Erreur chargement abonnement :",
          err,
        )

        setError(
          "Impossible de charger les informations de l'abonnement.",
        )
      } finally {
        setLoading(false)
      }
    }, [establishmentId])

  useEffect(() => {
    void chargerDonnees()
  }, [chargerDonnees])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const joursRestants = useMemo(() => {
    if (!abonnement) return 0

    return calculerJoursRestants(
      abonnement.date_expiration,
    )
  }, [abonnement])

  const statut = useMemo(() => {
    if (!abonnement) return null

    return obtenirStatut(
      abonnement,
    )
  }, [abonnement])

  const formuleActuelle = useMemo(() => {
    if (!abonnement) return null

    return obtenirFormule(
      abonnement.formule,
    )
  }, [abonnement])

  const pourcentageTemps =
    useMemo(() => {
      if (!abonnement) return 0

      const formule =
        obtenirFormule(
          abonnement.formule,
        )

      if (
        formule?.type ===
        "definitif"
      ) {
        return 100
      }

      const debut = new Date(
        `${abonnement.date_debut}T00:00:00`,
      ).getTime()

      const fin = new Date(
        `${abonnement.date_expiration}T00:00:00`,
      ).getTime()

      const maintenant =
        new Date().setHours(
          0,
          0,
          0,
          0,
        )

      const total =
        fin - debut

      if (total <= 0) {
        return 0
      }

      const utilise =
        maintenant - debut

      const pourcentage =
        100 -
        (utilise / total) * 100

      return Math.max(
        0,
        Math.min(
          100,
          pourcentage,
        ),
      )
    }, [abonnement])

  // ==========================================================
  // OUVRIR LES FORMULES
  // ==========================================================

  function ouvrirFormules() {
    setShowFormule(true)
    setSelectedFormule("")
    setSelectedPayment("")
    setMessage("")
    setError("")
  }

  // ==========================================================
  // RENOUVELER / DEMANDER UNE FORMULE
  // ==========================================================

  async function renouveler(
    formuleNom: string,
  ) {
    const formule =
      obtenirFormule(formuleNom)

    if (!formule) {
      setError(
        "La formule sélectionnée est introuvable.",
      )

      return
    }

    // --------------------------------------------------------
    // PAIEMENT OBLIGATOIRE POUR LES FORMULES PAYANTES
    // --------------------------------------------------------

    if (
      formule.type !== "essai" &&
      !selectedPayment
    ) {
      setError(
        "Veuillez sélectionner un moyen de paiement.",
      )

      return
    }

    setSaving(true)
    setError("")
    setMessage("")

    try {
      const maintenant =
        new Date()

      let dateDebut =
        new Date(maintenant)

      // ------------------------------------------------------
      // SI L'ABONNEMENT ACTUEL EST ENCORE VALIDE
      // ------------------------------------------------------

      if (
        abonnement &&
        abonnement.date_expiration
      ) {
        const expiration =
          new Date(
            `${abonnement.date_expiration}T00:00:00`,
          )

        if (
          abonnement.statut ===
            "actif" &&
          expiration >= maintenant
        ) {
          dateDebut =
            new Date(
              expiration,
            )

          dateDebut.setDate(
            dateDebut.getDate() +
              1,
          )
        }
      }

      // ------------------------------------------------------
      // CALCUL DE L'EXPIRATION
      // ------------------------------------------------------

      const dateExpiration =
        new Date(dateDebut)

      if (
        formule.type ===
        "essai"
      ) {
        dateExpiration.setDate(
          dateExpiration.getDate() +
            7,
        )
      } else if (
        formule.type ===
        "mensuel"
      ) {
        dateExpiration.setMonth(
          dateExpiration.getMonth() +
            1,
        )
      } else if (
        formule.type ===
        "annuel"
      ) {
        dateExpiration.setFullYear(
          dateExpiration.getFullYear() +
            1,
        )
      } else if (
        formule.type ===
        "definitif"
      ) {
        dateExpiration.setFullYear(
          2099,
        )

        dateExpiration.setMonth(
          11,
        )

        dateExpiration.setDate(
          31,
        )
      }

      const dateDebutSQL =
        dateDebut
          .toISOString()
          .split("T")[0]

      const dateExpirationSQL =
        dateExpiration
          .toISOString()
          .split("T")[0]

      // ------------------------------------------------------
      // HISTORISER L'ANCIEN ABONNEMENT
      // ------------------------------------------------------

      if (abonnement) {
        const {
          error:
            historiqueError,
        } = await supabase
          .from(
            "abonnements_historique",
          )
          .insert({
            establishment_id:
              establishmentId,

            abonnement_id:
              abonnement.id,

            formule:
              abonnement.formule,

            montant:
              abonnement.montant,

            devise:
              abonnement.devise,

            duree_mois:
              abonnement.duree_mois,

            date_debut:
              abonnement.date_debut,

            date_expiration:
              abonnement.date_expiration,

            statut:
              abonnement.statut ===
              "en_attente"
                ? "en_attente"
                : joursRestants < 0
                  ? "expire"
                  : "termine",
          })

        if (historiqueError) {
          throw historiqueError
        }
      }

      // ------------------------------------------------------
      // ESSAI GRATUIT
      // ------------------------------------------------------

      if (
        formule.type ===
        "essai"
      ) {
        const {
          data: nouveau,
          error:
            nouvelErreur,
        } = await supabase
          .from("abonnements")
          .insert({
            establishment_id:
              establishmentId,

            formule:
              formule.nom,

            description:
              formule.description,

            montant: 0,

            devise: "USD",

            duree_mois: 0,

            date_debut:
              dateDebutSQL,

            date_expiration:
              dateExpirationSQL,

            statut: "actif",

            renouvellement_auto:
              false,
          })
          .select()
          .single()

        if (nouvelErreur) {
          throw nouvelErreur
        }

        setAbonnement(
          nouveau as Abonnement,
        )

        setShowFormule(false)
        setSelectedFormule("")
        setSelectedPayment("")

        setMessage(
          "🎉 Votre essai gratuit de 7 jours a été activé avec succès.",
        )

        await chargerDonnees()

        return
      }

      // ------------------------------------------------------
      // FORMULE PAYANTE
      // ------------------------------------------------------
      //
      // Le paiement n'active PAS automatiquement
      // l'abonnement.
      //
      // Le statut reste "en_attente".
      // Le concepteur devra confirmer le paiement.
      // ------------------------------------------------------

      const {
        data: nouveau,
        error: nouvelErreur,
      } = await supabase
        .from("abonnements")
        .insert({
          establishment_id:
            establishmentId,

          formule:
            formule.nom,

          description:
            formule.description,

          montant:
            formule.montant,

          devise:
            formule.devise,

          duree_mois:
            formule.duree_mois,

          date_debut:
            dateDebutSQL,

          date_expiration:
            dateExpirationSQL,

          statut:
            "en_attente",

          renouvellement_auto:
            false,
        })
        .select()
        .single()

      if (nouvelErreur) {
        throw nouvelErreur
      }

      setAbonnement(
        nouveau as Abonnement,
      )

      setShowFormule(false)
      setSelectedFormule("")
      setSelectedPayment("")

      let messageConfirmation =
        "Votre demande a été enregistrée."

      if (
        formule.type ===
        "mensuel"
      ) {
        messageConfirmation =
          "Votre demande mensuelle de 25 USD a été enregistrée."
      }

      if (
        formule.type ===
        "annuel"
      ) {
        messageConfirmation =
          "Votre demande annuelle de 250 USD a été enregistrée."
      }

      if (
        formule.type ===
        "definitif"
      ) {
        messageConfirmation =
          "Votre demande de licence définitive de 600 USD a été enregistrée."
      }

      setMessage(
        `✅ ${messageConfirmation} Moyen choisi : ${selectedPayment}. Le concepteur doit confirmer le paiement avant activation.`,
      )

      await chargerDonnees()
    } catch (err) {
      console.error(
        "Erreur abonnement :",
        err,
      )

      setError(
        "Impossible d'enregistrer la demande d'abonnement. Vérifiez votre connexion et réessayez.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <div
          style={styles.loadingCard}
        >
          <div
            style={styles.loadingIcon}
          >
            📦
          </div>

          <h2
            style={{
              margin:
                "0 0 8px",
              color: COLORS.text,
            }}
          >
            Chargement de votre
            abonnement...
          </h2>

          <p
            style={{
              margin: 0,
              color:
                COLORS.muted,
            }}
          >
            Veuillez patienter.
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
      <div style={styles.container}>

        {/* ================================================== */}
        {/* HEADER */}
        {/* ================================================== */}

        <header
          style={styles.header}
        >
          <div>
            <button
              type="button"
              onClick={onBack}
              style={styles.backButton}
            >
              ← Retour
            </button>

            <div
              style={styles.titleRow}
            >
              <div
                style={
                  styles.titleIcon
                }
              >
                📦
              </div>

              <div>
                <h1
                  style={styles.title}
                >
                  Mon abonnement
                </h1>

                <p
                  style={
                    styles.subtitle
                  }
                >
                  Gérez votre abonnement
                  JM GESTION simplement.
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={
              ouvrirFormules
            }
            style={
              styles.primaryButton
            }
          >
            🔄 Renouveler
          </button>
        </header>

        {/* ================================================== */}
        {/* MESSAGES */}
        {/* ================================================== */}

        {error && (
          <div
            style={styles.error}
          >
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div
            style={styles.success}
          >
            <span>✅</span>
            <span>{message}</span>
          </div>
        )}

        {/* ================================================== */}
        {/* AUCUN ABONNEMENT */}
        {/* ================================================== */}

        {!abonnement ? (
          <div
            style={styles.emptyCard}
          >
            <div
              style={styles.emptyIcon}
            >
              📦
            </div>

            <h2
              style={{
                margin:
                  "0 0 10px",
                color:
                  COLORS.text,
              }}
            >
              Aucun abonnement
            </h2>

            <p
              style={{
                color:
                  COLORS.muted,
                margin:
                  "0 auto 22px",
                maxWidth:
                  "550px",
              }}
            >
              Votre établissement
              ne possède pas encore
              d'abonnement. Commencez
              gratuitement avec
              l'essai de 7 jours.
            </p>

            <button
              type="button"
              onClick={
                ouvrirFormules
              }
              style={
                styles.primaryButton
              }
            >
              🚀 Commencer gratuitement
            </button>
          </div>
        ) : (
          <>
            {/* ============================================== */}
            {/* CARTE PRINCIPALE */}
            {/* ============================================== */}

            <section
              style={styles.heroCard}
            >
              <div
                style={
                  styles.heroDecorationOne
                }
              />

              <div
                style={
                  styles.heroDecorationTwo
                }
              />

              <div
                style={styles.heroTop}
              >
                <div>
                  <span
                    style={
                      styles.smallLabel
                    }
                  >
                    FORMULE ACTUELLE
                  </span>

                  <h2
                    style={
                      styles.formuleName
                    }
                  >
                    {abonnement.formule}
                  </h2>

                  <p
                    style={
                      styles.formuleDescription
                    }
                  >
                    {abonnement.description ||
                      "Abonnement JM GESTION"}
                  </p>
                </div>

                {statut && (
                  <span
                    style={{
                      ...styles.statusBadge,
                      ...(statut.classe ===
                      "success"
                        ? styles.statusSuccess
                        : statut.classe ===
                            "warning"
                          ? styles.statusWarning
                          : styles.statusDanger),
                    }}
                  >
                    {statut.icon}{" "}
                    {statut.texte}
                  </span>
                )}
              </div>

              {/* PROGRESSION */}

              <div
                style={styles.progressArea}
              >
                <div
                  style={
                    styles.progressHeader
                  }
                >
                  <span>
                    Durée de
                    l'abonnement
                  </span>

                  <strong>
                    {formuleActuelle?.type ===
                    "definitif"
                      ? "Licence définitive"
                      : abonnement.statut ===
                          "en_attente"
                        ? "En attente de confirmation"
                        : joursRestants >
                            0
                          ? `${joursRestants} jour${
                              joursRestants >
                              1
                                ? "s"
                                : ""
                            } restant${
                              joursRestants >
                              1
                                ? "s"
                                : ""
                            }`
                          : joursRestants ===
                              0
                            ? "Expire aujourd'hui"
                            : "Abonnement expiré"}
                  </strong>
                </div>

                <div
                  style={
                    styles.progressBackground
                  }
                >
                  <div
                    style={{
                      ...styles.progressBar,
                      width:
                        `${pourcentageTemps}%`,
                    }}
                  />
                </div>
              </div>

              {/* STATISTIQUES */}

              <div
                style={styles.heroStats}
              >
                <div
                  style={styles.heroStat}
                >
                  <span>💰</span>

                  <div>
                    <small>
                      Montant
                    </small>

                    <strong>
                      {formatMontant(
                        abonnement.montant,
                        abonnement.devise,
                      )}
                    </strong>
                  </div>
                </div>

                <div
                  style={styles.heroStat}
                >
                  <span>📅</span>

                  <div>
                    <small>
                      Début
                    </small>

                    <strong>
                      {formatDate(
                        abonnement.date_debut,
                      )}
                    </strong>
                  </div>
                </div>

                <div
                  style={styles.heroStat}
                >
                  <span>⏰</span>

                  <div>
                    <small>
                      Expiration
                    </small>

                    <strong>
                      {formuleActuelle?.type ===
                      "definitif"
                        ? "Définitive"
                        : formatDate(
                            abonnement.date_expiration,
                          )}
                    </strong>
                  </div>
                </div>

                <div
                  style={styles.heroStat}
                >
                  <span>🗓️</span>

                  <div>
                    <small>
                      Durée
                    </small>

                    <strong>
                      {formuleActuelle?.type ===
                      "essai"
                        ? "7 jours"
                        : formuleActuelle?.type ===
                            "definitif"
                          ? "Définitive"
                          : abonnement.duree_mois ===
                              12
                            ? "12 mois"
                            : `${abonnement.duree_mois} mois`}
                    </strong>
                  </div>
                </div>
              </div>
            </section>

            {/* ============================================== */}
            {/* INFORMATIONS */}
            {/* ============================================== */}

            <section
              style={styles.grid}
            >
              <div
                style={styles.infoCard}
              >
                <div
                  style={{
                    ...styles.cardIcon,
                    background:
                      COLORS.greenLight,
                  }}
                >
                  🟢
                </div>

                <div>
                  <span
                    style={
                      styles.cardLabel
                    }
                  >
                    Statut
                  </span>

                  <strong
                    style={
                      styles.cardValue
                    }
                  >
                    {statut?.texte}
                  </strong>
                </div>
              </div>

              <div
                style={styles.infoCard}
              >
                <div
                  style={{
                    ...styles.cardIcon,
                    background:
                      COLORS.warningLight,
                  }}
                >
                  ⏳
                </div>

                <div>
                  <span
                    style={
                      styles.cardLabel
                    }
                  >
                    Jours restants
                  </span>

                  <strong
                    style={
                      styles.cardValue
                    }
                  >
                    {formuleActuelle?.type ===
                    "definitif"
                      ? "∞"
                      : joursRestants >
                          0
                        ? joursRestants
                        : 0}
                  </strong>
                </div>
              </div>

              <div
                style={styles.infoCard}
              >
                <div
                  style={{
                    ...styles.cardIcon,
                    background:
                      COLORS.redLight,
                  }}
                >
                  💳
                </div>

                <div>
                  <span
                    style={
                      styles.cardLabel
                    }
                  >
                    Renouvellement
                  </span>

                  <strong
                    style={
                      styles.cardValue
                    }
                  >
                    {abonnement.renouvellement_auto
                      ? "Automatique"
                      : "Manuel"}
                  </strong>
                </div>
              </div>

              <div
                style={styles.infoCard}
              >
                <div
                  style={{
                    ...styles.cardIcon,
                    background:
                      COLORS.goldLight,
                  }}
                >
                  💵
                </div>

                <div>
                  <span
                    style={
                      styles.cardLabel
                    }
                  >
                    Devise
                  </span>

                  <strong
                    style={
                      styles.cardValue
                    }
                  >
                    {abonnement.devise}
                  </strong>
                </div>
              </div>
            </section>

            {/* ============================================== */}
            {/* ACTIONS */}
            {/* ============================================== */}

            <section
              style={
                styles.actionsCard
              }
            >
              <div>
                <h2
                  style={
                    styles.sectionTitle
                  }
                >
                  Gérer mon abonnement
                </h2>

                <p
                  style={
                    styles.sectionText
                  }
                >
                  Renouvelez votre
                  abonnement ou
                  choisissez une nouvelle
                  formule.
                </p>
              </div>

              <button
                type="button"
                onClick={
                  ouvrirFormules
                }
                style={
                  styles.primaryButton
                }
              >
                🔄 Renouveler / changer
              </button>
            </section>

            {/* ============================================== */}
            {/* PAIEMENT */}
            {/* ============================================== */}

            <section
              style={
                styles.paymentInfoCard
              }
            >
              <div
                style={
                  styles.paymentInfoIcon
                }
              >
                💳
              </div>

              <div>
                <h2
                  style={
                    styles.sectionTitle
                  }
                >
                  Paiement
                </h2>

                <p
                  style={
                    styles.sectionText
                  }
                >
                  Les paiements JM GESTION
                  sont effectués par
                  <strong>
                    {" "}
                    Airtel Money
                  </strong>{" "}
                  ou
                  <strong>
                    {" "}
                    Vodacom M-Pesa
                  </strong>
                  . Après paiement, la
                  demande doit être
                  confirmée par le
                  concepteur avant
                  activation.
                </p>
              </div>
            </section>

            {/* ============================================== */}
            {/* HISTORIQUE */}
            {/* ============================================== */}

            <section
              style={
                styles.historyCard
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
                    Historique
                  </h2>

                  <p
                    style={
                      styles.sectionText
                    }
                  >
                    Historique des
                    abonnements
                    précédents.
                  </p>
                </div>

                <span
                  style={
                    styles.countBadge
                  }
                >
                  {historique.length}
                </span>
              </div>

              {historique.length ===
              0 ? (
                <div
                  style={
                    styles.noHistory
                  }
                >
                  <span>📋</span>

                  <p>
                    Aucun ancien
                    abonnement
                    enregistré.
                  </p>
                </div>
              ) : (
                <div
                  style={
                    styles.historyTableWrapper
                  }
                >
                  <table
                    style={
                      styles.historyTable
                    }
                  >
                    <thead>
                      <tr>
                        <th>
                          Formule
                        </th>

                        <th>
                          Montant
                        </th>

                        <th>
                          Début
                        </th>

                        <th>
                          Expiration
                        </th>

                        <th>
                          Statut
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {historique.map(
                        (item) => (
                          <tr
                            key={
                              item.id
                            }
                          >
                            <td>
                              <strong>
                                {
                                  item.formule
                                }
                              </strong>
                            </td>

                            <td>
                              {formatMontant(
                                item.montant,
                                item.devise,
                              )}
                            </td>

                            <td>
                              {formatDate(
                                item.date_debut,
                              )}
                            </td>

                            <td>
                              {formatDate(
                                item.date_expiration,
                              )}
                            </td>

                            <td>
                              <span
                                style={
                                  styles.historyStatus
                                }
                              >
                                {
                                  item.statut
                                }
                              </span>
                            </td>
                          </tr>
                        ),
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* ==================================================== */}
      {/* MODAL FORMULE */}
      {/* ==================================================== */}

      {showFormule && (
        <div
          style={styles.overlay}
          onClick={() => {
            if (!saving) {
              setShowFormule(
                false,
              )
            }
          }}
        >
          <div
            style={styles.modal}
            onClick={(event) =>
              event.stopPropagation()
            }
          >

            {/* HEADER MODAL */}

            <div
              style={
                styles.modalHeader
              }
            >
              <div>
                <span
                  style={
                    styles.modalKicker
                  }
                >
                  JM GESTION
                </span>

                <h2
                  style={
                    styles.modalTitle
                  }
                >
                  Choisir une formule
                </h2>

                <p
                  style={
                    styles.modalSubtitle
                  }
                >
                  Choisissez la formule
                  adaptée à votre
                  établissement.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowFormule(
                    false,
                  )
                }
                disabled={saving}
                style={
                  styles.closeButton
                }
              >
                ×
              </button>
            </div>

            {/* =================================================
                FORMULES
                ================================================= */}

            <div
              style={styles.formules}
            >
              {formules.map(
                (formule) => {
                  const selected =
                    selectedFormule ===
                    formule.nom

                  const isTrial =
                    formule.type ===
                    "essai"

                  const isMonthly =
                    formule.type ===
                    "mensuel"

                  const isAnnual =
                    formule.type ===
                    "annuel"

                  const isDefinitive =
                    formule.type ===
                    "definitif"

                  return (
                    <button
                      key={
                        formule.nom
                      }
                      type="button"
                      disabled={
                        saving
                      }
                      onClick={() => {
                        setSelectedFormule(
                          formule.nom,
                        )

                        if (
                          isTrial
                        ) {
                          setSelectedPayment(
                            "",
                          )
                        }
                      }}
                      style={{
                        ...styles.formuleCard,
                        ...(selected
                          ? styles.formuleSelected
                          : {}),
                        ...(isTrial
                          ? styles.trialCard
                          : {}),
                        ...(isDefinitive
                          ? styles.definitiveCard
                          : {}),
                      }}
                    >

                      {/* BADGE */}

                      <div
                        style={
                          styles.formuleTopBadge
                        }
                      >
                        {isTrial
                          ? "🎁 OFFRE DÉCOUVERTE"
                          : isDefinitive
                            ? "🔐 LICENCE DÉFINITIVE"
                            : isAnnual
                              ? "⭐ MEILLEURE VALEUR"
                              : "💼 ABONNEMENT"}
                      </div>

                      {/* EN-TÊTE */}

                      <div
                        style={
                          styles.formuleHeader
                        }
                      >
                        <div
                          style={
                            styles.formuleHeaderLeft
                          }
                        >
                          <strong
                            style={
                              styles.formuleTitle
                            }
                          >
                            {
                              formule.nom
                            }
                          </strong>

                          <p
                            style={
                              styles.formuleText
                            }
                          >
                            {
                              formule.description
                            }
                          </p>
                        </div>

                        <div
                          style={
                            styles.formulePrice
                          }
                        >
                          {isTrial
                            ? "GRATUIT"
                            : `${formule.montant} ${formule.devise}`}

                          <small>
                            {isTrial
                              ? "7 jours"
                              : isDefinitive
                                ? "définitif"
                                : isAnnual
                                  ? "par an"
                                  : "par mois"}
                          </small>
                        </div>
                      </div>

                      {/* PRIX CLAIR */}

                      <div
                        style={
                          styles.priceDescription
                        }
                      >
                        {isTrial && (
                          <>
                            <span>
                              🎁
                            </span>

                            <strong>
                              7 jours
                              gratuits
                            </strong>
                          </>
                        )}

                        {isMonthly && (
                          <>
                            <span>
                              📅
                            </span>

                            <strong>
                              25 USD / mois
                            </strong>
                          </>
                        )}

                        {isAnnual && (
                          <>
                            <span>
                              ⭐
                            </span>

                            <strong>
                              250 USD / an
                            </strong>
                          </>
                        )}

                        {isDefinitive && (
                          <>
                            <span>
                              🔐
                            </span>

                            <strong>
                              600 USD —
                              licence
                              définitive
                            </strong>
                          </>
                        )}
                      </div>

                      {/* AVANTAGES */}

                      <div
                        style={
                          styles.formuleFeature
                        }
                      >
                        <span>
                          ✓
                        </span>

                        Accès à JM
                        GESTION
                      </div>

                      <div
                        style={
                          styles.formuleFeature
                        }
                      >
                        <span>
                          ✓
                        </span>

                        Gestion de votre
                        établissement
                      </div>

                      <div
                        style={
                          styles.formuleFeature
                        }
                      >
                        <span>
                          ✓
                        </span>

                        Données sécurisées
                      </div>

                      {!isTrial && (
                        <div
                          style={
                            styles.formuleFeature
                          }
                        >
                          <span>
                            ✓
                          </span>

                          Assistance et
                          mises à jour
                        </div>
                      )}

                      {isDefinitive && (
                        <div
                          style={
                            styles.formuleFeature
                          }
                        >
                          <span>
                            🔐
                          </span>

                          Pas de
                          renouvellement
                          mensuel
                        </div>
                      )}

                      {/* SÉLECTION */}

                      <div
                        style={
                          styles.radioLine
                        }
                      >
                        <span
                          style={{
                            ...styles.radio,
                            ...(selected
                              ? styles.radioSelected
                              : {}),
                          }}
                        >
                          {selected
                            ? "✓"
                            : ""}
                        </span>

                        {selected
                          ? "Formule sélectionnée"
                          : "Sélectionner"}
                      </div>
                    </button>
                  )
                },
              )}
            </div>

            {/* =================================================
                PAIEMENT
                ================================================= */}

            {selectedFormule &&
              obtenirFormule(
                selectedFormule,
              )?.type !==
                "essai" && (
                <div
                  style={
                    styles.paymentSection
                  }
                >
                  <div
                    style={
                      styles.paymentSectionHeader
                    }
                  >
                    <div
                      style={
                        styles.paymentSectionIcon
                      }
                    >
                      💳
                    </div>

                    <div>
                      <h3
                        style={
                          styles.paymentTitle
                        }
                      >
                        Moyen de paiement
                      </h3>

                      <p
                        style={
                          styles.paymentText
                        }
                      >
                        Sélectionnez le
                        moyen que vous
                        utiliserez pour
                        effectuer le
                        paiement.
                      </p>
                    </div>
                  </div>

                  <div
                    style={
                      styles.paymentOptions
                    }
                  >
                    {/* AIRTEL */}

                    <button
                      type="button"
                      disabled={
                        saving
                      }
                      onClick={() =>
                        setSelectedPayment(
                          "Airtel Money",
                        )
                      }
                      style={{
                        ...styles.paymentOption,
                        ...(selectedPayment ===
                        "Airtel Money"
                          ? styles.paymentSelected
                          : {}),
                      }}
                    >
                      <span
                        style={
                          styles.paymentIcon
                        }
                      >
                        📱
                      </span>

                      <span
                        style={
                          styles.paymentOptionText
                        }
                      >
                        <strong>
                          Airtel Money
                        </strong>

                        <small>
                          Paiement mobile
                        </small>
                      </span>

                      {selectedPayment ===
                        "Airtel Money" && (
                        <span
                          style={
                            styles.paymentCheck
                          }
                        >
                          ✓
                        </span>
                      )}
                    </button>

                    {/* M-PESA */}

                    <button
                      type="button"
                      disabled={
                        saving
                      }
                      onClick={() =>
                        setSelectedPayment(
                          "Vodacom M-Pesa",
                        )
                      }
                      style={{
                        ...styles.paymentOption,
                        ...(selectedPayment ===
                        "Vodacom M-Pesa"
                          ? styles.paymentSelected
                          : {}),
                      }}
                    >
                      <span
                        style={
                          styles.paymentIcon
                        }
                      >
                        💰
                      </span>

                      <span
                        style={
                          styles.paymentOptionText
                        }
                      >
                        <strong>
                          Vodacom M-Pesa
                        </strong>

                        <small>
                          Paiement mobile
                        </small>
                      </span>

                      {selectedPayment ===
                        "Vodacom M-Pesa" && (
                        <span
                          style={
                            styles.paymentCheck
                          }
                        >
                          ✓
                        </span>
                      )}
                    </button>
                  </div>

                  {/* INFORMATION */}

                  <div
                    style={
                      styles.paymentNotice
                    }
                  >
                    <span>ℹ️</span>

                    <p>
                      Après le paiement,
                      votre demande sera
                      vérifiée par le
                      concepteur JM GESTION.
                      L'abonnement ne sera
                      activé qu'après
                      confirmation du
                      paiement.
                    </p>
                  </div>
                </div>
              )}

            {/* =================================================
                RÉSUMÉ
                ================================================= */}

            {selectedFormule && (
              <div
                style={
                  styles.summary
                }
              >
                <div
                  style={
                    styles.summaryItem
                  }
                >
                  <span>
                    Formule
                  </span>

                  <strong>
                    {
                      selectedFormule
                    }
                  </strong>
                </div>

                <div
                  style={
                    styles.summaryItem
                  }
                >
                  <span>
                    Montant
                  </span>

                  <strong
                    style={{
                      color:
                        COLORS.red,
                    }}
                  >
                    {(() => {
                      const formule =
                        obtenirFormule(
                          selectedFormule,
                        )

                      if (!formule) {
                        return "—"
                      }

                      return formule.montant ===
                        0
                        ? "GRATUIT"
                        : formatMontant(
                            formule.montant,
                            formule.devise,
                          )
                    })()}
                  </strong>
                </div>

                <div
                  style={
                    styles.summaryItem
                  }
                >
                  <span>
                    Durée
                  </span>

                  <strong>
                    {(() => {
                      const formule =
                        obtenirFormule(
                          selectedFormule,
                        )

                      if (!formule) {
                        return "—"
                      }

                      if (
                        formule.type ===
                        "essai"
                      ) {
                        return "7 jours"
                      }

                      if (
                        formule.type ===
                        "mensuel"
                      ) {
                        return "1 mois"
                      }

                      if (
                        formule.type ===
                        "annuel"
                      ) {
                        return "12 mois"
                      }

                      return "Définitive"
                    })()}
                  </strong>
                </div>

                {selectedPayment && (
                  <div
                    style={
                      styles.summaryItem
                    }
                  >
                    <span>
                      Paiement
                    </span>

                    <strong>
                      {
                        selectedPayment
                      }
                    </strong>
                  </div>
                )}
              </div>
            )}

            {/* =================================================
                FOOTER
                ================================================= */}

            <div
              style={
                styles.modalFooter
              }
            >
              <button
                type="button"
                onClick={() =>
                  setShowFormule(
                    false,
                  )
                }
                disabled={saving}
                style={
                  styles.secondaryButton
                }
              >
                Annuler
              </button>

              <button
                type="button"
                disabled={
                  saving ||
                  !selectedFormule ||
                  (obtenirFormule(
                    selectedFormule,
                  )?.type !==
                    "essai" &&
                    !selectedPayment)
                }
                onClick={() => {
                  void renouveler(
                    selectedFormule,
                  )
                }}
                style={{
                  ...styles.primaryButton,
                  ...((saving ||
                    !selectedFormule ||
                    (obtenirFormule(
                      selectedFormule,
                    )?.type !==
                      "essai" &&
                      !selectedPayment))
                    ? styles.disabledButton
                    : {}),
                }}
              >
                {saving
                  ? "Enregistrement..."
                  : obtenirFormule(
                        selectedFormule,
                      )?.type ===
                      "essai"
                    ? "🎁 Activer mon essai"
                    : "💳 Envoyer ma demande"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ============================================================
// COULEURS
// ============================================================

const COLORS = {
  gold: "#C9A227",
  goldDark: "#A77D08",
  goldLight: "#FFF8E7",

  red: "#C62828",
  redDark: "#991B1B",
  redLight: "#FDECEC",

  text: "#1F2937",
  muted: "#6B7280",

  white: "#FFFFFF",
  background: "#F7F8FA",
  border: "#E5E7EB",

  green: "#15803D",
  greenLight: "#ECFDF3",

  warning: "#A16207",
  warningLight: "#FFF7E6",
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<
  string,
  CSSProperties
> = {
  // ==========================================================
  // PAGE
  // ==========================================================

  page: {
    minHeight: "100%",
    background:
      "radial-gradient(circle at 5% 5%, rgba(201,162,39,0.13), transparent 28%), radial-gradient(circle at 95% 90%, rgba(198,40,40,0.08), transparent 30%), linear-gradient(135deg, #FFFDF7 0%, #F7F8FA 48%, #FFF8F8 100%)",
    padding: "24px",
    boxSizing: "border-box",
  },

  container: {
    width: "100%",
    maxWidth: "1250px",
    margin: "0 auto",
  },

  // ==========================================================
  // HEADER
  // ==========================================================

  header: {
    display: "flex",
    justifyContent:
      "space-between",
    alignItems: "flex-end",
    gap: "20px",
    marginBottom: "24px",
    flexWrap: "wrap",
  },

  backButton: {
    border: "none",
    background:
      "transparent",
    color: COLORS.muted,
    cursor: "pointer",
    padding: "4px 0",
    fontSize: "14px",
    marginBottom: "12px",
    fontWeight: 700,
  },

  titleRow: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
  },

  titleIcon: {
    width: "58px",
    height: "58px",
    borderRadius: "18px",
    background:
      "linear-gradient(135deg, #C9A227 0%, #E8C85A 55%, #C62828 100%)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "28px",
    boxShadow:
      "0 12px 28px rgba(201,162,39,0.25)",
  },

  title: {
    margin: 0,
    fontSize: "29px",
    fontWeight: 850,
    color: COLORS.text,
  },

  subtitle: {
    margin: "6px 0 0",
    color: COLORS.muted,
    fontSize: "14px",
  },

  // ==========================================================
  // BOUTONS
  // ==========================================================

  primaryButton: {
    border: "none",
    borderRadius: "13px",
    background:
      "linear-gradient(135deg, #C9A227 0%, #A77D08 65%, #C62828 140%)",
    color: COLORS.white,
    padding: "12px 19px",
    fontSize: "14px",
    fontWeight: 800,
    cursor: "pointer",
    boxShadow:
      "0 9px 22px rgba(167,125,8,0.22)",
  },

  disabledButton: {
    opacity: 0.55,
    cursor: "not-allowed",
    boxShadow: "none",
  },

  secondaryButton: {
    border:
      `1px solid ${COLORS.border}`,
    borderRadius: "13px",
    background: COLORS.white,
    color: COLORS.text,
    padding: "12px 19px",
    fontSize: "14px",
    fontWeight: 700,
    cursor: "pointer",
  },

  // ==========================================================
  // MESSAGES
  // ==========================================================

  error: {
    display: "flex",
    gap: "10px",
    alignItems: "center",
    background:
      COLORS.redLight,
    color: COLORS.redDark,
    border:
      "1px solid #F5C2C2",
    padding: "14px 16px",
    borderRadius: "13px",
    marginBottom: "18px",
    fontWeight: 600,
  },

  success: {
    display: "flex",
    gap: "10px",
    alignItems: "center",
    background:
      COLORS.greenLight,
    color: COLORS.green,
    border:
      "1px solid #BBE7C8",
    padding: "14px 16px",
    borderRadius: "13px",
    marginBottom: "18px",
    fontWeight: 600,
  },

  // ==========================================================
  // LOADING
  // ==========================================================

  loadingCard: {
    maxWidth: "500px",
    margin: "80px auto",
    background: COLORS.white,
    borderRadius: "22px",
    padding: "45px",
    textAlign: "center",
    boxShadow:
      "0 18px 45px rgba(31,41,55,0.09)",
    border:
      `1px solid ${COLORS.border}`,
  },

  loadingIcon: {
    fontSize: "48px",
    marginBottom: "12px",
  },

  // ==========================================================
  // EMPTY
  // ==========================================================

  emptyCard: {
    background: COLORS.white,
    borderRadius: "24px",
    padding: "70px 30px",
    textAlign: "center",
    boxShadow:
      "0 18px 45px rgba(31,41,55,0.07)",
    border:
      `1px solid ${COLORS.border}`,
  },

  emptyIcon: {
    fontSize: "58px",
    marginBottom: "15px",
  },

  // ==========================================================
  // HERO
  // ==========================================================

  heroCard: {
    position: "relative",
    overflow: "hidden",
    background:
      "linear-gradient(135deg, #FFF9E9 0%, #FFFFFF 46%, #FFF2F2 100%)",
    borderRadius: "25px",
    padding: "30px",
    color: COLORS.text,
    border:
      "1px solid rgba(201,162,39,0.28)",
    boxShadow:
      "0 20px 48px rgba(31,41,55,0.10)",
    marginBottom: "20px",
  },

  heroDecorationOne: {
    position: "absolute",
    width: "250px",
    height: "250px",
    borderRadius: "50%",
    right: "-100px",
    top: "-125px",
    background:
      "rgba(201,162,39,0.13)",
    pointerEvents:
      "none",
  },

  heroDecorationTwo: {
    position: "absolute",
    width: "190px",
    height: "190px",
    borderRadius: "50%",
    left: "-105px",
    bottom: "-125px",
    background:
      "rgba(198,40,40,0.07)",
    pointerEvents:
      "none",
  },

  heroTop: {
    position: "relative",
    zIndex: 1,
    display: "flex",
    justifyContent:
      "space-between",
    gap: "20px",
    alignItems: "flex-start",
    flexWrap: "wrap",
  },

  smallLabel: {
    fontSize: "11px",
    fontWeight: 850,
    letterSpacing: "1.5px",
    color: COLORS.goldDark,
  },

  formuleName: {
    margin: "8px 0 6px",
    fontSize: "30px",
    fontWeight: 850,
    color: COLORS.text,
  },

  formuleDescription: {
    margin: 0,
    color: COLORS.muted,
    fontSize: "14px",
    maxWidth: "650px",
    lineHeight: 1.55,
  },

  statusBadge: {
    padding: "9px 14px",
    borderRadius: "999px",
    fontSize: "13px",
    fontWeight: 800,
    border:
      "1px solid rgba(0,0,0,0.06)",
  },

  statusSuccess: {
    background:
      COLORS.greenLight,
    color: COLORS.green,
  },

  statusWarning: {
    background:
      COLORS.warningLight,
    color: COLORS.warning,
  },

  statusDanger: {
    background:
      COLORS.redLight,
    color: COLORS.redDark,
  },

  progressArea: {
    position: "relative",
    zIndex: 1,
    marginTop: "30px",
  },

  progressHeader: {
    display: "flex",
    justifyContent:
      "space-between",
    gap: "15px",
    fontSize: "13px",
    marginBottom: "8px",
    color: COLORS.muted,
  },

  progressBackground: {
    height: "9px",
    borderRadius: "999px",
    background:
      "#E5E7EB",
    overflow: "hidden",
  },

  progressBar: {
    height: "100%",
    borderRadius: "999px",
    background:
      "linear-gradient(90deg, #C9A227, #E3BE4B, #C62828)",
    transition:
      "width 0.4s ease",
  },

  heroStats: {
    position: "relative",
    zIndex: 1,
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit,minmax(180px,1fr))",
    gap: "14px",
    marginTop: "28px",
  },

  heroStat: {
    display: "flex",
    gap: "11px",
    alignItems: "center",
    background:
      "rgba(255,255,255,0.86)",
    border:
      "1px solid rgba(201,162,39,0.18)",
    borderRadius: "14px",
    padding: "14px",
  },

  // ==========================================================
  // INFOS
  // ==========================================================

  grid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit,minmax(210px,1fr))",
    gap: "15px",
    marginBottom: "20px",
  },

  infoCard: {
    background: COLORS.white,
    borderRadius: "17px",
    padding: "18px",
    display: "flex",
    gap: "14px",
    alignItems: "center",
    boxShadow:
      "0 8px 25px rgba(31,41,55,0.06)",
    border:
      `1px solid ${COLORS.border}`,
  },

  cardIcon: {
    width: "44px",
    height: "44px",
    borderRadius: "12px",
    background:
      COLORS.goldLight,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "21px",
    flexShrink: 0,
  },

  cardLabel: {
    display: "block",
    color: COLORS.muted,
    fontSize: "12px",
    marginBottom: "5px",
  },

  cardValue: {
    display: "block",
    color: COLORS.text,
    fontSize: "15px",
  },

  // ==========================================================
  // ACTIONS
  // ==========================================================

  actionsCard: {
    background: COLORS.white,
    borderRadius: "19px",
    padding: "22px",
    display: "flex",
    justifyContent:
      "space-between",
    alignItems: "center",
    gap: "20px",
    flexWrap: "wrap",
    marginBottom: "20px",
    boxShadow:
      "0 8px 25px rgba(31,41,55,0.06)",
    border:
      `1px solid ${COLORS.border}`,
  },

  sectionTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: 850,
    color: COLORS.text,
  },

  sectionText: {
    margin: "6px 0 0",
    color: COLORS.muted,
    fontSize: "13px",
    lineHeight: 1.6,
  },

  // ==========================================================
  // PAIEMENT INFO
  // ==========================================================

  paymentInfoCard: {
    background:
      "linear-gradient(135deg, #FFF9E9, #FFFFFF, #FFF7F7)",
    border:
      "1px solid rgba(201,162,39,0.25)",
    borderRadius: "19px",
    padding: "22px",
    display: "flex",
    alignItems: "flex-start",
    gap: "15px",
    marginBottom: "20px",
  },

  paymentInfoIcon: {
    width: "46px",
    height: "46px",
    flexShrink: 0,
    borderRadius: "13px",
    background:
      COLORS.goldLight,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "22px",
  },

  // ==========================================================
  // HISTORIQUE
  // ==========================================================

  historyCard: {
    background: COLORS.white,
    borderRadius: "19px",
    padding: "22px",
    boxShadow:
      "0 8px 25px rgba(31,41,55,0.06)",
    border:
      `1px solid ${COLORS.border}`,
  },

  sectionHeader: {
    display: "flex",
    justifyContent:
      "space-between",
    alignItems: "center",
    marginBottom: "18px",
  },

  countBadge: {
    minWidth: "32px",
    height: "32px",
    padding: "0 9px",
    borderRadius: "999px",
    background:
      COLORS.goldLight,
    color: COLORS.goldDark,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 850,
    fontSize: "13px",
  },

  noHistory: {
    padding: "30px",
    textAlign: "center",
    color: COLORS.muted,
  },

  historyTableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  historyTable: {
    width: "100%",
    borderCollapse:
      "collapse",
    minWidth: "700px",
  },

  historyStatus: {
    display: "inline-block",
    background:
      COLORS.goldLight,
    color: COLORS.goldDark,
    borderRadius: "999px",
    padding: "5px 9px",
    fontSize: "11px",
    fontWeight: 700,
  },

  // ==========================================================
  // MODAL
  // ==========================================================

  overlay: {
    position: "fixed",
    inset: 0,
    background:
      "rgba(31,41,55,0.48)",
    backdropFilter:
      "blur(6px)",
    display: "flex",
    justifyContent:
      "center",
    alignItems: "center",
    padding: "20px",
    zIndex: 9999,
  },

  modal: {
    width: "100%",
    maxWidth: "900px",
    maxHeight: "92vh",
    overflowY: "auto",
    background: COLORS.white,
    borderRadius: "25px",
    padding: "25px",
    boxShadow:
      "0 30px 80px rgba(31,41,55,0.25)",
    border:
      "1px solid rgba(201,162,39,0.18)",
  },

  modalHeader: {
    display: "flex",
    justifyContent:
      "space-between",
    alignItems:
      "flex-start",
    gap: "20px",
    marginBottom: "22px",
  },

  modalKicker: {
    display: "inline-block",
    color: COLORS.goldDark,
    fontSize: "10px",
    fontWeight: 850,
    letterSpacing: "1.4px",
    marginBottom: "5px",
  },

  modalTitle: {
    margin: 0,
    fontSize: "24px",
    fontWeight: 850,
    color: COLORS.text,
  },

  modalSubtitle: {
    margin: "6px 0 0",
    color: COLORS.muted,
    fontSize: "13px",
  },

  closeButton: {
    border: "none",
    background:
      "#F3F4F6",
    width: "38px",
    height: "38px",
    borderRadius: "11px",
    fontSize: "24px",
    cursor: "pointer",
    color: COLORS.text,
    flexShrink: 0,
  },

  // ==========================================================
  // FORMULES
  // ==========================================================

  formules: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit,minmax(270px,1fr))",
    gap: "15px",
  },

  formuleCard: {
    appearance: "none",
    width: "100%",
    minHeight: "300px",
    textAlign: "left",
    border:
      "2px solid #E5E7EB",
    background: COLORS.white,
    borderRadius: "19px",
    padding: "18px",
    cursor: "pointer",
    transition:
      "all 0.2s ease",
    boxSizing: "border-box",
    fontFamily:
      "inherit",
  },

  formuleSelected: {
    border:
      `2px solid ${COLORS.gold}`,
    background:
      COLORS.goldLight,
    boxShadow:
      "0 10px 28px rgba(201,162,39,0.16)",
    transform:
      "translateY(-2px)",
  },

  trialCard: {
    background:
      "linear-gradient(135deg, #F0FDF4, #FFFFFF)",
  },

  definitiveCard: {
    background:
      "linear-gradient(135deg, #FFF9E9, #FFFFFF)",
  },

  formuleTopBadge: {
    display: "inline-block",
    marginBottom: "13px",
    padding: "6px 9px",
    borderRadius: "999px",
    background:
      "#F3F4F6",
    color: COLORS.muted,
    fontSize: "9px",
    fontWeight: 850,
    letterSpacing:
      "0.5px",
  },

  formuleHeader: {
    display: "flex",
    justifyContent:
      "space-between",
    gap: "12px",
    alignItems:
      "flex-start",
  },

  formuleHeaderLeft: {
    minWidth: 0,
    flex: 1,
  },

  formuleTitle: {
    display: "block",
    color: COLORS.text,
    fontSize: "16px",
    fontWeight: 850,
  },

  formuleText: {
    color: COLORS.muted,
    fontSize: "12px",
    lineHeight: 1.5,
    margin:
      "6px 0 0",
  },

  formulePrice: {
    whiteSpace:
      "nowrap",
    color: COLORS.red,
    fontWeight: 850,
    fontSize: "17px",
    textAlign: "right",
  },

  priceDescription: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    marginTop: "15px",
    padding: "10px 11px",
    borderRadius: "11px",
    background:
      "rgba(255,255,255,0.75)",
    border:
      "1px solid rgba(201,162,39,0.15)",
    color: COLORS.text,
    fontSize: "12px",
  },

  formuleFeature: {
    display: "flex",
    gap: "7px",
    alignItems: "center",
    marginTop: "11px",
    fontSize: "12px",
    color: COLORS.text,
    fontWeight: 600,
  },

  radioLine: {
    marginTop: "17px",
    paddingTop: "12px",
    borderTop:
      "1px solid rgba(229,231,235,0.8)",
    display: "flex",
    alignItems: "center",
    gap: "8px",
    fontSize: "12px",
    color: COLORS.muted,
    fontWeight: 700,
  },

  radio: {
    width: "22px",
    height: "22px",
    borderRadius: "50%",
    border:
      "2px solid #CBD5E1",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "12px",
    flexShrink: 0,
  },

  radioSelected: {
    background:
      COLORS.gold,
    borderColor:
      COLORS.gold,
    color: COLORS.white,
  },

  // ==========================================================
  // PAIEMENT MODAL
  // ==========================================================

  paymentSection: {
    marginTop: "22px",
    padding: "18px",
    borderRadius: "18px",
    background:
      "linear-gradient(135deg, #FFFDF8, #FFFFFF)",
    border:
      `1px solid ${COLORS.border}`,
  },

  paymentSectionHeader: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    marginBottom: "15px",
  },

  paymentSectionIcon: {
    width: "42px",
    height: "42px",
    borderRadius: "12px",
    background:
      COLORS.goldLight,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  paymentTitle: {
    margin: 0,
    fontSize: "16px",
    fontWeight: 850,
    color: COLORS.text,
  },

  paymentText: {
    margin:
      "5px 0 0",
    color: COLORS.muted,
    fontSize: "12px",
  },

  paymentOptions: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit,minmax(240px,1fr))",
    gap: "12px",
  },

  paymentOption: {
    position: "relative",
    border:
      "2px solid #E5E7EB",
    borderRadius: "14px",
    background: COLORS.white,
    padding: "14px",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    textAlign: "left",
    cursor: "pointer",
    fontFamily:
      "inherit",
  },

  paymentSelected: {
    border:
      `2px solid ${COLORS.red}`,
    background:
      COLORS.redLight,
  },

  paymentIcon: {
    width: "42px",
    height: "42px",
    borderRadius: "12px",
    background:
      COLORS.goldLight,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
    flexShrink: 0,
  },

  paymentOptionText: {
    display: "flex",
    flexDirection: "column",
    gap: "3px",
  },

  paymentCheck: {
    marginLeft: "auto",
    width: "24px",
    height: "24px",
    borderRadius: "50%",
    background:
      COLORS.red,
    color: COLORS.white,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "12px",
    fontWeight: 850,
    flexShrink: 0,
  },

  paymentNotice: {
    marginTop: "15px",
    display: "flex",
    gap: "9px",
    alignItems:
      "flex-start",
    padding: "12px",
    borderRadius: "12px",
    background:
      COLORS.goldLight,
    color: COLORS.goldDark,
    fontSize: "12px",
    lineHeight: 1.5,
  },

  // ==========================================================
  // RÉSUMÉ
  // ==========================================================

  summary: {
    marginTop: "18px",
    padding: "15px",
    borderRadius: "15px",
    background:
      "linear-gradient(135deg, #FFF9E9, #FFFDF7, #FFF8F8)",
    border:
      "1px solid rgba(201,162,39,0.22)",
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit,minmax(160px,1fr))",
    gap: "12px",
  },

  summaryItem: {
    display: "flex",
    flexDirection: "column",
    gap: "5px",
  },

  // ==========================================================
  // FOOTER MODAL
  // ==========================================================

  modalFooter: {
    display: "flex",
    justifyContent:
      "flex-end",
    gap: "10px",
    marginTop: "24px",
    paddingTop: "18px",
    borderTop:
      `1px solid ${COLORS.border}`,
    flexWrap: "wrap",
  },
}