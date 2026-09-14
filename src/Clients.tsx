import { useEffect, useMemo, useState } from "react"
import type { CSSProperties, ReactNode } from "react"
import { supabase } from "./lib/supabaseClient"

type Client = {
  id: string
  etablissement_id: string
  nom: string
  postnom: string | null
  prenom: string | null
  telephone: string | null
  email: string | null
  adresse: string | null
  type_client: string
  notes: string | null
  actif: boolean
  created_at: string
  updated_at: string
}

type ClientForm = {
  nom: string
  postnom: string
  prenom: string
  telephone: string
  email: string
  adresse: string
  type_client: string
  notes: string
}

type ClientsProps = {
  establishmentId: string
  onBack: () => void
}

const emptyForm: ClientForm = {
  nom: "",
  postnom: "",
  prenom: "",
  telephone: "",
  email: "",
  adresse: "",
  type_client: "client",
  notes: "",
}

export default function Clients({
  establishmentId,
  onBack,
}: ClientsProps) {
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [search, setSearch] = useState("")
  const [typeFilter, setTypeFilter] = useState("tous")

  const [showForm, setShowForm] = useState(false)
  const [editingClient, setEditingClient] =
    useState<Client | null>(null)

  const [form, setForm] =
    useState<ClientForm>(emptyForm)

  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  // =========================================================
  // CHARGER LES CLIENTS
  // =========================================================

  const chargerClients = async () => {
    setLoading(true)
    setError("")

    try {
      const { data, error } = await supabase
        .from("clients")
        .select("*")
        .eq("etablissement_id", establishmentId)
        .eq("actif", true)
        .order("created_at", {
          ascending: false,
        })

      if (error) {
        console.error(
          "Erreur chargement clients :",
          error
        )

        setError(
          "Impossible de charger les clients : " +
            error.message
        )

        return
      }

      setClients(
        Array.isArray(data)
          ? (data as Client[])
          : []
      )
    } catch (err) {
      console.error(
        "Erreur inattendue :",
        err
      )

      setError(
        "Une erreur inattendue est survenue."
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    chargerClients()
  }, [establishmentId])

  // =========================================================
  // RECHERCHE ET FILTRE
  // =========================================================

  const clientsFiltres = useMemo(() => {
    const terme = search.trim().toLowerCase()

    return clients.filter((client) => {
      const texte = [
        client.nom,
        client.postnom,
        client.prenom,
        client.telephone,
        client.email,
        client.adresse,
        client.type_client,
        client.notes,
      ]
        .map((valeur) =>
          valeur == null ? "" : String(valeur)
        )
        .join(" ")
        .toLowerCase()

      const correspondRecherche =
        terme === "" ||
        texte.includes(terme)

      const correspondType =
        typeFilter === "tous" ||
        client.type_client === typeFilter

      return (
        correspondRecherche &&
        correspondType
      )
    })
  }, [clients, search, typeFilter])

  // =========================================================
  // NOUVEAU CLIENT
  // =========================================================

  const nouveauClient = () => {
    setEditingClient(null)
    setForm({ ...emptyForm })
    setMessage("")
    setError("")
    setShowForm(true)
  }

  // =========================================================
  // MODIFIER CLIENT
  // =========================================================

  const modifierClient = (client: Client) => {
    setEditingClient(client)

    setForm({
      nom: client.nom || "",
      postnom: client.postnom || "",
      prenom: client.prenom || "",
      telephone: client.telephone || "",
      email: client.email || "",
      adresse: client.adresse || "",
      type_client:
        client.type_client || "client",
      notes: client.notes || "",
    })

    setMessage("")
    setError("")
    setShowForm(true)
  }

  // =========================================================
  // CHANGEMENT FORMULAIRE
  // =========================================================

  const handleChange = (
    field: keyof ClientForm,
    value: string
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  // =========================================================
  // ENREGISTRER CLIENT
  // =========================================================

  const enregistrerClient = async () => {
    setMessage("")
    setError("")

    if (!form.nom.trim()) {
      setError(
        "Le nom du client est obligatoire."
      )
      return
    }

    if (!establishmentId) {
      setError(
        "Établissement introuvable."
      )
      return
    }

    setSaving(true)

    try {
      const donnees = {
        nom: form.nom.trim(),
        postnom:
          form.postnom.trim() || null,
        prenom:
          form.prenom.trim() || null,
        telephone:
          form.telephone.trim() || null,
        email:
          form.email.trim() || null,
        adresse:
          form.adresse.trim() || null,
        type_client:
          form.type_client || "client",
        notes:
          form.notes.trim() || null,
        updated_at:
          new Date().toISOString(),
      }

      // =====================================================
      // MODIFICATION
      // =====================================================

      if (editingClient) {
        const { data, error } =
          await supabase
            .from("clients")
            .update(donnees)
            .eq("id", editingClient.id)
            .eq(
              "etablissement_id",
              establishmentId
            )
            .select("*")
            .single()

        if (error) {
          console.error(
            "Erreur modification :",
            error
          )

          setError(
            "Impossible de modifier le client : " +
              error.message
          )

          return
        }

        if (data) {
          setClients((anciens) =>
            anciens.map((client) =>
              client.id === editingClient.id
                ? (data as Client)
                : client
            )
          )
        }

        setMessage(
          "Client modifié avec succès."
        )
      }

      // =====================================================
      // AJOUT
      // =====================================================

      else {
        const { data, error } =
          await supabase
            .from("clients")
            .insert({
              ...donnees,
              etablissement_id:
                establishmentId,
              actif: true,
            })
            .select("*")
            .single()

        if (error) {
          console.error(
            "Erreur ajout :",
            error
          )

          setError(
            "Impossible d'ajouter le client : " +
              error.message
          )

          return
        }

        if (data) {
          setClients((anciens) => [
            data as Client,
            ...anciens,
          ])
        }

        setMessage(
          "Client ajouté avec succès."
        )
      }

      // =====================================================
      // FERMER LE FORMULAIRE
      // =====================================================

      setForm({ ...emptyForm })
      setEditingClient(null)
      setShowForm(false)
    } catch (err) {
      console.error(
        "Erreur inattendue :",
        err
      )

      setError(
        "Une erreur inattendue est survenue."
      )
    } finally {
      setSaving(false)
    }
  }

  // =========================================================
  // SUPPRIMER CLIENT
  // =========================================================

  const supprimerClient = async (
    client: Client
  ) => {
    const nom = afficherNom(client)

    const confirmation =
      window.confirm(
        `Voulez-vous vraiment retirer le client "${nom}" de la liste ?`
      )

    if (!confirmation) {
      return
    }

    setError("")
    setMessage("")

    try {
      const { error } =
        await supabase
          .from("clients")
          .update({
            actif: false,
            updated_at:
              new Date().toISOString(),
          })
          .eq("id", client.id)
          .eq(
            "etablissement_id",
            establishmentId
          )

      if (error) {
        console.error(
          "Erreur suppression :",
          error
        )

        setError(
          "Impossible de retirer le client : " +
            error.message
        )

        return
      }

      // Retirer directement de l'affichage
      setClients((anciens) =>
        anciens.filter(
          (item) =>
            item.id !== client.id
        )
      )

      setMessage(
        "Client retiré de la liste."
      )
    } catch (err) {
      console.error(
        "Erreur inattendue :",
        err
      )

      setError(
        "Une erreur inattendue est survenue."
      )
    }
  }

  // =========================================================
  // NOM COMPLET
  // =========================================================

  const afficherNom = (
    client: Client
  ) => {
    return [
      client.nom,
      client.postnom,
      client.prenom,
    ]
      .filter(
        (valeur) =>
          valeur != null &&
          String(valeur).trim() !== ""
      )
      .map((valeur) =>
        String(valeur).trim()
      )
      .join(" ")
  }

  // =========================================================
  // DATE
  // =========================================================

  const formatDate = (
    date: string | null
  ) => {
    if (!date) {
      return "—"
    }

    const dateObj =
      new Date(date)

    if (
      Number.isNaN(
        dateObj.getTime()
      )
    ) {
      return "—"
    }

    return dateObj.toLocaleDateString(
      "fr-FR",
      {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }
    )
  }

  // =========================================================
  // STATISTIQUES
  // =========================================================

  const totalClients =
    clients.length

  const clientsAvecTelephone =
    clients.filter(
      (client) =>
        Boolean(
          client.telephone &&
            client.telephone.trim()
        )
    ).length

  const clientsAvecEmail =
    clients.filter(
      (client) =>
        Boolean(
          client.email &&
            client.email.trim()
        )
    ).length

  // =========================================================
  // INTERFACE
  // =========================================================

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f5f7fb",
        padding: "24px",
        boxSizing: "border-box",
        fontFamily:
          "Arial, sans-serif",
      }}
    >
      <div
        style={{
          maxWidth: "1400px",
          margin: "0 auto",
        }}
      >
        {/* =================================================
            EN-TÊTE
            ================================================= */}

        <div
          style={{
            display: "flex",
            justifyContent:
              "space-between",
            alignItems: "center",
            gap: "16px",
            marginBottom: "24px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <button
              onClick={onBack}
              style={{
                border: "none",
                background:
                  "transparent",
                cursor: "pointer",
                fontSize: "15px",
                marginBottom: "8px",
                padding: 0,
                color: "#2563eb",
              }}
            >
              ← Retour au tableau de bord
            </button>

            <h1
              style={{
                margin: 0,
                fontSize: "30px",
                color: "#111827",
              }}
            >
              Gestion des clients
            </h1>

            <p
              style={{
                margin:
                  "6px 0 0",
                color: "#6b7280",
              }}
            >
              Gérez les informations de vos clients.
            </p>
          </div>

          <div
            style={{
              display: "flex",
              gap: "10px",
              flexWrap: "wrap",
            }}
          >
            <button
              onClick={() => {
                setMessage("")
                chargerClients()
              }}
              disabled={loading}
              style={{
                padding:
                  "11px 16px",
                borderRadius: "8px",
                border:
                  "1px solid #d1d5db",
                background:
                  "#ffffff",
                cursor: loading
                  ? "not-allowed"
                  : "pointer",
                fontWeight: 600,
              }}
            >
              ↻ Actualiser
            </button>

            <button
              onClick={nouveauClient}
              style={{
                padding:
                  "11px 18px",
                borderRadius: "8px",
                border: "none",
                background:
                  "#2563eb",
                color:
                  "#ffffff",
                cursor:
                  "pointer",
                fontWeight: 600,
              }}
            >
              + Nouveau client
            </button>
          </div>
        </div>

        {/* =================================================
            MESSAGES
            ================================================= */}

        {message && (
          <div
            style={{
              background:
                "#dcfce7",
              color:
                "#166534",
              padding:
                "12px 16px",
              borderRadius:
                "8px",
              marginBottom:
                "16px",
            }}
          >
            {message}
          </div>
        )}

        {error && (
          <div
            style={{
              background:
                "#fee2e2",
              color:
                "#991b1b",
              padding:
                "12px 16px",
              borderRadius:
                "8px",
              marginBottom:
                "16px",
            }}
          >
            {error}
          </div>
        )}

        {/* =================================================
            STATISTIQUES
            ================================================= */}

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "16px",
            marginBottom:
              "24px",
          }}
        >
          <StatCard
            titre="Total clients"
            valeur={
              totalClients
            }
          />

          <StatCard
            titre="Avec téléphone"
            valeur={
              clientsAvecTelephone
            }
          />

          <StatCard
            titre="Avec email"
            valeur={
              clientsAvecEmail
            }
          />
        </div>

        {/* =================================================
            RECHERCHE
            ================================================= */}

        <div
          style={{
            background:
              "#ffffff",
            borderRadius:
              "12px",
            padding: "18px",
            marginBottom:
              "20px",
            border:
              "1px solid #e5e7eb",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "minmax(250px, 1fr) 200px",
              gap: "12px",
            }}
          >
            <input
              type="text"
              placeholder="🔎 Rechercher un client..."
              value={search}
              onChange={(e) =>
                setSearch(
                  e.target.value
                )
              }
              style={inputStyle}
            />

            <select
              value={
                typeFilter
              }
              onChange={(e) =>
                setTypeFilter(
                  e.target.value
                )
              }
              style={inputStyle}
            >
              <option value="tous">
                Tous les types
              </option>

              <option value="client">
                Client
              </option>

              <option value="entreprise">
                Entreprise
              </option>

              <option value="fournisseur">
                Fournisseur
              </option>

              <option value="autre">
                Autre
              </option>
            </select>
          </div>
        </div>

        {/* =================================================
            FORMULAIRE
            ================================================= */}

        {showForm && (
          <div
            style={{
              background:
                "#ffffff",
              borderRadius:
                "12px",
              padding: "24px",
              marginBottom:
                "24px",
              border:
                "1px solid #e5e7eb",
              boxShadow:
                "0 4px 12px rgba(0,0,0,0.05)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent:
                  "space-between",
                alignItems:
                  "center",
                marginBottom:
                  "20px",
              }}
            >
              <h2
                style={{
                  margin: 0,
                  fontSize:
                    "21px",
                  color:
                    "#111827",
                }}
              >
                {editingClient
                  ? "Modifier le client"
                  : "Nouveau client"}
              </h2>

              <button
                onClick={() => {
                  setShowForm(
                    false
                  )
                  setEditingClient(
                    null
                  )
                  setForm({
                    ...emptyForm,
                  })
                  setError("")
                }}
                style={{
                  border: "none",
                  background:
                    "transparent",
                  fontSize:
                    "22px",
                  cursor:
                    "pointer",
                }}
              >
                ×
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "16px",
              }}
            >
              <FormField label="Nom *">
                <input
                  type="text"
                  value={
                    form.nom
                  }
                  onChange={(e) =>
                    handleChange(
                      "nom",
                      e.target
                        .value
                    )
                  }
                  placeholder="Nom"
                  style={
                    inputStyle
                  }
                />
              </FormField>

              <FormField label="Postnom">
                <input
                  type="text"
                  value={
                    form.postnom
                  }
                  onChange={(e) =>
                    handleChange(
                      "postnom",
                      e.target
                        .value
                    )
                  }
                  placeholder="Postnom"
                  style={
                    inputStyle
                  }
                />
              </FormField>

              <FormField label="Prénom">
                <input
                  type="text"
                  value={
                    form.prenom
                  }
                  onChange={(e) =>
                    handleChange(
                      "prenom",
                      e.target
                        .value
                    )
                  }
                  placeholder="Prénom"
                  style={
                    inputStyle
                  }
                />
              </FormField>

              <FormField label="Type">
                <select
                  value={
                    form.type_client
                  }
                  onChange={(e) =>
                    handleChange(
                      "type_client",
                      e.target
                        .value
                    )
                  }
                  style={
                    inputStyle
                  }
                >
                  <option value="client">
                    Client
                  </option>

                  <option value="entreprise">
                    Entreprise
                  </option>

                  <option value="fournisseur">
                    Fournisseur
                  </option>

                  <option value="autre">
                    Autre
                  </option>
                </select>
              </FormField>

              <FormField label="Téléphone">
                <input
                  type="tel"
                  value={
                    form.telephone
                  }
                  onChange={(e) =>
                    handleChange(
                      "telephone",
                      e.target
                        .value
                    )
                  }
                  placeholder="Ex : 0812345678"
                  style={
                    inputStyle
                  }
                />
              </FormField>

              <FormField label="Email">
                <input
                  type="email"
                  value={
                    form.email
                  }
                  onChange={(e) =>
                    handleChange(
                      "email",
                      e.target
                        .value
                    )
                  }
                  placeholder="exemple@email.com"
                  style={
                    inputStyle
                  }
                />
              </FormField>

              <FormField label="Adresse">
                <input
                  type="text"
                  value={
                    form.adresse
                  }
                  onChange={(e) =>
                    handleChange(
                      "adresse",
                      e.target
                        .value
                    )
                  }
                  placeholder="Adresse du client"
                  style={
                    inputStyle
                  }
                />
              </FormField>

              <FormField label="Notes">
                <input
                  type="text"
                  value={
                    form.notes
                  }
                  onChange={(e) =>
                    handleChange(
                      "notes",
                      e.target
                        .value
                    )
                  }
                  placeholder="Informations supplémentaires"
                  style={
                    inputStyle
                  }
                />
              </FormField>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent:
                  "flex-end",
                gap: "10px",
                marginTop:
                  "22px",
              }}
            >
              <button
                onClick={() => {
                  setShowForm(
                    false
                  )
                  setEditingClient(
                    null
                  )
                  setForm({
                    ...emptyForm,
                  })
                  setError("")
                }}
                style={
                  secondaryButton
                }
              >
                Annuler
              </button>

              <button
                onClick={
                  enregistrerClient
                }
                disabled={saving}
                style={{
                  ...primaryButton,
                  opacity:
                    saving
                      ? 0.7
                      : 1,
                  cursor:
                    saving
                      ? "not-allowed"
                      : "pointer",
                }}
              >
                {saving
                  ? "Enregistrement..."
                  : editingClient
                  ? "Enregistrer les modifications"
                  : "Ajouter le client"}
              </button>
            </div>
          </div>
        )}

        {/* =================================================
            TABLEAU
            ================================================= */}

        <div
          style={{
            background:
              "#ffffff",
            borderRadius:
              "12px",
            border:
              "1px solid #e5e7eb",
            overflow:
              "hidden",
          }}
        >
          <div
            style={{
              padding:
                "18px 20px",
              borderBottom:
                "1px solid #e5e7eb",
              display: "flex",
              justifyContent:
                "space-between",
              alignItems:
                "center",
              gap: "10px",
            }}
          >
            <h2
              style={{
                margin: 0,
                fontSize:
                  "19px",
                color:
                  "#111827",
              }}
            >
              Liste des clients
            </h2>

            <span
              style={{
                color:
                  "#6b7280",
                fontSize:
                  "14px",
              }}
            >
              {clientsFiltres.length}{" "}
              résultat
              {clientsFiltres.length !==
              1
                ? "s"
                : ""}
            </span>
          </div>

          {loading ? (
            <div
              style={{
                padding:
                  "50px",
                textAlign:
                  "center",
                color:
                  "#6b7280",
              }}
            >
              Chargement des clients...
            </div>
          ) : clientsFiltres.length ===
            0 ? (
            <div
              style={{
                padding:
                  "60px 20px",
                textAlign:
                  "center",
                color:
                  "#6b7280",
              }}
            >
              <div
                style={{
                  fontSize:
                    "42px",
                  marginBottom:
                    "12px",
                }}
              >
                👤
              </div>

              <div
                style={{
                  fontSize:
                    "18px",
                  fontWeight: 600,
                  color:
                    "#374151",
                  marginBottom:
                    "6px",
                }}
              >
                Aucun client trouvé
              </div>

              <div>
                {search ||
                typeFilter !==
                  "tous"
                  ? "Aucun client ne correspond à votre recherche."
                  : "Ajoutez votre premier client pour commencer."}
              </div>
            </div>
          ) : (
            <div
              style={{
                overflowX:
                  "auto",
              }}
            >
              <table
                style={{
                  width:
                    "100%",
                  borderCollapse:
                    "collapse",
                  minWidth:
                    "950px",
                }}
              >
                <thead>
                  <tr
                    style={{
                      background:
                        "#f9fafb",
                    }}
                  >
                    <th
                      style={
                        thStyle
                      }
                    >
                      Client
                    </th>

                    <th
                      style={
                        thStyle
                      }
                    >
                      Téléphone
                    </th>

                    <th
                      style={
                        thStyle
                      }
                    >
                      Email
                    </th>

                    <th
                      style={
                        thStyle
                      }
                    >
                      Type
                    </th>

                    <th
                      style={
                        thStyle
                      }
                    >
                      Adresse
                    </th>

                    <th
                      style={
                        thStyle
                      }
                    >
                      Date
                    </th>

                    <th
                      style={
                        thStyle
                      }
                    >
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {clientsFiltres.map(
                    (client) => (
                      <tr
                        key={
                          client.id
                        }
                        style={{
                          borderTop:
                            "1px solid #e5e7eb",
                        }}
                      >
                        <td
                          style={
                            tdStyle
                          }
                        >
                          <div
                            style={{
                              fontWeight:
                                700,
                              color:
                                "#111827",
                            }}
                          >
                            {afficherNom(
                              client
                            )}
                          </div>

                          {client.notes && (
                            <div
                              style={{
                                fontSize:
                                  "12px",
                                color:
                                  "#6b7280",
                                marginTop:
                                  "4px",
                              }}
                            >
                              {
                                client.notes
                              }
                            </div>
                          )}
                        </td>

                        <td
                          style={
                            tdStyle
                          }
                        >
                          {client.telephone ||
                            "—"}
                        </td>

                        <td
                          style={
                            tdStyle
                          }
                        >
                          {client.email ||
                            "—"}
                        </td>

                        <td
                          style={
                            tdStyle
                          }
                        >
                          <span
                            style={{
                              display:
                                "inline-block",
                              padding:
                                "5px 9px",
                              borderRadius:
                                "999px",
                              background:
                                "#eff6ff",
                              color:
                                "#1d4ed8",
                              fontSize:
                                "12px",
                              fontWeight:
                                600,
                            }}
                          >
                            {client.type_client ||
                              "client"}
                          </span>
                        </td>

                        <td
                          style={
                            tdStyle
                          }
                        >
                          {client.adresse ||
                            "—"}
                        </td>

                        <td
                          style={
                            tdStyle
                          }
                        >
                          {formatDate(
                            client.created_at
                          )}
                        </td>

                        <td
                          style={
                            tdStyle
                          }
                        >
                          <div
                            style={{
                              display:
                                "flex",
                              gap:
                                "8px",
                            }}
                          >
                            <button
                              onClick={() =>
                                modifierClient(
                                  client
                                )
                              }
                              style={{
                                padding:
                                  "7px 10px",
                                borderRadius:
                                  "6px",
                                border:
                                  "1px solid #d1d5db",
                                background:
                                  "#ffffff",
                                cursor:
                                  "pointer",
                              }}
                            >
                              ✏️ Modifier
                            </button>

                            <button
                              onClick={() =>
                                supprimerClient(
                                  client
                                )
                              }
                              style={{
                                padding:
                                  "7px 10px",
                                borderRadius:
                                  "6px",
                                border:
                                  "1px solid #fecaca",
                                background:
                                  "#fef2f2",
                                color:
                                  "#b91c1c",
                                cursor:
                                  "pointer",
                              }}
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// =========================================================
// COMPOSANT STATISTIQUE
// =========================================================

function StatCard({
  titre,
  valeur,
}: {
  titre: string
  valeur: number
}) {
  return (
    <div
      style={{
        background:
          "#ffffff",
        border:
          "1px solid #e5e7eb",
        borderRadius:
          "12px",
        padding:
          "20px",
      }}
    >
      <div
        style={{
          color:
            "#6b7280",
          fontSize:
            "14px",
          marginBottom:
            "8px",
        }}
      >
        {titre}
      </div>

      <div
        style={{
          fontSize:
            "28px",
          fontWeight:
            700,
          color:
            "#111827",
        }}
      >
        {valeur}
      </div>
    </div>
  )
}

// =========================================================
// COMPOSANT CHAMP
// =========================================================

function FormField({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div>
      <label
        style={{
          display:
            "block",
          marginBottom:
            "7px",
          fontSize:
            "14px",
          fontWeight:
            600,
          color:
            "#374151",
        }}
      >
        {label}
      </label>

      {children}
    </div>
  )
}

// =========================================================
// STYLES
// =========================================================

const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "11px 12px",
  borderRadius: "8px",
  border:
    "1px solid #d1d5db",
  background: "#ffffff",
  fontSize: "14px",
  outline: "none",
}

const primaryButton: CSSProperties = {
  padding: "11px 18px",
  borderRadius: "8px",
  border: "none",
  background: "#2563eb",
  color: "#ffffff",
  cursor: "pointer",
  fontWeight: 600,
}

const secondaryButton: CSSProperties = {
  padding: "11px 18px",
  borderRadius: "8px",
  border:
    "1px solid #d1d5db",
  background: "#ffffff",
  color: "#374151",
  cursor: "pointer",
  fontWeight: 600,
}

const thStyle: CSSProperties = {
  padding: "13px 14px",
  textAlign: "left",
  fontSize: "13px",
  fontWeight: 700,
  color: "#374151",
  whiteSpace: "nowrap",
}

const tdStyle: CSSProperties = {
  padding: "14px",
  fontSize: "14px",
  color: "#4b5563",
  verticalAlign: "middle",
}
