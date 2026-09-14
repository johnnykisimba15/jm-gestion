import React, {
  useMemo,
  useState,
} from "react"

// ============================================================
// TYPES
// ============================================================

interface AssistantJMProps {
  establishmentId: string
  onBack: () => void
}

interface Message {
  id: string
  role: "assistant" | "user"
  text: string
  time: string
}

// ============================================================
// COMMANDES RAPIDES
// ============================================================

const quickActions = [
  {
    icon: "📊",
    title: "Résumé du jour",
    prompt:
      "Donne-moi un résumé de la gestion aujourd'hui.",
  },
  {
    icon: "💰",
    title: "Situation financière",
    prompt:
      "Aide-moi à comprendre la situation financière.",
  },
  {
    icon: "👨‍🎓",
    title: "Gestion scolaire",
    prompt:
      "Que puis-je gérer dans le module école ?",
  },
  {
    icon: "📦",
    title: "Stock",
    prompt:
      "Comment suivre le stock dans JM Gestion ?",
  },
  {
    icon: "🧾",
    title: "Paiements",
    prompt:
      "Comment gérer les paiements ?",
  },
  {
    icon: "📈",
    title: "Rapports",
    prompt:
      "Quels rapports puis-je consulter ?",
  },
]

// ============================================================
// QUESTIONS SUGGÉRÉES
// ============================================================

const suggestions = [
  "Que peux-tu faire ?",
  "Comment utiliser JM Gestion ?",
  "Comment gérer mon établissement ?",
  "Comment suivre les dépenses ?",
  "Comment gérer les élèves ?",
]

// ============================================================
// UTILITAIRES
// ============================================================

function heureActuelle() {
  return new Date().toLocaleTimeString(
    "fr-FR",
    {
      hour: "2-digit",
      minute: "2-digit",
    }
  )
}

// ============================================================
// RÉPONSES DE L'ASSISTANT
// ============================================================

function genererReponse(
  question: string
): string {
  const q =
    question
      .toLowerCase()
      .trim()

  if (
    q.includes("bonjour") ||
    q.includes("salut") ||
    q.includes("hello")
  ) {
    return (
      "Bonjour 👋 Bienvenue dans Assistant JM. " +
      "Je suis là pour vous aider à utiliser JM GESTION " +
      "et à mieux suivre vos activités."
    )
  }

  if (
    q.includes("que peux-tu faire") ||
    q.includes("que peut tu faire") ||
    q.includes("fonction")
  ) {
    return (
      "Je peux vous accompagner dans l'utilisation de JM GESTION. " +
      "Je peux notamment vous expliquer la gestion des élèves, " +
      "enseignants, paiements, frais scolaires, ventes, dépenses, " +
      "stock, clients, factures, rapports et paramètres. " +
      "Des fonctions plus avancées pourront être connectées à vos données Supabase."
    )
  }

  if (
    q.includes("résumé") ||
    q.includes("resume") ||
    q.includes("aujourd'hui") ||
    q.includes("aujourdhui")
  ) {
    return (
      "📊 Résumé de gestion\n\n" +
      "Pour le moment, cette version de l'Assistant JM peut vous guider " +
      "dans la lecture de vos modules. La prochaine étape consiste à " +
      "connecter l'assistant aux données Supabase afin qu'il puisse " +
      "calculer automatiquement les ventes, paiements, dépenses, " +
      "bénéfices et autres indicateurs."
    )
  }

  if (
    q.includes("financier") ||
    q.includes("finance") ||
    q.includes("argent") ||
    q.includes("bénéfice") ||
    q.includes("benefice")
  ) {
    return (
      "💰 Situation financière\n\n" +
      "JM GESTION peut centraliser les entrées et sorties d'argent. " +
      "Vous pouvez notamment suivre les paiements, ventes, dépenses " +
      "et rapports financiers. " +
      "Nous pourrons ensuite connecter Assistant JM à ces données " +
      "pour obtenir automatiquement le total des recettes, dépenses " +
      "et bénéfices."
    )
  }

  if (
    q.includes("élève") ||
    q.includes("eleve") ||
    q.includes("école") ||
    q.includes("ecole") ||
    q.includes("scolaire")
  ) {
    return (
      "🎓 Gestion scolaire\n\n" +
      "Le module école permet de gérer notamment les élèves, " +
      "enseignants, parents, classes, matières, présences, notes, " +
      "bulletins, frais scolaires, paiements et documents scolaires.\n\n" +
      "Assistant JM pourra progressivement vous aider à rechercher " +
      "et analyser ces informations."
    )
  }

  if (
    q.includes("paiement") ||
    q.includes("payer") ||
    q.includes("payé") ||
    q.includes("paye")
  ) {
    return (
      "🧾 Paiements\n\n" +
      "Le module Paiements permet d'enregistrer les paiements, " +
      "consulter leur historique, suivre les montants restants " +
      "et gérer les différents modes de paiement.\n\n" +
      "Pour une école, le module Paiements scolaires permet notamment " +
      "de suivre les paiements liés aux frais définis dans Frais scolaires."
    )
  }

  if (
    q.includes("dépense") ||
    q.includes("depense") ||
    q.includes("sortie")
  ) {
    return (
      "💸 Dépenses\n\n" +
      "Le module Dépenses sert à enregistrer les sorties d'argent " +
      "de l'établissement. Ces informations pourront ensuite être " +
      "utilisées dans les rapports financiers pour calculer " +
      "automatiquement les résultats."
    )
  }

  if (
    q.includes("vente") ||
    q.includes("vendu") ||
    q.includes("ca ")
  ) {
    return (
      "🛒 Ventes\n\n" +
      "Le module Ventes permet d'enregistrer les produits ou services " +
      "vendus et de suivre le chiffre d'affaires. " +
      "Il peut être associé aux clients, paiements et stocks."
    )
  }

  if (
    q.includes("stock") ||
    q.includes("produit") ||
    q.includes("inventaire")
  ) {
    return (
      "📦 Gestion du stock\n\n" +
      "Le module Stock permet de suivre les produits, quantités " +
      "et mouvements. Il peut être utilisé pour les boutiques, " +
      "restaurants, terrasses, pharmacies et autres activités."
    )
  }

  if (
    q.includes("rapport") ||
    q.includes("reporting")
  ) {
    return (
      "📈 Rapports\n\n" +
      "Les rapports servent à obtenir une vision globale de l'activité : " +
      "recettes, dépenses, paiements, ventes et autres indicateurs.\n\n" +
      "Nous pourrons également connecter Assistant JM aux rapports " +
      "pour permettre des recherches en langage naturel."
    )
  }

  if (
    q.includes("établissement") ||
    q.includes("etablissement")
  ) {
    return (
      "🏢 Établissement\n\n" +
      "JM GESTION est conçu pour centraliser la gestion de votre activité " +
      "dans une seule plateforme. Vous pouvez adapter les modules " +
      "à votre type d'activité : école, maison d'hôtes, restaurant, " +
      "terrasse, salle de fête, boutique, quincaillerie, pharmacie, " +
      "salon ou gestion de stock."
    )
  }

  if (
    q.includes("comment utiliser") ||
    q.includes("utiliser jm") ||
    q.includes("utilisation")
  ) {
    return (
      "🚀 Utilisation de JM GESTION\n\n" +
      "Commencez par configurer votre établissement et vos utilisateurs. " +
      "Ensuite, configurez les modules nécessaires à votre activité.\n\n" +
      "Pour une école, vous pouvez commencer par les classes, élèves, " +
      "enseignants, matières, frais scolaires et paiements."
    )
  }

  if (
    q.includes("merci") ||
    q.includes("thanks")
  ) {
    return (
      "Avec plaisir 😊 Je reste disponible pour vous accompagner " +
      "dans l'utilisation de JM GESTION."
    )
  }

  return (
    "Je comprends votre demande 👍\n\n" +
    "Cette version d'Assistant JM est encore en cours d'évolution. " +
    "Je peux déjà vous expliquer les différents modules de JM GESTION " +
    "et vous guider dans leur utilisation.\n\n" +
    "Essayez par exemple : « Comment gérer les élèves ? », " +
    "« Comment suivre les dépenses ? » ou « Que peux-tu faire ? »."
  )
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function AssistantJM({
  establishmentId,
  onBack,
}: AssistantJMProps) {
  // ==========================================================
  // UTILISATION DE L'ID DE L'ÉTABLISSEMENT
  // ==========================================================
  // L'identifiant sera utilisé prochainement pour connecter
  // Assistant JM aux données Supabase de l'établissement.
  // On le marque explicitement comme utilisé afin d'éviter
  // l'erreur TypeScript "declared but its value is never read".
  void establishmentId

  const [messages, setMessages] =
    useState<Message[]>([
      {
        id: "welcome",
        role: "assistant",
        text:
          "Bonjour 👋\n\n" +
          "Je suis Assistant JM, votre assistant de gestion intégré à JM GESTION.\n\n" +
          "Je peux vous aider à comprendre les différents modules et vous guider dans la gestion de votre établissement.\n\n" +
          "Que souhaitez-vous faire ?",
        time: heureActuelle(),
      },
    ])

  const [input, setInput] =
    useState("")

  const [sending, setSending] =
    useState(false)

  const [showSuggestions, setShowSuggestions] =
    useState(true)

  const totalMessages = useMemo(
    () =>
      messages.filter(
        (message) =>
          message.role === "user"
      ).length,
    [messages]
  )

  // ==========================================================
  // ENVOYER MESSAGE
  // ==========================================================

  function envoyerMessage(
    texte?: string
  ) {
    const question = (
      texte ?? input
    ).trim()

    if (!question || sending) {
      return
    }

    const messageUtilisateur: Message =
      {
        id:
          Date.now().toString(),
        role: "user",
        text: question,
        time: heureActuelle(),
      }

    setMessages((ancien) => [
      ...ancien,
      messageUtilisateur,
    ])

    setInput("")
    setShowSuggestions(false)
    setSending(true)

    setTimeout(() => {
      const reponse =
        genererReponse(question)

      const messageAssistant: Message =
        {
          id:
            `${Date.now()}-assistant`,
          role: "assistant",
          text: reponse,
          time: heureActuelle(),
        }

      setMessages((ancien) => [
        ...ancien,
        messageAssistant,
      ])

      setSending(false)
    }, 450)
  }

  // ==========================================================
  // TOUCHE ENTRÉE
  // ==========================================================

  function gererClavier(
    event: React.KeyboardEvent<HTMLInputElement>
  ) {
    if (
      event.key === "Enter" &&
      !event.shiftKey
    ) {
      event.preventDefault()
      envoyerMessage()
    }
  }

  // ==========================================================
  // NOUVELLE CONVERSATION
  // ==========================================================

  function nouvelleConversation() {
    setMessages([
      {
        id:
          Date.now().toString(),
        role: "assistant",
        text:
          "Nouvelle conversation 👋\n\n" +
          "Comment puis-je vous aider avec JM GESTION ?",
        time: heureActuelle(),
      },
    ])

    setInput("")
    setShowSuggestions(true)
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* ================================================== */}
      {/* HEADER */}
      {/* ================================================== */}

      <div style={styles.header}>
        <div>
          <button
            type="button"
            onClick={onBack}
            style={styles.backButton}
          >
            ← Retour
          </button>

          <div style={styles.titleRow}>
            <div style={styles.logo}>
              🤖
            </div>

            <div>
              <h1 style={styles.title}>
                Assistant JM
              </h1>

              <p style={styles.subtitle}>
                Votre assistant de gestion
                intelligent
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={
            nouvelleConversation
          }
          style={styles.newChatButton}
        >
          ＋ Nouvelle conversation
        </button>
      </div>

      {/* ================================================== */}
      {/* CONTENU PRINCIPAL */}
      {/* ================================================== */}

      <div style={styles.layout}>
        {/* ================================================= */}
        {/* PANNEAU GAUCHE */}
        {/* ================================================= */}

        <aside style={styles.sidebar}>
          <div style={styles.sidebarCard}>
            <div style={styles.onlineRow}>
              <span
                style={styles.onlineDot}
              />

              <span>
                Assistant disponible
              </span>
            </div>

            <h3 style={styles.sidebarTitle}>
              Assistant JM
            </h3>

            <p style={styles.sidebarText}>
              Posez vos questions sur
              JM GESTION et obtenez une
              aide rapide pour vos
              opérations.
            </p>
          </div>

          <div style={styles.sidebarCard}>
            <h3 style={styles.sidebarTitle}>
              Actions rapides
            </h3>

            <div
              style={
                styles.quickActions
              }
            >
              {quickActions.map(
                (action) => (
                  <button
                    key={
                      action.title
                    }
                    type="button"
                    onClick={() =>
                      envoyerMessage(
                        action.prompt
                      )
                    }
                    style={
                      styles.quickAction
                    }
                  >
                    <span
                      style={
                        styles.quickIcon
                      }
                    >
                      {action.icon}
                    </span>

                    <span>
                      {action.title}
                    </span>
                  </button>
                )
              )}
            </div>
          </div>

          <div style={styles.infoCard}>
            <span style={styles.infoIcon}>
              💡
            </span>

            <div>
              <strong>
                Conseil
              </strong>

              <p>
                Posez vos questions
                naturellement, comme si
                vous parliez à un
                gestionnaire.
              </p>
            </div>
          </div>
        </aside>

        {/* ================================================= */}
        {/* CHAT */}
        {/* ================================================= */}

        <main style={styles.chat}>
          {/* CHAT HEADER */}

          <div style={styles.chatHeader}>
            <div style={styles.chatIdentity}>
              <div style={styles.avatar}>
                🤖
              </div>

              <div>
                <strong>
                  Assistant JM
                </strong>

                <span
                  style={
                    styles.statusText
                  }
                >
                  ● En ligne
                </span>
              </div>
            </div>

            <div style={styles.messageCount}>
              {totalMessages} question
              {totalMessages > 1
                ? "s"
                : ""}
            </div>
          </div>

          {/* MESSAGES */}

          <div style={styles.messages}>
            {messages.map(
              (message) => (
                <div
                  key={message.id}
                  style={{
                    ...styles.messageRow,
                    ...(message.role ===
                    "user"
                      ? styles.userRow
                      : styles.assistantRow),
                  }}
                >
                  {message.role ===
                    "assistant" && (
                    <div
                      style={
                        styles.smallAvatar
                      }
                    >
                      🤖
                    </div>
                  )}

                  <div
                    style={{
                      ...styles.messageBubble,
                      ...(message.role ===
                      "user"
                        ? styles.userBubble
                        : styles.assistantBubble),
                    }}
                  >
                    <div
                      style={
                        styles.messageText
                      }
                    >
                      {message.text
                        .split("\n")
                        .map(
                          (
                            ligne,
                            index
                          ) => (
                            <React.Fragment
                              key={
                                index
                              }
                            >
                              {ligne}

                              {index <
                                message.text.split(
                                  "\n"
                                ).length -
                                  1 && (
                                <br />
                              )}
                            </React.Fragment>
                          )
                        )}
                    </div>

                    <div
                      style={
                        styles.messageTime
                      }
                    >
                      {message.time}
                    </div>
                  </div>
                </div>
              )
            )}

            {sending && (
              <div
                style={
                  styles.messageRow
                }
              >
                <div
                  style={
                    styles.smallAvatar
                  }
                >
                  🤖
                </div>

                <div
                  style={
                    styles.typingBubble
                  }
                >
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}

            {/* SUGGESTIONS */}

            {showSuggestions && (
              <div
                style={
                  styles.suggestions
                }
              >
                <div
                  style={
                    styles.suggestionTitle
                  }
                >
                  💬 Essayez une question
                </div>

                <div
                  style={
                    styles.suggestionList
                  }
                >
                  {suggestions.map(
                    (suggestion) => (
                      <button
                        key={
                          suggestion
                        }
                        type="button"
                        onClick={() =>
                          envoyerMessage(
                            suggestion
                          )
                        }
                        style={
                          styles.suggestionButton
                        }
                      >
                        {suggestion}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
          </div>

          {/* SAISIE */}

          <div style={styles.inputArea}>
            <div
              style={
                styles.inputContainer
              }
            >
              <input
                type="text"
                value={input}
                onChange={(event) =>
                  setInput(
                    event.target.value
                  )
                }
                onKeyDown={
                  gererClavier
                }
                placeholder="Écrivez votre question..."
                disabled={sending}
                style={
                  styles.chatInput
                }
              />

              <button
                type="button"
                onClick={() =>
                  envoyerMessage()
                }
                disabled={
                  !input.trim() ||
                  sending
                }
                style={{
                  ...styles.sendButton,
                  opacity:
                    !input.trim() ||
                    sending
                      ? 0.5
                      : 1,
                }}
              >
                ➤
              </button>
            </div>

            <div
              style={
                styles.inputHint
              }
            >
              Appuyez sur Entrée pour
              envoyer votre message
            </div>
          </div>
        </main>
      </div>

      {/* ================================================== */}
      {/* INFORMATIONS */}
      {/* ================================================== */}

      <div style={styles.footer}>
        <span>
          🤖 Assistant JM
        </span>

        <span>
          JM GESTION • Assistant de
          gestion
        </span>
      </div>
    </div>
  )
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<
  string,
  React.CSSProperties
> = {
  page: {
    minHeight: "100vh",
    background:
      "linear-gradient(135deg, #f5f7fb 0%, #eef3fb 100%)",
    padding: "28px",
    color: "#172033",
    boxSizing: "border-box",
  },

  header: {
    display: "flex",
    justifyContent:
      "space-between",
    alignItems: "flex-start",
    gap: "20px",
    marginBottom: "24px",
  },

  backButton: {
    border: "none",
    background: "transparent",
    color: "#64748b",
    padding: 0,
    marginBottom: "15px",
    cursor: "pointer",
    fontSize: "14px",
    fontWeight: 600,
  },

  titleRow: {
    display: "flex",
    alignItems: "center",
    gap: "15px",
  },

  logo: {
    width: "58px",
    height: "58px",
    borderRadius: "17px",
    background:
      "linear-gradient(135deg, #2563eb, #4f46e5)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "28px",
    boxShadow:
      "0 8px 20px rgba(37, 99, 235, 0.20)",
  },

  title: {
    margin: 0,
    fontSize: "28px",
    fontWeight: 800,
    letterSpacing: "-0.5px",
  },

  subtitle: {
    margin: "6px 0 0",
    color: "#68758a",
    fontSize: "14px",
  },

  newChatButton: {
    border: "1px solid #dce3ee",
    background: "#ffffff",
    color: "#344054",
    borderRadius: "11px",
    padding: "11px 16px",
    fontSize: "13px",
    fontWeight: 700,
    cursor: "pointer",
  },

  layout: {
    display: "grid",
    gridTemplateColumns:
      "285px minmax(0, 1fr)",
    gap: "20px",
    maxWidth: "1350px",
    margin: "0 auto",
  },

  sidebar: {
    display: "flex",
    flexDirection: "column",
    gap: "15px",
  },

  sidebarCard: {
    background: "#ffffff",
    border:
      "1px solid #e3e8f0",
    borderRadius: "17px",
    padding: "19px",
    boxShadow:
      "0 5px 18px rgba(23, 32, 51, 0.04)",
  },

  onlineRow: {
    display: "flex",
    alignItems: "center",
    gap: "7px",
    color: "#15803d",
    fontSize: "12px",
    fontWeight: 700,
    marginBottom: "15px",
  },

  onlineDot: {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    background: "#22c55e",
  },

  sidebarTitle: {
    margin:
      "0 0 8px",
    fontSize: "15px",
    fontWeight: 800,
  },

  sidebarText: {
    margin: 0,
    color: "#718096",
    fontSize: "12px",
    lineHeight: 1.6,
  },

  quickActions: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  quickAction: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    width: "100%",
    border: "1px solid #edf0f5",
    background: "#fafbfc",
    color: "#344054",
    borderRadius: "10px",
    padding: "10px",
    textAlign: "left",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: 600,
  },

  quickIcon: {
    width: "28px",
    height: "28px",
    borderRadius: "8px",
    background: "#eef4ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "14px",
  },

  infoCard: {
    display: "flex",
    gap: "10px",
    background: "#eff6ff",
    border:
      "1px solid #dbeafe",
    borderRadius: "15px",
    padding: "15px",
    color: "#1e40af",
    fontSize: "12px",
    lineHeight: 1.5,
  },

  infoIcon: {
    fontSize: "20px",
  },

  infoCardP: {
    margin: 0,
  },

  chat: {
    minWidth: 0,
    height: "calc(100vh - 170px)",
    minHeight: "620px",
    background: "#ffffff",
    border:
      "1px solid #e1e6ee",
    borderRadius: "20px",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
    boxShadow:
      "0 8px 30px rgba(23, 32, 51, 0.06)",
  },

  chatHeader: {
    minHeight: "70px",
    padding: "14px 20px",
    borderBottom:
      "1px solid #edf0f5",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
  },

  chatIdentity: {
    display: "flex",
    alignItems: "center",
    gap: "11px",
  },

  avatar: {
    width: "42px",
    height: "42px",
    borderRadius: "13px",
    background: "#eef4ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "21px",
  },

  statusText: {
    display: "block",
    marginTop: "3px",
    color: "#16a34a",
    fontSize: "11px",
  },

  messageCount: {
    color: "#8a95a7",
    fontSize: "11px",
  },

  messages: {
    flex: 1,
    overflowY: "auto",
    padding: "25px",
    background:
      "linear-gradient(180deg, #fbfcfe 0%, #f7f9fc 100%)",
  },

  messageRow: {
    display: "flex",
    gap: "9px",
    marginBottom: "17px",
    maxWidth: "85%",
  },

  assistantRow: {
    alignSelf: "flex-start",
  },

  userRow: {
    marginLeft: "auto",
    justifyContent:
      "flex-end",
  },

  smallAvatar: {
    width: "31px",
    height: "31px",
    minWidth: "31px",
    borderRadius: "9px",
    background: "#eef4ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "15px",
  },

  messageBubble: {
    borderRadius: "15px",
    padding: "12px 14px",
    maxWidth: "100%",
  },

  assistantBubble: {
    background: "#ffffff",
    border:
      "1px solid #e4e9f1",
    borderTopLeftRadius: "4px",
  },

  userBubble: {
    background:
      "linear-gradient(135deg, #2563eb, #4f46e5)",
    color: "#ffffff",
    borderTopRightRadius: "4px",
  },

  messageText: {
    fontSize: "13px",
    lineHeight: 1.65,
    whiteSpace: "normal",
  },

  messageTime: {
    marginTop: "6px",
    fontSize: "9px",
    opacity: 0.55,
    textAlign: "right",
  },

  typingBubble: {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    padding: "13px 15px",
    background: "#ffffff",
    border:
      "1px solid #e4e9f1",
    borderRadius: "15px",
    borderTopLeftRadius: "4px",
  },

  suggestions: {
    marginTop: "10px",
    marginLeft: "40px",
  },

  suggestionTitle: {
    color: "#6b778c",
    fontSize: "11px",
    fontWeight: 700,
    marginBottom: "8px",
  },

  suggestionList: {
    display: "flex",
    flexWrap: "wrap",
    gap: "7px",
  },

  suggestionButton: {
    border:
      "1px solid #dce4ef",
    background: "#ffffff",
    color: "#475569",
    borderRadius: "20px",
    padding: "8px 11px",
    fontSize: "11px",
    cursor: "pointer",
  },

  inputArea: {
    padding: "15px 18px",
    borderTop:
      "1px solid #edf0f5",
    background: "#ffffff",
  },

  inputContainer: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    border:
      "1px solid #d9e0ea",
    borderRadius: "13px",
    padding: "5px 5px 5px 14px",
    background: "#ffffff",
  },

  chatInput: {
    flex: 1,
    minWidth: 0,
    border: "none",
    outline: "none",
    background: "transparent",
    fontSize: "13px",
    color: "#172033",
    padding: "8px 0",
  },

  sendButton: {
    width: "39px",
    height: "39px",
    border: "none",
    borderRadius: "10px",
    background:
      "linear-gradient(135deg, #2563eb, #4f46e5)",
    color: "#ffffff",
    fontSize: "18px",
    cursor: "pointer",
  },

  inputHint: {
    color: "#98a2b3",
    fontSize: "9px",
    marginTop: "6px",
    paddingLeft: "3px",
  },

  footer: {
    maxWidth: "1350px",
    margin:
      "17px auto 0",
    display: "flex",
    justifyContent:
      "space-between",
    color: "#8994a6",
    fontSize: "10px",
  },
}