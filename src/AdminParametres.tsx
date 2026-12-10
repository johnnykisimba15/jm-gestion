
import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from "react"
import { supabase } from "./lib/supabaseClient"

type ParametresPlateforme = {
  id: string
  nom_plateforme: string
  concepteur: string
  version: string
  dispositif_principal: string
  notifications_admin: boolean
  mode_maintenance: boolean
  message_maintenance: string
  updated_at: string
  updated_by: string | null
}

const RED = "#8F1D1D"
const RED_DARK = "#5F0F0F"
const RED_LIGHT = "#F4E2E2"

export default function AdminParametres() {
  const [parametres, setParametres] = useState<ParametresPlateforme | null>(null)
  const [chargement, setChargement] = useState(true)
  const [sauvegarde, setSauvegarde] = useState(false)
  const [erreur, setErreur] = useState("")
  const [succes, setSucces] = useState("")
  const [formulaire, setFormulaire] = useState({
    nom_plateforme: "JM GESTION",
    concepteur: "JM DIGITAL",
    version: "1.0.0",
    dispositif_principal: "Ordinateur",
    notifications_admin: true,
    mode_maintenance: false,
    message_maintenance: "Plateforme temporairement en maintenance.",
  })

  const chargerParametres = useCallback(async () => {
    setChargement(true)
    setErreur("")

    try {
      const { data, error } = await supabase
        .from("jm_parametres_plateforme")
        .select("*")
        .eq("id", "global")
        .maybeSingle()

      if (error) throw error

      if (!data) {
        throw new Error("La configuration globale est introuvable.")
      }

      const row = data as ParametresPlateforme

      setParametres(row)
      setFormulaire({
        nom_plateforme: row.nom_plateforme,
        concepteur: row.concepteur,
        version: row.version,
        dispositif_principal: row.dispositif_principal,
        notifications_admin: row.notifications_admin,
        mode_maintenance: row.mode_maintenance,
        message_maintenance: row.message_maintenance,
      })
    } catch (error) {
      console.error("Erreur paramètres plateforme :", error)
      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible de charger les paramètres.",
      )
    } finally {
      setChargement(false)
    }
  }, [])

  useEffect(() => {
    void chargerParametres()
  }, [chargerParametres])

  const modifier = (
    champ: keyof typeof formulaire,
    valeur: string | boolean,
  ) => {
    setFormulaire((ancien) => ({
      ...ancien,
      [champ]: valeur,
    }))
    setSucces("")
  }

  const sauvegarder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErreur("")
    setSucces("")

    if (!formulaire.nom_plateforme.trim()) {
      setErreur("Le nom de la plateforme est obligatoire.")
      return
    }

    if (!formulaire.concepteur.trim()) {
      setErreur("Le nom du concepteur est obligatoire.")
      return
    }

    if (!formulaire.version.trim()) {
      setErreur("La version est obligatoire.")
      return
    }

    if (!formulaire.message_maintenance.trim()) {
      setErreur("Le message de maintenance est obligatoire.")
      return
    }

    if (
      formulaire.mode_maintenance &&
      !window.confirm(
        "Attention : le mode maintenance sera activé dans la configuration globale. Continuer ?",
      )
    ) {
      return
    }

    setSauvegarde(true)

    try {
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getUser()

      if (sessionError) throw sessionError

      if (!sessionData.user) {
        throw new Error("Session utilisateur introuvable.")
      }

      const { data, error } = await supabase
        .from("jm_parametres_plateforme")
        .update({
          nom_plateforme: formulaire.nom_plateforme.trim(),
          concepteur: formulaire.concepteur.trim(),
          version: formulaire.version.trim(),
          dispositif_principal: formulaire.dispositif_principal.trim(),
          notifications_admin: formulaire.notifications_admin,
          mode_maintenance: formulaire.mode_maintenance,
          message_maintenance: formulaire.message_maintenance.trim(),
          updated_at: new Date().toISOString(),
          updated_by: sessionData.user.id,
        })
        .eq("id", "global")
        .select("*")
        .maybeSingle()

      if (error) throw error

      if (!data) {
        throw new Error(
          "Aucune configuration modifiée. Vérifie les droits super_admin.",
        )
      }

      setParametres(data as ParametresPlateforme)
      setSucces("Les paramètres de la plateforme ont été enregistrés.")
    } catch (error) {
      console.error("Erreur sauvegarde paramètres :", error)
      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible d'enregistrer les paramètres.",
      )
    } finally {
      setSauvegarde(false)
    }
  }

  const styles: Record<string, CSSProperties> = {
    page: {
      minHeight: "100%",
      padding: "24px",
      background: "#F7F7F8",
      color: "#171717",
      fontFamily: "Arial, sans-serif",
    },
    header: {
      marginBottom: "24px",
    },
    titre: {
      fontSize: "27px",
      fontWeight: 800,
      margin: "0 0 8px",
    },
    description: {
      color: "#666",
      fontSize: "14px",
      lineHeight: 1.6,
      margin: 0,
    },
    carte: {
      background: "#FFFFFF",
      border: "1px solid #E8E8E8",
      borderRadius: "12px",
      padding: "22px",
      marginBottom: "18px",
    },
    titreSection: {
      fontSize: "17px",
      fontWeight: 800,
      margin: "0 0 6px",
    },
    descriptionSection: {
      fontSize: "13px",
      color: "#777",
      margin: "0 0 20px",
      lineHeight: 1.5,
    },
    grille: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
      gap: "16px",
    },
    champ: {
      display: "flex",
      flexDirection: "column",
      gap: "7px",
    },
    label: {
      fontSize: "13px",
      fontWeight: 700,
    },
    input: {
      width: "100%",
      boxSizing: "border-box",
      padding: "12px",
      border: "1px solid #DDD",
      borderRadius: "8px",
      fontSize: "14px",
      outline: "none",
      background: "#FFFFFF",
      color: "#171717",
    },
    bouton: {
      border: "none",
      background: RED,
      color: "#FFFFFF",
      padding: "12px 20px",
      borderRadius: "8px",
      fontWeight: 700,
      fontSize: "13px",
      cursor: "pointer",
    },
    boutonSecondaire: {
      border: `1px solid ${RED}`,
      background: "#FFFFFF",
      color: RED,
      padding: "10px 15px",
      borderRadius: "8px",
      fontWeight: 700,
      fontSize: "13px",
      cursor: "pointer",
    },
    ligneOption: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: "15px",
      flexWrap: "wrap",
      padding: "15px 0",
      borderBottom: "1px solid #EEE",
    },
    badge: {
      display: "inline-block",
      padding: "6px 10px",
      borderRadius: "20px",
      fontSize: "11px",
      fontWeight: 800,
    },
  }

  if (chargement) {
    return (
      <div style={styles.page}>
        <p>Chargement des paramètres de la plateforme...</p>
      </div>
    )
  }

  return (
    <div style={styles.page}>
      <style>
        {`
          .jm-param-input:focus {
            border-color: ${RED} !important;
            box-shadow: 0 0 0 2px ${RED_LIGHT};
          }
          .jm-param-button:hover {
            background: ${RED_DARK} !important;
          }
          .jm-param-secondary:hover {
            background: ${RED_LIGHT} !important;
          }
          .jm-param-switch {
            accent-color: ${RED};
            width: 19px;
            height: 19px;
            cursor: pointer;
          }
          @media(max-width: 600px) {
            .jm-param-page {
              padding: 14px !important;
            }
          }
        `}
      </style>

      <div className="jm-param-page" style={{ padding: 0 }}>
        <header style={styles.header}>
          <div
            style={{
              color: RED,
              fontWeight: 800,
              fontSize: "11px",
              letterSpacing: "1px",
              marginBottom: "9px",
            }}
          >
            ESPACE CONCEPTEUR
          </div>

          <h1 style={styles.titre}>Paramètres de la plateforme</h1>

          <p style={styles.description}>
            Configuration générale et administration de JM GESTION.
          </p>
        </header>

        {erreur && (
          <div
            style={{
              padding: "13px",
              marginBottom: "15px",
              borderRadius: "8px",
              color: "#B42318",
              background: "#FEE4E2",
              fontSize: "13px",
            }}
          >
            {erreur}
          </div>
        )}

        {succes && (
          <div
            style={{
              padding: "13px",
              marginBottom: "15px",
              borderRadius: "8px",
              color: "#18794E",
              background: "#DCFCE7",
              fontSize: "13px",
            }}
          >
            ✓ {succes}
          </div>
        )}

        {!parametres && (
          <div style={styles.carte}>
            <p>Configuration globale non disponible.</p>
            <button
              type="button"
              style={styles.boutonSecondaire}
              onClick={() => void chargerParametres()}
            >
              Réessayer
            </button>
          </div>
        )}

        {parametres && (
          <form onSubmit={sauvegarder}>
            <section style={styles.carte}>
              <h2 style={styles.titreSection}>⚙️ Général</h2>
              <p style={styles.descriptionSection}>
                Identité et informations principales de la plateforme.
              </p>

              <div style={styles.grille}>
                <div style={styles.champ}>
                  <label style={styles.label}>Nom de la plateforme</label>
                  <input
                    className="jm-param-input"
                    style={styles.input}
                    value={formulaire.nom_plateforme}
                    onChange={(event) =>
                      modifier("nom_plateforme", event.target.value)
                    }
                  />
                </div>

                <div style={styles.champ}>
                  <label style={styles.label}>Concepteur</label>
                  <input
                    className="jm-param-input"
                    style={styles.input}
                    value={formulaire.concepteur}
                    onChange={(event) =>
                      modifier("concepteur", event.target.value)
                    }
                  />
                </div>

                <div style={styles.champ}>
                  <label style={styles.label}>Version</label>
                  <input
                    className="jm-param-input"
                    style={styles.input}
                    value={formulaire.version}
                    onChange={(event) =>
                      modifier("version", event.target.value)
                    }
                  />
                </div>

                <div style={styles.champ}>
                  <label style={styles.label}>Dispositif principal</label>
                  <select
                    className="jm-param-input"
                    style={styles.input}
                    value={formulaire.dispositif_principal}
                    onChange={(event) =>
                      modifier("dispositif_principal", event.target.value)
                    }
                  >
                    <option value="Ordinateur">Ordinateur</option>
                    <option value="Mobile">Mobile</option>
                    <option value="Ordinateur et mobile">
                      Ordinateur et mobile
                    </option>
                    <option value="Tablette">Tablette</option>
                  </select>
                </div>
              </div>
            </section>

            <section style={styles.carte}>
              <h2 style={styles.titreSection}>🔔 Notifications</h2>
              <p style={styles.descriptionSection}>
                Gestion de la préférence de notifications administratives.
              </p>

              <div style={styles.ligneOption}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: "14px" }}>
                    Notifications administratives
                  </div>
                  <div style={styles.description}>
                    Activer les notifications administratives.
                  </div>
                </div>

                <input
                  className="jm-param-switch"
                  type="checkbox"
                  checked={formulaire.notifications_admin}
                  onChange={(event) =>
                    modifier("notifications_admin", event.target.checked)
                  }
                />
              </div>
            </section>

            <section style={styles.carte}>
              <h2 style={styles.titreSection}>🛠️ Maintenance</h2>
              <p style={styles.descriptionSection}>
                Configuration du mode maintenance global.
              </p>

              <div
                style={{
                  padding: "13px",
                  background: "#FFF7E6",
                  border: "1px solid #F2D49B",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "#855A00",
                  lineHeight: 1.6,
                  marginBottom: "15px",
                }}
              >
                Attention : cette option enregistre le mode maintenance dans
                Supabase. Elle ne bloque pas encore, à elle seule, l'accès des
                clients. Un contrôle serveur doit être mis en place pour cela.
              </div>

              <div style={styles.ligneOption}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: "14px" }}>
                    Mode maintenance global
                  </div>
                  <div style={styles.description}>
                    Préparer la suspension temporaire des accès clients.
                  </div>
                </div>

                <input
                  className="jm-param-switch"
                  type="checkbox"
                  checked={formulaire.mode_maintenance}
                  onChange={(event) =>
                    modifier("mode_maintenance", event.target.checked)
                  }
                />
              </div>

              <div style={{ ...styles.champ, marginTop: "16px" }}>
                <label style={styles.label}>
                  Message affiché pendant la maintenance
                </label>

                <textarea
                  className="jm-param-input"
                  style={{
                    ...styles.input,
                    minHeight: "85px",
                    resize: "vertical",
                  }}
                  value={formulaire.message_maintenance}
                  onChange={(event) =>
                    modifier("message_maintenance", event.target.value)
                  }
                />
              </div>

              <div style={{ marginTop: "15px" }}>
                <span
                  style={{
                    ...styles.badge,
                    color: formulaire.mode_maintenance ? "#B42318" : "#18794E",
                    background: formulaire.mode_maintenance
                      ? "#FEE4E2"
                      : "#DCFCE7",
                  }}
                >
                  {formulaire.mode_maintenance
                    ? "MAINTENANCE ACTIVÉE"
                    : "PLATEFORME EN MODE NORMAL"}
                </span>
              </div>
            </section>

            <section style={styles.carte}>
              <h2 style={styles.titreSection}>🔐 Sécurité</h2>
              <p style={styles.descriptionSection}>
                Informations sur les droits d'administration et la protection
                de la plateforme.
              </p>

              <div style={styles.ligneOption}>
                <div>
                  <div style={{ fontSize: "13px", color: "#777" }}>
                    Rôle d'administrateur principal
                  </div>
                  <div style={{ fontWeight: 800, marginTop: "5px" }}>
                    super_admin
                  </div>
                </div>

                <span
                  style={{
                    ...styles.badge,
                    background: RED_LIGHT,
                    color: RED,
                  }}
                >
                  ADMINISTRATEUR JM
                </span>
              </div>

              <div
                style={{
                  background: "#F7F7F8",
                  borderRadius: "8px",
                  padding: "14px",
                  marginTop: "15px",
                  fontSize: "12px",
                  color: "#555",
                  lineHeight: 1.7,
                }}
              >
                La sécurité réelle doit être appliquée par Supabase RLS et les
                rôles serveur. Ne compte pas uniquement sur ce composant React.
                Les modifications de cette page ne permettent pas à un
                utilisateur de devenir superadministrateur.
              </div>
            </section>

            <section
              style={{
                ...styles.carte,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "15px",
              }}
            >
              <div style={{ fontSize: "12px", color: "#777" }}>
                Dernière modification :{" "}
                {parametres.updated_at
                  ? new Date(parametres.updated_at).toLocaleString("fr-FR")
                  : "Non renseignée"}
              </div>

              <button
                type="submit"
                className="jm-param-button"
                style={styles.bouton}
                disabled={sauvegarde}
              >
                {sauvegarde ? "Enregistrement..." : "💾 Enregistrer les paramètres"}
              </button>
            </section>
          </form>
        )}
      </div>
    </div>
  )
}
