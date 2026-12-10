import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react"

import { supabase } from "./lib/supabaseClient"

type MessageParentsProps = {
  establishmentId: string
  onBack: () => void
}

type Parent = {
  id: string
  nom: string
  postnom: string
  prenom: string
  telephone: string
  email: string
}

type Eleve = {
  id: string
  nom: string
  postnom: string
  prenom: string
  classe: string
  classe_id: string | null
  parent_id: string | null
}

type Message = {
  id: string
  establishment_id: string
  parent_id: string
  eleve_id: string | null
  classe_id: string | null
  conversation_id: string
  objet: string
  message: string
  expediteur_type: string
  expediteur_user_id: string | null
  statut: string
  date_envoi: string
  date_lecture: string | null
  created_at: string
}

type RawRecord = Record<string, unknown>

function texte(value: unknown): string {
  return value == null ? "" : String(value)
}

function nomComplet(personne: {
  nom: string
  postnom?: string
  prenom: string
}): string {
  return [personne.nom, personne.postnom, personne.prenom]
    .filter(Boolean)
    .join(" ")
    .trim()
}

function dateHeure(value: string): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleString("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
  })
}

function normaliserParent(row: RawRecord): Parent {
  return {
    id: texte(row.id),
    nom: texte(row.nom),
    postnom: texte(row.postnom),
    prenom: texte(row.prenom),
    telephone: texte(row.telephone),
    email: texte(row.email),
  }
}

function normaliserEleve(row: RawRecord): Eleve {
  return {
    id: texte(row.id),
    nom: texte(row.nom),
    postnom: texte(row.postnom),
    prenom: texte(row.prenom),
    classe: texte(row.classe),
    classe_id: texte(row.classe_id) || null,
    parent_id: texte(row.parent_id) || null,
  }
}

function normaliserMessage(row: RawRecord): Message {
  return {
    id: texte(row.id),
    establishment_id: texte(row.establishment_id),
    parent_id: texte(row.parent_id),
    eleve_id: texte(row.eleve_id) || null,
    classe_id: texte(row.classe_id) || null,
    conversation_id: texte(row.conversation_id),
    objet: texte(row.objet),
    message: texte(row.message),
    expediteur_type: texte(row.expediteur_type),
    expediteur_user_id: texte(row.expediteur_user_id) || null,
    statut: texte(row.statut),
    date_envoi: texte(row.date_envoi),
    date_lecture: texte(row.date_lecture) || null,
    created_at: texte(row.created_at),
  }
}

export default function MessageParents({
  establishmentId,
  onBack,
}: MessageParentsProps) {
  const [parents, setParents] = useState<Parent[]>([])
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [selectedParentId, setSelectedParentId] = useState("")
  const [selectedEleveId, setSelectedEleveId] = useState("")
  const [search, setSearch] = useState("")
  const [objet, setObjet] = useState("")
  const [messageText, setMessageText] = useState("")
  const [loading, setLoading] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const chargerBase = useCallback(async () => {
    if (!establishmentId) {
      setError("Identifiant de l'établissement manquant.")
      setLoading(false)
      return
    }

    setLoading(true)
    setError("")

    try {
      const [parentsResponse, elevesResponse] = await Promise.all([
        supabase
          .from("parents")
          .select("id, nom, postnom, prenom, telephone, email")
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),
        supabase
          .from("eleves")
          .select("id, nom, postnom, prenom, classe, classe_id, parent_id")
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),
      ])

      if (parentsResponse.error) {
        throw new Error(`Chargement des parents : ${parentsResponse.error.message}`)
      }
      if (elevesResponse.error) {
        throw new Error(`Chargement des élèves : ${elevesResponse.error.message}`)
      }

      const parentRows = ((parentsResponse.data ?? []) as RawRecord[]).map(normaliserParent)
      const eleveRows = ((elevesResponse.data ?? []) as RawRecord[]).map(normaliserEleve)

      setParents(parentRows)
      setEleves(eleveRows)

      setSelectedParentId((current) => {
        if (current && parentRows.some((parent) => parent.id === current)) return current
        return parentRows[0]?.id ?? ""
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de charger les parents.")
    } finally {
      setLoading(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void chargerBase()
  }, [chargerBase])

  const chargerMessages = useCallback(async () => {
    if (!establishmentId || !selectedParentId) {
      setMessages([])
      return
    }

    setLoadingMessages(true)
    setError("")

    try {
      const { data, error: queryError } = await supabase
        .from("messages_parents")
        .select("*")
        .eq("establishment_id", establishmentId)
        .eq("parent_id", selectedParentId)
        .order("date_envoi", { ascending: true })

      if (queryError) throw new Error(queryError.message)

      setMessages(((data ?? []) as RawRecord[]).map(normaliserMessage))
    } catch (err) {
      setError(
        err instanceof Error
          ? `Chargement des messages : ${err.message}`
          : "Impossible de charger cette conversation.",
      )
      setMessages([])
    } finally {
      setLoadingMessages(false)
    }
  }, [establishmentId, selectedParentId])

  useEffect(() => {
    void chargerMessages()
  }, [chargerMessages])

  const parentsFiltres = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("fr")
    if (!term) return parents

    return parents.filter((parent) =>
      [
        nomComplet(parent),
        parent.telephone,
        parent.email,
      ].some((value) => value.toLocaleLowerCase("fr").includes(term)),
    )
  }, [parents, search])

  const selectedParent = parents.find((parent) => parent.id === selectedParentId) ?? null

  const elevesDuParent = useMemo(
    () => eleves.filter((eleve) => eleve.parent_id === selectedParentId),
    [eleves, selectedParentId],
  )

  const nonLus = messages.filter(
    (item) => item.expediteur_type !== "ecole" && !item.date_lecture,
  ).length

  async function marquerCommeLu(item: Message) {
    if (item.expediteur_type === "ecole" || item.date_lecture) return

    try {
      const { error: updateError } = await supabase
        .from("messages_parents")
        .update({
          statut: "lu",
          date_lecture: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.id)
        .eq("establishment_id", establishmentId)

      if (updateError) throw updateError

      setMessages((previous) =>
        previous.map((message) =>
          message.id === item.id
            ? {
                ...message,
                statut: "lu",
                date_lecture: new Date().toISOString(),
              }
            : message,
        ),
      )
    } catch (err) {
      console.error("Marquage du message comme lu :", err)
    }
  }

  async function envoyerMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setSuccess("")

    if (!selectedParent) {
      setError("Sélectionne d'abord un parent.")
      return
    }
    if (!objet.trim()) {
      setError("L'objet du message est obligatoire.")
      return
    }
    if (!messageText.trim()) {
      setError("Le contenu du message est obligatoire.")
      return
    }

    setSending(true)

    try {
      const { data: authData, error: authError } = await supabase.auth.getUser()
      if (authError) throw authError

      const dernierMessage = messages[messages.length - 1]
      const conversationId = dernierMessage?.conversation_id || selectedParent.id
      const eleveLie = elevesDuParent.find((eleve) => eleve.id === selectedEleveId)

      const payload = {
        establishment_id: establishmentId,
        parent_id: selectedParent.id,
        eleve_id: eleveLie?.id ?? null,
        classe_id: eleveLie?.classe_id ?? null,
        conversation_id: conversationId,
        objet: objet.trim(),
        message: messageText.trim(),
        expediteur_type: "ecole",
        expediteur_user_id: authData.user?.id ?? null,
        statut: "envoye",
        date_envoi: new Date().toISOString(),
      }

      const { error: insertError } = await supabase
        .from("messages_parents")
        .insert(payload)

      if (insertError) throw insertError

      setObjet("")
      setMessageText("")
      setSelectedEleveId("")
      setSuccess(`Message envoyé à ${nomComplet(selectedParent)}.`)
      await chargerMessages()
    } catch (err) {
      setError(
        err instanceof Error
          ? `Envoi impossible : ${err.message}`
          : "Impossible d'envoyer le message.",
      )
    } finally {
      setSending(false)
    }
  }

  const styles: Record<string, CSSProperties> = {
    page: {
      minHeight: "100vh",
      padding: 24,
      background: "#f3f5f9",
      color: "#172033",
      fontFamily: "Inter, Arial, sans-serif",
    },
    container: { maxWidth: 1450, margin: "0 auto" },
    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 16,
      flexWrap: "wrap",
      marginBottom: 20,
    },
    title: { margin: "8px 0", fontSize: 28, fontWeight: 800 },
    muted: { color: "#64748b", fontSize: 13 },
    button: {
      border: "1px solid #d8deea",
      background: "#fff",
      color: "#243047",
      borderRadius: 9,
      padding: "10px 13px",
      cursor: "pointer",
      fontWeight: 700,
    },
    primary: {
      border: 0,
      background: "#b91c1c",
      color: "#fff",
      borderRadius: 9,
      padding: "11px 15px",
      cursor: "pointer",
      fontWeight: 750,
    },
    input: {
      width: "100%",
      boxSizing: "border-box",
      border: "1px solid #cbd5e1",
      borderRadius: 8,
      padding: "11px 12px",
      background: "#fff",
      color: "#172033",
      font: "inherit",
    },
    label: { display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 },
    card: {
      background: "#fff",
      border: "1px solid #e2e8f0",
      borderRadius: 13,
      padding: 17,
      boxShadow: "0 3px 12px rgba(15,23,42,.04)",
    },
    layout: {
      display: "grid",
      gridTemplateColumns: "minmax(260px,340px) minmax(0,1fr)",
      gap: 16,
      alignItems: "start",
    },
    parentItem: {
      width: "100%",
      display: "block",
      textAlign: "left",
      border: "1px solid #e2e8f0",
      borderRadius: 9,
      background: "#fff",
      padding: 12,
      marginTop: 8,
      cursor: "pointer",
      color: "#172033",
    },
    conversation: {
      minHeight: 340,
      maxHeight: 520,
      overflowY: "auto",
      display: "flex",
      flexDirection: "column",
      gap: 12,
      padding: 12,
      background: "#f8fafc",
      borderRadius: 10,
      border: "1px solid #e2e8f0",
    },
    bubble: {
      maxWidth: "82%",
      padding: "12px 14px",
      borderRadius: 12,
      whiteSpace: "pre-wrap",
      overflowWrap: "anywhere",
    },
    error: {
      padding: 12,
      borderRadius: 9,
      background: "#fff1f2",
      color: "#9f1239",
      border: "1px solid #fecdd3",
      marginBottom: 14,
    },
    success: {
      padding: 12,
      borderRadius: 9,
      background: "#f0fdf4",
      color: "#166534",
      border: "1px solid #bbf7d0",
      marginBottom: 14,
    },
  }

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <header style={styles.header}>
          <div>
            <button type="button" style={styles.button} onClick={onBack}>
              ← Retour
            </button>
            <div style={{ ...styles.muted, marginTop: 13 }}>JM GESTION • ÉCOLE</div>
            <h1 style={styles.title}>✉️ Messages aux parents</h1>
            <div style={styles.muted}>
              Conversations privées entre l'établissement et chaque parent.
            </div>
          </div>
          <button type="button" style={styles.button} onClick={() => void chargerMessages()}>
            ↻ Actualiser
          </button>
        </header>

        {error && <div style={styles.error} role="alert">{error}</div>}
        {success && <div style={styles.success} role="status">{success}</div>}

        {loading ? (
          <section style={styles.card}>Chargement des parents...</section>
        ) : (
          <div style={styles.layout} className="message-parents-layout">
            <aside style={styles.card}>
              <h2 style={{ margin: "0 0 12px", fontSize: 17 }}>Parents</h2>
              <input
                style={styles.input}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Rechercher un parent..."
                aria-label="Rechercher un parent"
              />
              <div style={{ ...styles.muted, marginTop: 10 }}>
                {parentsFiltres.length} parent(s)
              </div>

              {parentsFiltres.length === 0 ? (
                <p style={styles.muted}>Aucun parent trouvé.</p>
              ) : (
                parentsFiltres.map((parent) => {
                  const active = parent.id === selectedParentId
                  const count = messages.filter(
                    (item) =>
                      item.parent_id === parent.id &&
                      item.expediteur_type !== "ecole" &&
                      !item.date_lecture,
                  ).length

                  return (
                    <button
                      key={parent.id}
                      type="button"
                      onClick={() => {
                        setSelectedParentId(parent.id)
                        setSelectedEleveId("")
                        setError("")
                        setSuccess("")
                      }}
                      style={{
                        ...styles.parentItem,
                        borderColor: active ? "#b91c1c" : "#e2e8f0",
                        background: active ? "#fff7f7" : "#fff",
                      }}
                    >
                      <strong>{nomComplet(parent) || "Parent sans nom"}</strong>
                      <div style={{ ...styles.muted, marginTop: 4 }}>
                        {parent.telephone || parent.email || "Aucun contact"}
                      </div>
                      {count > 0 && (
                        <div style={{ color: "#b91c1c", fontSize: 12, fontWeight: 800, marginTop: 5 }}>
                          {count} réponse(s) non lue(s)
                        </div>
                      )}
                    </button>
                  )
                })
              )}
            </aside>

            <main style={styles.card}>
              {!selectedParent ? (
                <div style={{ padding: 35, textAlign: "center" }}>
                  <h2>Aucun parent sélectionné</h2>
                  <p style={styles.muted}>Ajoute d'abord un parent dans le module Parents.</p>
                </div>
              ) : (
                <>
                  <div style={{ marginBottom: 16 }}>
                    <h2 style={{ margin: "0 0 5px", fontSize: 19 }}>
                      {nomComplet(selectedParent)}
                    </h2>
                    <div style={styles.muted}>
                      {selectedParent.telephone || "Téléphone non renseigné"}
                      {selectedParent.email ? ` • ${selectedParent.email}` : ""}
                    </div>
                    {nonLus > 0 && (
                      <div style={{ color: "#b91c1c", fontSize: 12, fontWeight: 700, marginTop: 7 }}>
                        {nonLus} message(s) du parent non lu(s)
                      </div>
                    )}
                  </div>

                  {loadingMessages ? (
                    <div style={styles.conversation}>Chargement de la conversation...</div>
                  ) : messages.length === 0 ? (
                    <div style={{ ...styles.conversation, justifyContent: "center", alignItems: "center", color: "#64748b" }}>
                      Aucun message pour ce parent. Tu peux commencer la conversation ci-dessous.
                    </div>
                  ) : (
                    <div style={styles.conversation}>
                      {messages.map((item) => {
                        const fromSchool = item.expediteur_type === "ecole"
                        return (
                          <div
                            key={item.id}
                            style={{
                              ...styles.bubble,
                              alignSelf: fromSchool ? "flex-end" : "flex-start",
                              background: fromSchool ? "#fee2e2" : "#fff",
                              border: "1px solid #e2e8f0",
                            }}
                            onMouseEnter={() => {
                              if (!fromSchool && !item.date_lecture) void marquerCommeLu(item)
                            }}
                          >
                            <div style={{ fontSize: 11, fontWeight: 800, color: fromSchool ? "#991b1b" : "#334155", marginBottom: 5 }}>
                              {fromSchool ? "Établissement" : "Parent"}
                            </div>
                            <strong>{item.objet}</strong>
                            <div style={{ marginTop: 7 }}>{item.message}</div>
                            <div style={{ ...styles.muted, marginTop: 8, fontSize: 11 }}>
                              {dateHeure(item.date_envoi)}
                              {item.eleve_id
                                ? ` • ${eleves.find((eleve) => eleve.id === item.eleve_id)
                                    ? nomComplet(eleves.find((eleve) => eleve.id === item.eleve_id)!)
                                    : "Élève associé"}`
                                : ""}
                              {!fromSchool && item.date_lecture ? " • Lu" : ""}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  <form onSubmit={envoyerMessage} style={{ marginTop: 18 }}>
                    <h3 style={{ margin: "0 0 13px", fontSize: 16 }}>Nouveau message</h3>

                    {elevesDuParent.length > 0 && (
                      <div style={{ marginBottom: 12 }}>
                        <label style={styles.label} htmlFor="message-eleve">Élève concerné (facultatif)</label>
                        <select
                          id="message-eleve"
                          style={styles.input}
                          value={selectedEleveId}
                          onChange={(event) => setSelectedEleveId(event.target.value)}
                        >
                          <option value="">Message général au parent</option>
                          {elevesDuParent.map((eleve) => (
                            <option key={eleve.id} value={eleve.id}>
                              {nomComplet(eleve)}{eleve.classe ? ` — ${eleve.classe}` : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div style={{ marginBottom: 12 }}>
                      <label style={styles.label} htmlFor="message-objet">Objet *</label>
                      <input
                        id="message-objet"
                        style={styles.input}
                        value={objet}
                        onChange={(event) => setObjet(event.target.value)}
                        placeholder="Ex. Information concernant votre enfant"
                        required
                      />
                    </div>

                    <div style={{ marginBottom: 12 }}>
                      <label style={styles.label} htmlFor="message-contenu">Message *</label>
                      <textarea
                        id="message-contenu"
                        style={{ ...styles.input, minHeight: 115, resize: "vertical" }}
                        value={messageText}
                        onChange={(event) => setMessageText(event.target.value)}
                        placeholder="Écris ton message ici..."
                        required
                      />
                    </div>

                    <div style={{ display: "flex", justifyContent: "flex-end" }}>
                      <button type="submit" style={styles.primary} disabled={sending || loadingMessages}>
                        {sending ? "Envoi..." : "Envoyer le message"}
                      </button>
                    </div>
                  </form>
                </>
              )}
            </main>
          </div>
        )}
      </div>

      <style>{`
        @media (max-width: 850px) {
          .message-parents-layout { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  )
}
