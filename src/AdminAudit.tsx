
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react"
import { supabase } from "./lib/supabaseClient"

type AuditRow = {
  id: string
  establishment_id: string
  user_id: string | null
  utilisateur: string | null
  action: string
  module: string | null
  description: string | null
  reference: string | null
  niveau: string
  ip_address: string | null
  created_at: string
}

type Periode = "tout" | "aujourd_hui" | "7_jours" | "30_jours"

const couleurs = {
  rouge: "#8F1D1D",
  rougeFonce: "#5F0F0F",
  rougeClair: "#F4E2E2",
  noir: "#171717",
  gris: "#666666",
  fond: "#F7F7F8",
  bordure: "#E8E8E8",
  blanc: "#FFFFFF",
}

function normaliser(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
}

function formaterDate(value: string) {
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

function niveauLabel(niveau: string) {
  const value = normaliser(niveau || "info")

  if (["error", "erreur", "critique"].includes(value)) return "Erreur"
  if (["warning", "avertissement", "attention"].includes(value)) return "Avertissement"
  if (["success", "succes", "reussi"].includes(value)) return "Succès"

  return "Information"
}

function niveauStyle(niveau: string): CSSProperties {
  const value = normaliser(niveau || "info")

  if (["error", "erreur", "critique"].includes(value)) {
    return {
      color: "#B42318",
      background: "#FEE4E2",
    }
  }

  if (["warning", "avertissement", "attention"].includes(value)) {
    return {
      color: "#A15C00",
      background: "#FFF1D6",
    }
  }

  if (["success", "succes", "reussi"].includes(value)) {
    return {
      color: "#18794E",
      background: "#DCFCE7",
    }
  }

  return {
    color: couleurs.rouge,
    background: couleurs.rougeClair,
  }
}

function exporterCSV(rows: AuditRow[]) {
  if (rows.length === 0) return

  const colonnes = [
    "Date",
    "Utilisateur",
    "Utilisateur ID",
    "Action",
    "Module",
    "Description",
    "Référence",
    "Niveau",
    "Adresse IP",
    "Établissement ID",
  ]

  const lignes = rows.map((row) => [
    formaterDate(row.created_at),
    row.utilisateur || "Système",
    row.user_id || "",
    row.action,
    row.module || "Plateforme",
    row.description || "",
    row.reference || "",
    niveauLabel(row.niveau),
    row.ip_address || "",
    row.establishment_id,
  ])

  const contenu = [colonnes, ...lignes]
    .map((ligne) =>
      ligne
        .map((cellule) => `"${String(cellule ?? "").replace(/"/g, '""')}"`)
        .join(";"),
    )
    .join("\r\n")

  const blob = new Blob(["\uFEFF" + contenu], {
    type: "text/csv;charset=utf-8;",
  })

  const url = URL.createObjectURL(blob)
  const lien = document.createElement("a")

  lien.href = url
  lien.download = `audit-global-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(lien)
  lien.click()
  document.body.removeChild(lien)

  URL.revokeObjectURL(url)
}

export default function AdminAudit() {
  const [activites, setActivites] = useState<AuditRow[]>([])
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState("")
  const [recherche, setRecherche] = useState("")
  const [moduleFiltre, setModuleFiltre] = useState("tous")
  const [periode, setPeriode] = useState<Periode>("tout")
  const [actualisation, setActualisation] = useState(0)
  const [activiteSelectionnee, setActiviteSelectionnee] =
    useState<AuditRow | null>(null)

  const chargerActivites = useCallback(async () => {
    setChargement(true)
    setErreur("")

    try {
      const { data, error: supabaseError } = await supabase
        .from("audit_global")
        .select(
          "id, establishment_id, user_id, utilisateur, action, module, description, reference, niveau, ip_address, created_at",
        )
        .order("created_at", { ascending: false })
        .limit(1000)

      if (supabaseError) throw supabaseError

      setActivites((data || []) as AuditRow[])
    } catch (error) {
      console.error("Erreur chargement audit global :", error)

      const message =
        error instanceof Error
          ? error.message
          : "Une erreur est survenue pendant le chargement."

      setErreur(message)
    } finally {
      setChargement(false)
    }
  }, [])

  useEffect(() => {
    void chargerActivites()
  }, [chargerActivites, actualisation])

  const modules = useMemo(() => {
    const valeurs = activites
      .map((item) => item.module?.trim() || "Plateforme")
      .filter(Boolean)

    return Array.from(new Set(valeurs)).sort((a, b) =>
      a.localeCompare(b, "fr"),
    )
  }, [activites])

  const activitesFiltrees = useMemo(() => {
    const maintenant = new Date()

    return activites.filter((item) => {
      const texte = normaliser(
        [
          item.utilisateur || "Système",
          item.user_id || "",
          item.action,
          item.module || "Plateforme",
          item.description || "",
          item.reference || "",
          item.niveau,
        ].join(" "),
      )

      const correspondRecherche =
        !recherche.trim() ||
        texte.includes(normaliser(recherche.trim()))

      const module = item.module?.trim() || "Plateforme"

      const correspondModule =
        moduleFiltre === "tous" || module === moduleFiltre

      const date = new Date(item.created_at)
      let correspondPeriode = true

      if (!Number.isNaN(date.getTime())) {
        if (periode === "aujourd_hui") {
          correspondPeriode =
            date.toDateString() === maintenant.toDateString()
        } else if (periode === "7_jours") {
          const limite = new Date(maintenant)
          limite.setDate(limite.getDate() - 7)
          correspondPeriode = date >= limite
        } else if (periode === "30_jours") {
          const limite = new Date(maintenant)
          limite.setDate(limite.getDate() - 30)
          correspondPeriode = date >= limite
        }
      } else {
        correspondPeriode = false
      }

      return correspondRecherche && correspondModule && correspondPeriode
    })
  }, [activites, recherche, moduleFiltre, periode])

  const statistiques = useMemo(() => {
    const informations = activites.filter(
      (item) => niveauLabel(item.niveau) === "Information",
    ).length

    const avertissements = activites.filter(
      (item) => niveauLabel(item.niveau) === "Avertissement",
    ).length

    const erreurs = activites.filter(
      (item) => niveauLabel(item.niveau) === "Erreur",
    ).length

    return {
      total: activites.length,
      informations,
      avertissements,
      erreurs,
    }
  }, [activites])

  const styles: Record<string, CSSProperties> = {
    page: {
      minHeight: "100%",
      padding: "24px",
      background: couleurs.fond,
      color: couleurs.noir,
      fontFamily: "Arial, sans-serif",
    },
    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: "16px",
      flexWrap: "wrap",
      marginBottom: "24px",
    },
    titre: {
      margin: "0 0 8px",
      fontSize: "27px",
      fontWeight: 800,
      color: couleurs.noir,
    },
    description: {
      margin: 0,
      color: couleurs.gris,
      fontSize: "14px",
      lineHeight: 1.6,
    },
    bouton: {
      border: "none",
      borderRadius: "9px",
      padding: "11px 16px",
      background: couleurs.rouge,
      color: couleurs.blanc,
      fontWeight: 700,
      cursor: "pointer",
      fontSize: "13px",
    },
    cartes: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
      gap: "14px",
      marginBottom: "22px",
    },
    carte: {
      background: couleurs.blanc,
      border: `1px solid ${couleurs.bordure}`,
      borderRadius: "12px",
      padding: "18px",
      boxShadow: "0 2px 8px rgba(0,0,0,0.025)",
    },
    valeur: {
      fontSize: "27px",
      fontWeight: 800,
      margin: "10px 0 4px",
    },
    libelle: {
      fontSize: "13px",
      color: couleurs.gris,
      fontWeight: 600,
    },
    panneau: {
      background: couleurs.blanc,
      border: `1px solid ${couleurs.bordure}`,
      borderRadius: "12px",
      padding: "18px",
      marginBottom: "18px",
    },
    filtres: {
      display: "flex",
      gap: "10px",
      flexWrap: "wrap",
      alignItems: "center",
    },
    champ: {
      minWidth: "170px",
      flex: "1 1 190px",
      padding: "11px 12px",
      border: `1px solid ${couleurs.bordure}`,
      borderRadius: "8px",
      outline: "none",
      fontSize: "13px",
      background: couleurs.blanc,
      color: couleurs.noir,
    },
    tableauWrapper: {
      width: "100%",
      overflowX: "auto",
    },
    tableau: {
      width: "100%",
      minWidth: "850px",
      borderCollapse: "collapse",
      textAlign: "left",
    },
    celluleEntete: {
      padding: "13px 12px",
      background: "#FAFAFA",
      borderBottom: `1px solid ${couleurs.bordure}`,
      color: couleurs.gris,
      fontSize: "11px",
      textTransform: "uppercase",
      letterSpacing: "0.04em",
      whiteSpace: "nowrap",
    },
    cellule: {
      padding: "14px 12px",
      borderBottom: `1px solid ${couleurs.bordure}`,
      fontSize: "13px",
      verticalAlign: "middle",
    },
    badge: {
      display: "inline-block",
      padding: "5px 9px",
      borderRadius: "20px",
      fontSize: "11px",
      fontWeight: 700,
      whiteSpace: "nowrap",
    },
    message: {
      padding: "30px 15px",
      textAlign: "center",
      color: couleurs.gris,
      fontSize: "14px",
    },
    lien: {
      border: "none",
      background: "transparent",
      color: couleurs.rouge,
      fontWeight: 700,
      cursor: "pointer",
      padding: "4px",
    },
  }

  return (
    <div style={styles.page}>
      <style>
        {`
          .jm-audit-row:hover {
            background: #FFF9F9;
          }
          .jm-audit-input:focus {
            border-color: ${couleurs.rouge} !important;
            box-shadow: 0 0 0 2px ${couleurs.rougeClair};
          }
          .jm-audit-button:hover {
            background: ${couleurs.rougeFonce} !important;
          }
          .jm-audit-secondary:hover {
            background: ${couleurs.rougeClair} !important;
          }
          @media(max-width: 600px) {
            .jm-audit-page {
              padding: 14px !important;
            }
          }
        `}
      </style>

      <div className="jm-audit-page" style={{ padding: 0 }}>
        <div style={styles.header}>
          <div>
            <div
              style={{
                color: couleurs.rouge,
                fontSize: "11px",
                fontWeight: 800,
                letterSpacing: "1.2px",
                marginBottom: "9px",
              }}
            >
              ESPACE CONCEPTEUR
            </div>

            <h1 style={styles.titre}>Audit global</h1>

            <p style={styles.description}>
              Consultez les activités importantes et les événements enregistrés
              sur la plateforme JM GESTION.
            </p>
          </div>

          <div style={{ display: "flex", gap: "9px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="jm-audit-secondary"
              style={{
                ...styles.bouton,
                background: couleurs.blanc,
                color: couleurs.rouge,
                border: `1px solid ${couleurs.rouge}`,
              }}
              onClick={() => setActualisation((value) => value + 1)}
              disabled={chargement}
            >
              ↻ Actualiser
            </button>

            <button
              type="button"
              className="jm-audit-button"
              style={styles.bouton}
              onClick={() => exporterCSV(activitesFiltrees)}
              disabled={activitesFiltrees.length === 0}
            >
              ↓ Exporter CSV ({activitesFiltrees.length})
            </button>
          </div>
        </div>

        <div style={styles.cartes}>
          <div style={styles.carte}>
            <div style={{ fontSize: "22px" }}>📋</div>
            <div style={styles.valeur}>{statistiques.total}</div>
            <div style={styles.libelle}>Activités enregistrées</div>
          </div>

          <div style={styles.carte}>
            <div style={{ fontSize: "22px" }}>ℹ️</div>
            <div style={styles.valeur}>{statistiques.informations}</div>
            <div style={styles.libelle}>Informations</div>
          </div>

          <div style={styles.carte}>
            <div style={{ fontSize: "22px" }}>⚠️</div>
            <div style={styles.valeur}>{statistiques.avertissements}</div>
            <div style={styles.libelle}>Avertissements</div>
          </div>

          <div style={styles.carte}>
            <div style={{ fontSize: "22px" }}>🚨</div>
            <div style={styles.valeur}>{statistiques.erreurs}</div>
            <div style={styles.libelle}>Erreurs</div>
          </div>
        </div>

        <div style={styles.panneau}>
          <div
            style={{
              fontSize: "15px",
              fontWeight: 800,
              marginBottom: "14px",
            }}
          >
            Recherche et filtres
          </div>

          <div style={styles.filtres}>
            <input
              className="jm-audit-input"
              style={styles.champ}
              type="search"
              placeholder="Rechercher une activité..."
              value={recherche}
              onChange={(event) => setRecherche(event.target.value)}
            />

            <select
              className="jm-audit-input"
              style={styles.champ}
              value={moduleFiltre}
              onChange={(event) => setModuleFiltre(event.target.value)}
            >
              <option value="tous">Tous les modules</option>
              {modules.map((module) => (
                <option key={module} value={module}>
                  {module}
                </option>
              ))}
            </select>

            <select
              className="jm-audit-input"
              style={styles.champ}
              value={periode}
              onChange={(event) =>
                setPeriode(event.target.value as Periode)
              }
            >
              <option value="tout">Toute période</option>
              <option value="aujourd_hui">Aujourd'hui</option>
              <option value="7_jours">7 derniers jours</option>
              <option value="30_jours">30 derniers jours</option>
            </select>
          </div>

          <div
            style={{
              marginTop: "12px",
              fontSize: "12px",
              color: couleurs.gris,
            }}
          >
            {activitesFiltrees.length} résultat(s) affiché(s) sur{" "}
            {activites.length} activité(s) chargée(s).
          </div>
        </div>

        <div style={styles.panneau}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "12px",
              flexWrap: "wrap",
              alignItems: "center",
              marginBottom: "15px",
            }}
          >
            <div style={{ fontWeight: 800, fontSize: "16px" }}>
              Historique des activités
            </div>

            <span
              style={{
                fontSize: "11px",
                color: couleurs.gris,
              }}
            >
              Les 1 000 activités les plus récentes au maximum
            </span>
          </div>

          {erreur && (
            <div
              style={{
                padding: "13px",
                marginBottom: "14px",
                borderRadius: "8px",
                color: "#B42318",
                background: "#FEE4E2",
                fontSize: "13px",
              }}
            >
              <strong>Erreur de chargement :</strong> {erreur}
            </div>
          )}

          {chargement ? (
            <div style={styles.message}>Chargement des activités...</div>
          ) : erreur ? (
            <div style={styles.message}>
              Impossible de récupérer l'historique.
              <br />
              Vérifie les permissions RLS et la connexion Supabase.
            </div>
          ) : activitesFiltrees.length === 0 ? (
            <div style={styles.message}>
              {activites.length === 0
                ? "Aucune activité enregistrée pour le moment."
                : "Aucune activité ne correspond à tes critères de recherche."}
            </div>
          ) : (
            <div style={styles.tableauWrapper}>
              <table style={styles.tableau}>
                <thead>
                  <tr>
                    <th style={styles.celluleEntete}>Date</th>
                    <th style={styles.celluleEntete}>Utilisateur</th>
                    <th style={styles.celluleEntete}>Action</th>
                    <th style={styles.celluleEntete}>Module</th>
                    <th style={styles.celluleEntete}>Statut</th>
                    <th style={styles.celluleEntete}>Détails</th>
                  </tr>
                </thead>

                <tbody>
                  {activitesFiltrees.map((item) => (
                    <tr className="jm-audit-row" key={item.id}>
                      <td style={styles.cellule}>
                        <div style={{ whiteSpace: "nowrap" }}>
                          {formaterDate(item.created_at)}
                        </div>
                      </td>

                      <td style={styles.cellule}>
                        <div style={{ fontWeight: 700 }}>
                          {item.utilisateur || "Système"}
                        </div>
                        {item.user_id && (
                          <div
                            style={{
                              fontSize: "10px",
                              color: couleurs.gris,
                              marginTop: "4px",
                            }}
                          >
                            ID : {item.user_id.slice(0, 8)}...
                          </div>
                        )}
                      </td>

                      <td style={styles.cellule}>
                        <strong>{item.action}</strong>
                      </td>

                      <td style={styles.cellule}>
                        {item.module || "Plateforme"}
                      </td>

                      <td style={styles.cellule}>
                        <span
                          style={{
                            ...styles.badge,
                            ...niveauStyle(item.niveau),
                          }}
                        >
                          {niveauLabel(item.niveau)}
                        </span>
                      </td>

                      <td style={styles.cellule}>
                        <button
                          type="button"
                          style={styles.lien}
                          onClick={() => setActiviteSelectionnee(item)}
                        >
                          Consulter
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {activiteSelectionnee && (
        <div
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setActiviteSelectionnee(null)
            }
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(0,0,0,0.55)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "16px",
          }}
        >
          <div
            style={{
              background: couleurs.blanc,
              borderRadius: "14px",
              width: "100%",
              maxWidth: "550px",
              maxHeight: "85vh",
              overflowY: "auto",
              padding: "22px",
              boxShadow: "0 15px 50px rgba(0,0,0,0.2)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                marginBottom: "20px",
              }}
            >
              <h2 style={{ margin: 0, fontSize: "19px" }}>
                Détails de l'activité
              </h2>

              <button
                type="button"
                onClick={() => setActiviteSelectionnee(null)}
                style={{
                  border: "none",
                  background: couleurs.rougeClair,
                  color: couleurs.rouge,
                  borderRadius: "7px",
                  padding: "7px 11px",
                  cursor: "pointer",
                  fontWeight: 800,
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ display: "grid", gap: "14px" }}>
              <div>
                <div style={styles.libelle}>Date</div>
                <div>{formaterDate(activiteSelectionnee.created_at)}</div>
              </div>

              <div>
                <div style={styles.libelle}>Utilisateur</div>
                <div>
                  {activiteSelectionnee.utilisateur || "Système"}
                </div>
              </div>

              <div>
                <div style={styles.libelle}>Identifiant utilisateur</div>
                <div style={{ overflowWrap: "anywhere" }}>
                  {activiteSelectionnee.user_id || "Non renseigné"}
                </div>
              </div>

              <div>
                <div style={styles.libelle}>Action</div>
                <div>{activiteSelectionnee.action}</div>
              </div>

              <div>
                <div style={styles.libelle}>Module</div>
                <div>{activiteSelectionnee.module || "Plateforme"}</div>
              </div>

              <div>
                <div style={styles.libelle}>Description</div>
                <div style={{ whiteSpace: "pre-wrap" }}>
                  {activiteSelectionnee.description || "Aucune description"}
                </div>
              </div>

              <div>
                <div style={styles.libelle}>Niveau</div>
                <span
                  style={{
                    ...styles.badge,
                    ...niveauStyle(activiteSelectionnee.niveau),
                  }}
                >
                  {niveauLabel(activiteSelectionnee.niveau)}
                </span>
              </div>

              <div>
                <div style={styles.libelle}>Référence</div>
                <div>{activiteSelectionnee.reference || "—"}</div>
              </div>

              <div>
                <div style={styles.libelle}>Adresse IP</div>
                <div>{activiteSelectionnee.ip_address || "Non renseignée"}</div>
              </div>

              <div>
                <div style={styles.libelle}>Établissement ID</div>
                <div style={{ overflowWrap: "anywhere" }}>
                  {activiteSelectionnee.establishment_id}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="jm-audit-button"
              style={{
                ...styles.bouton,
                width: "100%",
                marginTop: "22px",
              }}
              onClick={() => setActiviteSelectionnee(null)}
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
